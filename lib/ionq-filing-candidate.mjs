// #1883: shared fixed-month-end fiscal-year SEC filing candidate with legacy IONQ adapter.
// No network, new schedule, publication, or changes to the earnings universe.
import {withCompanyFactsArchive} from './company-facts-archive-readonly.mjs';
import {normalizeCompanyCik,normalizeCompanyTicker,normalizeCompanyExchange} from './company-security-identity.mjs';
import {fiscalCalendar,matchFiscalAnchor,matchReportedWeekAnchor} from './company-fiscal-calendar.mjs';
const CIK='0001824920';
const IONQ=Object.freeze({status:'RESOLVED',ticker:'IONQ',exchange:'NYSE',cik:CIK,securityKey:'NYSE|IONQ',issuerKey:'SEC:'+CIK});
function validateIdentity(identity){
 const cik=normalizeCompanyCik(identity?.cik),ticker=normalizeCompanyTicker(identity?.ticker),exchange=normalizeCompanyExchange(identity?.exchange);
 if(identity?.status!=='RESOLVED'||!cik||!exchange||!/^[A-Z0-9][A-Z0-9-]{0,19}$/.test(ticker)||identity.securityKey!==exchange+'|'+ticker||identity.issuerKey!=='SEC:'+cik)throw Error('COMPANY_IDENTITY_INVALID');
 return {cik,ticker};
}
const validDay=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(Date.parse(s)).toISOString().slice(0,10)===s;
const fieldDefs=[
 ['revenue','RevenueFromContractWithCustomerExcludingAssessedTax','USD','duration'],
 ['operatingIncome','OperatingIncomeLoss','USD','duration'],
 ['parentIncome','NetIncomeLoss','USD','duration'],
 ['consolidatedIncome','ProfitLoss','USD','duration'],
 ['basicEps','EarningsPerShareBasic','USD/shares','duration'],
 ['assets','Assets','USD','balance'],['liabilities','Liabilities','USD','balance'],
 ['parentEquity','StockholdersEquity','USD','balance'],
 ['totalEquity','StockholdersEquityIncludingPortionAttributableToNoncontrollingInterest','USD','balance'],
 ['cash','CashAndCashEquivalentsAtCarryingValue','USD','balance'],
 ['operatingCashFlow','NetCashProvidedByUsedInOperatingActivities','USD','ytd'],
 ['shares','EntityCommonStockSharesOutstanding','shares','cover']
];
const accession=s=>typeof s==='string'&&/^\d{10}-\d{2}-\d{6}$/.test(s);
export function buildCompanyFilingCandidate(doc,asOf,identity,{fiscalYearEnd}={}){
 const {cik,ticker}=validateIdentity(identity);
 if(!validDay(asOf))throw Error('INVALID_AS_OF');
 const calendar=fiscalCalendar(fiscalYearEnd);
 if(!calendar)return {status:'UNSUPPORTED_FISCAL_CALENDAR',ticker,cik,publicationAllowed:false};
 if(doc===null)return {status:'MISSING',ticker,cik,publicationAllowed:false};
 if(normalizeCompanyCik(doc?.cik)!==cik||!doc.facts)throw Error('COMPANY_FACTS_IDENTITY_INVALID');
 const observations=(ns,tag,unit)=>(doc.facts?.[ns]?.[tag]?.units?.[unit]??[]).filter(r=>Number.isFinite(r?.val)&&validDay(r.end)&&validDay(r.filed)&&r.end<=r.filed&&r.filed<=asOf&&accession(r.accn)&&['10-K','10-Q','10-K/A','10-Q/A'].includes(r.form)&&(r.start===undefined||validDay(r.start)&&r.start<=r.end));
 const revenue=observations('us-gaap',fieldDefs[0][1],'USD');
 const periodFor=r=>matchFiscalAnchor(r,calendar)??matchReportedWeekAnchor(r,revenue,calendar);
 const anchors=revenue.filter(r=>periodFor(r));
 anchors.sort((a,b)=>b.end.localeCompare(a.end)||b.filed.localeCompare(a.filed)||b.accn.localeCompare(a.accn));
 const anchor=anchors[0];if(!anchor)return {status:'MISSING',ticker,cik,publicationAllowed:false};
 const fields=fieldDefs.map(([id,tag,unit,kind])=>{
  const rows=observations(kind==='cover'?'dei':'us-gaap',tag,unit).filter(r=>r.accn===anchor.accn&&r.filed===anchor.filed&&r.form===anchor.form&&(
   kind==='cover'?r.start===undefined&&r.end>=anchor.end:
   r.end===anchor.end&&(kind==='balance'?r.start===undefined:r.start===(kind==='ytd'?periodFor(anchor).fyStart:anchor.start))
  ));
  rows.sort((a,b)=>b.end.localeCompare(a.end));
  const row=rows[0];
  const conflict=row&&rows.some(r=>r.end===row.end&&r.start===row.start&&r.val!==row.val);
  return {id,tag,unit,available:Number(!!row&&!conflict),value:row&&!conflict?row.val:null,start:row&&!conflict?row.start??null:null,end:row&&!conflict?row.end:null};
 });
 const count=fields.filter(f=>f.available).length;
 return {status:count===fields.length?'CANDIDATE':'PARTIAL',ticker,cik,asOf,form:anchor.form,periodEnd:anchor.end,filed:anchor.filed,accession:anchor.accn,source:'https://www.sec.gov/Archives/edgar/data/'+Number(cik)+'/'+anchor.accn.replace(/-/g,'')+'/'+anchor.accn+'-index.htm',fields,availableFields:count,providerCalls:0,operationalWrites:0,publicationAllowed:false};
}
export function readCompanyFilingCandidate(factsZip,asOf,identity,options){
 const {cik}=validateIdentity(identity);
 if(!fiscalCalendar(options?.fiscalYearEnd))return buildCompanyFilingCandidate(null,asOf,identity,options);
 return withCompanyFactsArchive(factsZip,readFacts=>buildCompanyFilingCandidate(readFacts(cik),asOf,identity,options));
}
export function buildIonqFilingCandidate(doc,asOf){
 if(validDay(asOf)&&doc!==null&&(String(doc?.cik).padStart(10,'0')!==CIK||!doc.facts))throw Error('IONQ_IDENTITY_INVALID');
 return buildCompanyFilingCandidate(doc,asOf,IONQ,{fiscalYearEnd:'1231'});
}
export function readIonqFilingCandidate(factsZip,asOf){
 return withCompanyFactsArchive(factsZip,readFacts=>buildIonqFilingCandidate(readFacts(CIK),asOf));
}
