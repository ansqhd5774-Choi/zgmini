import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {extractHistoricalIdentity} from './2784-sec-filing-identity.mjs';

export const CONTRACT=Object.freeze({maxRequests:100,intervalMs:650,maxBytes:20_000_000,timeoutMs:30_000});
const hash=b=>createHash('sha256').update(b).digest('hex');
export function filingUrl(cik,accession){
 if(!/^\d{10}$/.test(cik)||!/^\d{10}-\d{2}-\d{6}$/.test(accession))throw Error('INVALID_FILING_ID');
 return 'https://www.sec.gov/Archives/edgar/data/'+Number(cik)+'/'+accession.replaceAll('-','')+'/'+accession+'.txt';
}
export function inspectFiling(raw,row,cutoff,expectedSha256){
 return extractHistoricalIdentity(raw,{cik:row.cik,accession:row.accession,acceptedAt:row.acceptedAt,cutoff,expectedSha256});
}
function atomic(file,bytes){const tmp=file+'.'+process.pid+'.part';fs.writeFileSync(tmp,bytes,{flag:'wx'});try{fs.renameSync(tmp,file)}finally{fs.rmSync(tmp,{force:true})}}
export async function collectFullFilings({base,requests,expectedPlanSha256,maxRequests=100,userAgent,fetchImpl=globalThis.fetch,sleepImpl=ms=>new Promise(r=>setTimeout(r,ms))}){
 if(!path.isAbsolute(base)||!Array.isArray(requests)||!requests.length||hash(Buffer.from(JSON.stringify(requests)))!==expectedPlanSha256||!Number.isInteger(maxRequests)||maxRequests<1||maxRequests>CONTRACT.maxRequests||typeof userAgent!=='string'||!/@/.test(userAgent))throw Error('INVALID_COLLECTION_SCOPE');
 const rows=requests.map(row=>{const url=filingUrl(row.cik,row.accession);if(row.url!==url||!Array.isArray(row.cutoffs)||!row.cutoffs.length||!Number.isFinite(Date.parse(row.acceptedAt))||row.cutoffs.some(c=>!Number.isFinite(Date.parse(c))||Date.parse(c)<Date.parse(row.acceptedAt)))throw Error('INVALID_PLAN_ROW');return row});
 const root=path.join(base,'manual-input','e1-r5','research','2784','full-filings',expectedPlanSha256);
 fs.mkdirSync(root,{recursive:true});const checkpoint=path.join(root,'checkpoint.json'),lock=path.join(root,'collection.lock');
 let fd;try{fd=fs.openSync(lock,'wx')}catch(error){if(error.code==='EEXIST')throw Error('COLLECTION_LOCK_REQUIRES_OPERATOR_VERIFICATION');throw error}let calls=0,last=0;
 try{
 const state=fs.existsSync(checkpoint)?JSON.parse(fs.readFileSync(checkpoint,'utf8')):{planSha256:expectedPlanSha256,completed:{}};
 if(state.planSha256!==expectedPlanSha256)throw Error('CHECKPOINT_MISMATCH');
 for(const row of rows){
 const key=row.cik+'_'+row.accession,file=path.join(root,key+'.txt');
 if(state.completed[key]){const raw=fs.readFileSync(file);if(hash(raw)!==state.completed[key].sha256)throw Error('RETAINED_HASH_MISMATCH');continue}
 if(calls>=maxRequests)break;
 if(fs.existsSync(file)){const orphan=fs.lstatSync(file);if(!orphan.isFile()||orphan.isSymbolicLink()||orphan.size<1||orphan.size>CONTRACT.maxBytes)throw Error('UNTRACKED_RAW_FILE_UNSAFE');const quarantine=file+'.unverified';if(fs.existsSync(quarantine))throw Error('QUARANTINE_ALREADY_EXISTS');fs.renameSync(file,quarantine);}
 if(last)await sleepImpl(Math.max(0,CONTRACT.intervalMs-(Date.now()-last)));
 last=Date.now();calls++;
 const res=await fetchImpl(row.url,{redirect:'error',headers:{'user-agent':userAgent,accept:'text/plain'},signal:AbortSignal.timeout(CONTRACT.timeoutMs)});
 if(!res.ok)throw Error('SEC_HTTP_'+res.status);
 const declared=Number(res.headers.get('content-length'));if(declared>CONTRACT.maxBytes)throw Error('DOCUMENT_TOO_LARGE');
 const reader=res.body.getReader(),chunks=[];let size=0;
 try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>CONTRACT.maxBytes)throw Error('DOCUMENT_TOO_LARGE');chunks.push(Buffer.from(value))}}finally{await reader.cancel()}
 const raw=Buffer.concat(chunks);if(!raw.length)throw Error('EMPTY_DOCUMENT');
 const sha256=hash(raw),evidence=inspectFiling(raw,row,row.cutoffs[0],sha256);
 if(!evidence.identityMatched)throw Error('FILING_IDENTITY_UNVERIFIED');
 atomic(file,raw);state.completed[key]={sha256,bytes:raw.length,evidence,cutoffs:row.cutoffs};try{atomic(checkpoint,JSON.stringify(state))}catch(error){fs.rmSync(file,{force:true});throw error}
 }
 return {calls,completed:Object.keys(state.completed).length,total:rows.length,checkpoint,publicationAllowed:false,replayEligible:false};
 }finally{fs.closeSync(fd);fs.rmSync(lock,{force:true})}
}

 // Production entry: no implicit local quota scope and no unguarded fallback.
export async function runApprovedFullFilingCollection(options,{transport}={}){
 if(typeof transport!=='function')throw Error('SEC_APPROVED_TRANSPORT_REQUIRED');
 const {secGuardOptionsFromEnv,inspectSecGuardRuntimeContext}=await import('../pc-writer/sec-guard-runtime-config.mjs');
 const {createCompatibleSecQuotaFetch}=await import('../pc-writer/sec-legacy-quota-bridge.mjs');
 const guard=secGuardOptionsFromEnv();
 const state=inspectSecGuardRuntimeContext();
 if(guard.secSharedGuard!==true||state.rootStatus!=='EXISTS_VERIFIED'||state.ledgerStatus!=='VALID')throw Error('SEC_SHARED_GUARD_NOT_VERIFIED');
 const quota=createCompatibleSecQuotaFetch({base:options.base,originalFetch:transport,mode:'enforce',...guard});
 return collectFullFilings({...options,fetchImpl:quota.fetch});
}
