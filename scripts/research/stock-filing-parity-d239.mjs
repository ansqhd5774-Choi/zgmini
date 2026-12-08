// Temporary research comparison: baseline pinned to blob b594feed418857b90b8bba09c7ee0af40c8be22b; no operating writes.
import {withCompanyFactsArchive} from '../../lib/company-facts-archive-readonly.mjs';
import {buildIonqFilingCandidate,buildCompanyFilingCandidate} from '../../lib/ionq-filing-candidate.mjs';
import {createCompanyIdentityResolver} from '../../lib/company-security-identity.mjs';
import {isDeepStrictEqual} from 'node:util';
// #1883: IONQ only. Convert a single SEC CompanyFacts document to a dated candidate.
// No network, new schedule, publication, or changes to the earnings universe.

const CIK='0001824920';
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
function baseline(doc,asOf){
 if(!validDay(asOf))throw Error('INVALID_AS_OF');
 if(doc===null)return {status:'MISSING',ticker:'IONQ',cik:CIK,publicationAllowed:false};
 if(String(doc?.cik).padStart(10,'0')!==CIK||!doc.facts)throw Error('IONQ_IDENTITY_INVALID');
 const observations=(ns,tag,unit)=>(doc.facts?.[ns]?.[tag]?.units?.[unit]??[]).filter(r=>Number.isFinite(r?.val)&&validDay(r.end)&&validDay(r.filed)&&r.end<=r.filed&&r.filed<=asOf&&accession(r.accn)&&['10-K','10-Q','10-K/A','10-Q/A'].includes(r.form)&&(r.start===undefined||validDay(r.start)&&r.start<=r.end));
 const revenue=observations('us-gaap',fieldDefs[0][1],'USD');
 const anchors=revenue.filter(r=>r.start&&((r.form.startsWith('10-K')&&r.start===r.end.slice(0,4)+'-01-01'&&r.end.endsWith('-12-31'))||(r.form.startsWith('10-Q')&&['01-01:03-31','04-01:06-30','07-01:09-30'].includes(r.start.slice(5)+':'+r.end.slice(5))&&r.start.slice(0,4)===r.end.slice(0,4))));
 anchors.sort((a,b)=>b.end.localeCompare(a.end)||b.filed.localeCompare(a.filed)||b.accn.localeCompare(a.accn));
 const anchor=anchors[0];if(!anchor)return {status:'MISSING',ticker:'IONQ',cik:CIK,publicationAllowed:false};
 const fields=fieldDefs.map(([id,tag,unit,kind])=>{
  const rows=observations(kind==='cover'?'dei':'us-gaap',tag,unit).filter(r=>r.accn===anchor.accn&&r.filed===anchor.filed&&r.form===anchor.form&&(
   kind==='cover'?r.start===undefined&&r.end>=anchor.end:
   r.end===anchor.end&&(kind==='balance'?r.start===undefined:r.start===(kind==='ytd'?anchor.end.slice(0,4)+'-01-01':anchor.start))
  ));
  rows.sort((a,b)=>b.end.localeCompare(a.end));
  const row=rows[0];
  const conflict=row&&rows.some(r=>r.end===row.end&&r.start===row.start&&r.val!==row.val);
  return {id,tag,unit,available:Number(!!row&&!conflict),value:row&&!conflict?row.val:null,start:row&&!conflict?row.start??null:null,end:row&&!conflict?row.end:null};
 });
 const count=fields.filter(f=>f.available).length;
 return {status:count===fields.length?'CANDIDATE':'PARTIAL',ticker:'IONQ',cik:CIK,asOf,form:anchor.form,periodEnd:anchor.end,filed:anchor.filed,accession:anchor.accn,source:'https://www.sec.gov/Archives/edgar/data/1824920/'+anchor.accn.replace(/-/g,'')+'/'+anchor.accn+'-index.htm',fields,availableFields:count,providerCalls:0,operationalWrites:0,publicationAllowed:false};
}

export function compareStoredFilingParity(zip,asOf){return withCompanyFactsArchive(zip,read=>{const doc=read(CIK);if(!doc)throw Error('IONQ_FACTS_MISSING');const identity=createCompanyIdentityResolver({fields:['cik','ticker','exchange'],data:[[1824920,'IONQ','NYSE']]},{asOf}).resolve({ticker:'IONQ',exchange:'NYSE'});const before=baseline(doc,asOf),after=buildIonqFilingCandidate(doc,asOf),shared=buildCompanyFilingCandidate(doc,asOf,identity,{fiscalYearEnd:'1231'});if(!Array.isArray(before.fields)||before.fields.length!==12||!before.availableFields)throw Error('BASELINE_NO_FIELDS');if(!isDeepStrictEqual(before,after)||!isDeepStrictEqual(before,shared))throw Error('FILING_PARITY_FAILED');return {status:'MATCH',asOf,periodEnd:before.periodEnd,filed:before.filed,availableFields:before.availableFields,checks:before.fields.map(x=>({id:x.id,match:1,available:x.available})),providerCalls:0,operationalWrites:0,publicationAllowed:false};});}
