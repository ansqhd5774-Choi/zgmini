import fs from 'node:fs';
import path from 'node:path';

import {
 withCompanyFactsArchive
} from '../../lib/company-facts-archive-readonly.mjs';

import {
 buildCompanyRpoCandidate
} from '../../lib/company-rpo-candidate.mjs';

import {
 companyRpoNamespace,
 projectCompanyRpo
} from '../../lib/company-rpo-public.mjs';

import {
 selectRpoApprovedWork
} from '../../lib/company-rpo-approved-work.mjs';

const stamp=s=>JSON.stringify([
 s.size,s.mtimeMs,s.ctimeMs,s.dev,s.ino,s.nlink
]);

export function prepareCommonCompanyRpoWork({
 base,registry,now=Date.now()
}={}){
 if(!path.isAbsolute(base??''))
  throw Error('RPO_HOME_INVALID');

 if(!Number.isSafeInteger(now)||now<1||
    now>8640000000000000)
  throw Error('RPO_TIME_INVALID');

 if(!Array.isArray(registry?.securities))
  throw Error('RPO_REGISTRY_INVALID');

 const asOf=new Date(now).toISOString().slice(0,10);

 const eligible=registry.securities.filter(
  i=>['NASDAQ','NYSE'].includes(i?.exchange)
 );

 const verified=selectRpoApprovedWork({
  registry,
  approvedPublication:eligible
 }).publication;

 const archive=path.join(
  base,'manual-input','e1-r5','incoming',
  'companyfacts.zip'
 );

 const initial=fs.lstatSync(archive);

 if(!initial.isFile()||initial.isSymbolicLink())
  throw Error('RPO_ARCHIVE_UNSAFE');

 const fingerprint=stamp(initial);

 const counts={
  registrySecurities:registry.securities.length,
  marketEligible:eligible.length,
  identityVerified:verified.length,
  inspected:0,
  issuerReads:0,
  ready:0,
  missing:0,
  notReady:0,
  errors:0
 };

 const errors=[];
 const prepared=new Map();
 const approvedPublication=[];

 const groups=new Map();

 for(const identity of verified){
  const list=groups.get(identity.cik)??[];
  list.push(identity);
  groups.set(identity.cik,list);
 }

 withCompanyFactsArchive(archive,read=>{
  for(const [cik,identities] of groups){
   let doc;

   try{
    counts.issuerReads++;
    doc=read(cik);
   }catch(e){
    counts.inspected+=identities.length;
    counts.errors+=identities.length;

    if(errors.length<20)
     errors.push({cik,error:e.message});

    continue;
   }

   for(const identity of identities){
    counts.inspected++;

    try{
     const candidate=buildCompanyRpoCandidate(
      doc,asOf,identity
     );

     if(candidate.status==='MISSING'){
      counts.missing++;
      continue;
     }

     const projected=projectCompanyRpo(
      candidate,asOf,identity
     );

     if(!projected){
      counts.notReady++;
      continue;
     }

     const {key}=companyRpoNamespace(identity);

     if(prepared.has(key))
      throw Error('DUPLICATE_RPO_KEY');

     prepared.set(key,candidate);
     approvedPublication.push(identity);
     counts.ready++;

    }catch(e){
     counts.errors++;

     if(errors.length<20)
      errors.push({
       securityKey:identity.securityKey,
       error:e.message
      });
    }
   }
  }
 });

 if(stamp(fs.lstatSync(archive))!==fingerprint)
  throw Error('RPO_ARCHIVE_CHANGED');

 if(counts.inspected!==
    counts.ready+counts.missing+
    counts.notReady+counts.errors)
  throw Error('RPO_COUNT_MISMATCH');

 return {
  status:'PREPARED',
  asOf,
  archiveFingerprint:fingerprint,
  approvedPublication,
  prepared,
  counts,
  errors,
  providerCalls:0,
  operationalWrites:0
 };
}
