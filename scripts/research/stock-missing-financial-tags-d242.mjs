// Inspect missing field metadata only; no invented equivalence or public financial values.
import {withCompanyFactsArchive} from '../../lib/company-facts-archive-readonly.mjs';
import {readStoredSubmissionIndex} from '../../lib/company-stored-filing-source.mjs';
import {buildCompanyFilingCandidate} from '../../lib/ionq-filing-candidate.mjs';
export function inspectMissingFinancialTags(zip,dir,asOf){
 const observedDate=new Date().toISOString().slice(0,10),idx=readStoredSubmissionIndex(dir,{observedDate,asOf});
 return withCompanyFactsArchive(zip,read=>({observedDate,asOf,results:['ADI','ADP'].map(ticker=>{
  const {identity,calendar}=idx.resolve({ticker,exchange:'NASDAQ'});
  if(identity.status!=='RESOLVED'||calendar?.status!=='FIXED_MONTH_END_CANDIDATE')return {ticker,status:'NOT_READY'};
  const doc=read(identity.cik),c=buildCompanyFilingCandidate(doc,asOf,identity,calendar);
  const tags=[];
  for(const [ns,items] of Object.entries(doc?.facts??{}))for(const [tag,fact] of Object.entries(items)){
   if(!/income|profit|equity|cash|share|revenue|expense|loss|noncontrolling|liabilit|asset/i.test(tag))continue;
   const rows=[];
   for(const [unit,values] of Object.entries(fact.units??{}))if(Array.isArray(values))for(const x of values)if(x.accn===c.accession&&x.filed===c.filed&&Number.isFinite(x.val)&&x.end>=c.periodEnd&&x.end<=x.filed)rows.push({unit,start:x.start??null,end:x.end,form:x.form});
   if(rows.length)tags.push({ns,tag,label:String(fact.label??'').slice(0,250),description:String(fact.description??'').slice(0,600),rows:rows.slice(0,8)});
  }
  return {ticker,status:c.status,periodEnd:c.periodEnd,filed:c.filed,availableFields:c.availableFields,missing:c.fields?.filter(f=>!f.available).map(({id,tag,unit})=>({id,tag,unit}))??[],tags:tags.slice(0,300)};
 }),providerCalls:0,operationalWrites:0,publicationAllowed:false}));
}
