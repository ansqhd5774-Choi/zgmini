// #1883 D246: inspect only existing SEC receipts, retained inputs and Writer lineage.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {withCompanyFactsArchive} from '../../lib/company-facts-archive-readonly.mjs';
const iso=v=>typeof v==='string'&&Number.isFinite(Date.parse(v))?new Date(v).toISOString():null;
const day=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&iso(v)?.slice(0,10)===v?v:null;
// Exact read-only validator extracted from Main blob 13bd0569659d6e6ef93f87344a0f028eef535f58; no collector imports or effects.
const CIK='0001824920';
function validateIonqSubmissions(doc,asOf){
 if(!day(asOf)||!/^\d{1,10}$/.test(String(doc?.cik??''))||String(doc.cik).padStart(10,'0')!==CIK||!Array.isArray(doc.tickers)||!doc.tickers.includes('IONQ')||typeof doc.name!=='string'||!doc.name.trim())return null;
 const r=doc.filings?.recent,keys=['accessionNumber','filingDate','form','primaryDocument'];
 if(!r||keys.some(k=>!Array.isArray(r[k]))||r.accessionNumber.length<1||r.accessionNumber.length>10000||keys.some(k=>r[k].length!==r.accessionNumber.length)||!Array.isArray(doc.filings.files))return null;
 const seen=new Set();
 for(let i=0;i<r.accessionNumber.length;i++){
  const a=r.accessionNumber[i];
  if(typeof a!=='string'||!/^\d{10}-\d{2}-\d{6}$/.test(a)||seen.has(a)||!day(r.filingDate[i])||r.filingDate[i]>asOf||typeof r.form[i]!=='string'||!r.form[i].trim()||typeof r.primaryDocument[i]!=='string')return null;
  seen.add(a);
 }
 return {recentCount:seen.size,olderFileCount:doc.filings.files.length,latestFiling:r.filingDate.slice().sort().at(-1)};
}

const status=v=>typeof v==='string'&&/^[A-Z0-9_]{1,100}$/.test(v)?v:null;
const hash=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v)?v:null;
const sha=v=>typeof v==='string'&&/^[a-f0-9]{40}$/.test(v)?v:null;
const uuid=v=>typeof v==='string'&&/^[a-f0-9-]{36}$/.test(v)?v:null;
const num=v=>Number.isSafeInteger(v)&&v>=0?v:null;
const fingerprint=s=>JSON.stringify([s.size,s.mtimeMs,s.ctimeMs,s.ino,s.dev]);
const digest=b=>createHash('sha256').update(b).digest('hex');
function stat(file,max=Number.MAX_SAFE_INTEGER){
 const s=fs.lstatSync(file);
 if(!s.isFile()||s.isSymbolicLink()||s.size<1||s.size>max)throw Error('INPUT_SCOPE_INVALID');
 return s;
}
function read(file,max=4*1024*1024){
 const before=stat(file,max),bytes=fs.readFileSync(file),after=stat(file,max);
 if(bytes.length!==before.size||fingerprint(before)!==fingerprint(after))throw Error('INPUT_CHANGED');
 return {file,bytes,doc:JSON.parse(bytes.toString('utf8').replace(/^\uFEFF/,'')),fingerprint:fingerprint(after),mtime:after.mtime.toISOString()};
}
function receipt(v){
 const sec=(Array.isArray(v?.results)?v.results:[]).filter(x=>x?.source==='sec').map(x=>({status:status(x.status),sha256:hash(x.sha256),requestCount:num(x.requestCount),universeCount:num(x.universeCount),selected:num(x.selected)}));
 return {at:iso(v?.at),status:status(v?.status),officialNetworkCalls:num(v?.officialNetworkCalls),sec};
}
const effect=v=>({status:status(v?.status),d1Writes:num(v?.d1Writes),providerCalls:num(v?.providerCalls)});
export function inspectStockSecAutomaticLineage(base){
 if(!path.isAbsolute(base))throw Error('BASE_INVALID');
 const observedAt=new Date().toISOString(),asOf=observedAt.slice(0,10);
 const out={status:'CANDIDATE',observedAt,providerCalls:0,d1Writes:0,operationalWrites:0,publicationAllowed:false,files:[],checks:[]};
 const opened=[];
 const get=(name,project,max)=>{
  try{
   const x=read(path.join(base,name),max);opened.push(x);
   const value=project(x.doc,x);
   out.files.push({name,status:'READ',mtime:x.mtime});
   return value;
  }catch(e){out.files.push({name,status:e?.code==='ENOENT'?'MISSING':'UNVERIFIED'});return null;}
 };
 const cycle=get('local-earnings-r5-official-refresh-cycle-last-run.json',v=>({...receipt(v),lastAttemptKstDate:day(v.lastAttemptKstDate),attemptAt:iso(v.attemptAt),updatedSec:Array.isArray(v.updatedSources)?v.updatedSources.includes('sec'):null,updater:receipt(v.updater)}));
 const refresh=get('local-earnings-r5-official-refresh-last-run.json',receipt);
 out.refresh={cycle,standalone:refresh,updaterMatch:!!cycle?.updater?.at&&!!refresh?.at&&cycle.updater.at===refresh.at&&JSON.stringify(cycle.updater.sec)===JSON.stringify(refresh.sec),attemptIsRetained:!!cycle&&['BEFORE_KST_18','ALREADY_ATTEMPTED_KST_DATE'].includes(cycle.status)&&!!cycle.updater.at};
 out.collection=get('local-collection-last-run.json',v=>({at:iso(v.at),lane:typeof v.lane==='string'&&['core','korea','cnn-minute'].includes(v.lane)?v.lane:null,status:status(v.status),cycleId:uuid(v.coreCycleId),guard:{flagState:status(v.secGuardRuntime?.flagState),rootStatus:status(v.secGuardRuntime?.rootStatus),ledgerStatus:status(v.secGuardRuntime?.ledgerStatus)},submissions:{status:status(v.ionqSubmissions?.status),providerRequests:num(v.ionqSubmissions?.providerRequests),recentCount:num(v.ionqSubmissions?.recentCount),latestFiling:day(v.ionqSubmissions?.latestFiling),sha256:hash(v.ionqSubmissions?.sha256)}}));
 out.completed=get('local-core-completed-last-run.json',v=>({at:iso(v.at),startedAt:iso(v.coreCycleStartedAt),cycleId:uuid(v.coreCycleId),source:sha(v.coreCheckoutSourceSha),status:status(v.status),collectionExit:num(v.collectionExit),publicationExit:num(v.publicationExit),refreshStatus:status(v.researchEarningsR5OfficialRefresh?.status),refreshExit:num(v.researchEarningsR5OfficialRefresh?.exit),refreshLastAttempt:day(v.researchEarningsR5OfficialRefresh?.lastAttemptKstDate)}));
 out.writer=get('local-writer-last-run.json',v=>({at:iso(v.at),source:sha(v.source),cycleId:uuid(v.coreCycleId),status:status(v.status),filing:effect(v.ionqFiling),history:effect(v.ionqHistory),supplemental:effect(v.ionqSupplemental),submissionsEffectPresent:Object.hasOwn(v,'ionqSubmissions')}));
 out.submissions=get('ionq-submissions-intake/CIK0001824920.json',(v,x)=>{
  const m=validateIonqSubmissions(v,asOf);
  if(!m)throw Error('SUBMISSIONS_INVALID');
  return {...m,sha256:digest(x.bytes),bytes:x.bytes.length};
 },8*1024*1024);
 out.submissionReportMatches=!!out.submissions&&out.collection?.lane==='core'&&out.collection.submissions.sha256===out.submissions.sha256;
 const archive=path.join(base,'manual-input','e1-r5','incoming','companyfacts.zip');
 let archiveBefore=null;
 try{
  const s=stat(archive,2500000000);archiveBefore=fingerprint(s);
  const candidate=withCompanyFactsArchive(archive,readFacts=>{
   const doc=readFacts('0001824920');
   if(String(doc?.cik??'').padStart(10,'0')!=='0001824920')throw Error('FACTS_IDENTITY');
   let latestFiled=null;
   for(const taxonomy of Object.values(doc.facts??{}))for(const tag of Object.values(taxonomy??{}))for(const rows of Object.values(tag.units??{}))if(Array.isArray(rows))for(const row of rows){const d=day(row?.filed);if(d&&d<=asOf&&(!latestFiled||d>latestFiled))latestFiled=d;}
   return {identityVerified:true,latestFiled};
  });
  if(fingerprint(stat(archive,2500000000))!==archiveBefore)throw Error('ARCHIVE_CHANGED');
  out.archive={status:'IONQ_ENTRY_VERIFIED',bytes:s.size,mtime:s.mtime.toISOString(),...candidate,fullArchiveShaRehashed:false};
 }catch{out.archive={status:'UNVERIFIED',fullArchiveShaRehashed:false};}
 out.ledgers=['filing','financial-history','supplemental'].map(name=>{
  const value=get('ionq-'+name+'-publication-ledger.json',v=>({status:status(v.status),archiveFingerprintMatches:archiveBefore!==null&&v.archiveFingerprint===archiveBefore,storedAt:num(v.storedAt)}),4*1024*1024);
  return {name,...(value??{status:'UNVERIFIED',archiveFingerprintMatches:false})};
 });
 out.stable=opened.every(x=>{try{return fingerprint(stat(x.file))===x.fingerprint;}catch{return false;}})&&archiveBefore!==null&&(()=>{try{return fingerprint(stat(archive,2500000000))===archiveBefore;}catch{return false;}})();
 out.cycleIdsMatch=!!out.completed?.cycleId&&out.completed.cycleId===out.collection?.cycleId&&out.completed.cycleId===out.writer?.cycleId;
 const completeRead=out.stable&&out.files.length===9&&out.files.every(x=>x.status==='READ')&&out.archive.status==='IONQ_ENTRY_VERIFIED';
 out.status=completeRead?'CANDIDATE':'REVIEW_REQUIRED';
 if(completeRead)out.checks=[{readFiles:out.files.filter(x=>x.status==='READ').length,archiveEntryVerified:Number(out.archive.status==='IONQ_ENTRY_VERIFIED'),matchingLedgers:out.ledgers.filter(x=>x.archiveFingerprintMatches).length}];
 return out;
}
