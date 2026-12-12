// D249: RPO-only approval intersection.
// Registry evidence is not publication authority.
import {companyRpoNamespace} from './company-rpo-public.mjs';

const fields=[
 'securityKey','issuerKey','cik','ticker','exchange'
];

const day=s=>typeof s==='string' &&
 /^\d{4}-\d{2}-\d{2}$/.test(s) &&
 Number.isFinite(Date.parse(s)) &&
 new Date(s).toISOString().slice(0,10)===s;

function validIdentity(i){
 try{
  companyRpoNamespace(i);
  return day(i.asOf) &&
   Array.isArray(i.sourceSymbols) &&
   i.sourceSymbols.length>0 &&
   i.sourceSymbols.every(s=>
    typeof s==='string' && s.length>0
   );
 }catch{return false;}
}

function group(rows){
 const index=new Map();
 for(const row of rows){
  const key=row?.securityKey;
  if(typeof key!=='string'||!key)continue;
  const entries=index.get(key)??[];
  entries.push(row);
  index.set(key,entries);
 }
 return index;
}

export function selectRpoApprovedWork({
 registry,approvedPublication=[]
}={}){
 if(
  registry?.schema!==
   'ZGMINI_STORED_COMPANY_REGISTRY_CANDIDATE_V1' ||
  registry.publicationAllowed!==false ||
  !Array.isArray(registry.securities) ||
  !Array.isArray(approvedPublication)
 )throw Error('RPO_REGISTRY_CONTRACT_INVALID');

 const candidates=group(registry.securities);
 const approvals=group(approvedPublication);
 const verified=new Map();

 for(const [key,rows] of candidates){
  if(rows.length!==1)continue;
  const c=rows[0];

  if(!validIdentity(c))continue;
  if(!/^[a-f0-9]{64}$/.test(c.sourceSha256??''))
   continue;
  if(![
   'CURRENT_READBACK_ONLY',
   'AUTHENTICATED_COLLECTION_RECEIPT'
  ].includes(c.evidence))continue;

  verified.set(key,c);
 }

 const publication=[];

 for(const [key,rows] of approvals){
  if(rows.length!==1)continue;

  const a=rows[0],c=verified.get(key);

  if(!c||!validIdentity(a))continue;
  if(!fields.every(f=>a[f]===c[f]))continue;

  publication.push(a);
 }

 return {
  publication,
  counts:{
   candidates:verified.size,
   collectionSecurities:0,
   collectionIssuers:0,
   publicationSecurities:publication.length
  },
  providerCalls:0,
  operationalWrites:0
 };
}
