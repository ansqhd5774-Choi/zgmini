// #1883: read-only partial coverage using existing SEC submissions metadata.
// NOT the official listed universe, no network, extraction or operational writes.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {inspectCoverage} from './company-universe-coverage.mjs';
import {withCompanyFactsArchive} from './company-facts-archive-readonly.mjs';
const norm=t=>typeof t==='string'?t.trim().toUpperCase().replace(/\./g,'-'):'';
const exchange=e=>({'NASDAQ':'NASDAQ','NYSE':'NYSE','NYSE AMERICAN':'NYSE AMERICAN','AMEX':'NYSE AMERICAN','NYSE MKT':'NYSE AMERICAN'})[String(e??'').trim().toUpperCase()]??null;
function readJson(file,max){const s=fs.lstatSync(file);if(!s.isFile()||s.isSymbolicLink()||s.size<1||s.size>max)throw Error('INPUT_FILE_INVALID');const bytes=fs.readFileSync(file);return {bytes,doc:JSON.parse(bytes.toString('utf8'))};}
function readStoredIdentityInputs(stockFile,receiptFile,submissionsDir,asOf){
 const {bytes,doc:projection}=readJson(stockFile,32*1024*1024),{doc:receipt}=readJson(receiptFile,32768);
 if(receipt.schema!=='ZGMINI_MP_PAID_FILE_V1'||receipt.plan!=='full'||receipt.assetType!=='stock_daily'||receipt.projectionSha256!==createHash('sha256').update(bytes).digest('hex')||projection.sha256!==receipt.sha256||!Array.isArray(projection.rows)||projection.rows.length!==receipt.rows||receipt.date>asOf||projection.rows.some(r=>r.date!==receipt.date))throw Error('STOCK_PROJECTION_RECEIPT_MISMATCH');
 const entries=fs.readdirSync(submissionsDir,{withFileTypes:true}).filter(e=>/^CIK\d{10}\.json$/.test(e.name));
 if(entries.length<1||entries.length>30000)throw Error('SUBMISSIONS_COUNT_INVALID');
 const docs=new Map(),byTicker=new Map(),documentChecks=[];let ambiguousExchangeDocuments=0;
 for(const e of entries){
  const cik=e.name.slice(3,13);let valid=0,eligible=0;
  try{
   const {doc}=readJson(path.join(submissionsDir,e.name),32*1024*1024);
   if(!e.isFile()||String(doc.cik).padStart(10,'0')!==cik||!doc.filings||typeof doc.filings!=='object'||!Array.isArray(doc.tickers)||!Array.isArray(doc.exchanges))throw Error('SUBMISSION_INVALID');
   docs.set(cik,doc);valid=1;
   const exs=[...new Set(doc.exchanges.map(exchange))];
   // Only a single unambiguous supported exchange; never guess parallel-array pairing.
   if(exs.length!==1||!exs[0]){ambiguousExchangeDocuments++;documentChecks.push({valid,eligible});continue;}
   for(const ticker of new Set(doc.tickers.map(norm).filter(Boolean))){
    const matches=byTicker.get(ticker)??new Map();matches.set(cik+'|'+exs[0],{ticker,exchange:exs[0],cik});byTicker.set(ticker,matches);eligible=1;
   }
  }catch{}
  documentChecks.push({valid,eligible});
 }
 return {projection,receipt,docs,byTicker,documentChecks,ambiguousExchangeDocuments};
}
export function storedSubmissionCoverage(stockFile,receiptFile,factsZip,submissionsDir,asOf,{directoryUniverse=null}={}){
 const {projection,receipt,docs,byTicker,documentChecks,ambiguousExchangeDocuments}=readStoredIdentityInputs(stockFile,receiptFile,submissionsDir,asOf);
 const pairs=[...byTicker.values()].filter(m=>m.size===1).map(m=>[...m.values()][0]);
 if(!pairs.length&&!directoryUniverse)throw Error('NO_UNAMBIGUOUS_SUBMISSION_IDENTITIES');
 // For official directory candidates, preserve all observed CIK candidates so
 // inspectCoverage can distinguish ambiguity, wrong exchange and missing mapping.
 // For the existing stored-only population keep the original selection.
 const mapping=directoryUniverse?[...byTicker.values()].flatMap(m=>[...m.values()]):pairs;
 const universe=directoryUniverse??pairs.map(({ticker,exchange})=>({ticker,exchange}));
 const sec={fields:['cik','ticker','exchange'],data:mapping.map(p=>[p.cik,p.ticker,p.exchange])};
 const coverage=withCompanyFactsArchive(factsZip,readFacts=>inspectCoverage({universe,sec,stockRows:projection.rows,readFacts,readSubmission:cik=>docs.get(cik)??null,asOf}));
 const t=coverage.total;
 if(t.securities!==universe.length||(!directoryUniverse&&t.cikMatched!==pairs.length)||t.cikMatched+t.cikMissing+t.cikAmbiguous+t.cikExchangeMismatch!==t.securities||t.factsAvailable+t.factsMissing+t.factsInvalid!==t.cikMatched||t.priceAvailable+t.priceMissing+t.priceInvalid+t.priceAmbiguous!==t.securities)throw Error('COVERAGE_ACCOUNTING_MISMATCH');
 return {outcome:'CANDIDATE',scope:directoryUniverse?'OFFICIAL_DIRECTORY_CANDIDATES_MATCHED_TO_EXISTING_SUBMISSIONS_ONLY':'STORED_SUBMISSIONS_REPORTED_NASDAQ_NYSE_NYSE_AMERICAN_NOT_OFFICIAL_LISTED_UNIVERSE',stockObservationDate:receipt.date,documentChecks,ambiguousExchangeDocuments,ambiguousTickers:[...byTicker.values()].filter(m=>m.size!==1).length,coverage,fieldChecks:Object.keys(t.fields).map(k=>({historical:t.fields[k],recent:t.recentFields[k]})),accounting:[{securities:t.securities,priceAvailable:t.priceAvailable,cikMatched:t.cikMatched,factsAvailable:t.factsAvailable,factsMissing:t.factsMissing,factsInvalid:t.factsInvalid}],providerCalls:0,operationalWrites:0,publicationAllowed:false};
}

// #1883: reverse denominator from the existing paid price snapshot. Reuse
// the same stored-submission identities, never infer exchange for missing
// tickers and never read the finance ZIP again for this identity-only join.
export function matchStoredPriceIdentities(stockFile,receiptFile,submissionsDir,asOf,prior){
 const {projection,receipt,byTicker,documentChecks,ambiguousExchangeDocuments}=readStoredIdentityInputs(stockFile,receiptFile,submissionsDir,asOf);
 if(prior?.scope!=='STORED_SUBMISSIONS_REPORTED_NASDAQ_NYSE_NYSE_AMERICAN_NOT_OFFICIAL_LISTED_UNIVERSE'||prior.stockObservationDate!==receipt.date||prior.coverage?.asOf!==asOf||prior.providerCalls!==0||prior.operationalWrites!==0||prior.publicationAllowed!==false)throw Error('PRIOR_SCOPE_INVALID');
 const previous=prior.coverage.total;
 const prices=new Map();let invalidTickerRows=0;
 for(const row of projection.rows){const ticker=norm(row.symbol);if(!ticker){invalidTickerRows++;continue;}const list=prices.get(ticker)??[];list.push(row);prices.set(ticker,list);}
 const t={priceRows:projection.rows.length,invalidTickerRows,distinctNormalizedTickers:prices.size,duplicateNormalizedTickers:0,duplicateExcessRows:0,invalidPriceTickers:0,validUniquePriceTickers:0,storedIdentityMatched:0,storedIdentityMissing:0,storedIdentityAmbiguous:0};
 const issuers=new Set();
 for(const [ticker,rows] of prices){
  if(rows.length!==1){t.duplicateNormalizedTickers++;t.duplicateExcessRows+=rows.length-1;continue;}
  const row=rows[0];
  if(!Number.isFinite(row.close)||row.close<=0||!Number.isFinite(row.volume)||row.volume<0){t.invalidPriceTickers++;continue;}
  t.validUniquePriceTickers++;
  const matches=byTicker.get(ticker);
  if(!matches?.size)t.storedIdentityMissing++;
  else if(matches.size!==1)t.storedIdentityAmbiguous++;
  else{t.storedIdentityMatched++;issuers.add([...matches.values()][0].cik);}
 }
 if(t.distinctNormalizedTickers+t.duplicateExcessRows+t.invalidTickerRows!==t.priceRows||t.duplicateNormalizedTickers+t.invalidPriceTickers+t.validUniquePriceTickers!==t.distinctNormalizedTickers||t.storedIdentityMatched+t.storedIdentityMissing+t.storedIdentityAmbiguous!==t.validUniquePriceTickers)throw Error('COVERAGE_ACCOUNTING_MISMATCH');
 // The previous calculation covered the stored submission universe, not all
 // prices. A reverse join may verify its overlap but cannot extend its facts
 // coverage to unknown tickers. No finance archive scan in this execution.
 return {status:'CANDIDATE',scope:'RETAINED_PRICE_SNAPSHOT_NOT_OFFICIAL_LISTED_UNIVERSE',mappingScope:'EXISTING_SUBMISSIONS_SINGLE_SUPPORTED_EXCHANGE_ONLY',stockObservationDate:receipt.date,asOf,stockProjectionSha256:receipt.projectionSha256,counts:[{...t,uniqueMatchedIssuers:issuers.size,storedDocuments:documentChecks.length,validStoredDocuments:documentChecks.filter(x=>x.valid===1).length,ambiguousExchangeDocuments}],priorStoredSubset:{securities:previous.securities,priceAvailable:previous.priceAvailable,factsAvailable:previous.factsAvailable,factsMissing:previous.factsMissing,factsInvalid:previous.factsInvalid,overlapCountConsistent:t.storedIdentityMatched===previous.priceAvailable},factsScanPerformed:false,providerCalls:0,operationalWrites:0,publicationAllowed:false};
}
