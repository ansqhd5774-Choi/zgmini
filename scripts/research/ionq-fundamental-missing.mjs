// D123: six previously missing baseline inputs only; no changes to existing history contract.
import {withCompanyFactsArchive} from '../../lib/company-facts-archive-readonly.mjs';
export function inspectMissingFundamentalInputs(doc,prior,asOf){
 const day=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(Date.parse(s)).toISOString().slice(0,10)===s;
 if(!day(asOf)||String(doc?.cik).padStart(10,'0')!=='0001824920'||prior?.ticker!=='IONQ'||prior.asOf!==asOf||prior.status!=='CANDIDATE'||!Array.isArray(prior.series)||!Array.isArray(prior.derived))throw Error('IONQ_MISSING_INPUT_INVALID');
 const defs=[['researchIntensity','researchDevelopment','RevenueFromContractWithCustomerExcludingAssessedTax','percent'],['freeCashFlow','capitalExpenditure','NetCashProvidedByUsedInOperatingActivities','USD']];
 const results=[];
 for(const [id,leftId,tag,unit] of defs){
  const left=prior.series.find(s=>s.id===leftId),d=prior.derived.find(s=>s.id===id),rows=doc.facts?.['us-gaap']?.[tag]?.units?.USD??[];
  if(!left||!d||!Array.isArray(rows)||rows.length>20000)throw Error('IONQ_MISSING_INPUT_INVALID');
  for(const p of d.points.filter(x=>x.value===null&&x.reason==='MISSING_INPUT')){
   const found=left.points.filter(x=>x.start===p.start&&x.end===p.end);
   if(found.length!==1||found[0].method!=='REPORTED'||found[0].sources?.length!==1||!Number.isSafeInteger(found[0].value))throw Error('IONQ_MISSING_INPUT_INVALID');
   const a=found[0],s=a.sources[0];
   const candidates=rows.filter(r=>r?.start===p.start&&r.end===p.end&&Number.isSafeInteger(r.val)&&day(r.filed)&&r.filed>=r.end&&r.filed<=asOf&&['10-Q','10-K','10-Q/A','10-K/A'].includes(r.form)&&/^\d{10}-\d{2}-\d{6}$/.test(r.accn??''));
   const exact=candidates.filter(r=>r.accn===s.accession&&r.filed===s.filed&&r.form===s.form);
   const values=new Set(exact.map(r=>r.val));
   const latestDate=candidates.map(r=>r.filed).sort().at(-1),latestValues=new Set(candidates.filter(r=>r.filed===latestDate).map(r=>r.val));
   let reason=!exact.length?'NO_MATCHING_FILING':values.size!==1?'CONFLICT':latestValues.size!==1||!latestValues.has(exact[0].val)?'LATER_VALUE_CONFLICT':id==='researchIntensity'&&exact[0].val<=0?'NONPOSITIVE_DENOMINATOR':null;
   let value=reason?null:id==='researchIntensity'?a.value/exact[0].val*100:exact[0].val-a.value;
   if(!reason&&(!Number.isFinite(value)||unit==='USD'&&!Number.isSafeInteger(value))){reason='INVALID_RESULT';value=null;}
   results.push({id,unit,start:p.start,end:p.end,value,reason,available:Number(value!==null),observedRows:candidates.length,exactRows:exact.length,sources:reason?[]:[s,{start:p.start,end:p.end,value:exact[0].val,accession:exact[0].accn,filed:exact[0].filed,form:exact[0].form}]});
  }
 }
 return {status:'CANDIDATE',ticker:'IONQ',asOf,results,count:{total:results.length,valid:results.filter(x=>x.available===1).length,missing:results.filter(x=>x.available===0).length},providerCalls:0,operationalWrites:0,publicationAllowed:false};
}
export function inspectStoredMissingFundamentalInputs(file,prior,asOf){return withCompanyFactsArchive(file,read=>inspectMissingFundamentalInputs(read('0001824920'),prior,asOf));}
