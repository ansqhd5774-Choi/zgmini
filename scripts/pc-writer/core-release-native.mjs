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

/**
 * Replace only the fixed last-run receipt, rejecting redirected or linked
 * targets. Stage beside the destination, flush the staged bytes, atomically
 * rename, then verify the exact bytes and single-link file identity.
 */
export function writeFixedCoreLastRunReceipt(home,receipt){
 const root=path.resolve(home);
 const rootStat=fs.lstatSync(root);
 need(rootStat.isDirectory()&&!rootStat.isSymbolicLink()&&equal(fs.realpathSync.native(root),root),
  'CORE_LAST_RUN_ROOT_IDENTITY_STOP');
 const target=path.join(root,'local-core-release-last-run.json');
 need(equal(path.dirname(target),root),'CORE_LAST_RUN_TARGET_PATH_STOP');
 const bytes=Buffer.from(JSON.stringify(receipt));
 need(bytes.length>0&&bytes.length<=2_000_000,'CORE_LAST_RUN_RECEIPT_SIZE_STOP');
 const inspect=file=>{
  try{
   const stat=fs.lstatSync(file);
   need(stat.isFile()&&!stat.isSymbolicLink()&&stat.nlink===1&&equal(fs.realpathSync.native(file),file),
    'CORE_LAST_RUN_FILE_IDENTITY_STOP');
   return {stamp:fileStamp(file),dev:String(stat.dev),ino:String(stat.ino)};
  }catch(e){if(e?.code==='ENOENT')return null;throw e;}
 };
 const before=inspect(target);
 const temp=path.join(root,'.local-core-release-last-run.'+randomUUID()+'.tmp');
 let fd=null,staged=null;
 try{
  fd=fs.openSync(temp,'wx',0o600);
  fs.writeFileSync(fd,bytes);
  fs.fsyncSync(fd);
  const stat=fs.fstatSync(fd);
  need(stat.isFile()&&stat.nlink===1,'CORE_LAST_RUN_TEMP_IDENTITY_STOP');
  fs.closeSync(fd);fd=null;
  staged=inspect(temp);
  need(staged!==null,'CORE_LAST_RUN_TEMP_MISSING');
  const current=inspect(target);
  need((before===null&&current===null)||(before!==null&&current!==null&&before.stamp===current.stamp&&
   before.dev===current.dev&&before.ino===current.ino),'CORE_LAST_RUN_TARGET_CHANGED');
  fs.renameSync(temp,target);
  const after=inspect(target);
  need(after!==null,'CORE_LAST_RUN_READBACK_MISSING');
  const readback=fs.readFileSync(target);
  need(readback.equals(bytes),'CORE_LAST_RUN_READBACK_MISMATCH');
  return Object.freeze({status:'WRITTEN_VERIFIED',sha256:digest(readback),bytes:readback.length});
 }finally{
  if(fd!==null)fs.closeSync(fd);
  try{
   const leftover=inspect(temp);
   if(leftover!==null&&staged!==null&&leftover.stamp===staged.stamp&&leftover.dev===staged.dev&&leftover.ino===staged.ino)
    fs.unlinkSync(temp);
  }catch{
   // Do not delete an object whose identity could not be re-established.
  }
 }
}
// Receipt persistence must not replace the already observed Legacy child exit.
// Failed persistence removes invocation attestation and emits only a fixed code.
export function persistLegacyCoreReceipt(home,receipt,{write=writeFixedCoreLastRunReceipt}={}){
 try{write(home,receipt);return receipt;}
 catch{return {...receipt,legacyInvocation:null,legacyInvocationStatus:'UNVERIFIED',
  legacyInvocationCode:'LEGACY_CORE_RECEIPT_WRITE_FAILED'};}
}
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

const LEGACY_CORE_COMPLETE=new Set(['COMPLETE','COMPLETE_WITH_COLLECTION_GAPS']);
const CORE_UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const CORE_SHA256=/^[a-f0-9]{64}$/;
function normalizedCommand(value){return String(value??'').replaceAll('"','').replaceAll('\\','/').replace(/\s+/g,' ').trim().toLowerCase();}

/**
 * Convert the real local-cycle-last-run.json report into a fixed-parent
 * Legacy execution receipt. This is pure: caller must establish the bytes,
 * actual spawn PID, fixed parent WMI identity, and pre/post source HEAD.
 */
export function buildLegacyCoreInvocationReceipt(input={}){
 const fail=code=>Object.freeze({status:'UNVERIFIED',code});
 try{
  const {
   source,runId,childExitCode,childPid,parentPid,parentCreatedAtMs,
   parentExecutable,parentCommandLine,startedAtMs,finishedAtMs,
   headBefore,headAfter,worktreeCleanBefore,worktreeCleanAfter,configSha256,configStable,
   completion,completionFileSha256,previousCompletionFileSha256,
  }=input;
  need(/^[a-f0-9]{40}$/.test(source??'')&&headBefore===source&&headAfter===source&&
   worktreeCleanBefore===true&&worktreeCleanAfter===true,'LEGACY_CORE_SOURCE_NOT_STABLE');
  need(CORE_SHA256.test(configSha256??'')&&configStable===true,'LEGACY_CORE_CONFIG_NOT_STABLE');
  need(CORE_UUID.test(runId??''),'LEGACY_CORE_RUN_ID_INVALID');
  need(childExitCode===0,'LEGACY_CORE_CHILD_NOT_SUCCESS');
  need(Number.isSafeInteger(childPid)&&childPid>0&&Number.isSafeInteger(parentPid)&&parentPid>0&&
   Number.isSafeInteger(parentCreatedAtMs)&&parentCreatedAtMs>0,'LEGACY_CORE_PROCESS_IDENTITY_INVALID');
  need(equal(parentExecutable,NODE)&&normalizedCommand(parentCommandLine)===normalizedCommand(NODE+' '+ENTRY+' --publish'),'LEGACY_CORE_FIXED_LAUNCHER_IDENTITY_INVALID');
  need(Number.isSafeInteger(startedAtMs)&&Number.isSafeInteger(finishedAtMs)&&
   startedAtMs>=parentCreatedAtMs&&finishedAtMs>=startedAtMs,'LEGACY_CORE_LAUNCH_WINDOW_INVALID');
  need(CORE_SHA256.test(completionFileSha256??'')&&completionFileSha256!==previousCompletionFileSha256,'LEGACY_CORE_COMPLETION_FILE_NOT_FRESH');
  need(completion?.lane==='core'&&completion?.status&&LEGACY_CORE_COMPLETE.has(completion.status)&&
   completion.publicationExit===0&&completion.coreCheckoutSourceSha===source&&
   CORE_UUID.test(completion.coreCycleId??''),'LEGACY_CORE_COMPLETION_NOT_VERIFIED');
  need(completion.coreProcessPid===childPid&&completion.coreParentPid===parentPid,'LEGACY_CORE_PARENT_CHILD_MISMATCH');
  need(completion.coreOriginEvidence==='TASK_ENGINE_WMI_CAPTURED_AT_START'&&
   completion.coreOriginCode==='CORE_TASK_ENGINE_CAPTURED_AT_START'&&
   Number.isSafeInteger(completion.coreNodeCreatedAtMs)&&completion.coreNodeCreatedAtMs>0,'LEGACY_CORE_TASK_ORIGIN_UNVERIFIED');
  const cycleStarted=Date.parse(completion.coreCycleStartedAt),completed=Date.parse(completion.at);
  need(Number.isFinite(cycleStarted)&&Number.isFinite(completed)&&
   cycleStarted>=startedAtMs-1000&&completed>=cycleStarted&&completed<=finishedAtMs+1000&&
   Math.abs(cycleStarted-completion.coreNodeCreatedAtMs)<=30000,'LEGACY_CORE_TIMELINE_INVALID');
  need(CORE_SHA256.test(completion.coreEntrypointSha256??'')&&
   completion.coreProofFileSha256&&
   ['core-cycle-id.mjs','core-origin-runtime.mjs','core-origin-wmi.mjs'].every(name=>
    CORE_SHA256.test(completion.coreProofFileSha256[name]??'')),'LEGACY_CORE_PRODUCER_MANIFEST_INVALID');
  const receipt={
   schema:'ZGMINI_LEGACY_CORE_INVOCATION_V1',
   status:'CHILD_EXIT_OBSERVED',
   exitCode:0,
   taskOriginVerified:true,
   source,
   runId,
   worktreeClean:true,
   configSha256,
   coreCycleId:completion.coreCycleId,
   parentPid,
   parentCreatedAtMs,
   childPid,
   childCreatedAtMs:completion.coreNodeCreatedAtMs,
   childParentPid:completion.coreParentPid,
   coreCycleStartedAt:completion.coreCycleStartedAt,
   completedAt:completion.at,
   coreStatus:completion.status,
   collectionExit:Number.isInteger(completion.collectionExit)?completion.collectionExit:null,
   publicationExit:completion.publicationExit,
   coreEntrypointSha256:completion.coreEntrypointSha256,
   coreProofFileSha256:completion.coreProofFileSha256,
   completionFileSha256,
   parentCommandLineSha256:digest(Buffer.from(parentCommandLine)),
  };
  return Object.freeze({status:'VERIFIED',receipt:Object.freeze(receipt)});
 }catch(e){return fail(/^[A-Z0-9_]+$/.test(e?.code??'')?e.code:'LEGACY_CORE_INVOCATION_UNVERIFIED');}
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
// #6876: bind the existing last-run receipt to the still-live outer VBS.
// No new handoff directory, per-cycle files, cleanup, or execution authority.
const ARCHIVE_OUTER='E:/ZGmini/data/pc-writer/archive-sidecar-r7/run-original-then-archive.vbs';
const ARCHIVE_INNER='E:/ZGmini/data/pc-writer/cutover-evidence/inflation-r37-2026-10-20T19-39-19-549Z/run-local-core.vbs';
const ARCHIVE_OUTER_SHA='9d5bc3429cd74813207cfc393eb04eff11a78106096964b80bf7833440385b7c';
const ARCHIVE_INNER_SHA='bb3e11c0b5c8da07162b1c824e7b52e7a7c2f987c079f29713211a2413932b01';
const equalWindows6876=(a,b)=>typeof a==='string'&&typeof b==='string'&&path.win32.normalize(a).toLowerCase()===path.win32.normalize(b).toLowerCase();
const command6876=s=>{
 if(typeof s!=='string')return null;
 const tokens=[],pattern=/(?:^|\s+)(?:"([^"\r\n]+)"|([^\s"\r\n]+))/gy;let end=0,match;
 while((match=pattern.exec(s))){tokens.push((match[1]??match[2]).replaceAll('\\','/').toLowerCase());end=pattern.lastIndex;}
 return s.slice(end).trim()===''&&tokens.length?JSON.stringify(tokens):null;
};
const validProcess6876=p=>p&&Number.isSafeInteger(p.pid)&&p.pid>0&&Number.isSafeInteger(p.parentPid)&&p.parentPid>0&&Number.isSafeInteger(p.createdAtMs)&&p.createdAtMs>0;
// On this fixed Task, EnginePID is the outer WScript action itself. Bind that
// exact action PID/creation/command; SYSTEM service path visibility is irrelevant.
export function projectArchiveOuterInvocation6876(input={}){
 try{
  const {processes,taskEnginePids,entryPid,leaf,leafSha256,observedAtMs}=input;
  need(Array.isArray(processes)&&processes.length>0&&processes.length<=8192&&
   new Set(processes.map(p=>p?.pid)).size===processes.length&&processes.every(validProcess6876)&&
   Array.isArray(taskEnginePids)&&taskEnginePids.length>0&&taskEnginePids.length<=12&&
   taskEnginePids.every(p=>Number.isSafeInteger(p)&&p>0)&&Number.isSafeInteger(observedAtMs), 'ARCHIVE_INVOCATION_SNAPSHOT_INVALID');
  need(typeof leaf==='string'&&equalWindows6876(leaf,ARCHIVE_INNER+'.r38-865e799b8991.vbs')&&/^[a-f0-9]{64}$/.test(leafSha256??''),'ARCHIVE_INVOCATION_LEAF_INVALID');
  const byPid=new Map(processes.map(p=>[p.pid,p]));
  const entry=byPid.get(entryPid),chain=[entry];
  for(let i=0;i<3;i++)chain.push(byPid.get(chain.at(-1)?.parentPid));
  need(chain.every(validProcess6876)&&new Set(chain.map(p=>p.pid)).size===4,'ARCHIVE_INVOCATION_CHAIN_MISSING');
  const [own,leafProcess,inner,outer]=chain;
  const script=(row,file,flags='')=>equalWindows6876(row.executable,'C:/Windows/System32/wscript.exe')&&command6876(row.commandLine)===command6876('C:/Windows/System32/wscript.exe '+flags+file);
  need(equalWindows6876(own.executable,NODE)&&command6876(own.commandLine)===command6876(NODE+' '+ENTRY+' --publish')&&
   script(leafProcess,leaf,'//B //Nologo ')&&script(inner,ARCHIVE_INNER)&&script(outer,ARCHIVE_OUTER)&&
   taskEnginePids.includes(outer.pid), 'ARCHIVE_INVOCATION_ORIGIN_MISMATCH');
  need(chain.every((p,i)=>p.createdAtMs<=observedAtMs&&(i===0||p.createdAtMs<=chain[i-1].createdAtMs)), 'ARCHIVE_INVOCATION_PROCESS_REUSED');
  return Object.freeze({schema:'ZGMINI_ARCHIVE_OUTER_INVOCATION_V1',status:'VERIFIED',
   entryPid:own.pid,entryCreatedAtMs:own.createdAtMs,outerPid:outer.pid,outerCreatedAtMs:outer.createdAtMs,
   enginePid:outer.pid,engineCreatedAtMs:outer.createdAtMs,observedAtMs,
   engineOriginEvidence:'REGISTERED_TASK_ACTION_PID_AND_CREATION',
   engineExecutablePathVerified:true,
   outerSha256:ARCHIVE_OUTER_SHA,innerSha256:ARCHIVE_INNER_SHA,leafSha256});
 }catch{return Object.freeze({schema:'ZGMINI_ARCHIVE_OUTER_INVOCATION_V1',status:'UNVERIFIED',code:'ARCHIVE_OUTER_INVOCATION_UNVERIFIED'});}
}
function readArchiveWindowsSnapshot6876(){
  const ps="$ErrorActionPreference='Stop';$svc=New-Object -ComObject Schedule.Service;$svc.Connect();$task=$svc.GetFolder([string][char]92).GetTask('ZGMINI-PC-Local-Core');if(!$task.Enabled -or [int]$task.State -ne 4){throw 'TASK_NOT_RUNNING'};$engines=@();$running=$svc.GetRunningTasks(1);if($running.Count -gt 8192){throw 'TASK_LIMIT'};for($i=1;$i -le $running.Count;$i++){$r=$running.Item($i);if($r.Path -ieq ([string][char]92+'ZGMINI-PC-Local-Core') -and [int]$r.State -eq 4){$engines+=[int]$r.EnginePID}};$raw=@(Get-CimInstance Win32_Process -Filter \"Name='node.exe' OR Name='wscript.exe'\");if($raw.Count -gt 8192){throw 'PROCESS_LIMIT'};$rows=@($raw | Where-Object {$_.ProcessId -gt 0 -and $_.ParentProcessId -gt 0 -and $null -ne $_.CreationDate} | ForEach-Object {@{pid=[int]$_.ProcessId;parentPid=[int]$_.ParentProcessId;createdAtMs=[long]([DateTimeOffset]$_.CreationDate.ToUniversalTime()).ToUnixTimeMilliseconds();name=[string]$_.Name;executable=[string]$_.ExecutablePath;commandLine=[string]$_.CommandLine}});@{processes=$rows;taskEnginePids=@($engines|Select-Object -Unique);observedAtMs=[DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()}|ConvertTo-Json -Depth 5 -Compress";
  const raw=execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-Command',ps],{windowsHide:true,encoding:'utf8',timeout:15000,maxBuffer:8*1024*1024});
  return JSON.parse(raw);
}
export function captureArchiveOuterInvocation6876(binding){
 try{
  need(hashFile(fixedFile(ARCHIVE_OUTER,HOME))===ARCHIVE_OUTER_SHA&&
   hashFile(fixedFile(ARCHIVE_INNER,HOME))===ARCHIVE_INNER_SHA&&
   hashFile(fixedFile(binding.leaf,HOME))===binding.afterSha256,'ARCHIVE_INVOCATION_WRAPPER_DRIFT');
  const snapshot=readArchiveWindowsSnapshot6876();
  return projectArchiveOuterInvocation6876({...snapshot,entryPid:process.pid,leaf:binding.leaf,leafSha256:binding.afterSha256});
 }catch{return Object.freeze({schema:'ZGMINI_ARCHIVE_OUTER_INVOCATION_V1',status:'UNVERIFIED',code:'ARCHIVE_OUTER_INVOCATION_UNVERIFIED'});}
}
export function projectArchiveRequiredEffects6876(w,source,coreCycleId,coreCompletionSha256){
 // These are the existing producer's closed success enums, including the
 // readback-verified append result. Do not accept an invented STORED status.
 const enumStatus=(value,allowed)=>allowed.includes(value)?value:'UNVERIFIED';
 return {source,coreCycleId,coreCompletionSha256:CORE_SHA256.test(coreCompletionSha256??'')?coreCompletionSha256:null,
  status:enumStatus(w?.status,['VERIFIED']),mode:enumStatus(w?.mode,['PUBLISH']),
  cnnCurrentPublication:{status:enumStatus(w?.cnnCurrentPublication?.status,['VERIFIED'])},
  cnnObservedArchive:{status:enumStatus(w?.cnnObservedArchive?.status,['VERIFIED'])},
  compositeObserved:{status:enumStatus(w?.compositeObserved?.status,['LOCAL_STORED','UNCHANGED'])},
  compositeObservedPublication:{status:enumStatus(w?.compositeObservedPublication?.status,['VERIFIED'])}};
}
function captureArchiveRequiredEffects6876(source,runId){
 try{
  const names=['local-core-completed-last-run.json','local-writer-last-run.json'];
  const bytes=names.map(name=>{const b=fs.readFileSync(fixedFile(HOME+'/'+name,HOME));need(b.length>0&&b.length<=2_000_000,'ARCHIVE_EFFECT_SIZE_STOP');return b;});
  const [c,w]=bytes.map(b=>JSON.parse(b));
  need(c.coreReleaseExecution?.runId===runId&&c.coreCheckoutSourceSha===source&&w.source===source&&w.coreCycleId===c.coreCycleId&&
   names.every((name,i)=>fs.readFileSync(fixedFile(HOME+'/'+name,HOME)).equals(bytes[i])),'ARCHIVE_EFFECT_CYCLE_MISMATCH');
  return projectArchiveRequiredEffects6876(w,source,c.coreCycleId,digest(bytes[0]));
 }catch{return null;}
}
/** Read-only decision for the existing outer VBS's Archive child. No selector
 * pointer or timestamp proximity grants retirement; the actual launcher,
 * completed Core cycle and live consumer must all join the same outer process.
 * Repeating this decision has no data effect, so no consumed-file GC is needed.
 */
const ARCHIVE_FAILURE_CODES6876=new Set([
 'ARCHIVE_NATIVE_LAUNCH_NOT_VERIFIED','ARCHIVE_CORE_RECEIPT_CHANGED','ARCHIVE_NATIVE_COMPLETION_NOT_VERIFIED',
 'ARCHIVE_NATIVE_PUBLICATION_LINEAGE_MISMATCH','ARCHIVE_REQUIRED_NATIVE_EFFECT_UNVERIFIED',
 'ARCHIVE_CONSUMER_SNAPSHOT_INVALID','ARCHIVE_OUTER_INVOCATION_MISMATCH',
 'ARCHIVE_FIXED_CONSUMER_REQUIRED','ARCHIVE_RECEIPT_SIZE_STOP','ARCHIVE_RUNTIME_BINDING_CHANGED','ARCHIVE_RECEIPT_CHANGED',
]);
function archiveFailure6876(error){
 return Object.freeze({status:'BLOCKED',code:ARCHIVE_FAILURE_CODES6876.has(error?.message)?error.message:'ARCHIVE_NATIVE_INVOCATION_UNVERIFIED'});
}
export function projectNativeArchiveDisposition6876(input={}){
 const fail=code=>Object.freeze({status:'BLOCKED',code});
 try{
  const {launchReceipt:launch,completed:c,completedSha256,consumer,processes,taskEnginePids,observedAtMs}=input;
  const w=launch?.archiveRequiredEffects;
  const proof=launch?.archiveOuterInvocation,exec=c?.coreReleaseExecution,source=exec?.coreRelease?.source;
  if(!exec)return fail('ARCHIVE_NATIVE_EXECUTION_NOT_PROVEN');
  need(proof?.schema==='ZGMINI_ARCHIVE_OUTER_INVOCATION_V1'&&proof.status==='VERIFIED'&&
   launch.status==='CHILD_EXIT_OBSERVED'&&launch.exitCode===0&&launch.source===source&&launch.runId===exec.runId&&
   /^[a-f0-9]{40}$/.test(source??'')&&/^[a-f0-9-]{36}$/.test(exec.runId??''),'ARCHIVE_NATIVE_LAUNCH_NOT_VERIFIED');
  // Parent captured the exact completed bytes before optional post-Core work.
  // The legacy WMI origin producer truncates subseconds, while the Native pin
  // retains milliseconds. Accept those two representations of the same birth;
  // never replace the exact Native identity or admit an arbitrary time window.
  need(CORE_SHA256.test(completedSha256??'')&&w?.coreCompletionSha256===completedSha256,'ARCHIVE_CORE_RECEIPT_CHANGED');
  const originAt=c.coreNodeCreatedAtMs,pinAt=exec.createdAtMs;
  const sameCreation=Number.isSafeInteger(originAt)&&Number.isSafeInteger(pinAt)&&originAt>0&&pinAt>0&&
   (originAt===pinAt||originAt===Math.floor(pinAt/1000)*1000);
  need(exec.schema==='ZGMINI_CORE_RELEASE_EXECUTION_V1'&&exec.nativeOriginVerified===true&&
   exec.launcherPid===proof.entryPid&&exec.launcherCreatedAtMs===proof.entryCreatedAtMs&&
   c.coreProcessPid===exec.pid&&c.coreParentPid===exec.launcherPid&&sameCreation&&
   c.coreCheckoutSourceSha===source&&c.lane==='core'&&['COMPLETE','COMPLETE_WITH_COLLECTION_GAPS'].includes(c.status)&&
   c.publicationExit===0&&c.coreOriginEvidence==='TASK_ENGINE_WMI_CAPTURED_AT_START'&&
   c.coreOriginCode==='CORE_TASK_ENGINE_CAPTURED_AT_START','ARCHIVE_NATIVE_COMPLETION_NOT_VERIFIED');
  const cycle=c.coreCycleId,lineage=c.coreResultLineage;
  need(/^[a-f0-9-]{36}$/.test(cycle??'')&&lineage?.status==='VERIFIED'&&lineage.coreCycleId===cycle&&
   lineage.writer?.coreCycleId===cycle&&lineage.writer.source===source&&lineage.writer.status==='VERIFIED'&&
   lineage.writer.mode==='PUBLISH'&&w?.coreCycleId===cycle&&w.source===source&&w.status==='VERIFIED'&&w.mode==='PUBLISH',
   'ARCHIVE_NATIVE_PUBLICATION_LINEAGE_MISMATCH');
  need(w.cnnCurrentPublication?.status==='VERIFIED'&&w.cnnObservedArchive?.status==='VERIFIED'&&
   ['LOCAL_STORED','UNCHANGED'].includes(w.compositeObserved?.status)&&w.compositeObservedPublication?.status==='VERIFIED',
   'ARCHIVE_REQUIRED_NATIVE_EFFECT_UNVERIFIED');
  need(Array.isArray(processes)&&processes.length>0&&processes.length<=8192&&processes.every(validProcess6876)&&
   new Set(processes.map(p=>p.pid)).size===processes.length&&Array.isArray(taskEnginePids)&&taskEnginePids.length>0&&taskEnginePids.length<=12,
   'ARCHIVE_CONSUMER_SNAPSHOT_INVALID');
  const outer=processes.find(p=>p.pid===consumer?.parentPid);
  need(validProcess6876(consumer)&&outer&&
   processes.some(p=>p.pid===consumer.pid&&p.parentPid===consumer.parentPid&&p.createdAtMs===consumer.createdAtMs)&&
   equalWindows6876(consumer.executable,NODE)&&command6876(consumer.commandLine)===command6876(NODE+' '+HOME+'/archive-sidecar-r7/archive-run.mjs --quiet')&&
   equalWindows6876(outer.executable,'C:/Windows/System32/wscript.exe')&&command6876(outer.commandLine)===command6876('C:/Windows/System32/wscript.exe '+ARCHIVE_OUTER)&&
   outer.pid===proof.outerPid&&outer.createdAtMs===proof.outerCreatedAtMs&&
   outer.pid===proof.enginePid&&outer.createdAtMs===proof.engineCreatedAtMs&&taskEnginePids.includes(outer.pid)&&
   proof.outerSha256===ARCHIVE_OUTER_SHA&&proof.innerSha256===ARCHIVE_INNER_SHA&&
   Number.isSafeInteger(proof.observedAtMs)&&proof.observedAtMs>=proof.entryCreatedAtMs&&
   Number.isSafeInteger(observedAtMs)&&observedAtMs>=consumer.createdAtMs&&
   consumer.createdAtMs>=proof.observedAtMs&&outer.createdAtMs<=proof.entryCreatedAtMs,
   'ARCHIVE_OUTER_INVOCATION_MISMATCH');
  return Object.freeze({status:'RETIRED_NATIVE_DUPLICATE',source,runId:exec.runId,coreCycleId:cycle,
   checkedHistoryProduction:'NOT_PRODUCED',historicalDataPreserved:true,providerCalls:0,databaseWrites:0,d1Writes:0});
 }catch(error){return archiveFailure6876(error);}
}
export function readNativeArchiveDisposition6876(){
 try{
  need(process.platform==='win32'&&equal(self,ENTRY)&&equal(process.execPath,NODE)&&
   equal(process.argv[1],HOME+'/archive-sidecar-r7/archive-run.mjs')&&
   process.argv.slice(2).join(' ')==='--quiet','ARCHIVE_FIXED_CONSUMER_REQUIRED');
  assertNativeRootAcl();
  const names=['local-core-release-last-run.json','local-core-completed-last-run.json','config.json'];
  const bytes=names.map(name=>{const b=fs.readFileSync(fixedFile(HOME+'/'+name,HOME));need(b.length>0&&b.length<=2_000_000,'ARCHIVE_RECEIPT_SIZE_STOP');return b;});
  const [launchReceipt,completed,cfg]=bytes.map(b=>JSON.parse(b));
  const execution=completed.coreReleaseExecution;
  if(!execution)return {status:'BLOCKED',code:'ARCHIVE_NATIVE_EXECUTION_NOT_PROVEN'};
  const actual=readNativeRelease(execution.coreRelease),installed=readNativeRelease(cfg.coreReleaseInstall);
  need(cfg.enabled===true&&cfg.collectionTarget==='pc'&&
   coreConfigIdentity(cfg)===actual.executionConfigSha256&&hashFile(ENTRY)===installed.nativeEntrySha256&&
   hashFile(fixedFile(ARCHIVE_OUTER,HOME))===ARCHIVE_OUTER_SHA&&hashFile(fixedFile(ARCHIVE_INNER,HOME))===ARCHIVE_INNER_SHA&&
   hashFile(fixedFile(actual.launcherBinding.leaf,HOME))===actual.launcherBinding.afterSha256&&
   launchReceipt.archiveOuterInvocation?.leafSha256===actual.launcherBinding.afterSha256,'ARCHIVE_RUNTIME_BINDING_CHANGED');
  const snapshot=readArchiveWindowsSnapshot6876(),consumer=snapshot.processes?.find(p=>p.pid===process.pid);
  const decision=projectNativeArchiveDisposition6876({launchReceipt,completed,completedSha256:digest(bytes[1]),consumer,...snapshot});
  need(names.every((name,i)=>fs.readFileSync(fixedFile(HOME+'/'+name,HOME)).equals(bytes[i])),'ARCHIVE_RECEIPT_CHANGED');
  return decision;
 }catch(error){return archiveFailure6876(error);}
}
export async function runNativeCoreEntry(){
 need(process.platform==='win32'&&equal(self,ENTRY)&&equal(process.execPath,NODE)&&process.argv.slice(2).join(' ')==='--publish','CORE_RELEASE_FIXED_ENTRY_STOP');
 assertNativeRootAcl();
 const configBytes=fs.readFileSync(fixedFile(HOME+'/config.json',HOME));
 const cfg=JSON.parse(configBytes.toString('utf8'));
 need(cfg.enabled===true&&cfg.collectionTarget==='pc','CORE_RELEASE_LIVE_DISABLED');
 if(!cfg.coreRelease){
  const root=PROJECTS+'/zgmini-earnings-history-pc-release';
  const rootStat=fs.lstatSync(root);
  need(rootStat.isDirectory()&&!rootStat.isSymbolicLink()&&equal(fs.realpathSync.native(root),root),'CORE_RELEASE_LEGACY_ROOT_STOP');
  const headBefore=execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8',windowsHide:true}).trim();
  const configSha256=digest(configBytes);
  const worktreeCleanBefore=execFileSync('git',['status','--porcelain','--untracked-files=no'],{cwd:root,encoding:'utf8',windowsHide:true}).trim()==='';
  need(headBefore===cfg.source&&worktreeCleanBefore,'CORE_RELEASE_LEGACY_SOURCE_STOP');
  const parent=me(nativeProcesses(),process.pid);
  const runId=randomUUID(),startedAtMs=Date.now();
  const completionPath=HOME+'/local-cycle-last-run.json';
  let previousCompletionFileSha256=null;
  if(fs.existsSync(completionPath)){
   const prior=fs.readFileSync(fixedFile(completionPath,HOME));
   need(prior.length>0&&prior.length<=2_000_000,'CORE_RELEASE_LEGACY_PRIOR_REPORT_INVALID');
   previousCompletionFileSha256=digest(prior);
  }
  const r=spawnSync(NODE,[root+'/scripts/pc-writer/local-cycle.mjs','--publish'],{
   cwd:root,windowsHide:true,stdio:'inherit',
  });
  const finishedAtMs=Date.now();
  let legacyInvocation={status:'UNVERIFIED',code:'LEGACY_CORE_COMPLETION_UNAVAILABLE'};
  if(!r.error&&!r.signal&&r.status===0&&Number.isSafeInteger(r.pid)&&r.pid>0){
   try{
    const bytes=fs.readFileSync(fixedFile(completionPath,HOME));
    if(bytes.length>0&&bytes.length<=2_000_000){
     const completion=JSON.parse(bytes.toString('utf8'));
     const headAfter=execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8',windowsHide:true}).trim();
     const worktreeCleanAfter=execFileSync('git',['status','--porcelain','--untracked-files=no'],{cwd:root,encoding:'utf8',windowsHide:true}).trim()==='';
     const configAfterBytes=fs.readFileSync(fixedFile(HOME+'/config.json',HOME));
     const configAfter=JSON.parse(configAfterBytes.toString('utf8'));
     const configStable=digest(configAfterBytes)===configSha256&&configAfter.enabled===true&&
      configAfter.collectionTarget==='pc'&&configAfter.source===cfg.source&&!configAfter.coreRelease;
     legacyInvocation=buildLegacyCoreInvocationReceipt({
      source:cfg.source,runId,childExitCode:r.status,childPid:r.pid,
      parentPid:process.pid,parentCreatedAtMs:Date.parse(parent.created),
      parentExecutable:parent.ExecutablePath,parentCommandLine:parent.CommandLine,
      startedAtMs,finishedAtMs,headBefore,headAfter,
      worktreeCleanBefore,worktreeCleanAfter,configSha256,configStable,completion,
      completionFileSha256:digest(bytes),previousCompletionFileSha256,
     });
    }
   }catch(e){legacyInvocation={status:'UNVERIFIED',code:/^[A-Z0-9_]+$/.test(e?.code??'')?e.code:'LEGACY_CORE_COMPLETION_READ_FAILED'};}
  }else{
   legacyInvocation={status:'UNVERIFIED',code:'LEGACY_CORE_CHILD_OUTCOME_UNKNOWN'};
  }
  const receipt={
   at:new Date().toISOString(),source:cfg.source,runId,
   status:r.status===null?'OUTCOME_UNKNOWN':'CHILD_EXIT_OBSERVED',
   ...(Number.isInteger(r.status)?{exitCode:r.status}:{code:r.error?.code??'LEGACY_CORE_CHILD_OUTCOME_UNKNOWN'}),
   legacyInvocation:legacyInvocation.status==='VERIFIED'?legacyInvocation.receipt:null,
   legacyInvocationStatus:legacyInvocation.status,
   ...(legacyInvocation.status!=='VERIFIED'?{legacyInvocationCode:legacyInvocation.code}:{}),
  };
  const recorded=persistLegacyCoreReceipt(HOME,receipt);
  console.log(JSON.stringify(recorded));
  process.exitCode=r.status??1;return;
 }
 const selector=cfg.coreRelease,m=readNativeRelease(selector,{verifyFiles:true});
 const installed=cfg.coreReleaseInstall?readNativeRelease(cfg.coreReleaseInstall):m;
 need(coreConfigIdentity(cfg)===m.executionConfigSha256&&hashFile(ENTRY)===installed.nativeEntrySha256&&(m.nodeStamp===fileStamp(NODE)||hashFile(NODE)===m.nodeSha256)&&process.version===m.nodeVersion,'CORE_RELEASE_RUNTIME_BINDING_STOP');
 const current=me(nativeProcesses(),process.pid),runId=randomUUID();
 const archiveOuterInvocation=captureArchiveOuterInvocation6876(m.launcherBinding);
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
  const receipt={at:new Date().toISOString(),source:m.source,runId,status:outcome.state,...(Number.isInteger(outcome.exitCode)?{exitCode:outcome.exitCode}:{code:outcome.code}),archiveOuterInvocation,
   archiveRequiredEffects:captureArchiveRequiredEffects6876(m.source,runId)};
  writeFixedCoreLastRunReceipt(HOME,receipt);console.log(JSON.stringify(receipt));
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
