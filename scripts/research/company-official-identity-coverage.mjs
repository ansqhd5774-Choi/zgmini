// #1883: offline bridge from the three official intake receipts to existing stock/SEC files.
// Run only in the existing authorized collection workspace or explicitly allowed research scopes.
// No network, extraction, provider quota changes or operating writes.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {parseSymbolDirectory,combineDirectories} from './company-universe-identity.mjs';
import {inspectCoverage} from './company-universe-coverage.mjs';
import {storedSubmissionCoverage} from './company-stored-submissions-coverage.mjs';
import {withCompanyFactsArchive} from './company-facts-archive-readonly.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex');
const sources={nasdaq:'nasdaqlisted.txt',other:'otherlisted.txt',sec:'company_tickers_exchange.json'};
const norm=s=>String(s??'').trim().toUpperCase().replace(/\./g,'-');
const exchanges=new Set(['NASDAQ','NYSE','NYSE AMERICAN']);
function read(file,max){
 const a=fs.lstatSync(file);if(!a.isFile()||a.isSymbolicLink()||a.size<1||a.size>max)throw Error('INPUT_FILE_INVALID');
 const bytes=fs.readFileSync(file),b=fs.lstatSync(file);
 if(bytes.length!==a.size||a.size!==b.size||a.mtimeMs!==b.mtimeMs||a.ino!==b.ino||a.dev!==b.dev)throw Error('INPUT_CHANGED');
 return bytes;
}
const json=(file,max)=>JSON.parse(read(file,max).toString('utf8'));
function readIdentityReceipts(runDirectory,keys){
 const bytes={},receipts={};
 for(const key of keys){const name=sources[key];
  const file=path.join(runDirectory,name),raw=read(file,16*1024*1024),receipt=json(file+'.receipt.json',4096);
  if(receipt.source!==key||receipt.bytes!==raw.length||receipt.sha256!==sha(raw)||!Number.isSafeInteger(receipt.transportCalls)||receipt.transportCalls<1||!Number.isFinite(Date.parse(receipt.observedAt)))throw Error('IDENTITY_RECEIPT_MISMATCH');
  bytes[key]=raw;receipts[key]={sha256:receipt.sha256,bytes:receipt.bytes,observedAt:receipt.observedAt};
 }
 return {bytes,receipts};
}
export function readDirectoryReceipts(runDirectory){
 const {bytes,receipts}=readIdentityReceipts(runDirectory,['nasdaq','other']);
 const directory=combineDirectories(parseSymbolDirectory(bytes.nasdaq.toString('utf8'),'nasdaq'),parseSymbolDirectory(bytes.other.toString('utf8'),'other'));
 return {directory,receipts};
}
export function readOfficialIdentityReceipts(runDirectory){
 const {directory,receipts}=readDirectoryReceipts(runDirectory);
 const secResult=readIdentityReceipts(runDirectory,['sec']);
 const sec=JSON.parse(secResult.bytes.sec.toString('utf8'));
 if(!Array.isArray(sec?.fields)||!Array.isArray(sec?.data)||!sec.data.length||['cik','name','ticker','exchange'].some(k=>!sec.fields.includes(k))||sec.data.some(x=>!Array.isArray(x)||x.length!==sec.fields.length))throw Error('SEC_MAP_INVALID');
 return {directory,sec,receipts:{...receipts,...secResult.receipts}};
}
export function selectDirectoryCandidates(directory){
 const selected=directory.rows.filter(r=>!r.test&&!r.etf&&exchanges.has(r.exchange));
 const frequencies=new Map();for(const r of selected){const k=norm(r.ticker);frequencies.set(k,(frequencies.get(k)??0)+1)}
 const universe=selected.filter(r=>norm(r.ticker)&&frequencies.get(norm(r.ticker))===1).map(({ticker,exchange})=>({ticker,exchange}));
 const byExchange={};for(const r of directory.rows){
  const v=byExchange[r.exchange]??={raw:0,test:0,etf:0,nonEtf:0,selected:0,unresolvedIdentity:0};
  v.raw++;if(r.test)v.test++;else if(r.etf)v.etf++;else{v.nonEtf++;if(exchanges.has(r.exchange)){v.selected++;if(!norm(r.ticker)||frequencies.get(norm(r.ticker))!==1)v.unresolvedIdentity++}}
 }
 return {universe,scope:'NASDAQ_NYSE_NYSE_AMERICAN_NON_ETF_NON_TEST_CANDIDATES_NOT_FINAL_COMMON_STOCK_UNIVERSE',candidateRows:selected.length,unresolvedIdentityRows:selected.length-universe.length,analyzableRows:universe.length,byExchange};
}
export function matchOfficialIdentityCoverage({runDirectory,stockFile,receiptFile,factsZip,submissionsDir,asOf}){
 const {directory,sec,receipts}=readOfficialIdentityReceipts(runDirectory);
 if(directory.date!==asOf)throw Error('DIRECTORY_AS_OF_MISMATCH');
 const {universe,...population}=selectDirectoryCandidates(directory);
 if(!universe.length)throw Error('NO_ANALYZABLE_DIRECTORY_CANDIDATES');
 const bytes=read(stockFile,32*1024*1024),projection=JSON.parse(bytes.toString('utf8')),receipt=json(receiptFile,32768);
 if(receipt.schema!=='ZGMINI_MP_PAID_FILE_V1'||receipt.plan!=='full'||receipt.assetType!=='stock_daily'||receipt.projectionSha256!==sha(bytes)||projection.sha256!==receipt.sha256||!Array.isArray(projection.rows)||projection.rows.length!==receipt.rows||receipt.date>asOf||projection.rows.some(r=>r.date!==receipt.date))throw Error('STOCK_PROJECTION_RECEIPT_MISMATCH');
 const readSubmission=cik=>{try{return json(path.join(submissionsDir,'CIK'+cik+'.json'),32*1024*1024)}catch(e){if(e.code==='ENOENT')return null;throw e}};
 const coverage=withCompanyFactsArchive(factsZip,readFacts=>inspectCoverage({universe,sec,stockRows:projection.rows,readFacts,readSubmission,asOf}));
 if(coverage.total.securities!==population.analyzableRows)throw Error('COVERAGE_ACCOUNTING_MISMATCH');
 return {status:'CANDIDATE',schema:'ZGMINI_OFFICIAL_DIRECTORY_COVERAGE_RESEARCH_V1',asOf,stockObservationDate:receipt.date,sourceReceipts:receipts,population,coverage,publicationAllowed:false,providerCalls:0,operationalWrites:0};
}

 // Partial match is explicitly against the stored SEC submissions population.
 // Missing mappings here are not a finding that the security has no SEC CIK.
export function matchDirectoryStoredSubmissionCoverage({runDirectory,stockFile,receiptFile,factsZip,submissionsDir}){
 const {directory,receipts}=readDirectoryReceipts(runDirectory);
 const {universe,...population}=selectDirectoryCandidates(directory);
 if(!universe.length)throw Error('NO_ANALYZABLE_DIRECTORY_CANDIDATES');
 const {coverage,stockObservationDate,documentChecks,ambiguousExchangeDocuments,ambiguousTickers}=storedSubmissionCoverage(stockFile,receiptFile,factsZip,submissionsDir,directory.date,{directoryUniverse:universe});
 return {status:'CANDIDATE',schema:'ZGMINI_DIRECTORY_STORED_SUBMISSION_MATCH_V1',asOf:directory.date,stockObservationDate,sourceReceipts:receipts,population,coverage,storedSubmissionCount:documentChecks.length,validStoredSubmissionCount:documentChecks.filter(x=>x.valid===1).length,ambiguousExchangeDocuments,ambiguousTickers,mappingScope:'EXISTING_SUBMISSIONS_ONLY_NOT_COMPLETE_SEC_EXCHANGE_MAPPING',publicationAllowed:false,providerCalls:0,operationalWrites:0};
}
