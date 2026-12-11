// #1883 D248: pure registry candidate from authenticated retained SEC receipts.
// No provider calls, publication, filesystem writes or assumption of listing status.
import {normalizeCompanyCik,normalizeCompanyTicker,normalizeCompanyExchange,createCompanyIdentityResolver} from './company-security-identity.mjs';
import {validateCompanySubmissions} from './company-submissions-refresh.mjs';
import {createHash} from 'node:crypto';
const hash=b=>createHash('sha256').update(b).digest('hex');
const day=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
export function buildStoredCompanyRegistry({records,asOf,allowCurrentReadback=false}={}){
 if(!day(asOf)||!Array.isArray(records)||records.length>30000)throw Error('REGISTRY_INPUT_INVALID');
 const counts={records:records.length,invalid:0,unverifiedReceipt:0,currentReadbackOnly:0,ambiguousExchange:0,duplicateIssuer:0,ambiguousSecurity:0,invalidFiling:0};
 const seen=new Map(),candidates=[],byKey=new Map(),rejections={},rejectedIssuers=new Set();
 // Reject duplicate issuer inputs as a group, not first-wins.
 for(const r of records){const c=normalizeCompanyCik(r?.cik);if(c)seen.set(c,(seen.get(c)??0)+1);}
 for(const r of records){
  const cik=normalizeCompanyCik(r?.cik);
  if(!cik||r.cik!==cik||!Buffer.isBuffer(r.bytes)||r.bytes.length<1||r.bytes.length>8*1024*1024){counts.invalid++;continue;}
  if(seen.get(cik)!==1){counts.duplicateIssuer++;continue;}
  // Caller must independently authenticate the receipt against the existing collection ledger.
  // A hash match alone never authenticates a source or confers publication rights.
  const receipt=r.receipt,observedAt=receipt?.observedAt,sourceSha256=hash(r.bytes);
  const validAt=t=>typeof t==='string'&&Number.isFinite(Date.parse(t))&&new Date(t).toISOString().slice(0,10)<=asOf;
  const authenticated=r.receiptVerified===true&&receipt?.cik===cik&&receipt.sha256===sourceSha256&&validAt(observedAt);
  // Only explicit absence of historical evidence may enter the current-readback lane.
  // Invalid or contradictory historical receipts are never downgraded to a success.
  const current=!authenticated&&allowCurrentReadback===true&&r.receipt==null&&r.receiptVerified!==true&&r.readback?.cik===cik&&r.readback.sha256===sourceSha256&&validAt(r.readback.checkedAt);
  if(!authenticated&&!current){counts.unverifiedReceipt++;continue;}
  if(current)counts.currentReadbackOnly++;
  const checkedAt=current?r.readback.checkedAt:observedAt;
  let doc;try{const str=r.bytes.toString('utf8');if(!Buffer.from(str).equals(r.bytes))throw Error('UTF8');doc=JSON.parse(str.replace(/^\uFEFF/,''));}catch{counts.invalid++;continue;}
  if(normalizeCompanyCik(doc?.cik)!==cik||!Array.isArray(doc.tickers)||!Array.isArray(doc.exchanges)){counts.invalid++;continue;}
  const exchanges=[...new Set(doc.exchanges.map(normalizeCompanyExchange))];
  if(exchanges.length!==1||!exchanges[0]){counts.ambiguousExchange++;continue;}
  const exchange=exchanges[0],observationDate=new Date(checkedAt).toISOString().slice(0,10);
  const symbols=doc.tickers.filter(t=>typeof t==='string'&&/^[A-Z0-9][A-Z0-9-]{0,19}$/.test(normalizeCompanyTicker(t)));
  if(!symbols.length){counts.invalid++;continue;}
  const resolver=createCompanyIdentityResolver({fields:['cik','ticker','exchange'],data:symbols.map(t=>[cik,t,exchange])},{asOf:observationDate});
  for(const ticker of new Set(symbols.map(normalizeCompanyTicker))){
   const identity=resolver.resolve({ticker,exchange});
   // Validate against observed date, not today's date: no future filing backfill.
   let reason=null;
   if(!validateCompanySubmissions(doc,identity,observationDate,code=>{reason=code;})){counts.invalidFiling++;rejectedIssuers.add(cik);const bucket=rejections[reason??'UNKNOWN']??={securities:0,issuers:new Set()};bucket.securities++;bucket.issuers.add(cik);continue;}
   const item={...identity,name:doc.name,sourceSha256,observedAt:authenticated?observedAt:null,checkedAt,evidence:authenticated?'AUTHENTICATED_COLLECTION_RECEIPT':'CURRENT_READBACK_ONLY'};
   candidates.push(item);byKey.set(identity.securityKey,(byKey.get(identity.securityKey)??0)+1);
  }
 }
 const securities=candidates.filter(x=>{if(byKey.get(x.securityKey)!==1){counts.ambiguousSecurity++;return false;}return true;}).sort((a,b)=>a.securityKey.localeCompare(b.securityKey));
 const issuers=new Map();
 for(const s of securities){const group=issuers.get(s.cik)??{cik:s.cik,issuerKey:s.issuerKey,sourceSha256:s.sourceSha256,securityKeys:[]};group.securityKeys.push(s.securityKey);issuers.set(s.cik,group);}
 return {schema:'ZGMINI_STORED_COMPANY_REGISTRY_CANDIDATE_V1',scope:allowCurrentReadback?'RETAINED_SEC_SUBMISSIONS_CANDIDATES_WITH_EXPLICIT_EVIDENCE':'VERIFIED_RETAINED_SEC_SUBMISSIONS_NOT_LISTED_UNIVERSE',asOf,counts:{...counts,securities:securities.length,issuers:issuers.size},securities,issuers:[...issuers.values()].sort((a,b)=>a.cik.localeCompare(b.cik)),validationRejections:Object.fromEntries(Object.entries(rejections).map(([k,v])=>[k,{securities:v.securities,issuers:v.issuers.size}])),rejectedIssuerCount:rejectedIssuers.size,listingStatusVerified:false,publicationAllowed:false,providerCalls:0};
}
