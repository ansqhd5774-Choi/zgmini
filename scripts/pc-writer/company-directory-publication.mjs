// D248: bounded directory publication under the existing Writer lease.
// The caller supplies authenticated publication scope and durable ledger access.
// Missing scope or incomplete readback is not an instruction to delete entries.
import {COMPANY_DIRECTORY_KEY,projectCompanyPublicDirectory,parseCompanyPublicDirectory} from '../../lib/company-public-directory.mjs';
import {companySubmissionsNamespace} from '../../lib/ionq-submissions-public.mjs';
const SELECT='SELECT body,stored_at FROM market_public_snapshots_v1 WHERE snapshot_key=?';
const INSERT='INSERT INTO market_public_snapshots_v1(snapshot_key,body,stored_at) VALUES(?,?,?) ON CONFLICT(snapshot_key) DO NOTHING';
const UPDATE='UPDATE market_public_snapshots_v1 SET body=?,stored_at=? WHERE snapshot_key=? AND body=? AND stored_at=?';
const schema='ZGMINI_COMPANY_DIRECTORY_PUBLICATION_LEDGER_V1';
const result=(status,d1Writes=0)=>({status,d1Writes,providerCalls:0});
export async function publishCompanyDirectoryEffects({remote,coreDb,now,approvedPublication,readLedger,saveLedger}={}){
 if(!Array.isArray(approvedPublication)||!approvedPublication.length)return result('NO_APPROVED_SCOPE');
 if(approvedPublication.length>10000||!remote?.query||!remote?.request||!coreDb||!Number.isSafeInteger(now)||now<1||typeof readLedger!=='function'||typeof saveLedger!=='function')throw Error('COMPANY_DIRECTORY_ARGUMENTS_INVALID');
 const asOf=new Date(now).toISOString().slice(0,10);
 const read=async key=>{
  const q=await remote.query(coreDb,SELECT,[key]);
  if(!Array.isArray(q?.results)||q.results.length>1)throw Error('COMPANY_DIRECTORY_READBACK_INVALID');
  return q.results[0]??null;
 };
 const parse=row=>{
  if(!row||!Number.isSafeInteger(Number(row.stored_at))||Number(row.stored_at)<1||Number(row.stored_at)>now||typeof row.body!=='string'||row.body.length>2000000)return null;
  try{const body=parseCompanyPublicDirectory(JSON.parse(row.body),asOf);return body&&body.asOf<=new Date(Number(row.stored_at)).toISOString().slice(0,10)?body:null;}catch{return null;}
 };
 const scope=new Map();
 try{
  for(const i of approvedPublication){
   const ns=companySubmissionsNamespace(i);
   if(ns.legacy)continue;
   if(scope.has(i.securityKey)&&scope.get(i.securityKey).cik!==i.cik)return result('AMBIGUOUS_SCOPE_PRESERVED');
   scope.set(i.securityKey,i);
  }
 }catch{return result('INVALID_SCOPE_PRESERVED');}
 if(!scope.size)return result('NO_APPROVED_SCOPE');
 const active=await readLedger();
 if(active!=null){
  if(active.schema!==schema||active.key!==COMPANY_DIRECTORY_KEY||!['SUBMITTING','VERIFIED'].includes(active.status)||!parse({body:active.body,stored_at:active.storedAt}))return result('LEDGER_INVALID_PRESERVED');
  if(active.status==='SUBMITTING'){
   let row;try{row=await read(COMPANY_DIRECTORY_KEY);}catch{return result('OUTCOME_UNKNOWN_PRESERVED',null);}
   if(!parse(row)||row.body!==active.body||Number(row.stored_at)!==active.storedAt)return result('OUTCOME_UNKNOWN_PRESERVED',null);
   await saveLedger({...active,status:'VERIFIED'});
   return result('RECONCILED');
  }
 }
 let before;
 try{before=await read(COMPANY_DIRECTORY_KEY);}catch{return result('REMOTE_READ_UNVERIFIED');}
 const prior=before?parse(before):null;
 if(before&&!prior)return result('REMOTE_INVALID_PRESERVED');
 const readbacks=[];
 for(const i of scope.values()){
  const key=companySubmissionsNamespace(i).key;
  try{const row=await read(key);if(row&&Number(row.stored_at)<=now)readbacks.push({...row,snapshot_key:key});}catch{/* isolate individual unavailable rows */}
 }
 const next=projectCompanyPublicDirectory({approvedPublication:[...scope.values()],readbacks,asOf});
 if(!next?.entries.length)return result('SKIPPED_NOT_READY');
 // Never infer removal or revocation from an incomplete cycle. Removal is a
 // distinct explicitly authorized operation, not part of this additive lane.
 if(prior){
  const index=new Map(next.entries.map(e=>[e.exchange+'|'+e.ticker,e.cik]));
  if(prior.entries.some(e=>index.get(e.exchange+'|'+e.ticker)!==e.cik))return result('PRIOR_DIRECTORY_PRESERVED');
  if(JSON.stringify(prior.entries)===JSON.stringify(next.entries))return result('UNCHANGED');
 }
 const body=JSON.stringify(next),pending={schema,key:COMPANY_DIRECTORY_KEY,status:'SUBMITTING',storedAt:now,body};
 await saveLedger(pending);
 try{await remote.request(coreDb,before?[{sql:UPDATE,params:[body,now,COMPANY_DIRECTORY_KEY,before.body,Number(before.stored_at)]}]:[{sql:INSERT,params:[COMPANY_DIRECTORY_KEY,body,now]}]);}catch{/* do not replay uncertain effects */}
 let after;try{after=await read(COMPANY_DIRECTORY_KEY);}catch{return result('OUTCOME_UNKNOWN_PRESERVED',null);}
 if(!parse(after)||after.body!==body||Number(after.stored_at)!==now)return result('OUTCOME_UNKNOWN_PRESERVED',null);
 await saveLedger({...pending,status:'VERIFIED'});
 return result('VERIFIED',1);
}
