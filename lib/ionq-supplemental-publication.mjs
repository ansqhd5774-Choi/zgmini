// #1883 supplemental SEC lane. Pure injected effects; exact CAS, no write replay.
import {IONQ_SUPPLEMENTAL_KEY,parseIonqSupplemental,buildSupplementalMetrics} from './ionq-supplemental-public.mjs';
export const SUPPLEMENTAL_SELECT='SELECT body,stored_at FROM market_public_snapshots_v1 WHERE snapshot_key=?';
export const SUPPLEMENTAL_INSERT='INSERT INTO market_public_snapshots_v1(snapshot_key,body,stored_at) VALUES(?,?,?) ON CONFLICT(snapshot_key) DO NOTHING';
export const SUPPLEMENTAL_UPDATE='UPDATE market_public_snapshots_v1 SET body=?,stored_at=? WHERE snapshot_key=? AND body=? AND stored_at=?';
const result=(status,d1Writes=0)=>({status,d1Writes,providerCalls:0});
const slots=body=>new Map([...body.series,...body.inputs].flatMap(s=>s.points.map(p=>[JSON.stringify([s.id,p.start,p.end]),p])));
const last=p=>p.sources.map(s=>s.filed).sort().at(-1);
function preserves(next,old){
 const first=String(Number(next.asOf.slice(0,4))-3),map=slots(next);
 for(const [key,p] of slots(old)){
  if(p.value===null||p.end.slice(0,4)<first)continue;
  const n=map.get(key);
  if(!n||n.value===null||last(n)<last(p)||n.value!==p.value&&last(n)<=last(p))return false;
 }
 const metricSlots=b=>new Map(buildSupplementalMetrics(b).flatMap(s=>s.points.map(p=>[JSON.stringify([s.id,p.start,p.end]),p])));
 const newer=metricSlots(next);
 for(const [k,p] of metricSlots(old))if(p.value!==null&&p.end.slice(0,4)>=first&&newer.get(k)?.value==null)return false;
 return true;
}
const terminal=new Set(['VERIFIED','UNCHANGED','REMOTE_NEWER_PRESERVED','CONFLICT_PRESERVED','SKIPPED_NOT_READY']);
export async function publishSupplementalEffects({remote,coreDb,now,readLedger,saveLedger,fingerprint,prepare}){
 if(!remote?.query||!remote?.request||!coreDb||!Number.isSafeInteger(now)||now<1)throw Error('IONQ_SUPPLEMENTAL_ARGUMENTS_INVALID');
 const asOf=new Date(now).toISOString().slice(0,10);
 const getRow=async()=>{const rows=(await remote.query(coreDb,SUPPLEMENTAL_SELECT,[IONQ_SUPPLEMENTAL_KEY])).results;if(!Array.isArray(rows)||rows.length>1)throw Error('IONQ_SUPPLEMENTAL_READBACK_INVALID');return rows[0]??null;};
 const parse=row=>{try{if(!row||typeof row.body!=='string'||!Number.isSafeInteger(Number(row.stored_at))||Number(row.stored_at)<1||Number(row.stored_at)>now)return null;return parseIonqSupplemental(JSON.parse(row.body),asOf);}catch{return null;}};
 const prior=readLedger();
 if(prior?.status==='SUBMITTING'){
  if(!parse({body:prior.body,stored_at:prior.storedAt})||typeof prior.archiveFingerprint!=='string')return result('LEDGER_INVALID_PRESERVED');
  let row;try{row=await getRow();}catch{return result('OUTCOME_UNKNOWN_PRESERVED');}
  if(!parse(row)||row.body!==prior.body||Number(row.stored_at)!==prior.storedAt)return result('OUTCOME_UNKNOWN_PRESERVED');
  saveLedger({...prior,status:'VERIFIED'});return result('RECONCILED');
 }
 if(prior!==null&&(!terminal.has(prior?.status)||typeof prior.archiveFingerprint!=='string'))return result('LEDGER_INVALID_PRESERVED');
 const fp=fingerprint();
 if(fp===null)return result('SKIPPED_SOURCE_MISSING');
 if(prior?.archiveFingerprint===fp&&terminal.has(prior.status))return result('UNCHANGED_SOURCE');
 const candidate=prepare(asOf);
 if(fingerprint()!==fp)return result('SKIPPED_SOURCE_CHANGED');
 const next=parseIonqSupplemental(candidate,asOf);
 if(!next){saveLedger({status:'SKIPPED_NOT_READY',archiveFingerprint:fp});return result('SKIPPED_NOT_READY');}
 const before=await getRow();
 if(before){
  const old=parse(before);
  if(!old)return result('REMOTE_INVALID_PRESERVED');
  const a=next.anchor,b=old.anchor;
  if(a.periodEnd<b.periodEnd||a.filed<b.filed||next.asOf<old.asOf){saveLedger({status:'REMOTE_NEWER_PRESERVED',archiveFingerprint:fp});return result('REMOTE_NEWER_PRESERVED');}
  if(JSON.stringify([next.anchor,next.series,next.inputs])===JSON.stringify([old.anchor,old.series,old.inputs])){saveLedger({status:'UNCHANGED',archiveFingerprint:fp});return result('UNCHANGED');}
  if(a.periodEnd===b.periodEnd&&a.filed===b.filed||!preserves(next,old)){saveLedger({status:'CONFLICT_PRESERVED',archiveFingerprint:fp});return result('CONFLICT_PRESERVED');}
 }
 const body=JSON.stringify(next),pending={status:'SUBMITTING',archiveFingerprint:fp,storedAt:now,body};
 // Existing serialized Writer lane is responsible for local ledger ownership.
 // Persist intent before one request; any uncertain outcome is reconciled, not replayed.
 saveLedger(pending);
 const batch=before?[{sql:SUPPLEMENTAL_UPDATE,params:[body,now,IONQ_SUPPLEMENTAL_KEY,before.body,Number(before.stored_at)]}]:[{sql:SUPPLEMENTAL_INSERT,params:[IONQ_SUPPLEMENTAL_KEY,body,now]}];
 try{await remote.request(coreDb,batch);}catch{/* only exact readback proves success */}
 let after;try{after=await getRow();}catch{return result('OUTCOME_UNKNOWN_PRESERVED');}
 if(!parse(after)||after.body!==body||Number(after.stored_at)!==now)return result('OUTCOME_UNKNOWN_PRESERVED');
 saveLedger({...pending,status:'VERIFIED'});return result('VERIFIED',1);
}
