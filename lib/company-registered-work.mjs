// D248: independent candidate selection for existing Core and Writer contracts.
// Candidate evidence is not operational authority. Only caller-supplied existing
// approved security identities are eligible; absent authority does not expand scope.
import {companySubmissionsNamespace} from './ionq-submissions-public.mjs';
export function selectRegisteredCompanyWork({registry,approvedCollection=[],approvedPublication=[]}={}){
 if(registry?.schema!=='ZGMINI_STORED_COMPANY_REGISTRY_CANDIDATE_V1'||!Array.isArray(registry.securities)||registry.publicationAllowed!==false||!Array.isArray(approvedCollection)||!Array.isArray(approvedPublication))throw Error('COMPANY_REGISTRY_CONTRACT_INVALID');
 const index=new Map(),conflicts=new Set();
 for(const identity of registry.securities){
  let ns;try{ns=companySubmissionsNamespace(identity);}catch{continue;}
  if(ns.legacy)continue; // existing IONQ pilot uses its separate retained source.
  const key=identity.securityKey;
  if(index.has(key)){conflicts.add(key);continue;}
  if(!/^[a-f0-9]{64}$/.test(identity.sourceSha256??'')||!['CURRENT_READBACK_ONLY','AUTHENTICATED_COLLECTION_RECEIPT'].includes(identity.evidence))continue;
  index.set(key,identity);
 }
 const select=approved=>{
  const out=[],seen=new Set();
  for(const a of approved){
   try{companySubmissionsNamespace(a);}catch{continue;}
   const c=index.get(a.securityKey);
   if(!c||conflicts.has(a.securityKey)||seen.has(a.securityKey)||a.cik!==c.cik)continue;
   // Require the exact approved identity, not a re-dated candidate identity.
   if(typeof a.asOf!=='string'||!Array.isArray(a.sourceSymbols))continue;
   seen.add(a.securityKey);out.push(a);
  }
  return out;
 };
 const collection=select(approvedCollection),publication=select(approvedPublication);
 return {collection,publication,counts:{candidates:index.size-conflicts.size,collectionSecurities:collection.length,collectionIssuers:new Set(collection.map(x=>x.cik)).size,publicationSecurities:publication.length},providerCalls:0,operationalWrites:0};
}
