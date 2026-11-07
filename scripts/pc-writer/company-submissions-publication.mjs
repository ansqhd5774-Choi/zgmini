// #1883 D246-4: one scoped SEC filing list using existing D1 CAS and readback.
// Caller owns existing Core lease and supplies verified identity/source/store.
import {companySubmissionsNamespace,projectCompanySubmissions,parseCompanySubmissions,compareCompanySubmissions} from '../../lib/ionq-submissions-public.mjs';
const SELECT='SELECT body,stored_at FROM market_public_snapshots_v1 WHERE snapshot_key=?';
const INSERT='INSERT INTO market_public_snapshots_v1(snapshot_key,body,stored_at) VALUES(?,?,?) ON CONFLICT(snapshot_key) DO NOTHING';
const UPDATE='UPDATE market_public_snapshots_v1 SET body=?,stored_at=? WHERE snapshot_key=? AND body=? AND stored_at=?';
const hex=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const validTime=(v,now)=>Number.isSafeInteger(v)&&v>0&&v<=now;
const result=(status,d1Writes=0)=>({status,d1Writes,providerCalls:0});
export async function publishCompanySubmissionsEffects({identity,remote,coreDb,now,readSource,isSourceCurrent,readLedger,saveLedger}={}){
 const ns=companySubmissionsNamespace(identity);
 if(!remote?.query||!remote?.request||!coreDb||!validTime(now,now)||![readSource,isSourceCurrent,readLedger,saveLedger].every(x=>typeof x==='function'))throw Error('SUBMISSIONS_WRITER_ARGUMENTS_INVALID');
 const asOf=new Date(now).toISOString().slice(0,10);
 const active=await readLedger();
 const row=async()=>{
  const q=await remote.query(coreDb,SELECT,[ns.key]);
  if(!Array.isArray(q?.results)||q.results.length>1)throw Error('SUBMISSIONS_READBACK_INVALID');
  return q.results[0]??null;
 };
 const parseRow=x=>{
  if(!x||!validTime(Number(x.stored_at),now)||typeof x.body!=='string'||x.body.length>65536)return null;
  try{
   const body=parseCompanySubmissions(JSON.parse(x.body),asOf,identity);
   return body&&body.asOf<=new Date(Number(x.stored_at)).toISOString().slice(0,10)?body:null;
  }catch{return null;}
 };
 const stamp=(status,sourceSha256,extra={})=>({schema:'ZGMINI_COMPANY_SUBMISSIONS_PUBLICATION_LEDGER_V1',key:ns.key,status,sourceSha256,...extra});
 if(active!==null&&active!==undefined){
  if(active.schema!=='ZGMINI_COMPANY_SUBMISSIONS_PUBLICATION_LEDGER_V1'||active.key!==ns.key||!hex(active.sourceSha256)||!['SUBMITTING','VERIFIED','UNCHANGED','REMOTE_NEWER_PRESERVED'].includes(active.status))return result('LEDGER_INVALID_PRESERVED');
  if(active.status==='SUBMITTING'){
   if(!validTime(active.storedAt,now)||typeof active.body!=='string'||!parseRow({body:active.body,stored_at:active.storedAt}))return result('LEDGER_INVALID_PRESERVED');
   let after;try{after=await row();}catch{return result('OUTCOME_UNKNOWN_PRESERVED',null);}
   if(!after||after.body!==active.body||Number(after.stored_at)!==active.storedAt||!parseRow(after))return result('OUTCOME_UNKNOWN_PRESERVED',null);
   await saveLedger({...active,status:'VERIFIED'});
   return result('RECONCILED');
  }
 }
 const source=await readSource();
 if(!source)return result('SKIPPED_SOURCE_MISSING');
 if(!hex(source.sha256))return result('SKIPPED_SOURCE_INVALID');
 const body=projectCompanySubmissions(source.doc,asOf,identity);
 if(!body)return result('SKIPPED_NOT_READY');
 if(!await isSourceCurrent(source.sha256))return result('SKIPPED_SOURCE_CHANGED');
 let before;try{before=await row();}catch{return result('REMOTE_READ_UNVERIFIED');}
 if(before){
  const prior=parseRow(before);
  if(!prior)return result('REMOTE_INVALID_PRESERVED');
  const decision=compareCompanySubmissions(body,prior);
  if(decision==='CONFLICT')return result('CONFLICT_PRESERVED');
  if(decision==='OLDER'||decision==='UNCHANGED'){
   await saveLedger(stamp(decision==='OLDER'?'REMOTE_NEWER_PRESERVED':'UNCHANGED',source.sha256));
   return result(decision==='OLDER'?'REMOTE_NEWER_PRESERVED':'UNCHANGED');
  }
 }
 if(!await isSourceCurrent(source.sha256))return result('SKIPPED_SOURCE_CHANGED');
 const encoded=JSON.stringify(body),pending=stamp('SUBMITTING',source.sha256,{storedAt:now,body:encoded});
 // Durable pending receipt MUST precede the single CAS attempt.
 await saveLedger(pending);
 try{
  await remote.request(coreDb,before?[{sql:UPDATE,params:[encoded,now,ns.key,before.body,Number(before.stored_at)]}]:[{sql:INSERT,params:[ns.key,encoded,now]}]);
 }catch{/* uncertain outcome is resolved solely by readback */}
 let after;try{after=await row();}catch{return result('OUTCOME_UNKNOWN_PRESERVED',null);}
 if(!after||after.body!==encoded||Number(after.stored_at)!==now||!parseRow(after))return result('OUTCOME_UNKNOWN_PRESERVED',null);
 await saveLedger({...pending,status:'VERIFIED'});
 return result('VERIFIED',1);
}
