// #2223 research only; no provider calls, DDL, writes, or publication.
import {DatabaseSync} from 'node:sqlite';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {calculateConsumptionR65} from '../../lib/market-score/consumption-r65.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');
const day=x=>new Date(x).toISOString().slice(0,10);
const decode=x=>JSON.parse(x.startsWith('gzip:')?gunzipSync(Buffer.from(x.slice(5),'base64'),{maxOutputLength:32000000}).toString('utf8'):x);
const finite=x=>typeof x==='number'&&Number.isFinite(x);
const factors=d=>(d?.indicators??[]).filter(x=>x.weight>0).map(({id,value,score,weight,status,observationDate,availableAt,referenceCount,comparisonMode})=>({id,value,score,weight,status,observationDate,availableAt,referenceCount,comparisonMode}));
const summarize=d=>d?{score:d.score,status:d.status,methodologyVersion:d.methodologyVersion,updatedAt:d.updatedAt,sourceStoredAt:d.sourceStoredAt,sourceVersion:d.sourceVersion,historyMode:d.historyMode,factors:factors(d),trend:d.trend,monthlyTrend:d.monthlyTrend}:null;
const evaluate=(body,asOfDate)=>{const d=calculateConsumptionR65(body,{asOfDate});return {...summarize(d),coverageWeight:d.coverageWeight,missingFactors:d.missingFactors,asOfDate};};
export function inspectConsumptionHistory(root,{start='2026-10-01',end}={}){
 if(!/^2026-10-01$/.test(start)||!/^2026-12-\d{2}$/.test(end??'')||day(Date.parse(end))!==end||end>day(Date.now()))throw Error('AUDIT_DATE');
 const db=new DatabaseSync(path.join(root,'storage','core.sqlite'),{readOnly:true});
 const batches=[],stages=[],snapshots=[],errors=[],history=[],latest={};
 try{
 db.exec('BEGIN');
 const meta=db.prepare("SELECT batch_key,stored_at FROM market_input_batches_v1 WHERE batch_key LIKE 'consumption-r5:%' OR batch_key LIKE 'consumption-r5-pending:%' OR batch_key LIKE 'consumption-r5-stage-%' ORDER BY stored_at,batch_key").all();
 const load=db.prepare('SELECT body FROM market_input_batches_v1 WHERE batch_key=?');
 const inputs=[];
 for(const row of meta){
 const storedDay=day(row.stored_at);
 if(storedDay>end)continue;
 const key=row.batch_key,kind=key.startsWith('consumption-r5-pending:')?'pending':key.startsWith('consumption-r5:')?'accepted':'stage';
 if(kind==='stage'&&storedDay<start)continue;
 try{
 const raw=load.get(key)?.body,body=decode(raw);
 if(kind==='stage'){const p=body.payload??[];stages.push({key,storedAt:row.stored_at,acquiredAt:body.acquiredAt,group:body.group,count:p.length,hashMatched:body.payloadSha256===sha(JSON.stringify(p)),latestObservation:p.reduce((a,v)=>{const d=v.observationDate??v.date??v.TimePeriod??'';return d>a?d:a;},'')});continue;}
 const {sourceVersion,...payload}=body;
 const versionMatched=sourceVersion==='CONSUMPTION_R5:'+sha(JSON.stringify(payload));
 const series=Object.fromEntries(Object.entries(body.series??{}).map(([id,rows])=>{const eligible=rows.filter(v=>finite(v.value)&&v.availableDate<=end).sort((a,b)=>a.observationDate.localeCompare(b.observationDate));return [id,{count:rows.length,finite:rows.filter(v=>finite(v.value)).length,latest:eligible.at(-1)??null,octDec:rows.filter(v=>v.observationDate>=start&&v.observationDate<=end)}];}));
 const evaluation=evaluate(body,storedDay);
 const record={key,kind,storedAt:row.stored_at,sourceVersion,versionMatched,collectionEvidence:body.collectionEvidence,series,evaluation};
 if(storedDay>=start)batches.push(record);
 inputs.push({kind,storedAt:row.stored_at,key,body,versionMatched});
 latest[kind]={record,body};
 }catch(e){errors.push({key,code:e?.code??'INPUT_AUDIT_FAILED'});}
 }
 for(const row of db.prepare("SELECT snapshot_key,body,stored_at FROM market_public_snapshots_v1 WHERE snapshot_key='current' OR (snapshot_key>=? AND snapshot_key<=?) ORDER BY snapshot_key").iterate(start,end)){
 try{const body=JSON.parse(row.body);const d=body.domains?.find(x=>x.id==='consumption');snapshots.push({key:row.snapshot_key,storedAt:row.stored_at,asOfDate:body.asOfDate,domain:summarize(d)});}catch(e){errors.push({key:row.snapshot_key,code:e?.code??'SNAPSHOT_AUDIT_FAILED'});}
 }
 for(let t=Date.parse(start);t<=Date.parse(end);t+=86400000){
 const date=day(t),cutoff=t+86400000-1;
 const selected=inputs.filter(x=>x.kind==='accepted'&&x.versionMatched&&x.storedAt<=cutoff).at(-1);
 let savedEvaluation=null,currentVintage=null;
 try{if(selected)savedEvaluation={key:selected.key,storedAt:selected.storedAt,...evaluate(selected.body,date)};}catch(e){errors.push({date,code:e?.code??'SAVED_REPLAY_FAILED'});}
 try{if(latest.accepted?.record.versionMatched)currentVintage=evaluate(latest.accepted.body,date);}catch(e){errors.push({date,code:e?.code??'VINTAGE_REPLAY_FAILED'});}
 history.push({date,savedEvaluation,currentVintage});
 }
 const job=db.prepare("SELECT finished_at,status,lease_until FROM market_collection_jobs_v1 WHERE job='consumption'").get()??null;
 return {status:'AUDIT_COMPLETE',start,end,historyPolicy:'RESEARCH_ONLY_NOT_PIT; saved daily batch rows can be overwritten; current-vintage uses revised observations',batches,stages,latest:Object.fromEntries(Object.entries(latest).map(([k,v])=>[k,v.record])),snapshots,history,job,errors,checks:[1],operationalWrites:0,providerCalls:0};
 }finally{db.close();}
}

 // Candidate verification only; use existing approved input, no replay of #6751.
export async function verifyConsumptionBackcastCandidate(root,{asOf}={}){
 const {calculateConsumptionBackcast}=await import('../../lib/market-score/consumption-r65-backcast.mjs');
 const {projectConsumptionR5Public}=await import('../../worker/consumption-r5-reader.mjs');
 const {verifiedConsumptionBackcast}=await import('../../lib/economic-consumption-stored-display-r4.mjs');
 const {consumptionReadyDisplayWindow}=await import('../../lib/consumption-accepted-display-window.mjs');
 const {attachConsumptionDailyHistory}=await import('../../worker/consumption-daily-history.mjs');
 if(day(Date.parse(asOf))!==asOf||asOf>day(Date.now()))throw Error('AUDIT_DATE');
 const db=new DatabaseSync(path.join(root,'storage','core.sqlite'),{readOnly:true});
 try{
  db.exec('BEGIN');
  const row=db.prepare("SELECT body,stored_at FROM market_input_batches_v1 WHERE batch_key LIKE 'consumption-r5:%' AND stored_at<=? ORDER BY stored_at DESC LIMIT 1").get(Date.parse(asOf+'T23:59:59.999Z'));
  if(!row)throw Error('ACCEPTED_MISSING');
  const input=decode(row.body),{sourceVersion,...payload}=input;
  const hashMatched=sourceVersion==='CONSUMPTION_R5:'+sha(JSON.stringify(payload));
  const current=calculateConsumptionR65(input,{asOfDate:asOf});
  if(!hashMatched||current.status!=='READY')throw Error('ACCEPTED_INVALID');
  const t=performance.now();
  const b=calculateConsumptionBackcast(input,{asOf,sourceStoredAt:row.stored_at,currentScore:current.score});
  const elapsedMs=performance.now()-t;
  if(!b)throw Error('BACKCAST_UNAVAILABLE');
  const domain={...projectConsumptionR5Public(current,input),id:'consumption',freshness:'STORED_MONTHLY_R65',consumptionBackcast:b};
  const history=db.prepare("SELECT snapshot_key,body,stored_at FROM market_public_snapshots_v1 WHERE snapshot_key!='current' AND snapshot_key>=? AND snapshot_key<=? ORDER BY snapshot_key").all(b.points[0].date,asOf).map(x=>({date:x.snapshot_key,storedAt:x.stored_at,body:JSON.parse(x.body)}));
  attachConsumptionDailyHistory(domain,history,asOf,b.points[0].date);
  const actual=JSON.stringify(domain.trend);
  const view=consumptionReadyDisplayWindow(domain,asOf,asOf);
  let mismatches=0;const t2=performance.now();
  for(const p of b.points){
   const direct=calculateConsumptionR65(input,{asOfDate:p.date});
   const expected=direct.status==='READY'&&direct.coverageWeight===100?direct.score:null;
   if(expected!==p.value)mismatches++;
  }
  const actualPriority=domain.trend.every(p=>view?.points.some(v=>v.date===p.date&&v.score===p.value));
  const valid=!!verifiedConsumptionBackcast(domain,asOf);
  const ready=b.points.filter(p=>p.status==='READY');
  const ok=valid&&mismatches===0&&actualPriority&&view?.reconstructed===true&&view.latestPoint.score===current.score&&actual===JSON.stringify(domain.trend);
  return {status:ok?'VERIFIED':'MISMATCH',asOf,hashMatched,elapsedMs,directReplayMs:performance.now()-t2,score:current.score,valid,actualPriority,mismatches,ready:ready.length,missing:b.points.length-ready.length,total:b.points.length,firstReady:ready[0]?.date??null,lastReady:ready.at(-1)?.date??null,uniqueScores:new Set(ready.map(p=>p.value)).size,actualDays:domain.trend.length,displayDays:view?.points.length,periods:view?.periods,checks:ok?[1]:[],operationalWrites:0,providerCalls:0};
 }finally{db.close();}
}
