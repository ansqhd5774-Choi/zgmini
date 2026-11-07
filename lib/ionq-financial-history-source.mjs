// #1883: operational history input from one IONQ CompanyFacts entry.
// Keep all filing vintages needed by the tested pure history calculator.
import {withCompanyFactsArchive} from './company-facts-archive-readonly.mjs';
import {buildIonqFinancialHistory} from './ionq-financial-history.mjs';
const CIK='0001824920';
const definitions=[
 ['revenue','USD','us-gaap',['RevenueFromContractWithCustomerExcludingAssessedTax']],
 ['netIncome','USD','us-gaap',['NetIncomeLoss','ProfitLoss']],
 ['operatingIncome','USD','us-gaap',['OperatingIncomeLoss']],
 ['assets','USD','us-gaap',['Assets']],
 ['liabilities','USD','us-gaap',['Liabilities']],
 ['equity','USD','us-gaap',['StockholdersEquity']],
 ['cash','USD','us-gaap',['CashAndCashEquivalentsAtCarryingValue']],
 ['operatingCashFlow','USD','us-gaap',['NetCashProvidedByUsedInOperatingActivities']],
 ['eps','USD/shares','us-gaap',['EarningsPerShareBasic']],
 ['shares','shares',null,['EntityCommonStockSharesOutstanding','CommonStockSharesOutstanding']]
];
const day=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(Date.parse(s)).toISOString().slice(0,10)===s;
export function buildIonqHistoryFromFacts(doc,asOf){
 if(!day(asOf)||!doc?.facts||String(doc.cik).padStart(10,'0')!==CIK)throw Error('IONQ_HISTORY_SOURCE_INVALID');
 // The annual baseline is the oldest complete FY; quarterly history begins the next year.
 // Preserve the prior baseline's year-end, even after a calendar-year transition.
 const cutoff=String(Number(asOf.slice(0,4))-3)+'-12-31';
 const financials=definitions.map(([field,unit,ns,tags])=>{
  const observations=[];
  for(const tag of tags){
   const namespace=ns??(tag==='EntityCommonStockSharesOutstanding'?'dei':'us-gaap');
   const rows=doc.facts?.[namespace]?.[tag]?.units?.[unit]??[];
   if(!Array.isArray(rows)||rows.length>20000)throw Error('IONQ_HISTORY_SOURCE_LIMIT');
   for(const r of rows){
    if(!day(r?.end)||r.end<cutoff||!day(r.filed)||r.end>r.filed||r.filed>asOf||!Number.isFinite(r.val)||!['10-Q','10-K','10-Q/A','10-K/A'].includes(r.form)||!/^\d{10}-\d{2}-\d{6}$/.test(r.accn??'')||r.start!==undefined&&(!day(r.start)||r.start>r.end))continue;
    observations.push({namespace,tag,unit,start:r.start??null,end:r.end,filed:r.filed,form:r.form,accession:r.accn,value:r.val});
   }
  }
  return {field,unit,observations};
 });
 return buildIonqFinancialHistory({ticker:'IONQ',cik:CIK,asOf,financials},asOf);
}
export function readIonqFinancialHistory(zip,asOf){
 return withCompanyFactsArchive(zip,read=>buildIonqHistoryFromFacts(read(CIK),asOf));
}
