// D249: injected RPO effects; caller must supply existing authenticated scope.
// Existing single-owner Writer lease is required by the storage adapter.
import {companyRpoNamespace,projectCompanyRpo,parseCompanyRpo,compareCompanyRpo} from '../../lib/company-rpo-public.mjs';
export const RPO_LEDGER_SCHEMA='ZGMINI_COMPANY_RPO_PUBLICATION_LEDGER_V1';
const SELECT='SELECT body,stored_at FROM market_public_snapshots_v1 WHERE snapshot_key=?';
const INSERT='INSERT INTO market_public_snapshots_v1(snapshot_key,body,stored_at) VALUES(?,?,?) ON CONFLICT(snapshot_key) DO NOTHING';
const UPDATE='UPDATE market_public_snapshots_v1 SET body=?,stored_at=? WHERE snapshot_key=? AND body=? AND stored_at=?';
const result=(status,d1Writes=0)=>({status,d1Writes,providerCalls:0});
export async function publishCompanyRpoEffects({identity,approvedPublication,remote,coreDb,now,readLedger,saveLedger,fingerprint,prepare}={}){
 if(!Array.isArray(approvedPublication)||!approvedPublication.length)return result('NO_APPROVED_SCOPE');
 const {key}=companyRpoNamespace(identity);
 let scope;
 try{scope=approvedPublication.filter(i=>companyRpoNamespace(i).key===key);}catch{return result('INVALID_SCOPE_PRESERVED');}
 if(scope.length!==1)return result('NO_UNAMBIGUOUS_APPROVED_SCOPE');
 if(!remote?.query||!remote?.request||!coreDb||!Number.isSafeInteger(now)||now<1||now>8640000000000000||[readLedger,saveLedger,fingerprint,prepare].some(f=>typeof f!=='function'))throw Error('RPO_ARGUMENTS_INVALID');
 const asOf=new Date(now).toISOString().slice(0,10);
 const get=async()=>{const r=await remote.query(coreDb,SELECT,[key]);if(!Array.isArray(r?.results)||r.results.length>1)throw Error('RPO_READBACK_INVALID');return r.results[0]??null;};
 const parse=r=>{try{const t=Number(r?.stored_at);if(!r||!Number.isSafeInteger(t)||t<1||t>now||typeof r.body!=='string'||r.body.length>524288)return null;const b=parseCompanyRpo(JSON.parse(r.body),asOf,identity);return b&&b.asOf<=new Date(t).toISOString().slice(0,10)?b:null;}catch{return null;}};
 const matches=(r,l)=>!!parse(r)&&r.body===l.body&&Number(r.stored_at)===l.storedAt;
 const prior=await readLedger();
 if(prior!==null){
  if(prior?.schema!==RPO_LEDGER_SCHEMA||prior.key!==key||!['SUBMITTING','VERIFIED'].includes(prior.status)||typeof prior.archiveFingerprint!=='string'||!parse({body:prior.body,stored_at:prior.storedAt}))return result('LEDGER_INVALID_PRESERVED');
  if(prior.status==='SUBMITTING'){
   let row;try{row=await get();}catch{return result('OUTCOME_UNKNOWN_PRESERVED',null);}
   if(!matches(row,prior))return result('OUTCOME_UNKNOWN_PRESERVED',null);
   await saveLedger({...prior,status:'VERIFIED'});return result('RECONCILED');
  }
 }
 const fp=fingerprint();
 if(fp===null)return result('SKIPPED_SOURCE_MISSING');
 if(typeof fp!=='string'||!fp.length)throw Error('RPO_FINGERPRINT_INVALID');
 let before;try{before=await get();}catch{return result('REMOTE_READ_UNVERIFIED');}
 const old=before?parse(before):null;
 if(before&&!old)return result('REMOTE_INVALID_PRESERVED');
 if(prior&&!matches(before,prior))return result('VERIFIED_LEDGER_REMOTE_DRIFT_PRESERVED');
 if(prior?.archiveFingerprint===fp)return result('UNCHANGED_SOURCE');
 const next=projectCompanyRpo(await prepare(asOf),asOf,identity);
 if(fingerprint()!==fp)return result('SKIPPED_SOURCE_CHANGED');
 if(!next)return result('SKIPPED_NOT_READY');
 if(old){
  const comparison=compareCompanyRpo(next,old,identity,asOf);
  if(comparison!=='NEWER')return result(comparison==='UNCHANGED'?'UNCHANGED':comparison==='OLDER'?'REMOTE_NEWER_PRESERVED':'CONFLICT_PRESERVED');
 }
 const body=JSON.stringify(next);
 const pending={schema:RPO_LEDGER_SCHEMA,key,status:'SUBMITTING',archiveFingerprint:fp,storedAt:now,body};
 await saveLedger(pending);
 try{await remote.request(coreDb,before?[{sql:UPDATE,params:[body,now,key,before.body,Number(before.stored_at)]}]:[{sql:INSERT,params:[key,body,now]}]);}catch{/* never replay uncertain effects */}
 let after;try{after=await get();}catch{return result('OUTCOME_UNKNOWN_PRESERVED',null);}
 if(!matches(after,pending))return result('OUTCOME_UNKNOWN_PRESERVED',null);
 await saveLedger({...pending,status:'VERIFIED'});return result('VERIFIED',1);
}
