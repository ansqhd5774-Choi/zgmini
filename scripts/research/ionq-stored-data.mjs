// #1883 D044: only IONQ, no universe join, no provider calls or publication.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {withCompanyFactsArchive} from './company-facts-archive-readonly.mjs';
const CIK='0001824920',TICKER='IONQ';
const fields={
 revenue:['USD',['RevenueFromContractWithCustomerExcludingAssessedTax','Revenues','SalesRevenueNet']],
 netIncome:['USD',['NetIncomeLoss','ProfitLoss']],
 operatingIncome:['USD',['OperatingIncomeLoss']],
 assets:['USD',['Assets']],
 liabilities:['USD',['Liabilities']],
 equity:['USD',['StockholdersEquity']],
 cash:['USD',['CashAndCashEquivalentsAtCarryingValue']],
 operatingCashFlow:['USD',['NetCashProvidedByUsedInOperatingActivities']],
 eps:['USD/shares',['EarningsPerShareBasic']],
 shares:['shares',['EntityCommonStockSharesOutstanding','CommonStockSharesOutstanding']]
};
const day=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(Date.parse(s)).toISOString().slice(0,10)===s;
function readJson(file,max){
 const s=fs.lstatSync(file);if(!s.isFile()||s.isSymbolicLink()||s.size<1||s.size>max)throw Error('INPUT_FILE_INVALID');
 const bytes=fs.readFileSync(file);return {bytes,doc:JSON.parse(bytes.toString('utf8'))};
}
export function selectIonqFacts(doc,asOf){
 if(!day(asOf))throw Error('AS_OF_INVALID');
 if(doc!==null&&(String(doc?.cik).padStart(10,'0')!==CIK||!doc.facts||typeof doc.facts!=='object'))throw Error('IONQ_FACTS_INVALID');
 const cutoff=new Date(Date.parse(asOf)-3*365*86400000).toISOString().slice(0,10);
 return Object.entries(fields).map(([field,[unit,tags]])=>{
  const seen=new Map();
  for(const ns of ['us-gaap','dei'])for(const tag of tags){
   const rows=doc?.facts?.[ns]?.[tag]?.units?.[unit];if(!Array.isArray(rows))continue;
   for(const row of rows){
    if(!Number.isFinite(row?.val)||!day(row.end)||!day(row.filed)||row.end>row.filed||row.filed>asOf||row.end<cutoff||!['10-K','10-Q','10-K/A','10-Q/A'].includes(row.form)||row.start!==undefined&&(!day(row.start)||row.start>row.end))continue;
    const key=JSON.stringify([row.start??null,row.end,ns,tag]);const prev=seen.get(key);
    const entry={namespace:ns,tag,unit,start:row.start??null,end:row.end,filed:row.filed,form:row.form,accession:row.accn??null,value:row.val};
    if(!prev||entry.filed>prev.filed)seen.set(key,entry);
    else if(entry.filed===prev.filed&&entry.value!==prev.value)throw Error('IONQ_FACT_CONFLICT');
   }
  }
  const observations=[...seen.values()].sort((a,b)=>b.end.localeCompare(a.end)||b.filed.localeCompare(a.filed)||a.tag.localeCompare(b.tag));
  return {field,unit,available:Number(observations.length>0),observations};
 });
}
export function readStoredIonq(stockFile,receiptFile,factsZip,submissionsDir,asOf){
 if(!day(asOf))throw Error('AS_OF_INVALID');
 const {bytes,doc:p}=readJson(stockFile,32*1024*1024),{doc:r}=readJson(receiptFile,32768);
 if(r.schema!=='ZGMINI_MP_PAID_FILE_V1'||r.plan!=='full'||r.assetType!=='stock_daily'||r.projectionSha256!==createHash('sha256').update(bytes).digest('hex')||p.sha256!==r.sha256||!Array.isArray(p.rows)||p.rows.length!==r.rows||!day(r.date)||r.date>asOf)throw Error('STOCK_PROJECTION_RECEIPT_MISMATCH');
 const matched=p.rows.filter(row=>row?.symbol===TICKER);
 if(matched.length>1)throw Error('IONQ_PRICE_DUPLICATE');
 const row=matched[0];const priceAvailable=Number(!!row&&row.date===r.date&&Number.isFinite(row.close)&&row.close>0&&Number.isFinite(row.volume)&&row.volume>=0);
 let submission=null;
 try{const {doc}=readJson(path.join(submissionsDir,'CIK'+CIK+'.json'),32*1024*1024);
  if(String(doc?.cik).padStart(10,'0')!==CIK||!doc.filings||!Array.isArray(doc.tickers)||!doc.tickers.includes(TICKER))throw Error('IONQ_SUBMISSION_INVALID');
  submission={name:doc.name??null,sic:doc.sic??null,tickers:doc.tickers,exchanges:doc.exchanges??[]};
 }catch(e){if(e.code!=='ENOENT')throw e;}
 const result=withCompanyFactsArchive(factsZip,readFacts=>{const facts=readFacts(CIK);return {factsAvailable:Number(facts!==null),financials:selectIonqFacts(facts,asOf)}});
 return {outcome:'CANDIDATE',ticker:TICKER,cik:CIK,asOf,stockObservationDate:r.date,submission,financials:result.financials,checks:[{factsAvailable:result.factsAvailable,submissionAvailable:Number(!!submission),priceAvailable,availableFields:result.financials.filter(x=>x.available).length}],providerCalls:0,operationalWrites:0,publicationAllowed:false};
}
