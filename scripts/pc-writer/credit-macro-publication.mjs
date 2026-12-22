import {CREDIT_MACRO_KEY} from '../../lib/credit-macro-registry.mjs';
import {validCreditMacroSnapshot} from '../../lib/credit-macro-derived.mjs';
import {creditMacroStore} from './credit-macro-store.mjs';

export async function prepareCreditMacro(db){
 const store=await creditMacroStore(db),row=await store.meta('__projection__');
 if(!row)return {prepared:false,status:'PENDING'};
 if(!validCreditMacroSnapshot(row.body)||!Number.isSafeInteger(row.storedAt)||row.storedAt!==Date.parse(row.body.calculatedAt))throw Error('CREDIT_MACRO_LOCAL_PROJECTION_INVALID');
 if(!row.body.series.some(s=>s.value!==null))return {prepared:false,status:'UNAVAILABLE'};
 return {prepared:true,status:row.body.status,body:row.body,storedAt:row.storedAt};
}
export async function publishCreditMacro(remote,db,prepared){
 if(!prepared?.prepared)return {status:'SKIPPED_NOT_READY'};
 if(!validCreditMacroSnapshot(prepared.body)||!Number.isSafeInteger(prepared.storedAt)||prepared.storedAt!==Date.parse(prepared.body.calculatedAt))throw Error('CREDIT_MACRO_PUBLICATION_INVALID');
 const encoded=JSON.stringify(prepared.body),read=()=>remote.query(db,'SELECT body,stored_at FROM market_public_snapshots_v1 WHERE snapshot_key=?',[CREDIT_MACRO_KEY]);
 const before=(await read()).results?.[0]??null;
 if(before&&Number(before.stored_at)>prepared.storedAt)return {status:'REMOTE_NEWER_PRESERVED'};
 if(before?.body===encoded&&Number(before.stored_at)===prepared.storedAt)return {status:'VERIFIED_UNCHANGED',storedAt:prepared.storedAt};
 let outcomeUnknown=false;
 try{await remote.request(db,[{sql:'INSERT INTO market_public_snapshots_v1(snapshot_key,body,stored_at) VALUES(?,?,?) ON CONFLICT(snapshot_key) DO UPDATE SET body=excluded.body,stored_at=excluded.stored_at WHERE market_public_snapshots_v1.stored_at=? AND market_public_snapshots_v1.body=?',params:[CREDIT_MACRO_KEY,encoded,prepared.storedAt,before?.stored_at??-1,before?.body??'']}]);}catch{outcomeUnknown=true;}
 const after=(await read()).results?.[0]??null;
 if(after&&Number(after.stored_at)>prepared.storedAt)return {status:'REMOTE_NEWER_PRESERVED'};
 if(after?.body!==encoded||Number(after.stored_at)!==prepared.storedAt)throw Error(outcomeUnknown?'CREDIT_MACRO_PUBLICATION_OUTCOME_UNKNOWN':'CREDIT_MACRO_PUBLICATION_READBACK_MISMATCH');
 return {status:'VERIFIED',storedAt:prepared.storedAt,datasets:prepared.body.datasets.filter(d=>d.status==='READY').length,series:prepared.body.series.length,derived:prepared.body.derived.length};
}
