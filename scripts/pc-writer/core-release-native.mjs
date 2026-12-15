// Native fixed-PC authority. No environment value or caller-created proof grants a pin.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createHash,randomUUID} from 'node:crypto';
import {execFileSync,spawnSync} from 'node:child_process';
const HOME='E:/ZGmini/data/pc-writer',PROJECTS='E:/ZGmini/projects',NODE='E:/ZGmini/runtime/node.exe';
const ENTRY=HOME+'/core-release-entry.mjs',LOCK=HOME+'/local-cycle.lock';
const need=(ok,code)=>{if(!ok)throw Object.assign(Error(code),{code});};
const digest=b=>createHash('sha256').update(b).digest('hex');
const equal=(a,b)=>path.resolve(a).toLowerCase()===path.resolve(b).toLowerCase();
const json=f=>JSON.parse(fs.readFileSync(f,'utf8'));
const self=fileURLToPath(import.meta.url);
export function assertNativeRootAcl(){
 const code="$ErrorActionPreference='Stop';$sid=[Security.Principal.WindowsIdentity]::GetCurrent().User.Value;$ok=$true;$mask=[int]([Security.AccessControl.FileSystemRights]::Write -bor [Security.AccessControl.FileSystemRights]::Delete -bor [Security.AccessControl.FileSystemRights]::DeleteSubdirectoriesAndFiles -bor [Security.AccessControl.FileSystemRights]::ChangePermissions -bor [Security.AccessControl.FileSystemRights]::TakeOwnership);foreach($p in @('E:\\ZGmini\\data\\pc-writer','E:\\ZGmini\\projects\\core-releases')){$a=[System.IO.Directory]::GetAccessControl($p);if($a.GetOwner([Security.Principal.SecurityIdentifier]).Value -notin @($sid,'S-1-5-18')){$ok=$false};foreach($r in $a.Access){if($r.AccessControlType -eq 'Allow' -and (([int]$r.FileSystemRights -band $mask) -ne 0) -and $r.IdentityReference.Translate([Security.Principal.SecurityIdentifier]).Value -notin @($sid,'S-1-5-18')){$ok=$false}}};if($ok){'OWNER_SYSTEM_ONLY'}else{'UNVERIFIED'}";
 need(execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-Command',code],{windowsHide:true,encoding:'utf8',timeout:15000}).trim()==='OWNER_SYSTEM_ONLY','CORE_RELEASE_DIRECTORY_ACL_STOP');
}
export const coreConfigIdentity=cfg=>digest(Buffer.from(JSON.stringify(Object.fromEntries(['account','core','history','collectionTarget'].map(k=>[k,cfg[k]??null])))));
function fixedFile(file,root){
 const p=path.resolve(file),s=fs.lstatSync(p);
 need(s.isFile()&&!s.isSymbolicLink()&&s.nlink===1&&equal(fs.realpathSync.native(p),p)&&p.toLowerCase().startsWith(path.resolve(root).toLowerCase()+path.sep),'CORE_RELEASE_FILE_IDENTITY_STOP');return p;
}
function hashFile(file){const fd=fs.openSync(file,'r'),h=createHash('sha256'),b=Buffer.allocUnsafe(256*1024);try{for(;;){const n=fs.readSync(fd,b,0,b.length,null);if(!n)break;h.update(b.subarray(0,n));}return h.digest('hex');}finally{fs.closeSync(fd);}}
const fileStamp=file=>{const s=fs.statSync(file,{bigint:true});return [s.dev,s.ino,s.size,s.mtimeNs,s.ctimeNs].map(String).join(':');};
export function readNativeRelease(selector,{verifyFiles=false}={}){
 need(process.platform==='win32'&&/^[a-f0-9]{40}$/.test(selector?.source??'')&&/^[a-f0-9-]{36}$/.test(selector?.requestId??'')&&/^[a-f0-9]{64}$/.test(selector?.manifestSha256??''),'CORE_RELEASE_SELECTOR_STOP');
 const file=HOME+'/writer-b-install-once/'+selector.requestId+'/core-runtime.json';
 const bytes=fs.readFileSync(fixedFile(file,HOME)),m=JSON.parse(bytes);
 need(digest(bytes)===selector.manifestSha256&&m.schema==='ZGMINI_NATIVE_CORE_RELEASE_V1'&&m.source===selector.source&&m.requestId===selector.requestId&&Array.isArray(m.files)&&m.files.length>0&&m.files.length<=100000&&new Set(m.files.map(f=>f.path.toLowerCase())).size===m.files.length,'CORE_RELEASE_MANIFEST_STOP');
 const root=PROJECTS+'/core-releases/'+m.source;
 need(equal(fs.realpathSync.native(root),root)&&!fs.lstatSync(root).isSymbolicLink()&&equal(m.root,root)&&/^[a-f0-9]{64}$/.test(m.executionConfigSha256)&&/^[a-f0-9]{64}$/.test(m.closureSha256),'CORE_RELEASE_ROOT_STOP');
 const sourceFiles=m.files.filter(f=>!f.path.startsWith('node_modules/'));
 need(digest(Buffer.from(JSON.stringify(m.files)))===m.closureSha256&&sourceFiles.some(f=>f.path==='scripts/pc-writer/local-cycle.mjs')&&sourceFiles.some(f=>f.path==='scripts/pc-writer/core-release-native.mjs'),'CORE_RELEASE_CLOSURE_STOP');
 if(verifyFiles){
  for(const f of m.files){
   need(typeof f.path==='string'&&f.path.split('/').every(p=>p&&p!=='.'&&p!=='..'&&!/[\\:\x00-\x1f]/.test(p))&&/^[a-f0-9]{64}$/.test(f.sha256),'CORE_RELEASE_INVENTORY_STOP');
   const p=fixedFile(path.join(root,f.path),root);need(fs.statSync(p).size===f.size&&(f.stamp===fileStamp(p)||hashFile(p)===f.sha256),'CORE_RELEASE_BYTES_STOP');
  }
  need(execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8',windowsHide:true}).trim()===m.source,'CORE_RELEASE_GIT_IDENTITY_STOP');
 }
 return m;
}
function nativeProcesses(){
 // Structured local WMI only; no command text is returned to GitHub/logs.
 const code="Get-CimInstance Win32_Process -Filter \"Name='node.exe'\" | Select-Object ProcessId,ParentProcessId,ExecutablePath,CommandLine,@{n='created';e={$_.CreationDate.ToUniversalTime().ToString('o')}} | ConvertTo-Json -Compress";
 const bytes=execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-Command',code],{windowsHide:true,encoding:'utf8',timeout:15000,maxBuffer:1048576});
 return [].concat(JSON.parse(bytes)).filter(Boolean);
}
function me(rows,pid){const r=rows.find(r=>r.ProcessId===pid);need(r&&equal(r.ExecutablePath,NODE)&&Number.isFinite(Date.parse(r.created)),'CORE_RELEASE_PROCESS_IDENTITY_STOP');return r;}
let cachedProcess=null,pendingPin=null;
function processPin(record){
 need(record?.coreRelease?.source&&Number.isSafeInteger(record.pid)&&Number.isSafeInteger(record.launcherPid)&&Number.isFinite(record.createdAtMs),'CORE_RELEASE_CLAIM_STOP');
 const key=JSON.stringify([record.pid,record.createdAtMs,record.launcherPid,record.runId]);
 if(cachedProcess?.key===key){process.kill(record.pid,0);return;}
 const rows=nativeProcesses(),owner=me(rows,record.pid),launcher=rows.find(r=>r.ProcessId===record.launcherPid),current=me(rows,process.pid);
 need(Date.parse(owner.created)===record.createdAtMs&&owner.ParentProcessId===record.launcherPid,'CORE_RELEASE_OWNER_REUSED_STOP');
 const command=s=>s.replaceAll('"','').replaceAll('\\','/').replace(/\s+/g,' ').trim().toLowerCase();
 if(launcher&&Date.parse(launcher.created)===record.launcherCreatedAtMs)need(command(launcher.CommandLine)===command(NODE+' '+ENTRY+' --publish'),'CORE_RELEASE_LAUNCH_ORIGIN_STOP');else need(record.nativeOriginVerified===true,'CORE_RELEASE_LAUNCH_ORIGIN_STOP');
 const root=PROJECTS+'/core-releases/'+record.coreRelease.source;
 need(command(owner.CommandLine)===command(NODE+' '+root+'/scripts/pc-writer/local-cycle.mjs --publish'),'CORE_RELEASE_OWNER_COMMAND_STOP');
 let p=current,linked=false;
 for(let i=0;i<16&&p;i++){if(p.ProcessId===record.pid){linked=true;break;}const next=rows.find(r=>r.ProcessId===p.ParentProcessId);if(!next||Date.parse(next.created)>Date.parse(p.created)+1000)break;p=next;}
 need(linked,'CORE_RELEASE_CHILD_ANCESTRY_STOP');cachedProcess={key};
}
export function readCoreConfig(file){
 const cfg=json(file),root=path.resolve(path.dirname(self),'../..');
 if(!equal(fs.realpathSync.native(file),HOME+'/config.json')||!root.toLowerCase().startsWith(path.resolve(PROJECTS+'/core-releases').toLowerCase()+path.sep))return cfg;
 need(cfg.enabled===true&&cfg.collectionTarget==='pc','CORE_RELEASE_LIVE_DISABLED');
 const claim=json(LOCK);processPin(claim);
 const m=readNativeRelease(claim.coreRelease);
 need(equal(root,m.root)&&process.version===m.nodeVersion&&coreConfigIdentity(cfg)===m.executionConfigSha256,'CORE_RELEASE_LIVE_BINDING_CHANGED');
 // Source approval alone is pinned. All other settings remain live.
 return {...cfg,source:m.source};
}
export function assertPinnedExecutionLive(){
 const root=path.resolve(path.dirname(self),'../..');
 if(root.toLowerCase().startsWith(path.resolve(PROJECTS+'/core-releases').toLowerCase()+path.sep))readCoreConfig(HOME+'/config.json');
}
export function assertPinnedD1Bindings(bindings){
 const root=path.resolve(path.dirname(self),'../..');
 if(!root.toLowerCase().startsWith(path.resolve(PROJECTS+'/core-releases').toLowerCase()+path.sep))return;
 const cfg=readCoreConfig(HOME+'/config.json');
 need(['account','core','history'].every(k=>bindings[k]===cfg[k]),'CORE_RELEASE_DATABASE_BINDING_STOP');
}
// Environment carries a locator only. Native WMI parent identity, the fixed
// protected manifest, exact execution root and registered Task proof authorize it.
export function acceptPinnedCycleLock(){
 const root=path.resolve(path.dirname(self),'../..');
 if(!root.toLowerCase().startsWith(path.resolve(PROJECTS+'/core-releases').toLowerCase()+path.sep))return false;
 let hint;try{hint=JSON.parse(process.env.ZGMINI_CORE_RELEASE_LOCATOR??'');}catch{throw Error('CORE_RELEASE_LOCATOR_MISSING');}
 const rows=nativeProcesses(),own=me(rows,process.pid),parent=me(rows,hint.launcherPid),m=readNativeRelease(hint.coreRelease);
 need(own.ParentProcessId===parent.ProcessId&&Date.parse(parent.created)===hint.launcherCreatedAtMs&&equal(root,m.root)&&hint.nativeEntrySha256===m.nativeEntrySha256,'CORE_RELEASE_LAUNCH_TRANSFER_STOP');
 need(/^[a-f0-9-]{36}$/.test(hint.runId??''),'CORE_RELEASE_LOCATOR_INVALID');pendingPin={pid:process.pid,at:Date.now(),createdAtMs:Date.parse(own.created),launcherPid:parent.ProcessId,launcherCreatedAtMs:Date.parse(parent.created),runId:hint.runId,coreRelease:hint.coreRelease,nativeEntrySha256:m.nativeEntrySha256,nativeOriginVerified:false};processPin(pendingPin);return true;
}
export function pinnedCycleMetadata(){return pendingPin??{};}
export function markPinnedCycleOrigin(origin){
 if(!pendingPin)return;
 need(origin?.status==='PASS','CORE_RELEASE_REGISTERED_TASK_ORIGIN_REQUIRED');
 const record=json(LOCK);need(record.pid===process.pid&&record.runId===pendingPin.runId,'CORE_RELEASE_CLAIM_DRIFT_STOP');
 pendingPin.nativeOriginVerified=true;
 fs.writeFileSync(LOCK,JSON.stringify({...record,nativeOriginVerified:true}));
}
export function cycleOwnerAlive(record){
 if(!record?.coreRelease){try{process.kill(record.pid,0);return true;}catch(e){if(e.code==='ESRCH')return false;throw e;}}
 const rows=nativeProcesses(),owner=rows.find(r=>r.ProcessId===record.pid);
 if(owner&&Date.parse(owner.created)===record.createdAtMs)return true;
 const root=PROJECTS+'/core-releases/'+record.coreRelease.source;
 // Preserve orphaned work in the same immutable release; never clear a live child.
 return rows.some(r=>r.ProcessId!==process.pid&&String(r.CommandLine).replaceAll('\\','/').toLowerCase().includes(root.toLowerCase()+'/'));
}
export function shouldAttemptEarningsReferenceAfterNativeCore(result){
 return result?.referenceScheduled!==true&&result?.state==='CHILD_EXIT_OBSERVED'&&(result.exitCode===0||result.exitCode===1);
}
export async function runNativeCoreEntry(){
 need(process.platform==='win32'&&equal(self,ENTRY)&&equal(process.execPath,NODE)&&process.argv.slice(2).join(' ')==='--publish','CORE_RELEASE_FIXED_ENTRY_STOP');
 assertNativeRootAcl();
 const cfg=json(HOME+'/config.json');need(cfg.enabled===true&&cfg.collectionTarget==='pc','CORE_RELEASE_LIVE_DISABLED');
 if(!cfg.coreRelease){
  const root=PROJECTS+'/zgmini-earnings-history-pc-release';
  need(execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8',windowsHide:true}).trim()===cfg.source,'CORE_RELEASE_LEGACY_SOURCE_STOP');
  const r=spawnSync(NODE,[root+'/scripts/pc-writer/local-cycle.mjs','--publish'],{cwd:root,windowsHide:true,stdio:'inherit'});process.exitCode=r.status??1;return;
 }
 const selector=cfg.coreRelease,m=readNativeRelease(selector,{verifyFiles:true});
 const installed=cfg.coreReleaseInstall?readNativeRelease(cfg.coreReleaseInstall):m;
 need(coreConfigIdentity(cfg)===m.executionConfigSha256&&hashFile(ENTRY)===installed.nativeEntrySha256&&(m.nodeStamp===fileStamp(NODE)||hashFile(NODE)===m.nodeSha256)&&process.version===m.nodeVersion,'CORE_RELEASE_RUNTIME_BINDING_STOP');
 const current=me(nativeProcesses(),process.pid),runId=randomUUID();
 const claim={pid:process.pid,at:Date.now(),launcherPid:process.pid,launcherCreatedAtMs:Date.parse(current.created),createdAtMs:Date.parse(current.created),runId,coreRelease:selector,nativeEntrySha256:m.nativeEntrySha256};
 // The child atomically acquires the existing cycle lock; no second lease.
 const childEnv={...process.env,ZGMINI_PC_HOME:HOME,ZGMINI_CORE_RELEASE_LOCATOR:JSON.stringify(claim)};delete childEnv.NODE_OPTIONS;delete childEnv.NODE_PATH;for(const k of Object.keys(childEnv))if(k.startsWith('GIT_'))delete childEnv[k];
 // Adapt the existing tested launcher to the real exclusive claim and bytes.
 const pinned={runId,lane:'core',owner:process.pid+':'+claim.launcherCreatedAtMs,fence:claim.at,source:m.source,canonicalRoot:m.root,closureSha256:m.closureSha256,executionConfigSha256:m.executionConfigSha256};
 const {launchPinnedCore}=await import(pathToFileURL(m.root+'/scripts/pc-writer/core-release-launcher.mjs').href);
 const authority={claimSelectedRelease:()=>pinned,verifyLaunchClaim:()=>{
  const live=json(HOME+'/config.json');
  need(live.enabled===true&&live.collectionTarget==='pc'&&coreConfigIdentity(live)===m.executionConfigSha256,'CORE_RELEASE_LAUNCH_CLAIM_STOP');return true;
 },recordLaunchOutcome:(_claim,outcome)=>{
  const receipt={at:new Date().toISOString(),source:m.source,runId,status:outcome.state,...(Number.isInteger(outcome.exitCode)?{exitCode:outcome.exitCode}:{code:outcome.code})};
  fs.writeFileSync(HOME+'/local-core-release-last-run.json',JSON.stringify(receipt));console.log(JSON.stringify(receipt));
 },reconcileUnverifiedClaim:()=>{throw Error('CORE_RELEASE_CLAIM_RESPONSE_UNKNOWN');}};
 const result=launchPinnedCore({authority,spawn:(node,args,options)=>spawnSync(node,args,{...options,env:childEnv}),runtime:{platform:process.platform,projectsRoot:PROJECTS,nodePath:NODE,execPath:process.execPath}});
 // A publication-gap exit can still have a complete, cycle-bound E1-R5 candidate.
 // The reference Supervisor independently revalidates completion, source, Task,
 // Core lock, candidate identity, deadline, memory and the shared heavy lease.
 // Its outcome never changes the original Core child exit code.
 if(shouldAttemptEarningsReferenceAfterNativeCore(result)){
  try{
   const {runEarningsReferenceAfterNativeCore2258}=await import(pathToFileURL(m.root+'/scripts/pc-writer/earnings-r5-reference-native-supervisor-2258.mjs').href);
   const reference=await runEarningsReferenceAfterNativeCore2258({
    base:HOME,source:m.source,manifestSha256:selector.manifestSha256,
    taskSha256:m.launcherBinding?.taskSha256,runId,taskStartedAtMs:Date.parse(current.created),
   });
   console.log('EARNINGS_REFERENCE_2258 '+JSON.stringify(reference));
  }catch{console.warn('EARNINGS_REFERENCE_2258_OUTCOME_UNVERIFIED');}
 }
 // Reference failure is isolated from the already-observed Core child exit.
process.exitCode=result.state==='CHILD_EXIT_OBSERVED'?result.exitCode:1;
}
if(process.argv[1]&&equal(process.argv[1],self)&&equal(self,ENTRY))await runNativeCoreEntry();

// Core-only result provenance; business failure is retained independently of lineage.
export function coreCompletionLineage(collectionOutput,writerOutput,cycleId,source){
 const parse=x=>{try{const text=Buffer.isBuffer(x)?x.toString('utf8'):String(x??'');if(Buffer.byteLength(text)>2_000_000)return null;return JSON.parse(text.trim().split(/\r?\n/).at(-1));}catch{return null;}};
 const collection=parse(collectionOutput),writer=parse(writerOutput);
 const linked=collection?.coreCycleId===cycleId&&writer?.coreCycleId===cycleId&&writer?.source===source;
 return {status:linked?'VERIFIED':'UNVERIFIED',coreCycleId:cycleId,collection:{coreCycleId:collection?.coreCycleId??null,at:collection?.at??null,status:collection?.status??null,sourceStatus:collection?.sourceStatus??null},writer:{coreCycleId:writer?.coreCycleId??null,at:writer?.at??null,source:writer?.source??null,status:writer?.status??null,mode:writer?.mode??null},allBusinessDataVerified:linked&&collection.status==='COMPLETE'&&writer.status==='VERIFIED'};
}
