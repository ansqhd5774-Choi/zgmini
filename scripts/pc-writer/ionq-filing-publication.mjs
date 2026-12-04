// #1883: one company, one public key, existing Writer authentication and cycle lock.
// No provider request, new scheduler, schema change or market-score write.
import fs from 'node:fs';
import path from 'node:path';
import {read,save} from './d1.mjs';
import {readIonqFilingCandidate} from '../research/ionq-filing-candidate.mjs';
import {IONQ_PUBLIC_KEY,projectIonqFiling,parseIonqPublic,compareIonqFilings} from '../../lib/ionq-filing-public.mjs';
const SELECT='SELECT body,stored_at FROM market_public_snapshots_v1 WHERE snapshot_key=?';
const INSERT='INSERT INTO market_public_snapshots_v1(snapshot_key,body,stored_at) VALUES(?,?,?) ON CONFLICT(snapshot_key) DO NOTHING';
const UPDATE='UPDATE market_public_snapshots_v1 SET body=?,stored_at=? WHERE snapshot_key=? AND body=? AND stored_at=?';
const result=(status,d1Writes=0)=>({status,d1Writes,providerCalls:0});
const fingerprint=s=>JSON.stringify([s.size,s.mtimeMs,s.ctimeMs,s.ino,s.dev]);
function archiveStat(file){
 const s=fs.lstatSync(file);
 if(!s.isFile()||s.isSymbolicLink())throw Error('IONQ_ARCHIVE_UNSAFE');
 return fingerprint(s);
}
export async function publishStoredIonq({pcHome,remote,coreDb,now=Date.now(),prepare=readIonqFilingCandidate}={}){
 if(!path.isAbsolute(pcHome??'')||!remote?.query||!remote?.request||!coreDb||!Number.isSafeInteger(now)||now<1)throw Error('IONQ_WRITER_ARGUMENTS_INVALID');
 const asOf=new Date(now).toISOString().slice(0,10),ledger=path.join(pcHome,'ionq-filing-publication-ledger.json');
 const archive=path.join(pcHome,'manual-input','e1-r5','incoming','companyfacts.zip');
 const getRow=async()=>{
  const rows=(await remote.query(coreDb,SELECT,[IONQ_PUBLIC_KEY])).results;
  if(!Array.isArray(rows)||rows.length>1)throw Error('IONQ_READBACK_INVALID');
  return rows[0]??null;
 };
 let prior=null;
 if(fs.existsSync(ledger))prior=read(ledger);
 // A lost write receipt is reconciled by reading, never by replay.
 if(prior?.status==='SUBMITTING'){
  const row=await getRow();
  if(!row||row.body!==prior.body||Number(row.stored_at)!==prior.storedAt||!parseIonqPublic(JSON.parse(row.body),asOf))return result('OUTCOME_UNKNOWN_PRESERVED');
  prior={...prior,status:'VERIFIED'};save(ledger,prior);
  return result('RECONCILED');
 }
 if(!fs.existsSync(archive))return result('SKIPPED_SOURCE_MISSING');
 const archiveFingerprint=archiveStat(archive);
 if(['VERIFIED','UNCHANGED','REMOTE_NEWER_PRESERVED','SKIPPED_NOT_READY'].includes(prior?.status)&&prior.archiveFingerprint===archiveFingerprint)return result('UNCHANGED_SOURCE');
 const candidate=prepare(archive,asOf);
 if(archiveStat(archive)!==archiveFingerprint)return result('SKIPPED_SOURCE_CHANGED');
 const body=candidate?.status==='CANDIDATE'?projectIonqFiling(candidate,asOf):null;
 if(!body){save(ledger,{status:'SKIPPED_NOT_READY',archiveFingerprint});return result('SKIPPED_NOT_READY');}
 const encoded=JSON.stringify(body),before=await getRow();
 if(before){
  const current=parseIonqPublic(JSON.parse(before.body),asOf);
  if(!current||!Number.isSafeInteger(Number(before.stored_at))||Number(before.stored_at)>now||Number(before.stored_at)<1)return result('REMOTE_INVALID_PRESERVED');
  const order=compareIonqFilings(body,current);
  if(order===null||order===0&&before.body!==encoded)return result('CONFLICT_PRESERVED');
  if(order<0||order===0){const status=order<0?'REMOTE_NEWER_PRESERVED':'UNCHANGED';save(ledger,{status,archiveFingerprint});return result(status);}
 }
 const pending={status:'SUBMITTING',archiveFingerprint,storedAt:now,body:encoded};
 save(ledger,pending);
 // Exact preimage compare-and-swap; insert cannot replace a concurrently created record.
 const batch=before?[{sql:UPDATE,params:[encoded,now,IONQ_PUBLIC_KEY,before.body,Number(before.stored_at)]}]:[{sql:INSERT,params:[IONQ_PUBLIC_KEY,encoded,now]}];
 try{await remote.request(coreDb,batch);}catch{/* actual outcome is determined only by readback */}
 const after=await getRow();
 if(!after||after.body!==encoded||Number(after.stored_at)!==now)return result('OUTCOME_UNKNOWN_PRESERVED');
 save(ledger,{...pending,status:'VERIFIED'});
 return result('VERIFIED',1);
}
