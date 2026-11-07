// #1883: separate IONQ history key and ledger; reuse the existing Writer cycle.
import fs from 'node:fs';
import path from 'node:path';
import {read,save} from './d1.mjs';
import {readIonqFinancialHistory} from '../../lib/ionq-financial-history-source.mjs';
import {IONQ_HISTORY_KEY,projectIonqHistory,parseIonqHistory} from '../../lib/ionq-financial-history-public.mjs';
const SELECT='SELECT body,stored_at FROM market_public_snapshots_v1 WHERE snapshot_key=?';
const INSERT='INSERT INTO market_public_snapshots_v1(snapshot_key,body,stored_at) VALUES(?,?,?) ON CONFLICT(snapshot_key) DO NOTHING';
const UPDATE='UPDATE market_public_snapshots_v1 SET body=?,stored_at=? WHERE snapshot_key=? AND body=? AND stored_at=?';
const result=(status,d1Writes=0)=>({status,d1Writes,providerCalls:0});
function fingerprint(file){
 const s=fs.lstatSync(file);
 if(!s.isFile()||s.isSymbolicLink())throw Error('IONQ_HISTORY_ARCHIVE_UNSAFE');
 return JSON.stringify([s.size,s.mtimeMs,s.ctimeMs,s.ino,s.dev]);
}
const groups=['quarterly','annual','cumulative','points'];
const slots=body=>new Map(body.series.flatMap(s=>groups.flatMap(k=>s[k].map(p=>[JSON.stringify([s.id,k,p.start,p.end]),p]))));
function preservesHistory(next,prior){
 // A source archive must not remove already published valid overlapping observations.
 // Rolling out the oldest year is permitted only with a new reporting-period anchor.
 const current=slots(next),firstYear=String(Number(next.asOf.slice(0,4))-3);
 for(const [key,p] of slots(prior)){
  if(p.value===null)continue;
  const q=current.get(key);
  if(!q){
   const [id,k]=JSON.parse(key);
   if(p.end.slice(0,4)<firstYear||['quarterly','cumulative'].includes(k)&&p.end.slice(0,4)===firstYear)continue;
   if(!id)return false;
   return false;
  }
  if(q.value===null)return false;
  // A changed value requires a strictly later filing, not a later clock.
  if(q.value!==p.value){
   const last=xs=>xs.map(s=>s.filed).sort().at(-1);
   if(last(q.sources)<=last(p.sources))return false;
  }
 }
 return true;
}
export async function publishStoredIonqHistory({pcHome,remote,coreDb,now=Date.now(),prepare=readIonqFinancialHistory}={}){
 if(!path.isAbsolute(pcHome??'')||!remote?.query||!remote?.request||!coreDb||!Number.isSafeInteger(now)||now<1)throw Error('IONQ_HISTORY_ARGUMENTS_INVALID');
 const asOf=new Date(now).toISOString().slice(0,10);
 const ledger=path.join(pcHome,'ionq-financial-history-publication-ledger.json');
 const archive=path.join(pcHome,'manual-input','e1-r5','incoming','companyfacts.zip');
 const getRow=async()=>{
  const rows=(await remote.query(coreDb,SELECT,[IONQ_HISTORY_KEY])).results;
  if(!Array.isArray(rows)||rows.length>1)throw Error('IONQ_HISTORY_READBACK_INVALID');
  return rows[0]??null;
 };
 const parse=row=>{
  if(!row||!Number.isSafeInteger(Number(row.stored_at))||Number(row.stored_at)<1||Number(row.stored_at)>now)return null;
  try{return parseIonqHistory(JSON.parse(row.body),asOf);}catch{return null;}
 };
 let prior=fs.existsSync(ledger)?read(ledger):null;
 if(prior?.status==='SUBMITTING'){
  const row=await getRow();
  if(!parse(row)||row.body!==prior.body||Number(row.stored_at)!==prior.storedAt)return result('OUTCOME_UNKNOWN_PRESERVED');
  save(ledger,{...prior,status:'VERIFIED'});
  return result('RECONCILED');
 }
 if(!fs.existsSync(archive))return result('SKIPPED_SOURCE_MISSING');
 const archiveFingerprint=fingerprint(archive);
 if(['VERIFIED','UNCHANGED','REMOTE_NEWER_PRESERVED','SKIPPED_NOT_READY','CONFLICT_PRESERVED'].includes(prior?.status)&&prior.archiveFingerprint===archiveFingerprint)return result('UNCHANGED_SOURCE');
 const candidate=prepare(archive,asOf);
 if(fingerprint(archive)!==archiveFingerprint)return result('SKIPPED_SOURCE_CHANGED');
 const next=candidate?.status==='CANDIDATE'?projectIonqHistory(candidate,asOf):null;
 if(!next){save(ledger,{status:'SKIPPED_NOT_READY',archiveFingerprint});return result('SKIPPED_NOT_READY');}
 const before=await getRow();
 if(before){
  const current=parse(before);
  if(!current)return result('REMOTE_INVALID_PRESERVED');
  const a=next.anchor,b=current.anchor;
  if(a.periodEnd<b.periodEnd||a.filed<b.filed||next.asOf<current.asOf){
   save(ledger,{status:'REMOTE_NEWER_PRESERVED',archiveFingerprint});return result('REMOTE_NEWER_PRESERVED');
  }
  // Never rewrite on a date-only change, or replace same-period data with weaker history.
  if(JSON.stringify(next.series)===JSON.stringify(current.series)){
   save(ledger,{status:'UNCHANGED',archiveFingerprint});return result('UNCHANGED');
  }
  const newerAnchor=a.periodEnd>b.periodEnd||a.filed>b.filed;
  if(!newerAnchor||!preservesHistory(next,current)){
   save(ledger,{status:'CONFLICT_PRESERVED',archiveFingerprint});return result('CONFLICT_PRESERVED');
  }
 }
 const body=JSON.stringify(next);
 const pending={status:'SUBMITTING',archiveFingerprint,storedAt:now,body};
 save(ledger,pending);
 const batch=before?[{sql:UPDATE,params:[body,now,IONQ_HISTORY_KEY,before.body,Number(before.stored_at)]}]:[{sql:INSERT,params:[IONQ_HISTORY_KEY,body,now]}];
 try{await remote.request(coreDb,batch);}catch{/* reconcile only by exact readback */}
 const after=await getRow();
 if(!parse(after)||after.body!==body||Number(after.stored_at)!==now)return result('OUTCOME_UNKNOWN_PRESERVED');
 save(ledger,{...pending,status:'VERIFIED'});return result('VERIFIED',1);
}
