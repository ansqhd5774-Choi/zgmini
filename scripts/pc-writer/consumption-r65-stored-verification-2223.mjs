// #2223: bounded read-only operational evidence; no recalculation, writes or network.
import fs from 'node:fs';
import path from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import {verifiedConsumptionBackcast,verifiedEconomicConsumptionScore} from '../../lib/economic-consumption-stored-display-r4.mjs';
import {consumptionReadyDisplayWindow} from '../../lib/consumption-accepted-display-window.mjs';
const sha=s=>createHash('sha256').update(s).digest('hex');
const token=v=>typeof v==='string'&&/^[A-Za-z0-9_.:-]{1,120}$/.test(v)?v:null;
const projection=(x,keys)=>Object.fromEntries(keys.map(k=>[k,token(x?.[k])??(Number.isSafeInteger(x?.[k])?x[k]:null)]));
export function inspectStoredConsumptionPublication(root){
 const reportPath=path.join(root,'local-collection-last-run.json');
 const stat=fs.statSync(reportPath);
 if(!stat.isFile()||stat.size>131072)throw Error('REPORT_SIZE');
 const raw=fs.readFileSync(reportPath,'utf8'),report=JSON.parse(raw);
 const collection={...projection(report,['at','lane','status','job','phase','reason','sourceStatus','coreCycleId']),failureDiagnostic:projection(report.failureDiagnostic,['code','reason','phase','stage','provider','status','httpStatus','failureCode','operation']),sourceDiagnostic:projection(report.sourceDiagnostic,['code','provider','stage','status','httpStatus','reason','failureCode']),reportSha256:sha(raw)};
 const db=new DatabaseSync(path.join(root,'storage','core.sqlite'),{readOnly:true});
 try{
  db.exec('BEGIN');
  const summarize=row=>{
   if(!row)return null;
   const body=JSON.parse(row.body),asOf=body.asOfDate,d=body.domains?.find(x=>x.id==='consumption');
   if(!d)return {storedAt:row.stored_at,asOf,domainMissing:true};
   const b=verifiedConsumptionBackcast(d,asOf),v=consumptionReadyDisplayWindow(d,asOf,asOf);
   const q=b?.points.filter(p=>p.status==='READY')??[];
   const october=(v?.points??[]).filter(p=>p.date>='2026-10-01'&&Number.isFinite(p.score));
   return {storedAt:row.stored_at,asOf,bodySha256:sha(row.body),score:d.score,status:d.status,methodology:d.methodologyVersion,historyMode:d.historyMode,sourceStoredAt:d.sourceStoredAt,verifiedScore:verifiedEconomicConsumptionScore(d,asOf),backcastPresent:!!d.consumptionBackcast,backcastVerified:!!b,backcastSha256:b?sha(JSON.stringify(b)):null,readyDays:q.length,totalDays:b?.points.length??0,firstReady:q[0]?.date??null,lastReady:q.at(-1)?.date??null,uniqueScores:new Set(q.map(p=>p.value)).size,actualDays:d.trend?.length??0,displayDays:v?.points.length??0,reconstructed:v?.reconstructed===true,periods:v?.periods??null,actualPeriods:v?.actualPeriods??null,octDecUniqueScores:new Set(october.map(p=>p.score)).size,octDecChanges:october.filter((p,i)=>i===0||p.score!==october[i-1].score)};
  };
  const current=summarize(db.prepare("SELECT body,stored_at FROM market_public_snapshots_v1 WHERE snapshot_key='current'").get());
  const daily=summarize(db.prepare("SELECT body,stored_at FROM market_public_snapshots_v1 WHERE snapshot_key=?").get(current?.asOf??''));
  const job=db.prepare("SELECT finished_at,status,lease_until FROM market_collection_jobs_v1 WHERE job='consumption'").get()??null;
  return {collection,current,daily,job,reportStable:sha(fs.readFileSync(reportPath,'utf8'))===collection.reportSha256,checks:[1],operationalWrites:0,providerCalls:0,d1Writes:0};
 }finally{db.close();}
}
