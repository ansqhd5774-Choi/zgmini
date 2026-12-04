import fs from 'node:fs';
import path from 'node:path';
import {DatabaseSync} from 'node:sqlite';
const keys=['macroCredit','macro','rates','credit','supply','fundFlows','bisDsr','bisTc','earnings','consumption','inflation','employment','growth'];
const code=x=>typeof x==='string'&&/^[A-Za-z0-9_.:-]{1,120}$/.test(x)?x:null;
export function inspectConsumptionSchedule(base,cutoff){
 const db=new DatabaseSync(path.join(base,'storage','core.sqlite'),{readOnly:true});
 let active=false,jobs,stages;
 try{
  db.exec('BEGIN');active=true;
  jobs=db.prepare('SELECT job,finished_at,lease_until,status FROM market_collection_jobs_v1').all().filter(x=>keys.includes(x.job)||['pipeline','public-feeds','feed:market-data','feed:core-pce','feed:fear-greed'].includes(x.job)).map(x=>({job:x.job,finishedAt:x.finished_at,leaseUntil:x.lease_until,status:code(x.status)}));
  stages=db.prepare("SELECT batch_key,stored_at FROM market_input_batches_v1 WHERE batch_key LIKE 'consumption-r5-stage-%' ORDER BY stored_at DESC LIMIT 18").all().map(x=>({key:code(x.batch_key),storedAt:x.stored_at}));
 }finally{try{if(active)db.exec('ROLLBACK')}finally{db.close()}}
 const now=Date.now(),rows=keys.map(job=>jobs.find(x=>x.job===job)??{job,finishedAt:0,status:null,leaseUntil:0}).sort((a,b)=>Number(a.status!=='BACKLOG')-Number(b.status!=='BACKLOG')||a.finishedAt-b.finishedAt);
 const state=JSON.parse(fs.readFileSync(path.join(base,'data-alert-state.json'),'utf8').replace(/^\uFEFF/,''));
 const pending=Object.entries(state.pending??{}).filter(([key])=>keys.includes(key)).map(([key,v])=>({key,nextAttemptAt:Number.isFinite(v.nextAttemptAt)?v.nextAttemptAt:null,failures:Number.isFinite(v.failures)?v.failures:null}));
 const raw=fs.readFileSync(path.join(base,'collection-events.jsonl'),'utf8');
 const recent=raw.split(/\r?\n/).flatMap(l=>{try{const x=JSON.parse(l);return Date.parse(x.at)>=Date.parse(cutoff)?[{at:x.at,job:code(x.job),lane:code(x.lane),status:code(x.status),reason:code(x.reason),feeds:(x.feeds??[]).map(f=>({key:code(f.key),status:code(f.status)}))}]:[]}catch{return []}}).slice(-30);
 return {now,normalOrder:rows,consumptionPosition:rows.findIndex(x=>x.job==='consumption')+1,locks:jobs.filter(x=>!keys.includes(x.job)),stages,pending,consumptionAlertActive:!!state.active?.consumption,recent,checks:[1]};
}
