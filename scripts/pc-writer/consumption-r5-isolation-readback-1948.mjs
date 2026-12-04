import fs from 'node:fs';
import path from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {calculateConsumptionR5} from '../../lib/market-score/consumption-r5.mjs';
const groups=['release','pce','income','employmentRatio','privateEmployment','weeklyEarnings','cpi','consumerDebtService','consumerDelinquency'];
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const iso=n=>Number.isFinite(n)?new Date(n).toISOString():null;
const code=x=>typeof x==='string'&&/^[A-Za-z0-9_.:-]{1,120}$/.test(x)?x:null;
const json=(base,name)=>{try{return JSON.parse(fs.readFileSync(path.join(base,name),'utf8').replace(/^\uFEFF/,''))}catch{return null}};
const decode=s=>JSON.parse(s.startsWith('gzip:')?gunzipSync(Buffer.from(s.slice(5),'base64'),{maxOutputLength:32000000}).toString('utf8'):s);
export function inspectR5Isolation(base,asOfDate,installedSha,cutoff){
 const db=new DatabaseSync(path.join(base,'storage','core.sqlite'),{readOnly:true});
 let active=false,stages,batches,localScore;
 try{
  db.exec('BEGIN');active=true;
  const read=key=>db.prepare('SELECT body,stored_at FROM market_input_batches_v1 WHERE batch_key LIKE ? ORDER BY stored_at DESC LIMIT 1').get(key+':%');
  stages=groups.map(id=>{
   const row=read('consumption-r5-stage-'+id);if(!row)return {id,present:false};
   try{const b=decode(row.body);return {id,present:true,storedAt:iso(row.stored_at),acquiredAt:iso(b.acquiredAt),integrity:b.version==='CONSUMPTION_R5_STAGE_V1'&&b.group===id&&b.acquiredAt===row.stored_at&&Array.isArray(b.payload)&&b.payload.length>0&&hash(b.payload)===b.payloadSha256,rows:b.payload?.length??null}}catch{return {id,present:true,integrity:false}}
  });
  batches=['consumption-r5','consumption-r5-pending'].map(key=>{
   const row=read(key);if(!row)return {key,present:false};
   try{const b=decode(row.body),c=calculateConsumptionR5(b,{asOfDate});const {sourceVersion,...payload}=b;
    return {key,present:true,storedAt:iso(row.stored_at),integrity:sourceVersion==='CONSUMPTION_R5:'+hash(payload),collectionEvidence:b.collectionEvidence?{version:code(b.collectionEvidence.version),acquiredAt:Object.fromEntries(groups.map(id=>[id,iso(b.collectionEvidence.acquiredAt?.[id])]))}:null,status:code(c.status),observationDate:c.updatedAt??null,missingFactors:(c.missingFactors??[]).map(code).filter(Boolean)};
   }catch{return {key,present:true,storedAt:iso(row.stored_at),status:'CALCULATION_OR_DECODE_FAILED'}}
  });
  const row=db.prepare("SELECT body,stored_at FROM market_public_snapshots_v1 WHERE snapshot_key='current'").get();
  if(row){const b=JSON.parse(row.body);localScore={storedAt:iso(row.stored_at),consumption:code(b.domains?.find(x=>x.id==='consumption')?.status),overall:code(b.overall?.status)}}
 }finally{try{if(active)db.exec('ROLLBACK')}finally{db.close()}}
 const w=json(base,'local-writer-last-run.json'),ledger=json(base,'local-market-ledger.json');
 let events=[];
 try{const file=path.join(base,'collection-events.jsonl');if(fs.statSync(file).size<=64*1024*1024)events=fs.readFileSync(file,'utf8').split(/\r?\n/).flatMap(line=>{try{const e=JSON.parse(line);return e.job==='consumption'&&Date.parse(e.at)>=Date.parse(cutoff)?[{at:e.at,status:code(e.status),reason:code(e.reason)}]:[]}catch{return []}}).slice(-12)}catch{}
 return {asOfDate,stages,batches,localScore:localScore??null,events,writer:{at:w?.at??null,source:code(w?.source),installedSourceMatches:w?.source===installedSha,status:code(w?.status),market:code(w?.market?.status),issues:(w?.marketValidation?.issues??[]).map(x=>({id:code(x.id),reason:code(x.reason)}))},publication:{status:code(ledger?.status),storedAt:iso(ledger?.storedAt)},checks:[1]};
}
