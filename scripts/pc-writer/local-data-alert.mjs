import fs from 'node:fs';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {save} from './d1.mjs';
import {readProviderEndpointEvents,safeCommunicationPaths} from './provider-endpoint-fingerprint.mjs';
import {safeResourceAssessment} from '../../lib/collection-resource-assessment.mjs';
import {coreCycleIdFromEnv} from './core-cycle-id.mjs';
import {MARKET_COLLECTION_JOBS} from '../../worker/market-collection-jobs.mjs';
import {summarizeFunctionalProviders} from '../../lib/diagnostic-layer/functional-provider-counts.mjs';

const names={macro:'거시경제',macroCredit:'거시 신용',credit:'채권·신용',rates:'금리',supply:'공급',fundFlows:'자금흐름',bisDsr:'부채상환',bisTc:'부채 규모',earnings:'기업실적',consumption:'소비',breadth:'시장 폭',inflation:'물가',employment:'고용',growth:'경기',korea:'한국 시장','fear-greed':'미국 공포·탐욕','market-data':'경제 지표','core-pce':'근원 PCE',publication:'시장 점수 게시',collection:'자료 수집'};
const read=(file,fallback)=>{try{return JSON.parse(fs.readFileSync(file,'utf8'));}catch{return fallback;}};
export const COLLECTION_RECOVERY_POLICY=Object.freeze({intervalMs:5*60000,maxFailures:3,maxAgeMs:15*60000,healthyPublicationAgeMs:10*60000});
export const STALE_404_AUTO_RETIRE_MS=48*60*60*1000;
export const RETIRED_PROVIDER_HOSTS=new Set(['www.nass.usda.gov','data.nass.usda.gov']);
const OPTIONAL_EVIDENCE_TAIL_BYTES=8*1024*1024;
const OPTIONAL_EVIDENCE_MAX_LINES=16_000;
// Read only the existing sanitized collection-event ledger. This is called
// only while a transport alert is active; a verified assessment is valid for
// the exact route fingerprints and exact same-run output proof it carries.
function readVerifiedOptionalRoutes(base,now){
 const file=path.join(base,'collection-events.jsonl');
 let fd,first,last,buffer,start=0;
 try{
  const dir=fs.lstatSync(base),st=fs.lstatSync(file);
  if(!dir.isDirectory()||dir.isSymbolicLink()||!st.isFile()||st.isSymbolicLink()||
     st.size<1||st.size>64*1024*1024)return {};
  // Bind the opened file to the pre-open lstat; never trust a swapped path.
  fd=fs.openSync(file,fs.constants.O_RDONLY|(fs.constants.O_NOFOLLOW??0));
  first=fs.fstatSync(fd);
  if(!first.isFile()||first.nlink!==1||st.nlink!==1||
     first.dev!==st.dev||first.ino!==st.ino||first.size!==st.size||
     first.mtimeMs!==st.mtimeMs||first.ctimeMs!==st.ctimeMs)return {};
  const length=Math.min(first.size,OPTIONAL_EVIDENCE_TAIL_BYTES);
  start=first.size-length;buffer=Buffer.alloc(length);let used=0;
  while(used<length){const n=fs.readSync(fd,buffer,used,length-used,start+used);if(n<=0)throw Error('INCOMPLETE_READ');used+=n;}
  last=fs.fstatSync(fd);
 }catch{return {}}
 finally{if(fd!==undefined)try{fs.closeSync(fd);}catch{}}
 if(!first||!last||last.nlink!==1||first.dev!==last.dev||
    first.ino!==last.ino||first.size!==last.size||
    first.mtimeMs!==last.mtimeMs||first.ctimeMs!==last.ctimeMs)return {};
 let lines=buffer.toString('utf8').split('\n');
 if(start>0)lines.shift();
 if(lines.at(-1)==='')lines.pop();
 if(lines.length>OPTIONAL_EVIDENCE_MAX_LINES)return {};
 const routes={};
 for(const raw of lines){
  if(!raw||raw.length>262144)continue;
  let event;try{event=JSON.parse(raw);}catch{continue;}
  const at=Date.parse(event?.at??'');
  const coreCycleId=coreCycleIdFromEnv({ZGMINI_CORE_CYCLE_ID:event?.coreCycleId});
  if(!coreCycleId||event?.lane!=='core'||!Number.isFinite(at)||at>now||now-at>24*3600_000||
     !Array.isArray(event.resourceAssessments)||event.resourceAssessments.length>3)continue;
  for(const rawAssessment of event.resourceAssessments){
   const assessment=safeResourceAssessment(rawAssessment);
   if(assessment?.resource!=='OPTIONAL_UNAVAILABLE'||!Array.isArray(assessment.optionalUnavailableRoutes)||
      (assessment.scope==='sec_earnings'&&event.job!=='earnings'))continue;
   for(const route of assessment.optionalUnavailableRoutes){
    if(typeof route?.host!=='string'||!/^[a-z0-9.-]{4,180}$/.test(route.host)||
       typeof route.id!=='string'||!/^[a-f0-9]{32}$/.test(route.id))continue;
    const key=route.host+':'+route.id,prior=routes[key];
    if(!prior||prior.at<at)routes[key]={at,scope:assessment.scope,coreCycleId};
   }
  }
 }
 return routes;
}
function loadState(base,now=Date.now()){
 const state=read(path.join(base,'data-alert-state.json'),{version:2,active:{},pending:{},events:[]});
 state.pending??={};state.events??=[];
 if(state.communicationVersion!==1){
  // Retire old job-level warning scope without pretending it recovered.
  state.legacyActive=state.active??{};
  state.recoveryActive=Object.fromEntries(Object.entries(state.legacyActive).filter(([key])=>MARKET_COLLECTION_JOBS.includes(key)));
  state.active={};state.communicationSeen={};state.communicationVersion=1;
  if(Object.keys(state.legacyActive).length)state.events.push({at:now,status:'LEGACY_SCOPE_RETIRED'});
 }
 state.recoveryActive??={};state.communicationSeen??={};state.active??={};
 return state;
}
function writeState(base,state){
 state.version=2;state.events=state.events.slice(-200);save(path.join(base,'data-alert-state.json'),state);
 const active=Object.values(state.active);
 const lines=[active.length?'ZGMINI 통신 경고':'ZGMINI: 확인된 활성 통신 경고 없음'];
 for(const x of active)lines.push(`${x.label}: ${x.detail} · 최초 감지 ${new Date(x.since).toLocaleString('ko-KR')}`);
 fs.writeFileSync(path.join(base,'data-alert-status.txt'),'\ufeff'+lines.join('\r\n')+'\r\n','utf8');
}
export function classifyCommunication(row){
 const entries=Object.entries(row?.statuses??{});
 if(!Number.isSafeInteger(row?.requests)||row.requests<1||
  entries.some(([code,n])=>!(/^[1-5][0-9]{2}$/.test(code)||['NETWORK_ERROR','TIMEOUT','UNKNOWN'].includes(code))||!Number.isSafeInteger(n)||n<0)||
  entries.reduce((n,[,v])=>n+v,0)!==row.requests)return 'UNKNOWN';
 if(entries.some(([code,n])=>n>0&&(/^[45][0-9]{2}$/.test(code)||['NETWORK_ERROR','TIMEOUT'].includes(code))))return 'FAILED';
 return entries.every(([code,n])=>n===0||/^2[0-9]{2}$/.test(code)||code==='304')?'OK':'UNKNOWN';
}
// The existing Core/Korea cycle is the state writer; CNN only appends receipts.
// Unreadable/incomplete logs or no actual observation never imply recovery.
export function refreshCommunicationAlerts(base,{now=Date.now(),notify=launchLocalWarning,readLog=readProviderEndpointEvents}={}){
 const state=loadState(base,now),log=readLog(base);
 const observations=[];
 const latestCleanBatchByHost=new Map();
 if(log.status==='OBSERVED')for(const line of log.lines){
  let event;try{event=JSON.parse(line)}catch{continue;}
  const coreCycleId=coreCycleIdFromEnv({ZGMINI_CORE_CYCLE_ID:event?.coreCycleId});
  for(const [host,routes] of Object.entries(safeCommunicationPaths(event?.communicationPaths))){
   let hasOk=false,hasFailed=false,batchMinAt=Infinity;
   for(const [id,row] of Object.entries(routes)){
    if(row.observedAt>now)continue;
    const outcome=classifyCommunication(row);
    if(outcome==='UNKNOWN')continue;
    observations.push({host,id,row,outcome,coreCycleId});
    if(row.observedAt<batchMinAt)batchMinAt=row.observedAt;
    if(outcome==='OK')hasOk=true;
    else if(outcome==='FAILED')hasFailed=true;
   }
   if(hasOk&&!hasFailed&&Number.isSafeInteger(batchMinAt)){
    const priorMin=latestCleanBatchByHost.get(host);
    if(priorMin===undefined||batchMinAt>priorMin)latestCleanBatchByHost.set(host,batchMinAt);
   }
  }
 }
 observations.sort((a,b)=>a.row.observedAt-b.row.observedAt||Number(a.outcome==='FAILED')-Number(b.outcome==='FAILED'));
 let changed=false;const newlyActive=new Set();
 for(const {host,id,row,outcome,coreCycleId} of observations){
  const key=host+':'+id,at=row.observedAt,previous=state.communicationSeen[key];
  if(previous&&(at<previous.at||at===previous.at&&(previous.outcome==='FAILED'||previous.outcome===outcome)))continue;
  state.communicationSeen[key]={at,outcome};
  if(outcome==='FAILED'){
   const detail=Object.entries(row.statuses).filter(([code,n])=>n>0&&(/^[45][0-9]{2}$/.test(code)||['NETWORK_ERROR','TIMEOUT'].includes(code))).map(([code])=>code).join(', ');
   const old=state.active[key];
   state.active[key]={label:host,since:old?.since??at,lastSeen:at,detail,coreCycleId};
   if(!old){state.events.push({key,at,status:'COMMUNICATION_FAILED'});newlyActive.add(key);changed=true;}
  }else if(state.active[key]){
   delete state.active[key];newlyActive.delete(key);
   state.events.push({key,at,status:'COMMUNICATION_RECOVERED'});changed=true;
  }
 }
 // A verified same-run optional-resource assessment can retire only the exact
 // GET+host+path fingerprints it proves. Raw HTTP 404 receipts remain untouched.
 // An older assessment, unverified assessment, or unrelated route cannot clear an alert.
 const optionalRoutes=Object.keys(state.active).length?readVerifiedOptionalRoutes(base,now):{};
 for(const [key,evidence] of Object.entries(optionalRoutes)){
  const active=state.active[key],previous=state.communicationSeen[key];
  // Only an active, exclusively HTTP 404 transport failure may be retired.
  // A later 500/403/TIMEOUT (or mixed failures) must remain actionable.
  if(!active||active.detail!=='404'||!active.coreCycleId||
     active.coreCycleId!==evidence.coreCycleId)continue;
  const lastSeen=Number.isSafeInteger(active.lastSeen)?active.lastSeen:previous?.at;
  if(!Number.isSafeInteger(lastSeen)||evidence.at<lastSeen||
     (previous&&previous.at>evidence.at))continue;
  delete state.active[key];
  newlyActive.delete(key);
  state.communicationSeen[key]={at:evidence.at,outcome:'OPTIONAL_UNAVAILABLE'};
  state.events.push({key,at:evidence.at,status:'OPTIONAL_UNAVAILABLE_VERIFIED',scope:evidence.scope});
  changed=true;
 }
 // Retire alerts for owner-retired / WAF-blocked retired providers (raw logs preserved).
 for(const key of Object.keys(state.active)){
  const host=key.split(':')[0].toLowerCase();
  if(!RETIRED_PROVIDER_HOSTS.has(host))continue;
  delete state.active[key];
  newlyActive.delete(key);
  state.communicationSeen[key]={at:now,outcome:'RETIRED_PROVIDER'};
  state.events.push({key,at:now,status:'COMMUNICATION_RETIRED_PROVIDER'});
  changed=true;
 }
 for(const mapName of ['functionalAlerts','functionalPending']){
  const map=state[mapName];
  if(!map||typeof map!=='object')continue;
  for(const [key,entry] of Object.entries(map)){
   const host=String(entry?.host??key.split('|')[0]??'').toLowerCase();
   if(!RETIRED_PROVIDER_HOSTS.has(host))continue;
   delete map[key];
   changed=true;
  }
 }
 // Self-healing: retire superseded 404-only alerts immediately once the same host
 // completes a strictly newer clean execution batch (>= 1 OK and 0 FAILED), OR after
 // 48h when the same host has proven healthy OK responses after the 404.
 // Never auto-retire 403/5xx/network errors.
 for(const [key,active] of Object.entries(state.active)){
  if(!active||active.detail!=='404')continue;
  const previous=state.communicationSeen[key];
  const lastSeen=Number.isSafeInteger(active.lastSeen)?active.lastSeen:previous?.at;
  if(!Number.isSafeInteger(lastSeen))continue;
  const host=key.split(':')[0];
  const cleanBatchMinAt=latestCleanBatchByHost.get(host);
  const cleanBatchAfter=Number.isSafeInteger(cleanBatchMinAt)&&cleanBatchMinAt>lastSeen;
  const stale48hHealthy=now-lastSeen>=STALE_404_AUTO_RETIRE_MS&&Object.entries(state.communicationSeen).some(([k,v])=>
   k.startsWith(host+':')&&v?.outcome==='OK'&&Number.isSafeInteger(v.at)&&v.at>lastSeen);
  if(!cleanBatchAfter&&!stale48hHealthy)continue;
  delete state.active[key];
  newlyActive.delete(key);
  state.communicationSeen[key]={at:cleanBatchAfter?cleanBatchMinAt:now,outcome:'STALE_404_RETIRED'};
  state.events.push({key,at:cleanBatchAfter?cleanBatchMinAt:now,status:cleanBatchAfter?'COMMUNICATION_404_CLEAN_BATCH_RETIRED':'COMMUNICATION_404_AUTO_RETIRED'});
  changed=true;
 }
 writeState(base,state);
 let delivery=null;
 // Raw request failures remain diagnostic records. Only the verified Writer
 // functional output below may produce a user-facing failure notification.
 return {active:Object.keys(state.active).length,changed,delivery,observed:log.status==='OBSERVED'};
}
// Legacy process/publication callers remain source-compatible but cannot create
// or clear transport alerts. Their existing operational receipts stay intact.
export function updateDataAlert(){return {status:'IGNORED_NON_TRANSPORT'};}
function updateRecoveryState(base,{key,failed,now}){
 if(!MARKET_COLLECTION_JOBS.includes(key))return;
 const state=loadState(base,now),old=state.recoveryActive[key],pending=state.pending[key];
 delete state.pending[key];
 if(failed)state.recoveryActive[key]={since:old?.since??pending?.since??now,lastSeen:now};
 else delete state.recoveryActive[key];
 if(failed&&!old)state.events.push({at:now,key,status:'RECOVERY_EXHAUSTED'});
 else if(!failed&&(old||pending))state.events.push({at:now,key,status:'RECOVERY_CLEARED'});
 writeState(base,state);
}
function healthyPublication(base,now){
 const report=read(path.join(base,'local-writer-last-run.json'),null),config=read(path.join(base,'config.json'),null),at=Date.parse(report?.at??'');
 return report?.status==='VERIFIED'&&report.market?.status==='VERIFIED'&&report.market?.readyDomains===12&&report.providerCalls===0&&
  typeof report.source==='string'&&report.source===config?.source&&Number.isFinite(at)&&now>=at&&now-at<COLLECTION_RECOVERY_POLICY.healthyPublicationAgeMs;
}
export function transientCollectionFailure(report){
 if(!MARKET_COLLECTION_JOBS.includes(report.job)||!['ERROR','FAILED','SOURCE_FAILED'].includes(report.status))return false;
 const statuses=Object.values(report.providers??{}).flatMap(x=>Object.entries(x.statuses??{})).filter(([,n])=>Number(n)>0);
 if(statuses.some(([s])=>s==='PROVIDER_QUOTA_GUARD'||/^[45]\d\d$/.test(s)&&!['500','502','503','504'].includes(s)))return false;
 const d=report.failureDiagnostic,source=report.sourceDiagnostic;
 const transport=['TimeoutError','AbortError'].includes(d?.name)||['ETIMEDOUT','ECONNRESET','ECONNREFUSED','ENOTFOUND','EAI_AGAIN','LOCAL_PROVIDER_NETWORK_ERROR','GROWTH_CENSUS_TRANSPORT_FAILED','GROWTH_CENSUS_HTTP_500','GROWTH_CENSUS_HTTP_502','GROWTH_CENSUS_HTTP_503','GROWTH_CENSUS_HTTP_504'].includes(d?.code);
 const retryHttp=status=>[500,502,503,504].includes(status);
 const fred=source?.provider==='FRED'&&source.failed?.length>0&&source.failed.every(x=>retryHttp(x.httpStatus)||x.httpStatus===null&&['TIMEOUT','ABORTED','ETIMEDOUT','ECONNRESET','ENOTFOUND','EAI_AGAIN','UND_ERR_CONNECT_TIMEOUT'].includes(x.networkCode));
 const bls=source?.provider==='BLS'&&retryHttp(source.httpStatus);
 const wiki=report.job==='earnings'&&source?.provider==='WIKIPEDIA'&&source.stage==='UNIVERSE_REQUEST'&&retryHttp(source.httpStatus)&&Number(report.providers?.['en.wikipedia.org']?.statuses?.[String(source.httpStatus)])>0;
 return (transport||fred||bls||wiki)&&statuses.some(([s])=>['NETWORK_ERROR','500','502','503','504'].includes(s));
}
function queueRecovery(base,report,now){
 const state=loadState(base,now);
 const key=report.job,previous=state.pending[key],failures=(previous?.failures??0)+1,since=previous?.since??now;
 if(state.recoveryActive[key]||!healthyPublication(base,now)||failures>=COLLECTION_RECOVERY_POLICY.maxFailures||now-since>=COLLECTION_RECOVERY_POLICY.maxAgeMs)return false;
 state.pending[key]={label:names[key],since,lastSeen:now,failures,nextAttemptAt:now+COLLECTION_RECOVERY_POLICY.intervalMs};
 state.events.push({at:now,key,status:'RECOVERY_PENDING',failures});writeState(base,state);return true;
}
export const RECOVERY_REVERIFY_INTERVAL_MS=150*60_000;
// Called by the existing core lane. No extra daemon, remote write or unbounded retry.
export function dueCollectionRecovery(base,now=Date.now(),notify=launchLocalWarning){
 const state=loadState(base,now);
 const list=Object.entries(state.pending??{}).filter(([key])=>MARKET_COLLECTION_JOBS.includes(key)).sort((a,b)=>a[1].nextAttemptAt-b[1].nextAttemptAt);
 for(const [key,item] of list){
  if(now-item.since>=COLLECTION_RECOVERY_POLICY.maxAgeMs||!healthyPublication(base,now)){updateRecoveryState(base,{key,failed:true,now});return dueCollectionRecovery(base,now,notify);}
  if(item.nextAttemptAt<=now){item.nextAttemptAt=now+COLLECTION_RECOVERY_POLICY.intervalMs;writeState(base,state);return key;}
 }
 const activeList=Object.entries(state.recoveryActive??{})
  .filter(([key,item])=>MARKET_COLLECTION_JOBS.includes(key)&&item&&typeof item==='object')
  .map(([key,item])=>({key,last:Number.isSafeInteger(item.lastSeen)?item.lastSeen:(Number.isSafeInteger(item.since)?item.since:0)}))
  .filter(x=>now-x.last>=RECOVERY_REVERIFY_INTERVAL_MS)
  .sort((a,b)=>a.last-b.last);
 if(activeList.length)return activeList[0].key;
 return null;
}
export const FUNCTIONAL_FAILURE_CONFIRM_COUNT=3;
export function notifyFunctionalProviderFailures(base,input,now=Date.now(),{notify=launchLocalWarning,minConsecutiveFailures=FUNCTIONAL_FAILURE_CONFIRM_COUNT}={}){
 if(input?.publicationEligible!==true||input?.inventoryComplete!==true||input?.historicalAudit===true||Date.parse(input?.observedAt??'')!==now)
  return {status:'FUNCTIONAL_EVIDENCE_UNVERIFIED'};
 let result;try{result=summarizeFunctionalProviders({...input,now});}catch{return {status:'FUNCTIONAL_EVIDENCE_UNVERIFIED'};}
 if(!result.inventoryComplete)return {status:'FUNCTIONAL_EVIDENCE_UNVERIFIED'};
 const threshold=Number.isInteger(minConsecutiveFailures)&&minConsecutiveFailures>=1?minConsecutiveFailures:FUNCTIONAL_FAILURE_CONFIRM_COUNT;
 const state=loadState(base,now),prior=state.functionalAlerts??{},next={...prior};
 const priorPending=state.functionalPending??{},nextPending={...priorPending},latest=new Map();
 for(const e of input.evidence){const k=e.host+'|'+e.method+'|'+e.role,p=latest.get(k);if(!p||e.observedAt>p.observedAt)latest.set(k,e);}
 const newKeys=[];
 for(const row of result.rows){
  if(row.lifecycle!=='ACTIVE')continue;
  for(const role of row.requiredRoles){
   const key=row.host+'|'+row.method+'|'+role,e=latest.get(key);
   if(!e||e.validThrough<now)continue;
   if(e.verdict==='FAILED'){
    const prev=nextPending[key];
    const entry=prev
     ?(e.observedAt>prev.lastObservedAt
       ?{...prev,count:(Number.isInteger(prev.count)&&prev.count>=1?prev.count:1)+1,lastObservedAt:e.observedAt,validThrough:e.validThrough}
       :{...prev,count:Number.isInteger(prev.count)&&prev.count>=1?prev.count:1,validThrough:Math.max(prev.validThrough??0,e.validThrough)})
     :{host:row.host,method:row.method,role,count:1,firstObservedAt:e.observedAt,lastObservedAt:e.observedAt,validThrough:e.validThrough};
    nextPending[key]=entry;
    if(entry.count>=threshold){
     next[key]={host:row.host,method:row.method,role,observedAt:e.observedAt,validThrough:e.validThrough,consecutiveFailures:entry.count,firstObservedAt:entry.firstObservedAt};
     if(!prior[key])newKeys.push(key);
    }
   }else if(e.verdict==='NORMAL'&&e.outputVerified===true){
    delete next[key];
    delete nextPending[key];
   }
  }
 }
 state.functionalAlerts=next;state.functionalPending=nextPending;state.functionalAlertObservedAt=now;writeState(base,state);
 const rows=Object.values(next).filter(x=>x.validThrough>=now);
 const pendingRows=Object.values(nextPending).filter(x=>x.validThrough>=now&&!next[x.host+'|'+x.method+'|'+x.role]);
 const text=[rows.length?'ZGMINI 확인된 기능 실패':'ZGMINI 확인된 기능 실패 없음',...rows.map(x=>`${x.host} | ${x.method} | ${x.role} | 관측 ${new Date(x.observedAt).toISOString()}`)];
 fs.writeFileSync(path.join(base,'data-alert-functional-status.txt'),'\ufeff'+text.join('\r\n')+'\r\n','utf8');
 if(!newKeys.length)return {status:rows.length?'FUNCTIONAL_FAILURE_RECORDED':pendingRows.length?'FUNCTIONAL_FAILURE_PENDING':'NO_CONFIRMED_FUNCTIONAL_FAILURE',active:rows.length,pending:pendingRows.length};
 let delivery;try{delivery=notify(base);}catch{delivery={status:'WINDOW_FAILED'};}
 if(!['WINDOW_STARTED','WINDOW_ALREADY_OPEN','TEST_ONLY'].includes(delivery?.status)){
  for(const key of newKeys)delete state.functionalAlerts[key];writeState(base,state);
 }
 save(path.join(base,'data-alert-delivery.json'),{...delivery,scope:'FUNCTIONAL_PROVIDER',at:now});
 return {status:delivery?.status??'WINDOW_FAILED',active:rows.length,pending:pendingRows.length};
}
// WScript uses a fixed, UTF-16 script, not interpolated shell commands or raw errors.
export function launchLocalWarning(base){
 if(process.platform!=='win32')return {status:'PLATFORM_UNSUPPORTED'};
 const now=Date.now(),state=read(path.join(base,'data-alert-state.json'),null);
 const active=Object.values(state?.functionalAlerts??{}).filter(x=>
  typeof x.host==='string'&&/^[a-z0-9.-]+$/.test(x.host)&&['API','HTTP'].includes(x.method)&&
  typeof x.role==='string'&&/^[a-z0-9._:-]+$/.test(x.role)&&Number.isSafeInteger(x.observedAt)&&x.observedAt<=now&&x.validThrough>=now);
 if(!active.length)return {status:'NO_CONFIRMED_FUNCTIONAL_FAILURE'};
 const pidFile=path.join(base,'data-alert-window.json');
 const prior=read(pidFile,null);
 if(prior?.pid){try{process.kill(prior.pid,0);return {status:'WINDOW_ALREADY_OPEN'};}catch(error){if(error.code!=='ESRCH')return {status:'WINDOW_STATE_UNKNOWN'};}}
 const file=path.join(base,'data-alert-window.vbs');
 const detail=path.join(base,'data-alert-functional-status.txt').replaceAll('"','""');
 const summary=active.map(x=>x.host+' / '+x.method+' / '+x.role).join(' ; ').slice(0,600);
 const script='MsgBox "ZGMINI 필수 기능의 실패가 확인되었습니다." & vbCrLf & "확인 시각: '+new Date(now).toISOString()+'" & vbCrLf & "'+summary+'" & vbCrLf & "현재 상태(복구 포함): '+detail+'", 48, "ZGMINI 기능 장애"\r\n';
 fs.writeFileSync(file,Buffer.concat([Buffer.from([255,254]),Buffer.from(script,'utf16le')]));
 const child=spawn(path.join(process.env.SystemRoot??'C:\\Windows','System32','wscript.exe'),['//nologo',file],{windowsHide:true,detached:true,stdio:'ignore'});
 child.on('error',()=>{try{save(path.join(base,'data-alert-delivery.json'),{status:'WINDOW_FAILED',at:Date.now()});}catch{}});
 if(!child.pid)return {status:'WINDOW_FAILED'};
 save(pidFile,{pid:child.pid,at:Date.now()});child.unref();
 return {status:'WINDOW_STARTED'};
}
export function alertCollectionReport(base,report,notify){
 const failed=['ERROR','FAILED','SOURCE_FAILED','CONFIGURATION_MISSING'].includes(report.status);
 const success=['COMPLETE','WAITING_PUBLICATION'].includes(report.status)||
  (report.job==='consumption'&&report.status==='PARTIAL'&&report.sourceStatus==='PARTIAL'&&
   report.reason==='R5_INPUT_INCOMPLETE'&&report.phase==='CALCULATE');
 const now=Number.isFinite(Date.parse(report.at))?Date.parse(report.at):Date.now();
 // Keep the pre-existing operational recovery policy, not its popup coupling.
 if(MARKET_COLLECTION_JOBS.includes(report.job)){
  const deferred=failed&&transientCollectionFailure(report)&&queueRecovery(base,report,now);
  if((failed||success)&&!deferred)updateRecoveryState(base,{key:report.job,failed,now});
 }
}
