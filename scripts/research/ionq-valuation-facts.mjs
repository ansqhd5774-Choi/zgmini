// #1883 D222: inspect bounded SEC inputs, do not infer absent debt is zero.
import {withCompanyFactsArchive} from '../../lib/company-facts-archive-readonly.mjs';
import {buildIonqFilingCandidate} from '../../lib/ionq-filing-candidate.mjs';
const defs=[
 ['epsBasic','EarningsPerShareBasic','USD/shares','duration'],
 ['epsDiluted','EarningsPerShareDiluted','USD/shares','duration'],
 ['weightedBasic','WeightedAverageNumberOfSharesOutstandingBasic','shares','duration'],
 ['weightedDiluted','WeightedAverageNumberOfDilutedSharesOutstanding','shares','duration'],
 ['debtCurrent','LongTermDebtCurrent','USD','balance'],
 ['debtNoncurrent','LongTermDebtNoncurrent','USD','balance'],
 ['debtCombined','LongTermDebtAndFinanceLeaseObligations','USD','balance'],
 ['shortBorrowings','ShortTermBorrowings','USD','balance'],
 ['financeLeaseCurrent','FinanceLeaseLiabilityCurrent','USD','balance'],
 ['financeLeaseNoncurrent','FinanceLeaseLiabilityNoncurrent','USD','balance'],
 ['operatingLeaseCurrent','OperatingLeaseLiabilityCurrent','USD','balance'],
 ['operatingLeaseNoncurrent','OperatingLeaseLiabilityNoncurrent','USD','balance'],
 ['preferredEquity','PreferredStockValue','USD','balance'],
 ['noncontrollingInterest','MinorityInterest','USD','balance'],
 ['cash','CashAndCashEquivalentsAtCarryingValue','USD','balance'],
 ['shortInvestments','ShortTermInvestments','USD','balance'],
 ['marketableSecurities','MarketableSecuritiesCurrent','USD','balance']
];
export function inspectIonqValuationFacts(doc,asOf){
 if(String(doc?.cik).padStart(10,'0')!=='0001824920'||!doc.facts)throw Error('IDENTITY_INVALID');
 const a=buildIonqFilingCandidate(doc,asOf);
 if(a.periodEnd!=='2026-09-30'||a.accession!=='0001193125-26-449829'||a.filed!=='2026-11-05')throw Error('ANCHOR_CHANGED');
 const validDay=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(Date.parse(x)).toISOString().slice(0,10)===x;
 const start='2025-10-01';
 const fields=defs.map(([id,tag,unit,kind])=>{
 const raw=doc.facts['us-gaap']?.[tag]?.units?.[unit];
 if(raw!==undefined&&(!Array.isArray(raw)||raw.length>20000))throw Error('TAG_SCOPE_INVALID');
 const rows=(raw??[]).filter(x=>Number.isFinite(x.val)&&(unit==='USD/shares'||Number.isSafeInteger(x.val))&&(kind!=='balance'||x.val>=0)&&validDay(x.end)&&validDay(x.filed)&&x.end<=x.filed&&x.filed<=asOf&&x.end<=a.periodEnd&&x.end>='2025-09-30'&&/^\d{10}-\d{2}-\d{6}$/.test(x.accn??'')&&['10-Q','10-Q/A','10-K','10-K/A'].includes(x.form)&&(kind==='balance'?x.start===undefined:validDay(x.start)&&x.start<=x.end));
 const pack=list=>{const values=new Set(list.map(x=>x.val));return {available:Number(values.size===1),value:values.size===1?list[0].val:null,reason:values.size===1?null:values.size?'CONFLICT':'NOT_REPORTED',sources:values.size===1?list.map(x=>({start:x.start??null,end:x.end,filed:x.filed,accession:x.accn,form:x.form})):[]};};
 const exact=rows.filter(x=>x.accn===a.accession&&x.filed===a.filed&&x.form===a.form&&x.end===a.periodEnd&&(kind==='balance'||x.start===start));
 const periods=kind==='duration'?[[ '2025-01-01','2025-12-31'],['2025-01-01','2025-09-30'],['2025-10-01','2025-12-31'],['2026-01-01','2026-09-30'],[start,a.periodEnd]].map(([s,e])=>{const list=rows.filter(x=>x.start===s&&x.end===e);const latest=list.map(x=>x.filed).sort().at(-1);return {start:s,end:e,...pack(list.filter(x=>x.filed===latest))};}):[];
 return {id,tag,unit,kind,anchor:pack(exact),periods};
 });
 return {status:'CANDIDATE',ticker:'IONQ',asOf,anchor:{periodEnd:a.periodEnd,filed:a.filed,accession:a.accession},fields,providerCalls:0,operationalWrites:0,publicationAllowed:false};
}
export function inspectStoredIonqValuationFacts(file,asOf){return withCompanyFactsArchive(file,read=>inspectIonqValuationFacts(read('0001824920'),asOf));}
