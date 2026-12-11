// #1883 D246-5: reuse existing Core and Writer lanes, no task or network client.
import fs from 'node:fs';
import {collectCompanySubmissionsOnce} from './ionq-submissions-intake.mjs';
import path from 'node:path';
import {refreshCompanySubmissions} from '../../lib/company-submissions-refresh.mjs';
import {IONQ_SUBMISSIONS_IDENTITY,companySubmissionsNamespace} from '../../lib/ionq-submissions-public.mjs';
import {createStoredCompanySubmissionsRefreshStore} from './company-submissions-refresh-store.mjs';
import {selectRegisteredCompanyWork} from '../../lib/company-registered-work.mjs';
import {selectRpoApprovedWork} from '../../lib/company-rpo-approved-work.mjs';
import {publishStoredCompanySubmissions} from './company-submissions-publication-store.mjs';
// Only the previously verified and authorized IONQ pilot is registered.
// #6742 actual UTC observation 2026-12-10; do not fabricate a newer identity date.
export const ACTIVE_COMPANY_SUBMISSIONS=Object.freeze([Object.freeze({...IONQ_SUBMISSIONS_IDENTITY,asOf:'2026-12-10',sourceSymbols:Object.freeze(['IONQ'])})]);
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
  let initial,refresh;
  try{
   initial=await collectCompanySubmissionsOnce({base,identity,secSharedGuard,fetchImpl,now});
  }catch{initial={status:'FAILED_PRESERVE_EXISTING',providerRequests:0};}
  try{
   refresh=await refreshRegisteredCompanySubmissions({base,identity,initial,guard,fetchImpl,now});
  }catch{refresh={status:'SUBMISSIONS_REFRESH_UNVERIFIED',providerRequests:null};}
  if(ns&&initial?.status!=='IDENTITY_UNVERIFIED')issuerOutcomes.set(identity.cik,{legacy:ns.legacy,securityKey:identity.securityKey});
  results.push({securityKey:identity?.securityKey??null,initial,refresh});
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


// D249: RPO is a separate publication scope. The submissions pilot and
// directory approvals are deliberately not inherited as RPO authority.
export function resolveCompanyRpoPublicationWork({registry,approvedPublication=[]}={}){
 if(!Array.isArray(approvedPublication)||approvedPublication.length===0)
  return {publication:[],candidateStatus:'NO_APPROVED_RPO_SCOPE'};
 if(registry==null)
  return {publication:[],candidateStatus:'RPO_REGISTRY_NOT_SUPPLIED'};
 try{
  const selected=selectRpoApprovedWork({registry,approvedPublication});
  return {publication:selected.publication,candidateStatus:'SELECTED',counts:selected.counts};
 }catch{
  return {publication:[],candidateStatus:'INVALID_RPO_REGISTRY_PRESERVED'};
 }
}
export async function publishCompanyRpoCycle({base,registry,approvedPublication,remote,coreDb,now=Date.now()}={}){
 const work=resolveCompanyRpoPublicationWork({registry,approvedPublication});
 if(!work.publication.length)
  return {status:'NO_APPROVED_SCOPE',candidateStatus:work.candidateStatus,eligible:0,d1Writes:0,providerCalls:0};
 const {publishStoredCompanyRpo}=await import('./company-rpo-publication-store.mjs');
 const results=[];
 for(const identity of work.publication){
  let publication;
  try{
   publication=await publishStoredCompanyRpo({pcHome:base,identity,approvedPublication:[identity],remote,coreDb,now});
  }catch{
   publication={status:'RPO_PUBLICATION_UNVERIFIED',d1Writes:null,providerCalls:0};
  }
  results.push({securityKey:identity.securityKey,publication});
 }
 const uncertain=results.some(x=>x.publication.d1Writes===null);
 const d1Writes=uncertain?null:results.reduce((n,x)=>n+(Number.isSafeInteger(x.publication.d1Writes)?x.publication.d1Writes:0),0);
 const complete=results.every(x=>['VERIFIED','UNCHANGED_SOURCE','RECONCILED','UNCHANGED'].includes(x.publication.status));
 return {status:complete?'COMPLETE':'PARTIAL',candidateStatus:work.candidateStatus,eligible:results.length,d1Writes,providerCalls:0,results};
}
