// #1883 D249: retained SEC RPO candidate only; no publication or I/O except existing ZIP reader.
import {normalizeCompanyCik,normalizeCompanyTicker,normalizeCompanyExchange} from './company-security-identity.mjs';
import {withCompanyFactsArchive} from './company-facts-archive-readonly.mjs';
const TAG='RevenueRemainingPerformanceObligation';
const day=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
const forms=new Set(['10-K','10-Q','10-K/A','10-Q/A']);
function identityOf(i){
 const cik=normalizeCompanyCik(i?.cik),ticker=normalizeCompanyTicker(i?.ticker),exchange=normalizeCompanyExchange(i?.exchange);
 if(i?.status!=='RESOLVED'||!cik||!exchange||!/^[A-Z0-9][A-Z0-9-]{0,19}$/.test(ticker)||i.securityKey!==exchange+'|'+ticker||i.issuerKey!=='SEC:'+cik)throw Error('COMPANY_IDENTITY_INVALID');
 return {cik,ticker,exchange,securityKey:i.securityKey,issuerKey:i.issuerKey};
}
export function buildCompanyRpoCandidate(doc,asOf,identity){
 const id=identityOf(identity);
 if(!day(asOf))throw Error('INVALID_AS_OF');
 const base={schema:'ZGMINI_COMPANY_RPO_CANDIDATE_V1',...id,asOf,namespace:'us-gaap',tag:TAG,unit:'USD',publicationAllowed:false,providerCalls:0,operationalWrites:0};
 const missing=reason=>({...base,status:'MISSING',reason,points:[],latest:null});
 if(doc===null)return missing('ISSUER_NOT_STORED');
 if(normalizeCompanyCik(doc?.cik)!==id.cik||!doc.facts||typeof doc.facts!=='object'||Array.isArray(doc.facts))throw Error('COMPANY_FACTS_IDENTITY_INVALID');
 const fact=doc.facts?.['us-gaap']?.[TAG];
 if(fact===undefined)return missing('TAG_NOT_STORED');
 if(!fact||typeof fact!=='object'||Array.isArray(fact)||!fact.units||typeof fact.units!=='object'||Array.isArray(fact.units))throw Error('RPO_FACT_SHAPE_INVALID');
 const rows=fact.units.USD;
 if(rows===undefined)return missing('USD_NOT_STORED');
 if(!Array.isArray(rows)||rows.length>20000)throw Error('RPO_ROWS_INVALID_OR_LIMIT');
 const periods=new Map();
 for(const r of rows){
  if(!r||!Number.isSafeInteger(r.val)||r.val<0||r.start!==undefined||!day(r.end)||!day(r.filed)||r.end>r.filed||r.filed>asOf||!forms.has(r.form)||typeof r.accn!=='string'||!/^\d{10}-\d{2}-\d{6}$/.test(r.accn))continue;
  const old=periods.get(r.end);
  const src={accession:r.accn,filed:r.filed,form:r.form,end:r.end,value:r.val};
  if(!old||r.filed>old.filed)periods.set(r.end,{filed:r.filed,rows:[src]});
  else if(r.filed===old.filed)old.rows.push(src);
 }
 const points=[...periods.entries()].sort(([a],[b])=>a.localeCompare(b)).map(([end,{filed,rows}])=>{
  if(new Set(rows.map(r=>r.value)).size!==1)return {end,filed,value:null,status:'MISSING',reason:'CONFLICT',source:null};
  rows.sort((a,b)=>a.accession.localeCompare(b.accession)||a.form.localeCompare(b.form));
  return {end,filed,value:rows[0].value,status:'REPORTED',reason:null,source:rows[0]};
 });
 if(!points.length)return missing('NO_VALID_OBSERVATION');
 const latest=points.at(-1);
 return {...base,status:points.some(p=>p.status!=='REPORTED')?'PARTIAL':'CANDIDATE',reason:latest.reason,points,latest};
}
export function readCompanyRpoCandidate(file,asOf,identity){
 const {cik}=identityOf(identity);
 if(!day(asOf))throw Error('INVALID_AS_OF');
 return withCompanyFactsArchive(file,read=>buildCompanyRpoCandidate(read(cik),asOf,identity));
}
