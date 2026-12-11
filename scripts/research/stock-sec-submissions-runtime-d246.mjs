// #1883 D246: bounded observation of the existing Core/Writer public filing list.
// Diagnostic only; never starts Core, changes files, calls a provider or accesses D1.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {IONQ_SUBMISSIONS_IDENTITY,IONQ_SUBMISSIONS_KEY,projectCompanySubmissions,parseIonqSubmissions} from '../../lib/ionq-submissions-public.mjs';
const digest=b=>createHash('sha256').update(b).digest('hex');
const str=(v,re)=>typeof v==='string'&&re.test(v)?v:null;
const stat=v=>str(v,/^[A-Z][A-Z0-9_]{0,100}$/);
const sha=v=>str(v,/^[a-f0-9]{40}$/);
const hash=v=>str(v,/^[a-f0-9]{64}$/);
const uuid=v=>str(v,/^[a-f0-9-]{36}$/);
const iso=v=>typeof v==='string'&&Number.isFinite(Date.parse(v))?new Date(v).toISOString():null;
const num=v=>Number.isSafeInteger(v)&&v>=0?v:null;
const day=v=>str(v,/^\d{4}-\d{2}-\d{2}$/);
const sig=s=>JSON.stringify([s.size,s.mtimeMs,s.ctimeMs,s.dev,s.ino,s.nlink]);
export function inspectStockSecSubmissionsRuntime(base){
 if(!path.isAbsolute(base))throw Error('BASE_INVALID');
 const now=new Date(),asOf=now.toISOString().slice(0,10),opened=[];
 const out={observedAt:now.toISOString(),providerCalls:0,d1Writes:0,operationalWrites:0,publicationAllowed:false,files:[],checks:[]};
 const get=(name,max,project)=>{
  try{
   const file=path.join(base,name),s=fs.lstatSync(file);
   if(!s.isFile()||s.isSymbolicLink()||s.size<1||s.size>max)throw Error('FILE_SCOPE');
   const bytes=fs.readFileSync(file),t=fs.lstatSync(file);
   if(sig(s)!==sig(t)||bytes.length!==s.size)throw Error('CHANGED');
   opened.push({file,sig:sig(t)});
   const v=project(JSON.parse(bytes.toString('utf8').replace(/^\uFEFF/,'')),bytes);
   out.files.push({name,status:'READ',mtime:t.mtime.toISOString()});return v;
  }catch(e){out.files.push({name,status:e?.code==='ENOENT'?'MISSING':'UNVERIFIED'});return null;}
 };
 const meta=v=>({status:stat(v?.status),providerRequests:num(v?.providerRequests),sha256:hash(v?.sha256),latestFiling:day(v?.latestFiling),recentCount:num(v?.recentCount),olderFileCount:num(v?.olderFileCount),httpStatus:num(v?.httpStatus),observedStatus:stat(v?.observedStatus)});
 const cycle=v=>({at:iso(v.at),startedAt:iso(v.coreCycleStartedAt),lane:str(v.lane,/^(core|korea|cnn-minute)$/),cycleId:uuid(v.coreCycleId),source:sha(v.coreCheckoutSourceSha),status:stat(v.status),collectionExit:num(v.collectionExit),publicationExit:num(v.publicationExit)});
 const latest=get('local-cycle-last-run.json',4*1024*1024,cycle);
 const completed=get('local-core-completed-last-run.json',4*1024*1024,cycle);
 const collection=get('local-collection-last-run.json',4*1024*1024,v=>({at:iso(v.at),lane:str(v.lane,/^(core|korea|cnn-minute)$/),cycleId:uuid(v.coreCycleId),status:stat(v.status),initial:meta(v.ionqSubmissions),refresh:meta(v.ionqSubmissionsRefresh),guard:{flagState:stat(v.secGuardRuntime?.flagState),rootStatus:stat(v.secGuardRuntime?.rootStatus),ledgerStatus:stat(v.secGuardRuntime?.ledgerStatus)}}));
 const writer=get('local-writer-last-run.json',4*1024*1024,v=>({at:iso(v.at),cycleId:uuid(v.coreCycleId),source:sha(v.source),status:stat(v.status),submissions:{status:stat(v.ionqSubmissions?.status),d1Writes:num(v.ionqSubmissions?.d1Writes),providerCalls:num(v.ionqSubmissions?.providerCalls)},failures:(Array.isArray(v.failures)?v.failures:[]).slice(0,100).map(x=>({stage:str(x.id,/^[a-z][a-z0-9-]{1,80}$/)??'OTHER_STAGE',reason:stat(x.reason)}))}));
 let projection=null;
 const raw=get('ionq-submissions-intake/CIK0001824920.json',8*1024*1024,(v,bytes)=>{
  projection=projectCompanySubmissions(v,asOf,IONQ_SUBMISSIONS_IDENTITY);
  return {sha256:digest(bytes),recentCount:num(v.filings?.recent?.accessionNumber?.length),projectedCount:projection?.filings.length??0,latestFiling:projection?.filings[0]?.filed??null};
 });
 const ledger=get('ionq-submissions-publication-ledger.json',128*1024,v=>{
  const p=typeof v.body==='string'?parseIonqSubmissions(JSON.parse(v.body),asOf):null;
  return {schemaValid:v.schema==='ZGMINI_COMPANY_SUBMISSIONS_PUBLICATION_LEDGER_V1'&&v.key===IONQ_SUBMISSIONS_KEY, status:stat(v.status),sourceSha256:hash(v.sourceSha256),storedAt:num(v.storedAt),bodySha256:typeof v.body==='string'?digest(Buffer.from(v.body)):null,bodyValid:!!p,filingCount:p?.filings.length??null,latestFiling:p?.filings[0]?.filed??null,projectedListMatches:!!p&&!!projection&&JSON.stringify(p.filings)===JSON.stringify(projection.filings)};
 });
 out.latest=latest;out.completed=completed;out.collection=collection;out.writer=writer;out.raw=raw;out.ledger=ledger;
 out.collectionWriterCycleMatches=!!collection?.cycleId&&collection.lane==='core'&&collection.cycleId===writer?.cycleId;
 out.latestCycleMatches=out.collectionWriterCycleMatches&&latest?.lane==='core'&&latest.cycleId===writer.cycleId&&latest.source===writer.source;
 out.completedCycleMatches=out.collectionWriterCycleMatches&&completed?.cycleId===writer.cycleId&&completed.source===writer.source;
 out.ledgerSourceMatches=!!raw?.sha256&&ledger?.sourceSha256===raw.sha256;
 out.stable=opened.every(x=>{try{return sig(fs.lstatSync(x.file))===x.sig;}catch{return false;}});
 out.status=out.stable&&!!writer&&!!collection&&!!raw?'CANDIDATE':'REVIEW_REQUIRED';
 if(out.status==='CANDIDATE')out.checks=[{readCount:opened.length,projectedCount:raw.projectedCount,publicationLedgerPresent:Number(!!ledger)}];
 return out;
}
