// Reference-only orchestration. No scheduler, provider collection, or production candidate writes.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {isReadyEarningsE1R5} from '../../lib/market-score/earnings-e1-r5-production-domain.mjs';
import {earningsReferenceCacheIdentity} from './earnings-r5-reference-cache.mjs';
import {readVerifiedEarningsReferenceCache,resolveEarningsReferenceCache} from './earnings-r5-reference-cache-store.mjs';
import {inspectEarningsReferenceCorpus,inspectEarningsReferenceCorpusState} from './earnings-r5-reference-corpus.mjs';
import {referenceCalculatorIdentity2258} from './earnings-r5-reference-identity-2258.mjs';
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const day=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
const absent=status=>({status,reference:null,cacheHit:false});
// Return the same canonical identity consumed by cache and Writer. Merely
// validating a temporary identity left sourceFingerprint absent on input.
export function referenceInspection2258(input,candidateSha256,extra={}){
 const identity=earningsReferenceCacheIdentity(input);
 if(!identity)throw Error('REFERENCE_IDENTITY_INVALID');
 return {...extra,input:identity,candidateSha256};
}
export function referenceDates2258(asOf){
 if(!day(asOf))throw Error('REFERENCE_ASOF_INVALID');
 const ms=Date.parse(asOf);
 return Array.from({length:365},(_,i)=>new Date(ms-(365-i)*86400000).toISOString().slice(0,10));
}
export async function inspectReferenceRefreshInput2258({base}={}){
 if(typeof base!=='string'||!base)throw Error('REFERENCE_BASE_INVALID');
 const {earningsR5InputFingerprint}=await import('./earnings-r5-production-cycle-r1.mjs');
 const file=path.join(base,'local-earnings-e1-r5-production-candidate.json');
 const bytes=fs.readFileSync(file),candidate=JSON.parse(bytes.toString('utf8'));
 const productionFingerprint=earningsR5InputFingerprint(base);
 if(!isReadyEarningsE1R5(candidate)||!day(candidate.asOfDate)||candidate.inputFingerprint!==productionFingerprint)throw Error('REFERENCE_CANDIDATE_UNVERIFIED');
 const corpus=inspectEarningsReferenceCorpus({root:path.join(base,'manual-input','e1-r5','sec-guidance-r17')});
 const {calculatorSha256}=referenceCalculatorIdentity2258();
 const candidateSha256=hash(bytes);
 if(hash(fs.readFileSync(file))!==candidateSha256||earningsR5InputFingerprint(base)!==productionFingerprint)throw Error('REFERENCE_INPUT_CHANGED');
 const input={productionFingerprint,r3LedgerSha256:corpus.r3LedgerSha256,documentCorpusSha256:corpus.documentCorpusSha256,calculatorSha256,asOf:candidate.asOfDate,dates:referenceDates2258(candidate.asOfDate)};
 return referenceInspection2258(input,candidateSha256);
}
// Writer-side consumer identity: same candidate/calculator/manifest, fast file-state recheck.
// This does not hash or recalculate the 5,997 SEC documents on every Core cycle.
export async function inspectReferenceConsumerInput2258({base}={}){
 if(typeof base!=='string'||!base)throw Error('REFERENCE_BASE_INVALID');
 const {earningsR5InputFingerprint}=await import('./earnings-r5-production-cycle-r1.mjs');
 const file=path.join(base,'local-earnings-e1-r5-production-candidate.json');
 const bytes=fs.readFileSync(file),candidate=JSON.parse(bytes.toString('utf8'));
 const productionFingerprint=earningsR5InputFingerprint(base);
 if(!isReadyEarningsE1R5(candidate)||!day(candidate.asOfDate)||candidate.inputFingerprint!==productionFingerprint)throw Error('REFERENCE_CANDIDATE_UNVERIFIED');
 const corpus=inspectEarningsReferenceCorpusState({root:path.join(base,'manual-input','e1-r5','sec-guidance-r17')});
 const {calculatorSha256}=referenceCalculatorIdentity2258();
 const candidateSha256=hash(bytes);
 if(hash(fs.readFileSync(file))!==candidateSha256||earningsR5InputFingerprint(base)!==productionFingerprint)throw Error('REFERENCE_INPUT_CHANGED');
 const input={productionFingerprint,r3LedgerSha256:corpus.r3LedgerSha256,documentCorpusSha256:corpus.documentCorpusSha256,calculatorSha256,asOf:candidate.asOfDate,dates:referenceDates2258(candidate.asOfDate)};
 return referenceInspection2258(input,candidateSha256,{corpusStateFiles:corpus.stateFiles});
}

// The caller owns the approved execution lane, resource admission and bounded child supervision.
// There is intentionally no default heavy calculation, detached process or scheduler mutation.
export async function refreshEarningsReference2258({base,directory,inspect=inspectReferenceRefreshInput2258,inspectFast=inspect===inspectReferenceRefreshInput2258?inspectReferenceConsumerInput2258:null,admit,execute}={}){
 if(typeof base!=='string'||!base||typeof directory!=='string'||!directory||typeof inspect!=='function'||typeof admit!=='function'||typeof execute!=='function')return absent('REFERENCE_REFRESH_ARGUMENT_INVALID');
 // Fast hit uses the same verified consumer identity as Writer. A miss or
 // unavailable fast identity still requires the full corpus verification below.
 if(typeof inspectFast==='function'){
  try{
   const fast=await inspectFast({base});
   const key=earningsReferenceCacheIdentity(fast?.input);
   if(key&&/^[a-f0-9]{64}$/.test(fast?.candidateSha256??'')&&JSON.stringify(key.dates)===JSON.stringify(referenceDates2258(key.asOf))){
    const hit=await readVerifiedEarningsReferenceCache({directory,input:key,recheck:async()=>{
     const fresh=await inspectFast({base});
     return fresh?.candidateSha256===fast.candidateSha256?(fresh.input??{}):{};
    }});
    if(hit.status==='READY'||hit.status==='REFERENCE_CACHE_BUSY')return hit;
   }
  }catch{/* Full verification remains authoritative on the slow path. */}
 }
 let initial,identity;
 try{
  initial=await inspect({base});
  identity=earningsReferenceCacheIdentity(initial?.input);
  if(!identity||!/^[a-f0-9]{64}$/.test(initial?.candidateSha256??'')||JSON.stringify(identity.dates)!==JSON.stringify(referenceDates2258(identity.asOf)))return absent('REFERENCE_IDENTITY_INVALID');
 }catch{return absent('REFERENCE_INPUT_UNVERIFIED');}
 const recheck=async()=>{
  const fresh=await inspect({base});
  return fresh?.candidateSha256===initial.candidateSha256?(fresh.input??{}):{};
 };
 const lookup=await readVerifiedEarningsReferenceCache({directory,input:identity,recheck});
 if(lookup.status==='READY')return lookup;
 if(!['REFERENCE_CACHE_MISSING','REFERENCE_CACHE_INVALID'].includes(lookup.status))return lookup;
 const deferred=Symbol('REFERENCE_REFRESH_DEFERRED');
 try{
  return await resolveEarningsReferenceCache({directory,input:identity,recheck,calculate:async()=>{
   if(await admit({identity})!==true)throw deferred;
   const fresh=earningsReferenceCacheIdentity(await recheck());
   if(fresh?.sourceFingerprint!==identity.sourceFingerprint)throw Error('REFERENCE_INPUT_CHANGED');
   return await execute({base,dates:[...identity.dates],reuseBls:true,reuseSec:true,reuseGuidance:true,batchSize:24});
  }});
 }catch(error){
  if(error===deferred)return absent('REFERENCE_REFRESH_DEFERRED');
  if(error?.message==='REFERENCE_INPUT_CHANGED')return absent('INPUT_CHANGED');
  const childCodes=new Set(['REFERENCE_CHILD_TIMEOUT','REFERENCE_CHILD_ABORTED','REFERENCE_CHILD_START_FAILED','REFERENCE_CHILD_ERROR','REFERENCE_CHILD_EXIT_FAILED','REFERENCE_CHILD_RESULT_MISSING','REFERENCE_CHILD_PROTOCOL_INVALID','REFERENCE_CHILD_SEND_FAILED']);
  if(childCodes.has(error?.code))return absent(error.code);
  return absent('REFERENCE_REFRESH_FAILED');
 }
}
