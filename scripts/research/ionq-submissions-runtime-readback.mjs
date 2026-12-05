// #1883: bounded read-only post-install evidence; no other report fields.
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {validateIonqSubmissions} from '../pc-writer/ionq-submissions-intake.mjs';
const statuses=new Set(['VERIFIED','ALREADY_STORED','SEC_SHARED_GUARD_REQUIRED','INVALID_EXISTING_PRESERVED','PREVIOUS_ATTEMPT_PRESERVED','HTTP_FAILED','SIZE_LIMIT','INVALID_RESPONSE','EXISTING_PRESERVED','READBACK_UNVERIFIED','FAILED_ATTEMPT_PRESERVED','FAILED_PRESERVE_EXISTING','SKIPPED_NON_CORE']);
const safeCount=n=>Number.isSafeInteger(n)&&n>=0?n:null;
export function observeIonqIntakeReport(file,notBefore){
 const r=JSON.parse(fs.readFileSync(file,'utf8')),at=Date.parse(r.at),s=r.ionqSubmissions;
 const fresh=Number.isFinite(at)&&at>=Date.parse(notBefore)&&r.lane==='core'&&statuses.has(s?.status);
 return {status:fresh?'OBSERVED':'NOT_YET_VERIFIED',reportAt:Number.isFinite(at)?r.at:null,intakeStatus:fresh?s.status:null,providerRequests:fresh?safeCount(s.providerRequests):null,httpStatus:fresh?safeCount(s.httpStatus):null,recentCount:fresh?safeCount(s.recentCount):null,olderFileCount:fresh?safeCount(s.olderFileCount):null,bytes:fresh?safeCount(s.bytes):null,sha256:fresh&&/^[a-f0-9]{64}$/.test(s.sha256??'')?s.sha256:null,providerCalls:0,operationalWrites:0,publicationAllowed:false};
}
export function observeIonqIntakeRaw(file,expectedHash,asOf){
 const st=fs.lstatSync(file);
 if(!st.isFile()||st.isSymbolicLink()||st.size<1||st.size>8*1024*1024)throw Error('IONQ_RAW_INVALID');
 const bytes=fs.readFileSync(file),hash=createHash('sha256').update(bytes).digest('hex'),doc=JSON.parse(bytes.toString('utf8')),meta=validateIonqSubmissions(doc,asOf);
 if(!meta||hash!==expectedHash)return {status:'UNVERIFIED',providerCalls:0,operationalWrites:0,publicationAllowed:false};
 const r=doc.filings.recent,counts={};for(const form of r.form)counts[form]=(counts[form]??0)+1;
 return {status:'VERIFIED',sha256:hash,bytes:bytes.length,...meta,issuer:{cik:'0001824920',name:doc.name,tickers:doc.tickers,exchanges:doc.exchanges??[],sic:doc.sic??null,sicDescription:doc.sicDescription??null,fiscalYearEnd:doc.fiscalYearEnd??null},formCounts:counts,providerCalls:0,operationalWrites:0,publicationAllowed:false};
}
