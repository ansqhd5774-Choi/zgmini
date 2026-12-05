import fs from 'node:fs';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {save} from './d1.mjs';
import {readProviderEndpointEvents,safeCommunicationPaths,effectiveCommunicationCounts,logicalCommunicationReceipts} from './provider-endpoint-fingerprint.mjs';
import {MARKET_COLLECTION_JOBS} from '../../worker/market-collection-jobs.mjs';

const names={macro:'거시경제',macroCredit:'거시 신용',credit:'채권·신용',rates:'금리',supply:'공급',fundFlows:'자금흐름',bisDsr:'부채상환',bisTc:'부채 규모',earnings:'기업실적',consumption:'소비',breadth:'시장 폭',inflation:'물가',employment:'고용',growth:'경기',korea:'한국 시장','fear-greed':'미국 공포·탐욕','market-data':'경제 지표','core-pce':'근원 PCE',publication:'시장 점수 게시',collection:'자료 수집'};
const read=(file,fallback)=>{try{return JSON.parse(fs.readFileSync(file,'utf8'));}catch{return fallback;}};
export const COLLECTION_RECOVERY_POLICY=Object.freeze({intervalMs:5*60000,maxFailures:3,maxAgeMs:15*60000,healthyPublicationAgeMs:10*60000});
function loadState(base,now=Date.now()){
 let state;
 try{state=JSON.parse(fs.readFileSync(path.join(base,'data-alert-state.json'),'utf8').replace(/^\ufeff/,''));}
 catch(error){
  if(error?.code!=='ENOENT')throw Error('COMMUNICATION_STATE_READ_FAILED');
  // A missing established state is not a fresh installation.
  for(const name of ['data-alert-status.txt','data-alert-delivery.json']){
   try{fs.lstatSync(path.join(base,name));throw Error('COMMUNICATION_STATE_MISSING');}catch(e){if(e?.code!=='ENOENT')throw e;}
  }
  state={version:2,active:{},pending:{},events:[]};
 }
 const plain=v=>v&&typeof v==='object'&&!Array.isArray(v);
 if(!plain(state)||!plain(state.active)||state.pending!==undefined&&!plain(state.pending)||state.events!==undefined&&!Array.isArray(state.events)||
  state.communicationVersion===1&&(!plain(state.communicationSeen)||state.recoveryActive!==undefined&&!plain(state.recoveryActive)))throw Error('COMMUNICATION_STATE_INVALID');
 state.pending??={};state.events??=[];
 if(state.communicationVersion!==1){
  // Retire old job-level warning scope without pretending it recovered.
  state.legacyActive=state.active??{};
  state.recoveryActive=Object.fromEntries(Object.entries(state.legacyActive).filter(([key])=>MARKET_COLLECTION_JOBS.includes(key)));
  state.active={};state.communicationSeen={};state.communicationVersion=1;
  if(Object.keys(state.legacyActive).length)state.events.push({at:now,status:'LEGACY_SCOPE_RETIRED'});
 }
 state.recoveryActive??={};state.communicationSeen??={};state.active??={};
 if(state.requestCommunication!==undefined&&!plain(state.requestCommunication))throw Error('COMMUNICATION_REQUEST_STATE_INVALID');
 state.requestCommunication??={};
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
 const effective=Object.entries(effectiveCommunicationCounts(row).statuses);
 if(effective.some(([code,n])=>n>0&&(/^[45][0-9]{2}$/.test(code)||['NETWORK_ERROR','TIMEOUT'].includes(code))))return 'FAILED';
 return row.retryEvidenceIncomplete!==true&&effective.every(([code,n])=>n===0||/^2[0-9]{2}$/.test(code)||code==='304')?'OK':'UNKNOWN';
}
// Preserve endpoint projection keys for existing web consumers. Logical
// receipts only clear the exact same logical request. Legacy unscoped failures
// remain separately unresolved; a new unrelated success cannot invent recovery.
function applyLogicalObservation(state,key,row,host){
 const proof=logicalCommunicationReceipts(row),previous=state.communicationSeen[key],prior=state.requestCommunication[key];
 if(!proof&&!prior)return null;
 const at=row.observedAt;
 if(!prior&&previous&&at<=previous.at)return {skip:true};
 const scope=prior??{startedAt:at,watermark:0,seen:{},legacy:state.active[key]?{...state.active[key]}:null};
 if(!Number.isSafeInteger(scope.startedAt)||scope.startedAt<1||!Number.isSafeInteger(scope.watermark)||scope.watermark<0||at<scope.startedAt)return {skip:true};
 if(!scope.seen||typeof scope.seen!=='object'||Array.isArray(scope.seen)||Object.keys(scope.seen).length>128||
  Object.entries(scope.seen).some(([id,v])=>!/^[a-f0-9]{32}$/.test(id)||!v||!Number.isSafeInteger(v.at)||v.at<1||!['OK','FAILED'].includes(v.outcome)||v.outcome==='FAILED'&&(!Number.isSafeInteger(v.since)||v.since<1||v.since>v.at)))return {skip:true};
 const sorted=(proof?.requests??[]).slice().sort((a,b)=>a.at-b.at||Number(a.verdict==='FAILED')-Number(b.verdict==='FAILED'));
 let uncertain=row.retryEvidenceIncomplete===true||row.logicalRequests!==undefined&&!proof,updated=false,recoveryAt=0;
 for(const x of sorted){
  const old=scope.seen[x.id];
  if(x.verdict==='UNKNOWN'){uncertain=true;continue;}
  if(old&&(x.at<old.at||x.at===old.at&&(old.outcome==='FAILED'||old.outcome===x.verdict)))continue;
  if(!old&&Object.keys(scope.seen).length>=128){uncertain=true;if(x.verdict==='FAILED')scope.legacy={label:host,since:scope.legacy?.since??x.at,lastSeen:x.at,detail:x.detail};continue;}
  scope.seen[x.id]={at:x.at,outcome:x.verdict,...(x.verdict==='FAILED'?{since:old?.since??x.at,detail:x.detail}:{})};updated=true;if(x.verdict==='OK')recoveryAt=Math.max(recoveryAt,x.at);
 }
 const residual=proof?proof.residual:row;
 const residualOutcome=residual.requests?classifyCommunication(residual):null;
 if(residualOutcome==='FAILED'&&at>scope.watermark){
  const detail=Object.entries(effectiveCommunicationCounts(residual).statuses).filter(([code,n])=>n>0&&(/^[45][0-9]{2}$/.test(code)||['NETWORK_ERROR','TIMEOUT'].includes(code))).map(([code])=>code).join(', ');
  scope.legacy={label:host,since:scope.legacy?.since??at,lastSeen:at,detail};updated=true;
 }else if(residualOutcome==='UNKNOWN')uncertain=true;
 if(residualOutcome==='OK'&&at>scope.watermark){updated=true;recoveryAt=Math.max(recoveryAt,at);}
 scope.watermark=Math.max(scope.watermark,at);
 state.requestCommunication[key]=scope;
 if(!updated)return {skip:true};
 const failed=Object.values(scope.seen).filter(v=>v.outcome==='FAILED');
 if(scope.legacy||failed.length){
  const faults=[...failed,...(scope.legacy?[scope.legacy]:[])];
  return {outcome:'FAILED',at:Math.max(...faults.map(v=>v.lastSeen??v.at)),since:Math.min(...faults.map(v=>v.since)),detail:[...new Set(faults.flatMap(v=>String(v.detail??'TIMEOUT').split(', ')))].sort().join(', '),logical:true};
 }
 if(uncertain||!sorted.some(x=>x.verdict==='OK')&&residualOutcome!=='OK')return {skip:true};
 return {outcome:'OK',at:recoveryAt,logical:true};
}
// The existing Core/Korea cycle is the state writer; CNN only appends receipts.
// Unreadable/incomplete logs or no actual observation never imply recovery.
export function refreshCommunicationAlerts(base,{now=Date.now(),notify=launchLocalWarning,readLog=readProviderEndpointEvents}={}){
 const state=loadState(base,now),log=readLog(base);
 const observations=[];
 if(log.status==='OBSERVED')for(const line of log.lines){
  let event;try{event=JSON.parse(line)}catch{continue;}
  for(const [host,routes] of Object.entries(safeCommunicationPaths(event?.communicationPaths))){
   for(const [id,row] of Object.entries(routes)){
    if(row.observedAt>now)continue;
    const outcome=classifyCommunication(row);
    if(outcome!=='UNKNOWN'||row.logicalRequests!==undefined)observations.push({host,id,row,outcome});
   }
  }
 }
 observations.sort((a,b)=>a.row.observedAt-b.row.observedAt||Number(a.outcome==='FAILED')-Number(b.outcome==='FAILED'));
 let changed=false;const newlyActive=new Set();
 for(const {host,id,row,outcome:rawOutcome} of observations){
  const key=host+':'+id,previous=state.communicationSeen[key];
  const logical=applyLogicalObservation(state,key,row,host);
  if(logical?.skip)continue;
  const outcome=logical?.outcome??rawOutcome,at=logical?.at??row.observedAt;
  if(outcome==='UNKNOWN')continue;
  if(!logical&&previous&&(at<previous.at||at===previous.at&&(previous.outcome==='FAILED'||previous.outcome===outcome)))continue;
  state.communicationSeen[key]={at,outcome};
  if(outcome==='FAILED'){
   const detail=Object.entries(effectiveCommunicationCounts(row).statuses).filter(([code,n])=>n>0&&(/^[45][0-9]{2}$/.test(code)||['NETWORK_ERROR','TIMEOUT'].includes(code))).map(([code])=>code).join(', ');
   const old=state.active[key];
   state.active[key]={label:host,since:logical?.since??old?.since??at,lastSeen:at,detail:logical?.detail??detail};
   if(!old){state.events.push({key,at,status:'COMMUNICATION_FAILED'});newlyActive.add(key);changed=true;}
  }else if(state.active[key]){
   delete state.active[key];newlyActive.delete(key);
   state.events.push({key,at,status:'COMMUNICATION_RECOVERED'});changed=true;
  }
 }
 writeState(base,state);
 let delivery=null;
 if(newlyActive.size){try{delivery=notify(base);}catch{delivery={status:'WINDOW_FAILED'};}save(path.join(base,'data-alert-delivery.json'),{...delivery,at:now});}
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
// Called by the existing core lane. No extra daemon, remote write or unbounded retry.
export function dueCollectionRecovery(base,now=Date.now(),notify=launchLocalWarning){
 const state=loadState(base,now);
 const list=Object.entries(state.pending??{}).filter(([key])=>MARKET_COLLECTION_JOBS.includes(key)).sort((a,b)=>a[1].nextAttemptAt-b[1].nextAttemptAt);
 for(const [key,item] of list){
  if(now-item.since>=COLLECTION_RECOVERY_POLICY.maxAgeMs||!healthyPublication(base,now)){updateRecoveryState(base,{key,failed:true,now});return dueCollectionRecovery(base,now,notify);}
  if(item.nextAttemptAt<=now){item.nextAttemptAt=now+COLLECTION_RECOVERY_POLICY.intervalMs;writeState(base,state);return key;}
 }
 return null;
}
// An event-launched view owns its mutex and reads the existing atomic state.
// No PID-based process termination, polling collector, or execution-policy bypass.
export function warningWindowLaunchSpec(base,{systemRoot=process.env.SystemRoot??'C:\\Windows'}={}){
 const root=path.resolve(base);
 const key=createHash('sha256').update(root.toLowerCase()).digest('hex');
 return {executable:path.join(systemRoot,'System32','WindowsPowerShell','v1.0','powershell.exe'),
  args:['-NoLogo','-NoProfile','-NonInteractive','-STA','-File',fileURLToPath(new URL('./local-data-alert-window.ps1',import.meta.url)),'-StatePath',path.join(root,'data-alert-state.json'),'-WindowKey',key]};
}
export function launchLocalWarning(base){
 if(process.platform!=='win32')return {status:'PLATFORM_UNSUPPORTED'};
 const spec=warningWindowLaunchSpec(base);
 // The script is part of the approved installed source, never generated in
 // the data directory. Do not change Windows execution policy if it fails.
 if(!fs.existsSync(spec.executable)||!fs.existsSync(spec.args[5]))return {status:'WINDOW_UNAVAILABLE'};
 const child=spawn(spec.executable,spec.args,{windowsHide:true,detached:true,stdio:'ignore'});
 child.on('error',()=>{try{save(path.join(base,'data-alert-delivery.json'),{status:'WINDOW_FAILED',at:Date.now()});}catch{}});
 if(!child.pid)return {status:'WINDOW_FAILED'};
 save(path.join(base,'data-alert-window.json'),{pid:child.pid,at:Date.now(),mode:'LIVE_STATE_VIEW'});
 child.unref();
 // Spawn is not proof of a rendered window; the operating-system test verifies delivery.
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
