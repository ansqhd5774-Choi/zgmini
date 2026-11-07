import fs from 'node:fs';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {policyForProvider,quotaWindowMs} from './quota-policy.mjs';

const VERSION=1;
const DAY=24*60*60*1000;
const MONTH=31*DAY;

const empty=()=>({version:VERSION,updatedAt:new Date().toISOString(),providers:{}});
const state=()=>({requestTimes:[],errorTimes:[],lastRequestAt:null,lastSuccessAt:null,lastStatus:null,lastError:null,quotaState:'AVAILABLE'});

export function quotaLedgerPath(base){return path.join(base,'quota-ledger.json');}

export function readQuotaLedger(base){
 const file=quotaLedgerPath(base);
 if(!fs.existsSync(file))return empty();
 let value;try{value=JSON.parse(fs.readFileSync(file,'utf8'));}catch{throw Error('QUOTA_LEDGER_INVALID');}
 if(!value||value.version!==VERSION||typeof value.providers!=='object')throw Error('QUOTA_LEDGER_INVALID');
 return value;
}

function atomicWrite(file,value){
 fs.mkdirSync(path.dirname(file),{recursive:true});
 const temp=`${file}.tmp-${process.pid}`;
 fs.writeFileSync(temp,JSON.stringify(value,null,2));
 fs.renameSync(temp,file);
}

function trim(item,now,policy){
 const horizon=Math.max(quotaWindowMs(policy),MONTH);
 item.requestTimes=(Array.isArray(item.requestTimes)?item.requestTimes:[]).filter(x=>Number.isFinite(x)&&x>=now-horizon);
 item.errorTimes=(Array.isArray(item.errorTimes)?item.errorTimes:[]).filter(x=>Number.isFinite(x)&&x>=now-60_000);
}

function countSince(times,now,windowMs){return times.filter(x=>x>=now-windowMs).length;}

function nextAllowed(item,policy,now){
 const waits=[];
 if(policy.minIntervalMs&&item.lastRequestAt!=null)waits.push(item.lastRequestAt+policy.minIntervalMs);
 const windows=[['perSecond',1_000],['per10Sec',10_000],['perMinute',60_000],['perHour',3_600_000],['perDay',DAY]];
 for(const [name,windowMs] of windows){
  const limit=policy[name];if(!Number.isFinite(limit))continue;
  const relevant=item.requestTimes.filter(x=>x>=now-windowMs);
  if(relevant.length>=limit)waits.push(relevant[relevant.length-limit]+windowMs);
 }
 if(Number.isFinite(policy.maxErrorPerMinute)){
  const errors=item.errorTimes.filter(x=>x>=now-60_000);
  if(errors.length>=policy.maxErrorPerMinute)waits.push(errors[errors.length-policy.maxErrorPerMinute]+60_000);
 }
 return waits.length?Math.max(now,...waits):null;
}

const ALPACA_LOCK_WAIT_MS=1_500;
const ALPACA_STALE_LOCK_MS=5*60_000;
function withReservationLock(base,fn,{name,guard,prefix}){
 if(!fs.existsSync(base)||!fs.statSync(base).isDirectory())throw guard(Date.now()+60_000,`${prefix}_BASE_UNAVAILABLE`);
 const lock=path.join(base,name);
 const until=Date.now()+ALPACA_LOCK_WAIT_MS;
 const sleeper=new Int32Array(new SharedArrayBuffer(4));
 const ownerFile=path.join(lock,'owner.json');
 const recoverDeadOwner=()=>{
  // Serialize reapers, then re-read the owner. Two reapers must not rename a
  // freshly acquired directory after one has already quarantined a dead owner.
  const recovery=`${lock}.recovery`;
  try{fs.mkdirSync(recovery);}catch{return false;}
  try{return recoverUnderGuard();}finally{try{fs.rmdirSync(recovery);}catch{}}
 };
 const recoverUnderGuard=()=>{
  // Never touch the Core lock. Only reclaim this exact quota directory after
  // proving that its owner PID has exited and it is older than five minutes.
  let owner,metadata;
  try{
   metadata=fs.statSync(lock);
   if(!metadata.isDirectory()||Date.now()-metadata.mtimeMs<ALPACA_STALE_LOCK_MS)return false;
   owner=JSON.parse(fs.readFileSync(ownerFile,'utf8'));
   if(!Number.isSafeInteger(owner.pid)||owner.pid<=0||!Number.isSafeInteger(owner.startedAt)||
     Date.now()-owner.startedAt<ALPACA_STALE_LOCK_MS)return false;
  }catch{return false;}
  try{process.kill(owner.pid,0);return false;}
  catch(error){if(error.code!=='ESRCH')return false;}
  try{const names=fs.readdirSync(lock);if(names.length!==1||names[0]!=='owner.json')return false;}catch{return false;}
  const orphan=`${lock}.stale-${process.pid}-${randomUUID()}`;
  try{
   fs.renameSync(lock,orphan);
   // Quarantined directory is quota-owned and contains one bounded metadata
   // file. Unrelated files mean unexpected state: leave it for manual review.
   fs.unlinkSync(path.join(orphan,'owner.json'));
   fs.rmdirSync(orphan);
   return true;
  }catch{return false;}
 };
 for(;;){
  let created=false;
  try{
   fs.mkdirSync(lock);created=true;
   fs.writeFileSync(ownerFile,JSON.stringify({pid:process.pid,startedAt:Date.now()}),{flag:'wx'});
   break;
  }
  catch(error){
   if(created){try{fs.unlinkSync(ownerFile);}catch{}try{fs.rmdirSync(lock);}catch{}throw guard(Date.now()+60_000,`${prefix}_LOCK_OWNER_WRITE_FAILED`);}
   if(error.code!=='EEXIST')throw guard(Date.now()+60_000,`${prefix}_LOCK_UNAVAILABLE`);
   if(recoverDeadOwner())continue;
   if(Date.now()>=until)throw guard(Date.now()+60_000,`${prefix}_LOCK_BUSY`);
   Atomics.wait(sleeper,0,0,15);
  }
 }
 try{return fn();}finally{fs.unlinkSync(ownerFile);fs.rmdirSync(lock);}
}
function withGeneralQuotaLock(base,provider,fn){
 fs.mkdirSync(base,{recursive:true});
 const guard=(retryAt,reason)=>Object.assign(Error('PROVIDER_QUOTA_GUARD'),{
  code:'PROVIDER_QUOTA_GUARD',provider,retryAt,reason
 });
 return withReservationLock(base,fn,{name:'quota-ledger-reservation.lock',guard,prefix:'QUOTA_LEDGER'});
}

export class QuotaLedger{
 constructor(base,{mode='observe',now=Date.now()}={}){this.base=base;this.mode=mode;this.file=quotaLedgerPath(base);this.value=readQuotaLedger(base);this.now=now;this.events=[];}
 persist(){this.value.updatedAt=new Date().toISOString();atomicWrite(this.file,this.value);}
 item(provider,now=this.now){const policy=policyForProvider(provider);if(!policy)return null;const item=this.value.providers[provider]??=state();trim(item,now,policy);return item;}
 beforeRequest(provider,now=Date.now()){
  const policy=policyForProvider(provider);if(!policy)return {allowed:true,provider,guarded:false};
  return withGeneralQuotaLock(this.base,provider,()=>{
   this.value=readQuotaLedger(this.base);
  const item=this.item(provider,now);const at=nextAllowed(item,policy,now);
  const blocked=at!=null&&at>now;
  const enforced=blocked&&this.mode==='enforce'&&policy.hard!==false;
  const event={provider,at:new Date(now).toISOString(),allowed:!enforced,blocked,mode:this.mode};
  if(blocked){event.reason='QUOTA_COOLDOWN';event.retryAt=new Date(at).toISOString();item.quotaState=this.mode==='enforce'?'COOLDOWN':'QUOTA_WARNING';}
  if(enforced){this.events.push(event);this.persist();const error=Error('PROVIDER_QUOTA_GUARD');error.code='PROVIDER_QUOTA_GUARD';error.provider=provider;error.retryAt=at;throw error;}
  item.requestTimes.push(now);item.lastRequestAt=now;
  if(!blocked)item.quotaState='AVAILABLE';
  this.events.push(event);this.persist();
  return {allowed:true,provider,guarded:false,warning:blocked?event:null};
  });
 }
 afterResponse(provider,{status=null,ok=false,error=null,at=Date.now()}={}){
  const policy=policyForProvider(provider);if(!policy)return;
  return withGeneralQuotaLock(this.base,provider,()=>{
   this.value=readQuotaLedger(this.base);
  const item=this.item(provider,at);item.lastStatus=status;
  if(ok){item.lastSuccessAt=at;item.lastError=null;item.quotaState='AVAILABLE';}
  else{item.lastError=error?.code??error?.message??'PROVIDER_ERROR';item.errorTimes.push(at);item.quotaState=status===429?'QUOTA_WARNING':'FAILED';}
  this.persist();
  });
 }
 summary(){
  this.value=readQuotaLedger(this.base);
  const providers={};
  for(const [provider,item] of Object.entries(this.value.providers))providers[provider]={requests:item.requestTimes.length,lastRequestAt:item.lastRequestAt,lastSuccessAt:item.lastSuccessAt,lastStatus:item.lastStatus,quotaState:item.quotaState};
  return {version:VERSION,mode:this.mode,guarded:this.events.filter(x=>x.blocked&&x.allowed===false).length,warnings:this.events.filter(x=>x.blocked&&x.allowed===true).length,events:this.events.map(x=>({...x})),providers};
 }
}
