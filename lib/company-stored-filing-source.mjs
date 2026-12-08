// Existing SEC submissions -> shared identity and fiscal metadata. Read-only.
import fs from 'node:fs';
import path from 'node:path';
import {createCompanyIdentityResolver,normalizeCompanyCik,normalizeCompanyExchange,normalizeCompanyTicker} from './company-security-identity.mjs';
import {identifySubmissionFiscalCalendar} from './company-fiscal-calendar.mjs';
import {buildCompanyFilingCandidate} from './ionq-filing-candidate.mjs';
import {withCompanyFactsArchive} from './company-facts-archive-readonly.mjs';
export function readStoredSubmissionIndex(dir,{observedDate,asOf}){
 if(!path.isAbsolute(dir)||!/^\d{4}-\d{2}-\d{2}$/.test(observedDate)||observedDate>asOf)throw Error('SUBMISSION_INPUT_INVALID');
 const st=fs.lstatSync(dir);if(!st.isDirectory()||st.isSymbolicLink())throw Error('SUBMISSION_DIRECTORY_INVALID');
 const entries=fs.readdirSync(dir,{withFileTypes:true}).filter(e=>/^CIK\d{10}\.json$/.test(e.name));
 if(!entries.length||entries.length>30000)throw Error('SUBMISSION_COUNT_INVALID');
 const docs=new Map(),data=[],counts={files:entries.length,valid:0,invalid:0,ambiguousExchange:0,unsupportedExchange:0,futureMtime:0};
 for(const e of entries){
  const cik=e.name.slice(3,13),file=path.join(dir,e.name);
  try{
   const s=fs.lstatSync(file);if(!e.isFile()||!s.isFile()||s.isSymbolicLink()||s.size<1||s.size>32*1024*1024)throw Error('SUBMISSION_FILE_INVALID');
   if(s.mtime.toISOString().slice(0,10)>observedDate){counts.futureMtime++;continue;}
   const d=JSON.parse(fs.readFileSync(file,'utf8').replace(/^\uFEFF/,''));
   const after=fs.lstatSync(file);if(s.size!==after.size||s.mtimeMs!==after.mtimeMs||s.ino!==after.ino)throw Error('SUBMISSION_CHANGED');
   if(normalizeCompanyCik(d.cik)!==cik||!d.filings||!Array.isArray(d.tickers)||!Array.isArray(d.exchanges))throw Error('SUBMISSION_INVALID');
   counts.valid++;
   const exchanges=[...new Set(d.exchanges.map(normalizeCompanyExchange))];
   if(exchanges.length!==1){counts.ambiguousExchange++;continue;}
   if(!exchanges[0]){counts.unsupportedExchange++;continue;}
   docs.set(cik,{cik,fiscalYearEnd:d.fiscalYearEnd});
   for(const ticker of d.tickers)if(/^[A-Z0-9][A-Z0-9-]{0,19}$/.test(normalizeCompanyTicker(ticker)))data.push([cik,ticker,exchanges[0]]);
  }catch{counts.invalid++;}
 }
 const resolver=createCompanyIdentityResolver({fields:['cik','ticker','exchange'],data},{asOf});
 return {counts,keys:[...new Set(data.map(([,t,e])=>e+'|'+normalizeCompanyTicker(t)))].sort(),resolve(input){
  const identity=resolver.resolve(input);if(identity.status!=='RESOLVED')return {identity,calendar:null};
  return {identity,calendar:identifySubmissionFiscalCalendar(docs.get(identity.cik),identity,{observedDate,asOf})};
 }};
}
export function inspectStoredCompanyFilings(zip,dir,asOf){
 // Observation is the actual read date, not a reconstructed historical availability date.
 const observedDate=new Date().toISOString().slice(0,10);
 const idx=readStoredSubmissionIndex(dir,{observedDate,asOf});
 const ionq=idx.resolve({ticker:'IONQ',exchange:'NYSE'});
 const candidates=idx.keys.map(k=>{const [exchange,ticker]=k.split('|');return idx.resolve({ticker,exchange});}).filter(x=>x.calendar?.status==='FIXED_MONTH_END_CANDIDATE'&&x.calendar.fiscalYearEnd!=='1231');
 return withCompanyFactsArchive(zip,read=>{
  const inspect=x=>{if(x.identity.status!=='RESOLVED'||x.calendar?.status!=='FIXED_MONTH_END_CANDIDATE')return {status:'NOT_READY',identityStatus:x.identity.status,calendarStatus:x.calendar?.status??null};const result=buildCompanyFilingCandidate(read(x.identity.cik),asOf,x.identity,x.calendar);return {ticker:x.identity.ticker,cik:x.identity.cik,fiscalYearEnd:x.calendar.fiscalYearEnd,status:result.status,availableFields:result.availableFields??0,periodEnd:result.periodEnd??null,filed:result.filed??null};};
  const first=inspect(ionq),others=[];
  for(const candidate of candidates.slice(0,12)){const result=inspect(candidate);others.push(result);if(result.availableFields>0)break;}
  return {scope:'CURRENT_RETAINED_SUBMISSIONS_NOT_HISTORICAL_PIT',observedDate,asOf,counts:idx.counts,identityKeys:idx.keys.length,nonDecemberCandidates:candidates.length,ionq:first,others,checks:[{ionqResolved:Number(ionq.identity.status==='RESOLVED'),ionqAvailable:first.availableFields??0,nonDecemberAvailable:others.filter(x=>x.availableFields>0).length}],providerCalls:0,operationalWrites:0,publicationAllowed:false};
 });
}
