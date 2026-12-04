// #1883: inspect only the seven unresolved IONQ history slots in the existing SEC ZIP.
import {withCompanyFactsArchive} from './company-facts-archive-readonly.mjs';
const CIK='0001824920';
const tags=[
 ['revenue','RevenueFromContractWithCustomerExcludingAssessedTax','USD'],
 ['operatingIncome','OperatingIncomeLoss','USD'],
 ['parentIncome','NetIncomeLoss','USD'],
 ['consolidatedIncome','ProfitLoss','USD'],
 ['operatingCashFlow','NetCashProvidedByUsedInOperatingActivities','USD'],
 ['basicEps','EarningsPerShareBasic','USD/shares']
];
const dates=[['2025-01-01','2025-12-31'],['2025-01-01','2025-09-30'],['2025-01-01','2025-03-31'],['2025-04-01','2025-06-30'],['2025-07-01','2025-09-30'],['2025-10-01','2025-12-31']];
export function inspectIonqHistoryVintages(zip,asOf){
 if(asOf!=='2026-12-04')throw Error('IONQ_HISTORY_AUDIT_DATE');
 return withCompanyFactsArchive(zip,read=>{
  const d=read(CIK);if(!d||String(d.cik).padStart(10,'0')!==CIK)throw Error('IONQ_HISTORY_IDENTITY');
  const series=tags.map(([id,tag,unit])=>{
   const wanted=id==='basicEps'?[['2024-10-01','2024-12-31'],['2025-10-01','2025-12-31']]:dates;
   const rows=(d.facts?.['us-gaap']?.[tag]?.units?.[unit]??[]).filter(r=>wanted.some(([s,e])=>r.start===s&&r.end===e)&&Number.isFinite(r.val)&&typeof r.filed==='string'&&r.end<=r.filed&&r.filed<=asOf&&['10-Q','10-K','10-Q/A','10-K/A'].includes(r.form)&&/^\d{10}-\d{2}-\d{6}$/.test(r.accn??'')).map(r=>({start:r.start,end:r.end,filed:r.filed,accession:r.accn,form:r.form,value:r.val}));
   rows.sort((a,b)=>a.end.localeCompare(b.end)||a.start.localeCompare(b.start)||a.filed.localeCompare(b.filed)||a.accession.localeCompare(b.accession));
   return {id,tag,unit,rows};
  });
  return {status:'CANDIDATE',ticker:'IONQ',cik:CIK,asOf,series,providerCalls:0,operationalWrites:0,publicationAllowed:false};
 });
}
