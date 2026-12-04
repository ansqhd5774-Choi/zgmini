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
export function storedSubmissionCoverage(stockFile,receiptFile,factsZip,submissionsDir,asOf,{directoryUniverse=null}={}){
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
