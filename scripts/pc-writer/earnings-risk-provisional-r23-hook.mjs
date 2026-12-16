import fs from "node:fs";
import path from "node:path";
import {spawn,execFileSync} from "node:child_process";

const SHA40=/^[a-f0-9]{40}$/;
const SHA64=/^[a-f0-9]{64}$/;
const RELEASE_REQUEST_ID=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const SIDECAR_FILES=Object.freeze([
 "ZGMINI_EARNINGS_R20_PROVISIONAL_SHADOW_READONLY.mjs",
 "ZGMINI_EARNINGS_R21_OBSERVATION_LEDGER.mjs",
 "ZGMINI_EARNINGS_R22_CHANGE_GATE.mjs",
 "ZGMINI_EARNINGS_R23_SOURCE_IDENTITY.mjs",
]);

export function resolveR23RuntimeSourceIdentity({config,head,dirty,nativeCoreReleaseSource=null,root}={}){
 const native=config?.coreRelease!==undefined&&config?.coreRelease!==null;
 const identityMode=native?'NATIVE_CORE_RELEASE':'LEGACY_CONFIG_SOURCE';
 const selector=native?config.coreRelease:null;
 const approvedSource=native?selector?.source:config?.source;
 if(!SHA40.test(approvedSource??''))return {ok:false,code:'BLOCKED_APPROVED_SOURCE_INVALID'};
 if(native){
  if(!SHA40.test(config?.source??''))return {ok:false,code:'BLOCKED_LEGACY_CONFIG_SOURCE_INVALID'};
  if(!SHA40.test(nativeCoreReleaseSource??''))
   return {ok:false,code:'BLOCKED_NATIVE_CORE_RELEASE_CONTEXT_MISSING'};
  if(!RELEASE_REQUEST_ID.test(selector?.requestId??'')||!SHA64.test(selector?.manifestSha256??'')||
     selector.source!==nativeCoreReleaseSource)
   return {ok:false,code:'BLOCKED_NATIVE_CORE_RELEASE_SELECTOR_MISMATCH'};
  if(path.basename(path.resolve(root??'')).toLowerCase()!==selector.source.toLowerCase())
   return {ok:false,code:'BLOCKED_NATIVE_CORE_RELEASE_ROOT_MISMATCH'};
 }else if(nativeCoreReleaseSource!==null){
  return {ok:false,code:'BLOCKED_LEGACY_NATIVE_CONTEXT_MISMATCH'};
 }
 if(head!==approvedSource||dirty)
  return {ok:false,code:'BLOCKED_RUNTIME_SHA_DRIFT'};
 return {ok:true,identityMode,approvedSourceSha:approvedSource,
  configSourceSha:config?.source??null,coreReleaseSourceSha:native?selector.source:null};
}

// Runs only on the existing Core PC lane; never executes a provider call,
// creates a task, edits config, publishes, or touches the official scorer.
export function dispatchEarningsRiskProvisionalR23({
 base,
 here,
 nativeCoreReleaseSource=null,
 platform=process.platform,
 spawnImpl=spawn,
 gitImpl=execFileSync,
 fsImpl=fs,
 node=process.execPath,
}={}){
 if(platform!=="win32")return {status:"SKIPPED_NON_WINDOWS"};
 if(!base||!here)return {status:"BLOCKED_PATH_MISSING"};
 const root=path.resolve(here,"..","..");
 const directory=path.join(base,"earnings-risk-provisional-r23");
 const runner=path.join(directory,SIDECAR_FILES[2]);
 const cfgFile=path.join(base,"config.json");
 try{
  if(!fsImpl.existsSync(cfgFile))return {status:"BLOCKED_CONFIG_MISSING"};
  // File presence is the explicit installation gate. No implicit Downloads,
  // worktree fallback or automatic task/config source switch.
  if(!fsImpl.existsSync(directory)||!SIDECAR_FILES.every(name=>fsImpl.existsSync(path.join(directory,name))))
   return {status:"NOT_INSTALLED"};
  // Never start a second heavy scan while R22 holds the observation lock.
  // A possibly stale lock must be investigated, not bypassed automatically.
  if(fsImpl.existsSync(path.join(base,"local-earnings-risk-provisional-r22.lock")))
   return {status:"PREVIOUS_OBSERVATION_RUNNING_OR_UNKNOWN"};
  for(const name of SIDECAR_FILES){
   const stat=fsImpl.lstatSync(path.join(directory,name));
   if(!stat.isFile()||stat.isSymbolicLink())return {status:"BLOCKED_SIDECAR_FILE_UNSAFE"};
  }
  const config=JSON.parse(fsImpl.readFileSync(cfgFile,"utf8"));
  if(config?.enabled!==true||config?.collectionTarget!=="pc")return {status:"BLOCKED_APPROVAL_CONFIG"};
  const head=String(gitImpl("git",["rev-parse","HEAD"],{cwd:root,encoding:"utf8",windowsHide:true,timeout:15000})).trim();
  const dirty=String(gitImpl("git",["status","--porcelain","--untracked-files=no"],{cwd:root,encoding:"utf8",windowsHide:true,timeout:15000})).trim();
  const identity=resolveR23RuntimeSourceIdentity({config,head,dirty,nativeCoreReleaseSource,root});
  if(!identity.ok)return {status:identity.code};
  const child=spawnImpl(node,[runner],{
   cwd:directory,windowsHide:true,detached:true,stdio:"ignore",
   env:{...process.env,ZGMINI_PC_HOME:base,ZGMINI_EARNINGS_R23_ROOT:root,
    ZGMINI_EARNINGS_R23_SOURCE:identity.approvedSourceSha,
    ZGMINI_EARNINGS_R23_IDENTITY_MODE:identity.identityMode},
  });
  child.on?.("error",()=>{ /* The sidecar never blocks the official Core lane. */ });
  child.unref?.();
  // Dispatch is NOT an observation append or publication PASS. Inspect R22's
  // local result/ledger before claiming either.
  return {status:"DISPATCHED_UNVERIFIED",pid:child.pid??null,
   identityMode:identity.identityMode,approvedSourceSha:identity.approvedSourceSha,
   coreReleaseSourceSha:identity.coreReleaseSourceSha};
 }catch(error){
  return {status:"DISPATCH_FAILED",reason:String(error?.code??error?.message??"UNKNOWN").slice(0,100)};
 }
}
