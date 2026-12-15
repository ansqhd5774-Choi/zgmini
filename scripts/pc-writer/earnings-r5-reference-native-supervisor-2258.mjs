// E1-R5 reference supervisor. Runs in the Native parent after the exact Core child exits.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {createHash,randomUUID} from 'node:crypto';
import {runReferenceCycle2258} from './earnings-r5-reference-cycle-2258.mjs';
const TASK='ZGMINI-PC-Local-Core',MIB=1024*1024;
const MIN_FREE_MIB=1536; // Existing Controller minimumFreeMiBForHeavy policy.
const MISS_ESTIMATE_MS=30*60*1000; // Rounded-up estimate from measured bounded PC replay.
const COMPLETION_RESERVE_MS=3*60*1000,TASK_START_TOLERANCE_MS=30000;
const sha=b=>createHash('sha256').update(b).digest('hex');
const valid=(v,n)=>typeof v==='string'&&new RegExp('^[a-f0-9]{'+n+'}$').test(v);
const uuid=v=>typeof v==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(v);
const out=(status,code,extra={})=>({schema:'E1_R5_REFERENCE_NATIVE_SUPERVISOR_R1',
 at:new Date().toISOString(),status,code,cacheHit:false,referencePoints:0,
 productionWrites:0,providerCalls:0,d1Writes:0,sqliteOpened:false,...extra});
function readTask(){
 const exe=path.join(process.env.SystemRoot??'C:/Windows','System32','schtasks.exe');
 return execFileSync(exe,['/Query','/TN',TASK,'/XML'],{windowsHide:true,shell:false,
  encoding:null,timeout:15000,maxBuffer:262144,stdio:['ignore','pipe','ignore']});
}
function xml(bytes){
 const b=Buffer.from(bytes);
 return b.length>=2&&((b[0]===255&&b[1]===254)||b.includes(0))
  ?b.toString('utf16le').replace(/^\ufeff/,''):b.toString('utf8').replace(/^\ufeff/,'');
}
function oneTag(text,name){
 const matches=[...text.matchAll(new RegExp('<'+name+'(?:\\s[^>]*)?>([^<]*)</'+name+'>','gi'))];
 return matches.length===1?matches[0][1].trim():null;
}
function taskLimit(value){
 const m=/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(value??'');
 if(!m||!m.slice(1).some(Boolean))return null;
 const ms=(Number(m[1]||0)*3600+Number(m[2]||0)*60+Number(m[3]||0))*1000;
 return Number.isSafeInteger(ms)&&ms>0&&ms<=86400000?ms:null;
}
function taskPolicy(bytes){
 const text=xml(bytes),multi=oneTag(text,'MultipleInstancesPolicy');
 const limit=taskLimit(oneTag(text,'ExecutionTimeLimit'));
 return multi==='IgnoreNew'&&limit?{executionTimeLimitMs:limit}:null;
}
function readCore(base){return JSON.parse(fs.readFileSync(path.join(base,'local-core-completed-last-run.json'),'utf8'));}
function validCore(v,p){
 const pin=v?.coreReleaseExecution,line=v?.coreResultLineage,writer=line?.writer;
 const complete=v?.status==='COMPLETE'&&v.collectionExit===0&&v.publicationExit===0&&
  line?.allBusinessDataVerified===true&&writer?.status==='VERIFIED';
 const publicationPartial=v?.status==='PUBLICATION_NOT_VERIFIED'&&
  v.collectionExit===0&&v.publicationExit===1&&
  ['VERIFIED','VERIFIED_WITH_GAPS'].includes(writer?.status);
 const storedCadence=v.collectionStatus==='SKIPPED'&&line?.collection?.status==='SKIPPED'&&
  line.collection.sourceStatus==='SKIPPED_SUCCESS_CADENCE'&&
  v.publicationPolicy?.publishAllowed===true&&v.publicationPolicy.collectionDegraded===false&&
  v.publicationPolicy.inputPolicy==='NORMAL_STORED_INPUTS';
 return (complete||publicationPartial)&&v?.coreCheckoutSourceSha===p.source&&
  pin?.schema==='ZGMINI_CORE_RELEASE_EXECUTION_V1'&&pin.runId===p.runId&&
  pin.coreRelease?.source===p.source&&pin.coreRelease?.manifestSha256===p.manifestSha256&&
  uuid(v?.coreCycleId)&&line?.status==='VERIFIED'&&line.coreCycleId===v.coreCycleId&&
  line.collection?.coreCycleId===v.coreCycleId&&(line.collection?.status==='COMPLETE'||storedCadence)&&
  writer?.coreCycleId===v.coreCycleId&&writer?.source===p.source&&writer?.mode==='PUBLISH';
}
function locked(base){
 try{fs.lstatSync(path.join(base,'local-cycle.lock'));return true;}
 catch(e){if(e.code==='ENOENT')return false;throw e;}
}
function acquireControllerHeavyLease(){
 const leasesRoot='E:/ZGmini/automation/pc-control/leases';
 const leaseDir=path.join(leasesRoot,'heavy'),ownerFile=path.join(leaseDir,'owner.json');
 fs.mkdirSync(leasesRoot,{recursive:true});
 try{fs.mkdirSync(leaseDir);}
 catch(e){if(e.code==='EEXIST')return null;throw e;}
 const nonce=randomUUID();
 const owner={pid:process.pid,nonce,at:new Date().toISOString(),bootAt:Date.now()-os.uptime()*1000};
 try{fs.writeFileSync(ownerFile,JSON.stringify(owner),{flag:'wx'});}
 catch(error){try{fs.rmdirSync(leaseDir);}catch{}throw error;}
 let released=false;
 return ()=>{
  if(released)throw Error('REFERENCE_HEAVY_LEASE_ALREADY_RELEASED');
  const saved=JSON.parse(fs.readFileSync(ownerFile,'utf8'));
  if(saved.nonce!==nonce||saved.pid!==process.pid)throw Error('REFERENCE_HEAVY_LEASE_OWNER_CHANGED');
  fs.unlinkSync(ownerFile);fs.rmdirSync(leaseDir);released=true;
 };
};
function writeReceipt(base,value){
 const target=path.join(base,'local-earnings-reference-2258-last-run.json');
 const temp=target+'.'+randomUUID()+'.tmp';
 fs.writeFileSync(temp,JSON.stringify(value)+'\n',{flag:'wx'});
 try{fs.renameSync(temp,target);}finally{if(fs.existsSync(temp))fs.unlinkSync(temp);}
}
export async function runEarningsReferenceAfterNativeCore2258({
 base='E:/ZGmini/data/pc-writer',source,manifestSha256,taskSha256,runId,taskStartedAtMs,
 readTaskBytes=readTask,readCoreReceipt=()=>readCore(base),isCoreLocked=()=>locked(base),
 freeMemoryMiB=()=>Math.floor(os.freemem()/MIB),acquireResourceLease=acquireControllerHeavyLease,runCycle=runReferenceCycle2258,
 now=Date.now,saveReceipt=writeReceipt,
}={}){
 let initialTask,core,policy,deadline;
 const coreEvidence=()=>core?{
  coreStatus:core.status,
  coreCycleId:uuid(core.coreCycleId)?core.coreCycleId:null,
  collectionStatus:core.coreResultLineage?.collection?.status??null,
  collectionSourceStatus:core.coreResultLineage?.collection?.sourceStatus??null,
  writerStatus:core.coreResultLineage?.writer?.status??null,
  collectionExit:Number.isInteger(core.collectionExit)?core.collectionExit:null,
  publicationExit:Number.isInteger(core.publicationExit)?core.publicationExit:null,
  allBusinessDataVerified:core.coreResultLineage?.allBusinessDataVerified===true,
 }:{};
 const finish=(status,code,extra={})=>{
  const r=out(status,code,{source:source??null,runId:runId??null,...coreEvidence(),...extra});
  try{saveReceipt(base,r);}catch{} return r;
 };
 if(typeof base!=='string'||!base||!valid(source,40)||!valid(manifestSha256,64)||
  !valid(taskSha256,64)||!uuid(runId)||!Number.isSafeInteger(taskStartedAtMs)||
  taskStartedAtMs<946684800000||typeof readTaskBytes!=='function'||
  typeof readCoreReceipt!=='function'||typeof isCoreLocked!=='function'||
  typeof freeMemoryMiB!=='function'||typeof acquireResourceLease!=='function'||typeof runCycle!=='function')
  return finish('DEFERRED','REFERENCE_NATIVE_ARGUMENT_INVALID');
 try{
  initialTask=Buffer.from(readTaskBytes());
  if(sha(initialTask)!==taskSha256)return finish('DEFERRED','REFERENCE_TASK_IDENTITY_MISMATCH');
  policy=taskPolicy(initialTask);
  if(!policy)return finish('DEFERRED','REFERENCE_TASK_POLICY_UNVERIFIED');
  if(isCoreLocked())return finish('DEFERRED','REFERENCE_CORE_LOCK_REMAINS');
  core=readCoreReceipt();
  if(!validCore(core,{source,manifestSha256,runId}))
   return finish('DEFERRED','REFERENCE_CORE_COMPLETION_NOT_VERIFIED');
  deadline=taskStartedAtMs+policy.executionTimeLimitMs;
  if(!Number.isSafeInteger(deadline)||deadline<=now())
   return finish('DEFERRED','REFERENCE_TASK_DEADLINE_EXPIRED');
 }catch{return finish('DEFERRED','REFERENCE_NATIVE_PRECHECK_UNVERIFIED');}
 const remaining=()=>Math.max(0,deadline-now()-TASK_START_TOLERANCE_MS);
 const initialRemaining=remaining();
 if(initialRemaining<=COMPLETION_RESERVE_MS+1000)
  return finish('DEFERRED','REFERENCE_TASK_BUDGET_EXHAUSTED',{remainingMs:initialRemaining});
 // The calculator's own deadline is shorter than the Task deadline by the
 // reserve, so source verification and child shutdown cannot overrun Task.
 const timeoutMs=Math.max(1,Math.min(2147483647,initialRemaining-COMPLETION_RESERVE_MS));
 let admission='CACHE_HIT_OR_NOT_ADMITTED',leaseRelease=null,leaseReleaseFailed=false;
 const dropLease=()=>{if(!leaseRelease)return true;const release=leaseRelease;leaseRelease=null;try{release();return true;}catch{leaseReleaseFailed=true;return false;}};
 const admit=async()=>{
  try{
   if(remaining()<MISS_ESTIMATE_MS+COMPLETION_RESERVE_MS){admission='TASK_BUDGET_INSUFFICIENT';return false;}
   const free=freeMemoryMiB();
   if(!Number.isFinite(free)||free<MIN_FREE_MIB){admission='FREE_MEMORY_BELOW_EXISTING_POLICY';return false;}
   const release=acquireResourceLease();
   if(typeof release!=='function'){admission='HEAVY_RESOURCE_LEASE_BUSY';return false;}
   leaseRelease=release;
   const freeAfterLease=freeMemoryMiB();
   if(!Number.isFinite(freeAfterLease)||freeAfterLease<MIN_FREE_MIB){
    admission='FREE_MEMORY_BELOW_EXISTING_POLICY';dropLease();return false;
   }
   if(isCoreLocked()){admission='CORE_LOCK_REAPPEARED';dropLease();return false;}
   const taskAgain=Buffer.from(readTaskBytes());
   if(!taskAgain.equals(initialTask)||sha(taskAgain)!==taskSha256){admission='TASK_IDENTITY_CHANGED';dropLease();return false;}
   const coreAgain=readCoreReceipt();
   if(!validCore(coreAgain,{source,manifestSha256,runId})||coreAgain.coreCycleId!==core.coreCycleId){
    admission='CORE_RECEIPT_CHANGED';dropLease();return false;
   }
   admission='ADMITTED';return true;
  }catch{admission='ADMISSION_READ_UNVERIFIED';dropLease();return false;}
 };
 let result,cycleFailed=false;
 try{result=await runCycle({base,approved:true,timeoutMs,admit});}
 catch{cycleFailed=true;}
 if(!dropLease()||leaseReleaseFailed)
  return finish('STATE_UNKNOWN','REFERENCE_HEAVY_LEASE_RELEASE_UNVERIFIED',{admission,remainingMs:remaining()});
 if(cycleFailed)return finish('FAILED','REFERENCE_CYCLE_THROWN',{admission,remainingMs:initialRemaining});
 const cacheHit=result?.cacheHit===true;
 if(result?.status==='READY')return finish('READY','REFERENCE_CACHE_READY',{
  cacheHit,referencePoints:Number.isSafeInteger(result.referencePoints)?result.referencePoints:0,
  admission,remainingMs:remaining(),taskExecutionLimitMs:policy.executionTimeLimitMs});
 if(result?.status==='REFERENCE_REFRESH_DEFERRED')return finish('DEFERRED','REFERENCE_ADMISSION_DEFERRED',{
  cacheHit,admission,remainingMs:remaining(),taskExecutionLimitMs:policy.executionTimeLimitMs});
 return finish('FAILED',/^[A-Z0-9_]+$/.test(result?.status??'')?result.status:'REFERENCE_CYCLE_RESULT_UNVERIFIED',{
  cacheHit,admission,remainingMs:remaining(),taskExecutionLimitMs:policy.executionTimeLimitMs});
}
