// #1883 source-only research intake. Do not install or schedule automatically.
// Use only a reviewed isolated research workspace and existing SEC quota protection.
// The production E1-R5 universe and archives are never replaced by this module.
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {createHash,randomUUID} from 'node:crypto';
import {fetchCandidate} from '../pc-writer/earnings-r5-official-refresh-r1.mjs';
import {createCompatibleSecQuotaFetch} from '../pc-writer/sec-legacy-quota-bridge.mjs';
import {secGuardOptionsFromEnv} from '../pc-writer/sec-guard-runtime-config.mjs';
import {IDENTITY_SOURCES,inspectIdentityFiles,parseSymbolDirectory} from './company-universe-identity.mjs';
const USER_AGENT='ZGMINI/1.0 (+https://zgmini.kr)';
const names=Object.freeze({nasdaq:'nasdaqlisted.txt',other:'otherlisted.txt',sec:'company_tickers_exchange.json'});
export function summarizeArchiveEntries(entries,sec){
 const cikField=sec?.fields?.findIndex(x=>String(x).toLowerCase()==='cik');
 if(!Array.isArray(entries)||!Number.isInteger(cikField)||cikField<0||!Array.isArray(sec?.data))throw Error('ARCHIVE_INPUT_INVALID');
 const archive=new Set(),duplicate=new Set();let otherEntries=0;
 for(const raw of entries){
  const s=String(raw).replace(/\\/g,'/');
  const match=/^(?:companyfacts\/)?CIK(\d{10})\.json$/.exec(s);
  if(!match){otherEntries++;continue}
  const c=match[1];if(archive.has(c))duplicate.add(c);archive.add(c);
 }
 const mapped=new Set(sec.data.map(r=>String(r[cikField])).filter(c=>/^\d{1,10}$/.test(c)&&Number(c)>0).map(c=>c.padStart(10,'0')));
 const matched=[...mapped].filter(c=>archive.has(c)&&!duplicate.has(c)).length;
 return {scope:'ALL_SEC_MAPPING_ISSUERS_NOT_FINAL_LISTED_STOCK_UNIVERSE',archiveUniqueCiks:archive.size,duplicateCiks:duplicate.size,nonCompanyFactsEntries:otherEntries,mappedUniqueCiks:mapped.size,mappedCiksInArchive:matched,mappedCiksNotUniquelyInArchive:mapped.size-matched};
}
export function inventoryExistingCompanyFactsArchive({base,secMapping,execFile=execFileSync}){
 const file=path.join(base,'manual-input','e1-r5','incoming','companyfacts.zip');
 let stat;
 try{stat=fs.lstatSync(file)}catch(e){if(e.code==='ENOENT')return {status:'MISSING'};throw e}
 if(!stat.isFile()||stat.isSymbolicLink()||stat.size<1)return {status:'UNSAFE_OR_EMPTY'};
 const before=fs.statSync(file);
 const entries=String(execFile('tar',['-tf',file],{encoding:'utf8',maxBuffer:32*1024*1024,timeout:120000,windowsHide:true})).split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
 const after=fs.statSync(file);
 if(before.size!==after.size||before.mtimeMs!==after.mtimeMs||before.ino!==after.ino||before.dev!==after.dev)return {status:'CHANGED_DURING_READ'};
 return {status:'ARCHIVE_ENTRY_INVENTORY_ONLY',bytes:stat.size,modifiedAt:stat.mtime.toISOString(),...summarizeArchiveEntries(entries,secMapping)};
}
// Each official source is independent. The SEC provider is never called without
// the existing shared quota permit. No fallback bypass or new quota root.
// A successful snapshot is reused from its private receipt, not redownloaded.
function validateSourceBytes(key,bytes){
 if(!Buffer.isBuffer(bytes)||!bytes.length||bytes.length>16*1024*1024)throw Error('IDENTITY_FILE_SIZE');
 const raw=bytes.toString('utf8');
 if(key==='sec'){
  const j=JSON.parse(raw),keys=['cik','name','ticker','exchange'];
  if(!Array.isArray(j?.fields)||!Array.isArray(j?.data)||!j.data.length||keys.some(k=>!j.fields.includes(k))||j.data.some(r=>!Array.isArray(r)||r.length!==j.fields.length))throw Error('SEC_MAP_INVALID');
 }else parseSymbolDirectory(raw,key);
}
const digest=b=>createHash('sha256').update(b).digest('hex');
const errorCode=e=>['DOWNLOAD_REQUEST_FAILED','DOWNLOAD_HTTP_FAILED','DOWNLOAD_TOO_LARGE','IDENTITY_FILE_SIZE','SEC_MAP_INVALID','DIRECTORY_CONTRACT_INVALID','DIRECTORY_DATE_INVALID','DIRECTORY_ROW_INVALID','IDENTITY_READBACK_HASH_MISMATCH','IDENTITY_EXISTING_RECEIPT_UNVERIFIED','IDENTITY_NEW_SNAPSHOT_REQUIRED','SEC_GUARD_ENABLE_FLAG_INVALID','SEC_GLOBAL_PERMIT_SCOPE_REQUIRED','EXISTING_SEC_SHARED_GUARD_REQUIRED'].includes(e?.code??e?.message)?e.code??e.message:'IDENTITY_SOURCE_UNVERIFIED';
function readPrior(run,key){
 const target=path.join(run,names[key]),receiptPath=target+'.receipt.json';
 if(!fs.existsSync(target)&&!fs.existsSync(receiptPath))return null;
 const st=fs.lstatSync(target),rs=fs.lstatSync(receiptPath);
 if(!st.isFile()||st.isSymbolicLink()||st.size<1||st.size>16*1024*1024||!rs.isFile()||rs.isSymbolicLink()||rs.size>4096)throw Error('IDENTITY_EXISTING_RECEIPT_UNVERIFIED');
 const bytes=fs.readFileSync(target),receipt=JSON.parse(fs.readFileSync(receiptPath,'utf8'));
 if(receipt.source!==key||receipt.sha256!==digest(bytes)||receipt.bytes!==bytes.length||!Number.isSafeInteger(receipt.transportCalls)||receipt.transportCalls<1)throw Error('IDENTITY_EXISTING_RECEIPT_UNVERIFIED');
 validateSourceBytes(key,bytes);return {target,receipt};
}
export async function acquireIdentityResearch({base,workspace,runId,execute=false,fetchImpl=globalThis.fetch,env=process.env,quotaFactory=createCompatibleSecQuotaFetch}={}){
 if(!execute)return {status:'DRY_RUN',sources:Object.keys(names),providerCalls:0};
 if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(runId??'')||!path.isAbsolute(base??'')||!path.isAbsolute(workspace??'')||!fs.statSync(workspace).isDirectory())throw Error('RESEARCH_WORKSPACE_REQUIRED');
 const root=fs.realpathSync(workspace),baseReal=fs.realpathSync(base),rel=path.relative(baseReal,root);
 if(rel===''||(!rel.startsWith('..'+path.sep)&&rel!=='..'&&!path.isAbsolute(rel)))throw Error('RESEARCH_WORKSPACE_MUST_BE_OUTSIDE_OPERATING_DATA');
 const run=path.join(root,'company-identity-'+runId);
 if(!fs.existsSync(run))fs.mkdirSync(run);
 const rs=fs.lstatSync(run);if(!rs.isDirectory()||rs.isSymbolicLink()||fs.realpathSync(run)!==run)throw Error('RESEARCH_RUN_UNSAFE');
 // Exclusive local claim; concurrent runs of the same request cannot refetch.
 const claim=path.join(run,'active.claim');const fd=fs.openSync(claim,'wx');
 try{
  fs.writeFileSync(fd,JSON.stringify({pid:process.pid,startedAt:new Date().toISOString()}));
  const files={},receipts={},outcomes={};let providerCalls=0;
  for(const key of Object.keys(names)){
   const target=path.join(run,names[key]);let calls=0;
   // Never replay a previous transport with a missing or invalid receipt.
   const attempt=target+'.attempt.json';
   try{
    const prior=readPrior(run,key);
    if(prior){files[key]=prior.target;receipts[key]=prior.receipt;outcomes[key]={status:'REUSED_VERIFIED',transportCalls:0};continue;}
    if(fs.existsSync(attempt)){outcomes[key]={status:'STATE_UNKNOWN',code:'PREVIOUS_ATTEMPT_RECONCILE',transportCalls:0};continue;}
    const counted=(url,opts)=>{calls++;return fetchImpl(url,opts)};
    let transport=counted;
    if(key==='sec'){
     const guard=secGuardOptionsFromEnv(env);
     if(guard.secSharedGuard!==true)throw Error('EXISTING_SEC_SHARED_GUARD_REQUIRED');
     transport=quotaFactory({base:baseReal,originalFetch:counted,mode:'observe',...guard}).fetch;
    }
    fs.writeFileSync(attempt,JSON.stringify({source:key,startedAt:new Date().toISOString()})+'\n',{flag:'wx'});
    const r=await fetchCandidate({source:{url:IDENTITY_SOURCES[key],maxBytes:16*1024*1024,userAgent:USER_AGENT},target,fetchImpl:(url,opts)=>transport(url,{...opts,signal:AbortSignal.any([opts.signal,AbortSignal.timeout(30000)])})});
    if(r.status!=='CHANGED'||typeof r.part!=='string'||calls<1)throw Error('IDENTITY_NEW_SNAPSHOT_REQUIRED');
    const bytes=fs.readFileSync(r.part);validateSourceBytes(key,bytes);
    if(digest(bytes)!==r.sha256||r.bytes!==bytes.length)throw Error('IDENTITY_READBACK_HASH_MISMATCH');
    fs.renameSync(r.part,target);const saved=fs.readFileSync(target);
    if(digest(saved)!==r.sha256)throw Error('IDENTITY_READBACK_HASH_MISMATCH');
    const receipt={source:key,sha256:r.sha256,bytes:bytes.length,transportCalls:calls,observedAt:new Date().toISOString()};
    fs.writeFileSync(target+'.receipt.json',JSON.stringify(receipt,null,2)+'\n',{flag:'wx'});
    files[key]=target;receipts[key]=receipt;outcomes[key]={status:'ACQUIRED_VERIFIED',transportCalls:calls};
   }catch(e){outcomes[key]={status:'UNVERIFIED',code:errorCode(e),transportCalls:calls};}
   finally{providerCalls+=calls;}
  }
  let summary=null,inventory=null,analysisCode=null;
  if(files.nasdaq&&files.other&&files.sec){
   try{
    summary=inspectIdentityFiles({nasdaqFile:files.nasdaq,otherFile:files.other,secFile:files.sec});
    inventory=inventoryExistingCompanyFactsArchive({base:baseReal,secMapping:JSON.parse(fs.readFileSync(files.sec,'utf8'))});
   }catch{analysisCode='IDENTITY_OR_ARCHIVE_ANALYSIS_UNVERIFIED';}
  }
  const report={schema:'ZGMINI_COMPANY_RESEARCH_INTAKE_V1',status:summary&&inventory?'IDENTITY_SNAPSHOT_VERIFIED':'PARTIAL',observedAt:new Date().toISOString(),providerCalls,quotaAccounting:'EXISTING_SEC_GUARD_AND_QUOTA_LEDGER_ONLY',outcomes,receipts,summary,inventory,analysisCode,rawPublications:0,operationalDbWrites:0,d1Writes:0};
  fs.writeFileSync(path.join(run,'coverage-summary-'+randomUUID()+'.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'});
  return report;
 }finally{fs.closeSync(fd);fs.unlinkSync(claim);}
}
