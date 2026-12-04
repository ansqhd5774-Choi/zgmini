// #5559: bounded, read-only correlation of existing operational event records.
// Full evidence remains in the protected research receipt; public checks are aggregate counts only.
import fs from 'node:fs';
import path from 'node:path';
const keys=['market-data','consumption','publication','korea','core-pce'];
const failed=new Set(['ERROR','FAILED','SOURCE_FAILED','CONFIGURATION_MISSING']);
const success=new Set(['COMPLETE','WAITING_PUBLICATION']);
const time=v=>typeof v==='number'?v:Date.parse(v);
const code=v=>typeof v==='string'&&/^[A-Z][A-Z0-9_]{0,100}$/.test(v)?v:null;
function read(base,name,limit,jsonl=false){
 try{const f=path.join(base,name),s=fs.statSync(f);if(!s.isFile()||s.size>limit)return {state:'SIZE_OR_TYPE_LIMIT',rows:[]};
 const raw=fs.readFileSync(f,'utf8');if(!jsonl)return {state:'READ',value:JSON.parse(raw)};
 const rows=[];let malformed=0;for(const line of raw.split(/\r?\n/)){if(!line.trim())continue;try{rows.push(JSON.parse(line));}catch{malformed++;}}
 return {state:malformed?'PARTIAL':'READ',rows,malformed};
 }catch(e){return {state:e.code==='ENOENT'?'MISSING':'UNREADABLE',rows:[]};}
}
export function inspectDataAlertEvidence(base){
 const state=read(base,'data-alert-state.json',2*1024*1024);
 const collection=read(base,'collection-events.jsonl',64*1024*1024,true);
 const publication=read(base,'publication-events.jsonl',64*1024*1024,true);
 const writer=read(base,'local-writer-last-run.json',2*1024*1024);
 const out={files:{state:state.state,collection:collection.state,publication:publication.state,writer:writer.state},alerts:{},checks:{}};
 for(const key of keys){
 const active=state.value?.active?.[key];const events=(state.value?.events??[]).filter(x=>x.key===key);
 const last=events.at(-1);const since=time(active?.since??events.filter(x=>x.status==='FAILED_BLOCKED').at(-1)?.at);
 const rows=(key==='publication'?publication.rows:collection.rows).flatMap(r=>{
 if(key==='publication')return [{at:r.at,status:r.status,reason:r.error,failures:r.failures,transportFailures:r.transportFailures}];
 if(r.job===key||(key==='korea'&&r.lane==='korea'))return [{at:r.at,status:r.status,reason:r.reason,sourceDiagnostic:r.sourceDiagnostic,failureDiagnostic:r.failureDiagnostic,providers:r.providers}];
 return (r.feeds??[]).filter(f=>f.key===key).map(f=>({at:r.at,status:f.status,reason:null,scope:'FEED_STATUS_ONLY'}));
 }).filter(r=>Number.isFinite(time(r.at))).sort((a,b)=>time(a.at)-time(b.at));
 const isFailure=r=>key==='publication'?r.status!=='VERIFIED':failed.has(r.status);
 const isSuccess=r=>key==='publication'?r.status==='VERIFIED':success.has(r.status);
 const failures=rows.filter(isFailure),recoveries=rows.filter(isSuccess);
 // Collection alert timestamps are the report time; publication alert is written
 // after its event. A nearby event is a candidate, not proof of causality.
 const exact=Number.isFinite(since)?failures.filter(r=>time(r.at)===since):[];
 const near=Number.isFinite(since)?failures.filter(r=>Math.abs(time(r.at)-since)<=60000):[];
 out.alerts[key]={active:!!active,lastEvent:last??null,since:Number.isFinite(since)?since:null,exactFirstFailure:exact,nearFirstFailureCandidates:near.slice(-10),latestFailure:failures.at(-1)??null,latestSuccess:recoveries.at(-1)??null};
 const prefix=key.replaceAll('-','_');
 out.checks[prefix+'_active']=active?[1]:[];
 out.checks[prefix+'_exact']=exact;
 out.checks[prefix+'_failure']=failures;
 out.checks[prefix+'_success']=recoveries;
 }
 out.writer={status:code(writer.value?.status),marketStatus:code(writer.value?.market?.status),readyDomains:writer.value?.market?.readyDomains??null,failures:writer.value?.failures??[]};
 out.checks.files_read=[state,collection,publication,writer].filter(x=>x.state==='READ');
 // Return only file state, alert/event evidence and aggregate check arrays.
 // Do not return the full source records through checks.
 out.checks.files_read=out.checks.files_read.map(()=>1);
 for(const k of Object.keys(out.checks))out.checks[k]=out.checks[k].map(()=>1);
 return out;
}

// Retained input smoke: validate shape without exposing protected analysis values.
export function reviewRetainedAlertEvidence(value){
 if(!value||typeof value!=='object'||!value.alerts||!value.files)throw Error('INVALID_RETAINED_ALERT_EVIDENCE');
 const alerts=keys.map(key=>{const a=value.alerts[key];if(!a||typeof a.active!=='boolean'||!Array.isArray(a.exactFirstFailure))throw Error('INVALID_ALERT_RECORD');return {key,...a};});
 return {status:'READY',alerts,files:value.files,writer:value.writer};
}

 // #5559 targeted follow-up: correlate retained failure times with existing safe provider records.
export function inspectRemainingAlertEvidence(base,retained){
 if(!retained?.alerts)throw Error('INVALID_RETAINED_ALERT_EVIDENCE');
 const providers=read(base,'provider-request-failures.jsonl',64*1024*1024,true);
 const collection=read(base,'collection-events.jsonl',64*1024*1024,true);
 const writer=read(base,'local-writer-last-run.json',8*1024*1024);
 const latest=read(base,'local-collection-last-run.json',8*1024*1024);
 const correlations={};
 for(const key of ['market-data','consumption','core-pce']){
  const a=retained.alerts[key]; if(!a)throw Error('MISSING_ALERT');
  const times=[...new Set([a.since,time(a.latestFailure?.at)].filter(Number.isFinite))];
  correlations[key]=times.map(at=>{
   const candidates=collection.rows.filter(r=>Math.abs(time(r.at)-at)<=60000&&(r.job===key||(r.feeds??[]).some(f=>f.key===key&&f.status==='FAILED')));
   const hosts=new Set(candidates.flatMap(r=>Object.keys(r.providers??{})));
   const requests=providers.rows.filter(r=>Math.abs(time(r.at)-at)<=180000&&hosts.has(r.host)).map(r=>({at:r.at,host:r.host,seriesId:r.seriesId??null,httpStatus:r.httpStatus??null,networkCode:r.networkCode??null,phase:r.phase}));
   return {at:new Date(at).toISOString(),scope:'TIME_AND_HOST_CANDIDATES_NOT_CAUSAL_PROOF',events:candidates.map(r=>({at:r.at,job:r.job,lane:r.lane,status:r.status,reason:r.reason,phase:r.phase,sourceStatus:r.sourceStatus,sourceDiagnostic:r.sourceDiagnostic,failureDiagnostic:r.failureDiagnostic,providers:r.providers,feeds:r.feeds})),requests:requests.slice(-100),requestCount:requests.length};
  });
 }
 const w=writer.value??{},l=latest.value??{};
 const summary=x=>x&&typeof x==='object'?Object.fromEntries(Object.entries(x).filter(([k,v])=>['status','reason','readyDomains','totalDomains','missingDomains','partialDomains','missingFactors','code','asOfDate'].includes(k)&&(v===null||typeof v==='string'||typeof v==='number'||Array.isArray(v)&&v.every(y=>typeof y==='string')))):null;
 return {status:'READY',files:{providers:providers.state,collection:collection.state,writer:writer.state,latest:latest.state},correlations,writer:{at:w.at,source:w.source,status:w.status,market:summary(w.market),failures:w.failures,diagnostics:Object.fromEntries(Object.entries(w).filter(([k])=>/^(inflation30|market|consumption|d05InputEvidence|collectionHealth)$/.test(k)).map(([k,v])=>[k,summary(v)]))},latest:{at:l.at,job:l.job,lane:l.lane,status:l.status,reason:l.reason,feeds:l.feeds?.map(f=>({key:f.key,status:f.status}))},checks:[1,1,1]};
}

 // Final bounded readback: distinguish saved accepted inputs from rejected attempts.
export async function inspectSavedAlertInputs(base){
 const {DatabaseSync}=await import('node:sqlite');
 const db=new DatabaseSync(path.join(base,'storage','core.sqlite'),{readOnly:true});
 const pointSummary=rows=>{const valid=Array.isArray(rows)?rows.filter(x=>typeof x?.date==='string'&&Number.isFinite(x.value)):[];return {count:valid.length,first:valid[0]?.date??null,last:valid.at(-1)?.date??null};};
 const decode=r=>r?{at:new Date(r.stored_at).toISOString(),body:JSON.parse(r.body)}:null;
 try{
  db.exec('BEGIN');
  const get=db.prepare("SELECT body,stored_at FROM public_feed_snapshots_v1 WHERE kind=? AND feed_key=? AND snapshot_key='current'");
  const input=decode(get.get('input','market-data')),output=decode(get.get('output','market-data'));
  const i=input?.body??{},o=output?.body??{};
  const market=decode(db.prepare("SELECT body,stored_at FROM market_public_snapshots_v1 WHERE snapshot_key='current'").get());
  const m=market?.body??{};
  const w=read(base,'local-writer-last-run.json',8*1024*1024).value??{};
  return {status:'READY',feed:{inputAt:input?.at??null,outputAt:output?.at??null,blsStatus:i.blsStatus??null,bls:(i.blsRows??[]).map(([id,rows])=>({id,...pointSummary(rows)})),fred:(i.fredResults??[]).map(x=>({id:x.id,name:x.name,status:x.status,...pointSummary(x.data)})),missingObservations:i.missingObservations??[],outputStatus:o.status??null,indicators:Object.entries(o.indicators??{}).map(([id,x])=>({id,date:x.currentDate,valid:Number.isFinite(x.currentValue),points:x.chart?.length??0})),summaryCount:o.summary?.length??0},lastAcceptedMarket:{at:market?.at??null,status:m.status,overallStatus:m.overall?.status,domains:(m.domains??[]).map(x=>({id:x.id,status:x.status,finite:Number.isFinite(x.score),missingFactors:x.missingFactors??[],asOfDate:x.asOfDate??null}))},writer:{at:w.at,source:w.source,status:w.status,failures:w.failures,inflation30:w.inflation30?{status:w.inflation30.status,missingFactors:w.inflation30.missingFactors,reasons:w.inflation30.reasons,selectedMethodology:w.inflation30.selectedMethodology,selectedAsOfDate:w.inflation30.selectedAsOfDate}:null},checks:[{id:'saved-feed'},{id:'last-accepted-market'}]};
 }finally{try{db.exec('ROLLBACK')}finally{db.close()}}
}
