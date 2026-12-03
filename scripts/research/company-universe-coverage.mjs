// #1883 research-only offline coverage. No network, production mutation or raw output.
// Caller supplies a reviewed security universe; raw exchange rows are not a company count.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {withCompanyFactsArchive,observeCompanyFacts} from './company-facts-archive-readonly.mjs';
function normalizeTicker(s){return typeof s==='string'?s.trim().toUpperCase().replace(/\./g,'-'):''}
function normalizeExchange(s){const k=String(s??'').trim().toUpperCase();return ({NASDAQ:'NASDAQ',NYSE:'NYSE','NYSE AMERICAN':'NYSE AMERICAN',AMEX:'NYSE AMERICAN','NYSE MKT':'NYSE AMERICAN'})[k]??k}
export function inspectCoverage({universe,sec,stockRows,readFacts,readSubmission,asOf}){
 if(!Array.isArray(universe)||!universe.length||!Array.isArray(sec?.fields)||!Array.isArray(sec?.data)||!Array.isArray(stockRows)||!/^\d{4}-\d{2}-\d{2}$/.test(asOf))throw Error('INVALID_INPUT');
 const fields=sec.fields.map(x=>String(x).toLowerCase()),ix=['cik','ticker','exchange'].map(k=>fields.indexOf(k));if(ix.some(i=>i<0))throw Error('SEC_FIELDS_MISSING');
 const map=new Map(),prices=new Map(),seen=new Set(),issuerCache=new Map(),issuers=new Set(),groups={};
 for(const row of sec.data){const [c,t,e]=ix.map(i=>row[i]);const cik=String(c).padStart(10,'0'),key=normalizeTicker(t);if(!/^\d{10}$/.test(cik)||!key)continue;const a=map.get(key)??[];a.push({cik,exchange:normalizeExchange(e)});map.set(key,a)}
 for(const row of stockRows){const key=normalizeTicker(row.symbol);if(!key)continue;const a=prices.get(key)??[];a.push(row);prices.set(key,a)}
 const aliases={revenue:['RevenueFromContractWithCustomerExcludingAssessedTax','Revenues','SalesRevenueNet','Revenue','InterestAndDividendIncomeOperating'],netIncome:['NetIncomeLoss','ProfitLoss'],operatingIncome:['OperatingIncomeLoss','ProfitLossFromOperatingActivities'],assets:['Assets'],liabilities:['Liabilities'],equity:['StockholdersEquity','Equity'],cash:['CashAndCashEquivalentsAtCarryingValue','CashAndCashEquivalents'],operatingCashFlow:['NetCashProvidedByUsedInOperatingActivities','CashFlowsFromUsedInOperatingActivities'],eps:['EarningsPerShareBasic','BasicEarningsLossPerShare'],shares:['EntityCommonStockSharesOutstanding','CommonStockSharesOutstanding','NumberOfSharesOutstanding']};
 const fieldNames=Object.keys(aliases);
 if(!Number.isFinite(Date.parse(asOf))||new Date(Date.parse(asOf)).toISOString().slice(0,10)!==asOf)throw Error('INVALID_AS_OF');
 const cutoff=new Date(Date.parse(asOf)-365*86400000).toISOString().slice(0,10);
 const fresh=()=>({securities:0,priceAvailable:0,priceMissing:0,priceAmbiguous:0,priceInvalid:0,cikMatched:0,cikMissing:0,cikAmbiguous:0,cikExchangeMismatch:0,submissionAvailable:0,submissionMissing:0,submissionInvalid:0,factsAvailable:0,factsMissing:0,factsInvalid:0,fields:Object.fromEntries(fieldNames.map(k=>[k,0])),recentFields:Object.fromEntries(fieldNames.map(k=>[k,0]))});
 const total=fresh();
 function issuer(cik){
  if(issuerCache.has(cik))return issuerCache.get(cik);
  let f=null,s=null,fs='missing',ss='missing';try{f=readFacts(cik);fs=f===null?'missing':String(f?.cik).padStart(10,'0')===cik&&f.facts&&typeof f.facts==='object'?'available':'invalid'}catch{fs='invalid'}
  try{s=readSubmission(cik);ss=s===null?'missing':String(s?.cik).padStart(10,'0')===cik&&s.filings&&typeof s.filings==='object'?'available':'invalid'}catch{ss='invalid'}
  const sic=ss==='available'&&/^\d{4}$/.test(String(s.sic).padStart(4,'0'))?String(s.sic).padStart(4,'0'):'UNKNOWN';
  const observations=fs==='available'?observeCompanyFacts(f,asOf,cutoff):{};
  const valid=Object.fromEntries(fieldNames.map(k=>[k,!!observations[k]?.historical]));
  const recent=Object.fromEntries(fieldNames.map(k=>[k,!!observations[k]?.recentPeriod]));
  const out={fs,ss,sic,valid,recent};issuerCache.set(cik,out);return out;
 }
 function add(t,p,m,info){t.securities++;t[p]++;t[m]++;if(info){t[({available:'factsAvailable',missing:'factsMissing',invalid:'factsInvalid'})[info.fs]]++;t[({available:'submissionAvailable',missing:'submissionMissing',invalid:'submissionInvalid'})[info.ss]]++;for(const k of fieldNames){if(info.valid[k])t.fields[k]++;if(info.recent[k])t.recentFields[k]++}}}
 for(const item of universe){const key=normalizeTicker(item?.ticker),ex=normalizeExchange(item?.exchange);if(!key||!ex||seen.has(key))throw Error('UNIVERSE_IDENTITY_INVALID_OR_DUPLICATE');seen.add(key);
  const pr=prices.get(key)??[];const p=pr.length===0?'priceMissing':pr.length>1?'priceAmbiguous':Number.isFinite(pr[0].close)&&pr[0].close>0&&Number.isFinite(pr[0].volume)&&pr[0].volume>=0?'priceAvailable':'priceInvalid';
  const rows=map.get(key)??[],matches=[...new Set(rows.filter(x=>x.exchange===ex).map(x=>x.cik))];let m=rows.length===0?'cikMissing':matches.length===0?'cikExchangeMismatch':matches.length>1?'cikAmbiguous':'cikMatched',info=null;
  if(m==='cikMatched'){issuers.add(matches[0]);info=issuer(matches[0])}
  const g=info?.sic??'UNKNOWN';groups[g]??=fresh();add(total,p,m,info);add(groups[g],p,m,info);
 }
 return {schema:'ZGMINI_COMPANY_COVERAGE_RESEARCH_V1',asOf,cutoff,scope:'USER_SELECTED_SECURITY_UNIVERSE',evidence:'AT_LEAST_ONE_FILED_OBSERVATION_NOT_LATEST_PERIOD_OR_COMPLETE_HISTORY',uniqueMatchedIssuers:issuers.size,total,bySic:groups};
}
const json=p=>JSON.parse(fs.readFileSync(p,'utf8'));
function localDocument(dir,cik){try{return json(path.join(dir,'CIK'+cik+'.json'))}catch(e){if(e.code==='ENOENT')return null;throw e}}
export function runOffline({universeFile,secMappingFile,stockFile,receiptFile,factsDir,factsZip,submissionsDir,asOf}){
 const bytes=fs.readFileSync(stockFile),receipt=json(receiptFile),projection=JSON.parse(bytes.toString('utf8'));
 const digest=createHash('sha256').update(bytes).digest('hex');
 if(receipt.schema!=='ZGMINI_MP_PAID_FILE_V1'||receipt.plan!=='full'||receipt.assetType!=='stock_daily'||receipt.projectionSha256!==digest||projection.sha256!==receipt.sha256||!Array.isArray(projection.rows)||projection.rows.length!==receipt.rows||receipt.date>asOf||projection.rows.some(r=>r.date!==receipt.date))throw Error('STOCK_PROJECTION_RECEIPT_MISMATCH');
 if(Boolean(factsDir)===Boolean(factsZip))throw Error('EXACTLY_ONE_FACTS_SOURCE_REQUIRED');
 const evaluate=readFacts=>inspectCoverage({universe:json(universeFile),sec:json(secMappingFile),stockRows:projection.rows,readFacts,readSubmission:cik=>localDocument(submissionsDir,cik),asOf});
 const coverage=factsZip?withCompanyFactsArchive(path.resolve(factsZip),evaluate):evaluate(cik=>localDocument(factsDir,cik));
 return {...coverage,stockObservationDate:receipt.date,stockProjectionSha256:digest,sourceScope:'LOCAL_FILE_PROJECTION_READBACK_ONLY',factsSource:factsZip?'CRC_CIK_VERIFIED_ARCHIVE':'EXTRACTED_DIRECTORY'};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){
 const [universeFile,secMappingFile,stockFile,receiptFile,factsInput,submissionsDir,asOf]=process.argv.slice(2);
 if(!asOf||process.argv.length!==9)throw Error('Usage: node company-universe-coverage.mjs universe.json sec-map.json stock.parquet.rows.json stock.parquet.json companyfacts-dir|--facts-zip=PATH submissions-dir YYYY-MM-DD');
 console.log(JSON.stringify(runOffline({universeFile,secMappingFile,stockFile,receiptFile,...(factsInput.startsWith('--facts-zip=')?{factsZip:factsInput.slice(12)}:{factsDir:factsInput}),submissionsDir,asOf}),null,2));
}
