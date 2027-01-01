// #1883 D246-5: reuse existing Core and Writer lanes, no task or network client.
import fs from 'node:fs';
import {createHash,randomUUID} from 'node:crypto';
import {collectCompanySubmissionsOnce} from './ionq-submissions-intake.mjs';
import path from 'node:path';
import {refreshCompanySubmissions} from '../../lib/company-submissions-refresh.mjs';
import {IONQ_SUBMISSIONS_IDENTITY,companySubmissionsNamespace} from '../../lib/ionq-submissions-public.mjs';
import {createStoredCompanySubmissionsRefreshStore} from './company-submissions-refresh-store.mjs';
import {selectRegisteredCompanyWork} from '../../lib/company-registered-work.mjs';
import {publishStoredCompanySubmissions} from './company-submissions-publication-store.mjs';
// Only the previously verified and authorized IONQ pilot is registered.
// #6742 actual UTC observation 2026-12-10; do not fabricate a newer identity date.
export const ACTIVE_COMPANY_SUBMISSIONS=Object.freeze([Object.freeze({...IONQ_SUBMISSIONS_IDENTITY,asOf:'2026-12-10',sourceSymbols:Object.freeze(['IONQ'])})]);
// #2782: owner-authorized collection only; never extend the publication pilot.
export const APPROVED_CORE_COLLECTION=Object.freeze([Object.freeze({
 status:'RESOLVED',ticker:'RGTI',exchange:'NASDAQ',cik:'0001838359',
 securityKey:'NASDAQ|RGTI',issuerKey:'SEC:0001838359',
 asOf:'2026-12-28',sourceSymbols:Object.freeze(['RGTI'])
})]);
// Read-only ZIP fallback for the explicitly approved Core company collection.
// Normal guarded initial intake and publication source verification remain unchanged.
export async function readApprovedCoreSubmissionFromZip({base,identity}={}){
 if(!APPROVED_CORE_COLLECTION.some(x=>x.cik===identity?.cik&&x.ticker===identity?.ticker))throw Error('CORE_ZIP_SCOPE_UNAPPROVED');
 if(!path.isAbsolute(base??''))throw Error('CORE_ZIP_SCOPE_INVALID');
 const incoming=path.join(base,'manual-input','e1-r5','incoming');
 const individual=path.join(incoming,'submissions','CIK'+identity.cik+'.json');
 try{
  const bytes=fs.readFileSync(individual);
  const doc=JSON.parse(bytes.toString('utf8').replace(/^\uFEFF/,''));
  if(String(doc?.cik).padStart(10,'0')!==identity.cik||!doc.tickers?.includes(identity.ticker))throw Error('CORE_ZIP_IDENTITY_INVALID');
  return {status:'INDIVIDUAL_VERIFIED',document:doc,source:{kind:'INDIVIDUAL',sha256:createHash('sha256').update(bytes).digest('hex'),bytes:bytes.length}};
 }catch(error){if(error?.code!=='ENOENT')throw error;}
 // No file is extracted or written. The ZIP cannot bypass the approved identity.
 return importReadonlyZipFallback(identity,incoming);
}
async function importReadonlyZipFallback(identity,incoming){
 const {withSubmissionsArchiveProvenance}=await import('../../lib/company-facts-archive-readonly.mjs');
 const record=withSubmissionsArchiveProvenance(path.join(incoming,'submissions.zip'),read=>read(identity.cik));
 const doc=record?.document;
 if(!doc||String(doc.cik).padStart(10,'0')!==identity.cik||!doc.tickers?.includes(identity.ticker))throw Error('CORE_ZIP_IDENTITY_INVALID');
 return {status:'ZIP_READ_VERIFIED',document:doc,source:{kind:'SEC_SUBMISSIONS_ZIP',entry:record.entry,sha256:record.sha256,bytes:record.bytes,crc32:record.crc32}};
}

// Immutable, issuer-local evidence; the existing daily claim owns the collection.
function checkForm4Dir(dir){
 const canonical=p=>process.platform==='win32'?p.toLowerCase():p;
 const stat=fs.lstatSync(dir);
 if(!stat.isDirectory()||stat.isSymbolicLink()||canonical(fs.realpathSync.native(dir))!==canonical(dir))throw Error('FORM4_PATH_UNSAFE');
}
function retainForm4Bytes(dir,cik,accession,file,bytes){
 checkForm4Dir(dir);
 const sha256=createHash('sha256').update(bytes).digest('hex');
 const target=path.join(dir,'CIK'+cik+'.form4-'+accession+'-'+file+'-'+sha256+'.xml');
 if(path.dirname(target)!==dir||!bytes.length||bytes.length>8*1024*1024)throw Error('FORM4_EVIDENCE_INVALID');
 const temp=path.join(dir,'.form4-stage-'+randomUUID()+'.tmp');
 let owned=false;
 try{
  const fd=fs.openSync(temp,'wx',0o600);owned=true;
  try{fs.writeFileSync(fd,bytes);fs.fsyncSync(fd);}finally{fs.closeSync(fd);}
  checkForm4Dir(dir);
  const staged=fs.lstatSync(temp);
  if(!staged.isFile()||staged.isSymbolicLink()||staged.nlink!==1||staged.size!==bytes.length||createHash('sha256').update(fs.readFileSync(temp)).digest('hex')!==sha256)throw Error('FORM4_STAGE_UNVERIFIED');
  // Same-volume hard link publishes complete bytes without replacing an existing target.
  try{fs.linkSync(temp,target);}catch(e){if(e.code!=='EEXIST')throw e;}
 }finally{if(owned){checkForm4Dir(dir);fs.unlinkSync(temp);}}
 checkForm4Dir(dir);
 const before=fs.lstatSync(target);
 if(!before.isFile()||before.isSymbolicLink()||before.nlink!==1||before.size!==bytes.length)throw Error('FORM4_EVIDENCE_UNSAFE');
 const fd=fs.openSync(target,'r');
 try{const stamp=s=>JSON.stringify([s.dev,s.ino,s.size,s.mtimeMs,s.ctimeMs,s.nlink]);const opened=fs.fstatSync(fd);if(stamp(opened)!==stamp(before))throw Error('FORM4_EVIDENCE_CHANGED');const raw=fs.readFileSync(fd);if(stamp(fs.fstatSync(fd))!==stamp(before)||stamp(fs.lstatSync(target))!==stamp(before)||createHash('sha256').update(raw).digest('hex')!==sha256)throw Error('FORM4_EVIDENCE_CHANGED');return raw;}
 finally{fs.closeSync(fd);}
}

// Existing Core caller supplies the shared quota-protected transport.
export async function collectApprovedCoreForm4({identity,document,guard,secSharedGuard,fetchImpl,now=Date.now(),retainXml=null}={}){
 if(!APPROVED_CORE_COLLECTION.some(x=>x.cik===identity?.cik&&x.ticker===identity?.ticker)||secSharedGuard!==true||guard?.flagState!=='TRUE'||guard?.rootStatus!=='EXISTS_VERIFIED'||guard?.ledgerStatus!=='VALID'||typeof fetchImpl!=='function')return {status:'SEC_SHARED_GUARD_REQUIRED',providerRequests:0};
 if(String(document?.cik).padStart(10,'0')!==identity.cik||!document?.tickers?.includes(identity.ticker))return {status:'IDENTITY_UNVERIFIED',providerRequests:0};
 let calls=0;
 const {aggregateForm4FromSubmissions}=await import('../../lib/company-analysis-v4/form4.mjs');
 const aggregate=await aggregateForm4FromSubmissions(document,identity.cik,new Date(now).toISOString().slice(0,10),40,async({cik,accession,file})=>{
  if(cik!==identity.cik||!/^\d{10}-\d{2}-\d{6}$/.test(accession)||!/^[A-Za-z0-9_.-]+\.xml$/.test(file))throw Error('FORM4_SCOPE_INVALID');
  calls++;
  const response=await fetchImpl('https://www.sec.gov/Archives/edgar/data/'+Number(cik)+'/'+accession.replace(/-/g,'')+'/'+file,{method:'GET',redirect:'error',headers:{'User-Agent':'ZGMINI/1.0 (+https://zgmini.kr)','Accept':'application/xml,text/xml'},signal:AbortSignal.timeout(20000)});
  if(!response.ok||!response.body)throw Error('FORM4_HTTP_FAILED');
  const limit=8*1024*1024,reader=response.body.getReader(),chunks=[];let size=0;
  try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>limit){await reader.cancel();throw Error('FORM4_SIZE_LIMIT');}chunks.push(Buffer.from(value));}}finally{reader.releaseLock();}
  const bytes=Buffer.concat(chunks);
  return (retainXml?retainXml({cik,accession,file,bytes}):bytes).toString('utf8');
 });
 return {...aggregate,providerRequests:calls,publicationAllowed:false};
}
// Durable daily claim, including uncertain outcomes; no automatic retry.
export async function collectApprovedCoreForm4Once({base,identity,guard,secSharedGuard,fetchImpl,now=Date.now()}={}){
 if(!APPROVED_CORE_COLLECTION.some(x=>x.cik===identity?.cik&&x.ticker===identity?.ticker)||secSharedGuard!==true||guard?.flagState!=='TRUE'||guard?.rootStatus!=='EXISTS_VERIFIED'||guard?.ledgerStatus!=='VALID'||typeof fetchImpl!=='function')return skipped('SEC_SHARED_GUARD_REQUIRED');
 if(!Number.isSafeInteger(now)||now<1)return skipped('INVALID_TIME');
 const kst=new Date(now+9*3600000).toISOString();
 if(Number(kst.slice(11,13))<18)return skipped('BEFORE_KST_18');
 const retained=await readApprovedCoreSubmissionFromZip({base,identity});
 const {target}=targetFor(base,identity),dir=path.dirname(target);
 checkForm4Dir(dir);
 const claim=path.join(dir,'CIK'+identity.cik+'.form4-'+kst.slice(0,10)+'.attempt.json');
 try{fs.writeFileSync(claim,JSON.stringify({schema:'ZGMINI_FORM4_ATTEMPT_V1',at:new Date(now).toISOString(),source:retained.source}),{flag:'wx'});}
 catch(e){if(e.code==='EEXIST')return skipped('FORM4_ALREADY_ATTEMPTED_KST_DATE');throw e;}
 return collectApprovedCoreForm4({identity,document:retained.document,guard,secSharedGuard,fetchImpl,now,retainXml:({cik,accession,file,bytes})=>retainForm4Bytes(dir,cik,accession,file,bytes)});
}
export async function loadApprovedCoreCollectionScope({base,now=Date.now()}={}){
 try{
  const {inspectRetainedCompanyRegistry}=await import('./company-stored-registry-readonly.mjs');
  const {registry}=inspectRetainedCompanyRegistry({base,now,ciks:APPROVED_CORE_COLLECTION.map(i=>i.cik)});
  return {registry,approvedCollection:APPROVED_CORE_COLLECTION};
 }catch{return {registry:null,approvedCollection:[]};}
}
function targetFor(base,identity){
 if(!path.isAbsolute(base??''))throw Error('SUBMISSIONS_CORE_SCOPE_INVALID');
 const pcHome=fs.realpathSync.native(base),ns=companySubmissionsNamespace(identity);
 const target=ns.legacy?path.join(pcHome,'ionq-submissions-intake','CIK'+identity.cik+'.json'):path.join(pcHome,'manual-input','e1-r5','incoming','submissions','CIK'+identity.cik+'.json');
 return {pcHome,target};
}
const skipped=(status)=>({status,providerRequests:0});
export async function refreshRegisteredCompanySubmissions({base,identity,initial,guard,fetchImpl,now=Date.now()}={}){
 // Keep the existing first-intake claim and never issue a second request in
 // the same cycle as initial acquisition, including uncertain outcomes.
 if(initial?.status!=='ALREADY_STORED'||initial.providerRequests!==0)return skipped('INITIAL_INTAKE_NOT_REUSABLE');
 if(guard?.flagState!=='TRUE'||guard.rootStatus!=='EXISTS_VERIFIED'||guard.ledgerStatus!=='VALID'||typeof fetchImpl!=='function')return skipped('SEC_SHARED_GUARD_REQUIRED');
 if(!Number.isSafeInteger(now)||now<1||!Number.isFinite(new Date(now+9*3600000).getTime()))return skipped('INVALID_TIME');
 if(new Date(now+9*3600000).getUTCHours()<18)return skipped('BEFORE_KST_18');
 try{
  const {target}=targetFor(base,identity);
  const store=createStoredCompanySubmissionsRefreshStore({target,cik:identity.cik});
  return await refreshCompanySubmissions({identity,guard,store,fetchImpl,now});
 }catch{return {status:'SUBMISSIONS_REFRESH_UNVERIFIED',providerRequests:null};}
}
export async function publishRegisteredCompanySubmissions({base,identity,remote,coreDb,now=Date.now()}={}){
 try{return await publishStoredCompanySubmissions({...targetFor(base,identity),identity,remote,coreDb,now});}
 catch{return {status:'SUBMISSIONS_PUBLICATION_UNVERIFIED',d1Writes:null,providerCalls:0};}
}

 // D247: registry dispatch is sequential so existing shared SEC quota remains
 // authoritative. The production registry is unchanged; callers may inject
 // verified fixture identities in isolated tests.
export async function collectRegisteredCompanySubmissions({base,identities=ACTIVE_COMPANY_SUBMISSIONS,secSharedGuard,guard,fetchImpl,now=Date.now()}={}){
 const results=[],issuerOutcomes=new Map();
 for(const identity of identities){
  let ns=null;
  try{ns=companySubmissionsNamespace(identity);}catch{}
  // Deduplicate transport by issuer, not security. Never retry a failed or
  // uncertain issuer effect through another share class in the same cycle.
  const prior=ns?issuerOutcomes.get(identity.cik):null;
  if(prior){
   const status=prior.legacy===ns.legacy?'ISSUER_COLLECTION_ALREADY_DISPATCHED':'ISSUER_SOURCE_NAMESPACE_CONFLICT';
   results.push({securityKey:identity.securityKey,initial:skipped(status),refresh:skipped(status),sharedIssuerSecurityKey:prior.securityKey});
   continue;
  }
  let initial,refresh,retainedSource,form4;
  if(APPROVED_CORE_COLLECTION.some(x=>x.cik===identity?.cik&&x.ticker===identity?.ticker)){
   try{const retained=await readApprovedCoreSubmissionFromZip({base,identity});retainedSource={status:retained.status,...retained.source};}
   catch(error){retainedSource={status:'RETAINED_SOURCE_UNVERIFIED',code:error?.code??error?.message};}
  }
  try{
   initial=await collectCompanySubmissionsOnce({base,identity,secSharedGuard,fetchImpl,now});
  }catch{initial={status:'FAILED_PRESERVE_EXISTING',providerRequests:0};}
  try{
   refresh=await refreshRegisteredCompanySubmissions({base,identity,initial,guard,fetchImpl,now});
  }catch{refresh={status:'SUBMISSIONS_REFRESH_UNVERIFIED',providerRequests:null};}
  if(APPROVED_CORE_COLLECTION.some(x=>x.cik===identity?.cik&&x.ticker===identity?.ticker)){
   try{form4=await collectApprovedCoreForm4Once({base,identity,guard,secSharedGuard,fetchImpl,now});}
   catch{form4={status:'FORM4_OUTCOME_UNVERIFIED',providerRequests:null,publicationAllowed:false};}
  }
  if(ns&&initial?.status!=='IDENTITY_UNVERIFIED')issuerOutcomes.set(identity.cik,{legacy:ns.legacy,securityKey:identity.securityKey});
  results.push({securityKey:identity?.securityKey??null,initial,refresh,...(retainedSource?{retainedSource}:{}),...(form4?{form4}:{})});
 }
 return results;
}
export async function publishRegisteredCompanySubmissionsBatch({base,identities=ACTIVE_COMPANY_SUBMISSIONS,remote,coreDb,now=Date.now()}={}){
 const results=[];
 for(const identity of identities){
  const publication=await publishRegisteredCompanySubmissions({base,identity,remote,coreDb,now});
  results.push({securityKey:identity?.securityKey??null,publication});
 }
 return results;
}

// Existing caller supplies authenticated operational scopes. Discovery alone
// is never authority; a failed candidate registry must not block the pilot.
export function resolveCompanySubmissionsCycleWork({registry,approvedCollection=[],approvedPublication=[]}={}){
 const pilot=[...ACTIVE_COMPANY_SUBMISSIONS];
 if(registry==null)return {collection:pilot,publication:[...pilot],candidateStatus:'NOT_SUPPLIED'};
 try{
  const selected=selectRegisteredCompanyWork({registry,approvedCollection,approvedPublication});
  return {collection:[...pilot,...selected.collection],publication:[...pilot,...selected.publication],candidateStatus:'SELECTED',counts:selected.counts};
 }catch{return {collection:pilot,publication:[...pilot],candidateStatus:'INVALID_REGISTRY_PRESERVED'};}
}
export async function collectCompanySubmissionsCycle({registry,approvedCollection, ...args}={}){
 const work=resolveCompanySubmissionsCycleWork({registry,approvedCollection});
 return collectRegisteredCompanySubmissions({...args,identities:work.collection});
}
export async function publishCompanySubmissionsCycle({registry,approvedPublication,...args}={}){
 const work=resolveCompanySubmissionsCycleWork({registry,approvedPublication});
 return publishRegisteredCompanySubmissionsBatch({...args,identities:work.publication});
}

// Shared publication selection: directory never receives unapproved candidates.
export async function publishCompanyDirectoryCycle({base,registry,approvedPublication,remote,coreDb,now=Date.now()}={}){
 const work=resolveCompanySubmissionsCycleWork({registry,approvedPublication});
 const identities=work.publication.filter(i=>!companySubmissionsNamespace(i).legacy);
 if(!identities.length)return {status:'NO_APPROVED_SCOPE',d1Writes:0,providerCalls:0};
 const {publishStoredCompanyDirectory}=await import('./company-directory-publication-store.mjs');
 return publishStoredCompanyDirectory({pcHome:base,approvedPublication:identities,remote,coreDb,now});
}
