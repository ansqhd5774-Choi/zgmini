// #1883 source-only research intake. Do not install or schedule automatically.
// Use only a reviewed isolated research workspace and existing SEC quota protection.
// The production E1-R5 universe and archives are never replaced by this module.
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {fetchCandidate} from '../pc-writer/earnings-r5-official-refresh-r1.mjs';
import {createCompatibleSecQuotaFetch} from '../pc-writer/sec-legacy-quota-bridge.mjs';
import {secGuardOptionsFromEnv} from '../pc-writer/sec-guard-runtime-config.mjs';
import {IDENTITY_SOURCES,inspectIdentityFiles} from './company-universe-identity.mjs';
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
// Fetch exactly one copy of each fixed identity file into a new isolated run.
// SEC uses the existing shared quota permit; no raw, unprotected SEC fallback.
// Public exchange directory is a private audit input, not a publication licence.
export async function acquireIdentityResearch({base,workspace,execute=false,fetchImpl=globalThis.fetch}={}){
 if(!execute)return {status:'DRY_RUN',sources:Object.keys(names),providerCalls:0};
 if(!path.isAbsolute(base??'')||!path.isAbsolute(workspace??'')||!fs.statSync(workspace).isDirectory())throw Error('RESEARCH_WORKSPACE_REQUIRED');
 const root=fs.realpathSync(workspace),baseReal=fs.realpathSync(base);
 const rel=path.relative(baseReal,root);
 if(rel===''||(!rel.startsWith('..'+path.sep)&&rel!=='..'&&!path.isAbsolute(rel)))throw Error('RESEARCH_WORKSPACE_MUST_BE_OUTSIDE_OPERATING_DATA');
 const guard=secGuardOptionsFromEnv();
 if(guard.secSharedGuard!==true)throw Error('EXISTING_SEC_SHARED_GUARD_REQUIRED');
 const quota=createCompatibleSecQuotaFetch({base,originalFetch:fetchImpl,mode:'observe',...guard});
 const run=fs.mkdtempSync(path.join(root,'company-identity-'));
 const files={},receipts={};
 for(const k of Object.keys(names)){
  const target=path.join(run,names[k]),source={url:IDENTITY_SOURCES[k],maxBytes:16*1024*1024,userAgent:USER_AGENT};
  const transport=k==='sec'?quota.fetch:fetchImpl;
  const r=await fetchCandidate({source,target,fetchImpl:(url,opts)=>transport(url,{...opts,signal:AbortSignal.any([opts.signal,AbortSignal.timeout(30000)])})});
  if(r.status!=='CHANGED'||typeof r.part!=='string')throw Error('IDENTITY_NEW_SNAPSHOT_REQUIRED');
  fs.renameSync(r.part,target);
  const bytes=fs.readFileSync(target);
  if(createHash('sha256').update(bytes).digest('hex')!==r.sha256)throw Error('IDENTITY_READBACK_HASH_MISMATCH');
  files[k]=target;receipts[k]={sha256:r.sha256,bytes:bytes.length};
 }
 const summary=inspectIdentityFiles({nasdaqFile:files.nasdaq,otherFile:files.other,secFile:files.sec});
 const inventory=inventoryExistingCompanyFactsArchive({base,secMapping:JSON.parse(fs.readFileSync(files.sec,'utf8'))});
 const report={schema:'ZGMINI_COMPANY_RESEARCH_INTAKE_V1',status:'IDENTITY_SNAPSHOT_VERIFIED',observedAt:new Date().toISOString(),receipts,summary,inventory,rawPublications:0,operationalDbWrites:0};
 fs.writeFileSync(path.join(run,'coverage-summary.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'});
 return report;
}
