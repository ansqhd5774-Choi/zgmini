import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {
 resolveR23SourceIdentity,verifyR23SourceEvidence,R23_SOURCE_IDENTITY_MODE,
} from '../scripts/pc-writer/external-sidecars/earnings-risk-provisional-r23/ZGMINI_EARNINGS_R23_SOURCE_IDENTITY.mjs';
import {dispatchEarningsRiskProvisionalR23} from '../scripts/pc-writer/earnings-risk-provisional-r23-hook.mjs';

const native='df58f832'+'0'.repeat(32);
const legacy='72e78ff9'+'0'.repeat(32);
const release={source:native,requestId:'11111111-2222-4333-8444-555555555555',manifestSha256:'a'.repeat(64)};
const sidecarNames=[
 'ZGMINI_EARNINGS_R20_PROVISIONAL_SHADOW_READONLY.mjs',
 'ZGMINI_EARNINGS_R21_OBSERVATION_LEDGER.mjs',
 'ZGMINI_EARNINGS_R22_CHANGE_GATE.mjs',
 'ZGMINI_EARNINGS_R23_SOURCE_IDENTITY.mjs',
];
const here=path.dirname(fileURLToPath(import.meta.url));
const repoRoot=path.resolve(here,'..');
const sidecarDir=path.join(repoRoot,'scripts/pc-writer/external-sidecars/earnings-risk-provisional-r23');

function setup({nativeMode=true,configSource=legacy,releaseSource=native,head=native,dirty='',lock=false}={}){
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'r23-native-'));
 const base=path.join(tmp,'pc-writer');
 const coreRoot=nativeMode?path.join(tmp,'core-releases',releaseSource):path.join(tmp,'legacy-root');
 const scriptDir=path.join(coreRoot,'scripts','pc-writer');
 const dir=path.join(base,'earnings-risk-provisional-r23');
 fs.mkdirSync(scriptDir,{recursive:true});fs.mkdirSync(dir,{recursive:true});
 const config={enabled:true,collectionTarget:'pc',source:configSource};
 if(nativeMode)config.coreRelease={...release,source:releaseSource};
 fs.writeFileSync(path.join(base,'config.json'),JSON.stringify(config));
 for(const name of sidecarNames)fs.writeFileSync(path.join(dir,name),'// isolated pinned fixture\n');
 if(lock)fs.writeFileSync(path.join(base,'local-earnings-risk-provisional-r22.lock'),'{}');
 return {tmp,base,here:scriptDir,dir,config,head,dirty};
}
function runHook(fx,{nativeSource=native,head=fx.head,dirty=fx.dirty}={}){
 let spawnCalls=0,spawnOptions=null;
 const gitImpl=(_cmd,args)=>args[0]==='rev-parse'?head:dirty;
 const spawnImpl=(_exe,_args,options)=>{spawnCalls++;spawnOptions=options;return {pid:421,on(){},unref(){}};};
 const result=dispatchEarningsRiskProvisionalR23({
  base:fx.base,here:fx.here,nativeCoreReleaseSource:nativeSource,
  platform:'win32',gitImpl,spawnImpl,
 });
 return {result,spawnCalls,spawnOptions,configAfter:JSON.parse(fs.readFileSync(path.join(fx.base,'config.json'),'utf8'))};
}

// T1
test('T1 Native Core Release uses coreRelease.source and leaves config.source unchanged',()=>{
 const fx=setup();
 try{
  const identity=resolveR23SourceIdentity({config:fx.config,head:native,dirty:'',approvedSource:native,
   identityMode:R23_SOURCE_IDENTITY_MODE.NATIVE,root:fx.here.replace(/[\\/]scripts[\\/]pc-writer$/,'')});
  assert.equal(identity.ok,true);assert.equal(identity.configSourceSha,legacy);assert.equal(identity.coreReleaseSourceSha,native);
  const run=runHook(fx);
  assert.equal(run.result.status,'DISPATCHED_UNVERIFIED');assert.equal(run.result.identityMode,'NATIVE_CORE_RELEASE');
  assert.equal(run.spawnCalls,1);
  assert.equal(run.spawnOptions.env.ZGMINI_EARNINGS_R23_SOURCE,native);
  assert.equal(run.spawnOptions.env.ZGMINI_EARNINGS_R23_IDENTITY_MODE,'NATIVE_CORE_RELEASE');
  assert.equal(run.configAfter.source,legacy);
 }finally{fs.rmSync(fx.tmp,{recursive:true,force:true});}
});

// T2
test('T2 Legacy Core retains config.source identity and dispatch',()=>{
 const fx=setup({nativeMode:false,configSource:legacy,head:legacy});
 try{
  const identity=resolveR23SourceIdentity({config:fx.config,head:legacy,dirty:'',approvedSource:legacy});
  assert.equal(identity.ok,true);assert.equal(identity.identityMode,'LEGACY_CONFIG_SOURCE');
  const run=runHook(fx,{nativeSource:null,head:legacy});
  assert.equal(run.result.status,'DISPATCHED_UNVERIFIED');
  assert.equal(run.spawnOptions.env.ZGMINI_EARNINGS_R23_IDENTITY_MODE,'LEGACY_CONFIG_SOURCE');
  assert.equal(run.configAfter.source,legacy);
 }finally{fs.rmSync(fx.tmp,{recursive:true,force:true});}
});

// T3
test('T3 Missing Native selector or release context fails closed',()=>{
 const fx=setup();
 try{
  assert.equal(runHook(fx,{nativeSource:null}).result.status,'BLOCKED_NATIVE_CORE_RELEASE_CONTEXT_MISSING');
  assert.equal(runHook(fx,{nativeSource:legacy}).result.status,'BLOCKED_NATIVE_CORE_RELEASE_SELECTOR_MISMATCH');
  const wrongRoot=path.join(fx.tmp,'other-release','scripts','pc-writer');fs.mkdirSync(wrongRoot,{recursive:true});
  const rootRun=dispatchEarningsRiskProvisionalR23({base:fx.base,here:wrongRoot,nativeCoreReleaseSource:native,
   platform:'win32',gitImpl:(_c,args)=>args[0]==='rev-parse'?native:'',spawnImpl:()=>({pid:1,on(){},unref(){}})});
  assert.equal(rootRun.status,'BLOCKED_NATIVE_CORE_RELEASE_ROOT_MISMATCH');
 }finally{fs.rmSync(fx.tmp,{recursive:true,force:true});}
});

// T4
test('T4 Source drift, malformed selector and dirty worktree are rejected',()=>{
 const fx=setup();
 try{
  assert.equal(runHook(fx,{head:legacy}).result.status,'BLOCKED_RUNTIME_SHA_DRIFT');
  assert.equal(runHook(fx,{dirty:' M tracked.mjs'}).result.status,'BLOCKED_RUNTIME_SHA_DRIFT');
  const bad={...fx.config,coreRelease:{...release,manifestSha256:'bad'}};
  fs.writeFileSync(path.join(fx.base,'config.json'),JSON.stringify(bad));
  assert.equal(runHook(fx).result.status,'BLOCKED_NATIVE_CORE_RELEASE_SELECTOR_MISMATCH');
  const invalidLegacy={...fx.config,source:'bad'};
  fs.writeFileSync(path.join(fx.base,'config.json'),JSON.stringify(invalidLegacy));
  assert.equal(runHook(fx).result.status,'BLOCKED_LEGACY_CONFIG_SOURCE_INVALID');
  assert.equal(fx.config.source,legacy);
 }finally{fs.rmSync(fx.tmp,{recursive:true,force:true});}
});

// T5
test('T5 R20 evidence is accepted only with a full Native identity tuple',()=>{
 const evidence={workSha:native,configSha:legacy,sourceClean:true,identityMode:'NATIVE_CORE_RELEASE',
  approvedSourceSha:native,coreReleaseSourceSha:native,coreReleaseRequestId:release.requestId,
  coreReleaseManifestSha256:release.manifestSha256,coreReleaseRootName:native};
 assert.equal(verifyR23SourceEvidence(evidence,{identityMode:R23_SOURCE_IDENTITY_MODE.NATIVE,approvedSource:native}),true);
 assert.equal(verifyR23SourceEvidence({...evidence,coreReleaseSourceSha:legacy},{identityMode:R23_SOURCE_IDENTITY_MODE.NATIVE,approvedSource:native}),false);
 assert.equal(verifyR23SourceEvidence({...evidence,workSha:legacy},{identityMode:R23_SOURCE_IDENTITY_MODE.NATIVE,approvedSource:native}),false);
 assert.equal(verifyR23SourceEvidence({...evidence,configSha:native},{identityMode:R23_SOURCE_IDENTITY_MODE.LEGACY,approvedSource:native}),false);
});

// T6
test('T6 R20/R21/R22 share Native source rules and preserve isolated sidecar self-tests',()=>{
 const files=sidecarNames.map(n=>fs.readFileSync(path.join(sidecarDir,n),'utf8'));
 for(const name of sidecarNames)assert.equal(fs.existsSync(path.join(sidecarDir,name)),true,name);
 const [r20,r21,r22]=files;
 assert.match(r20,/resolveR23SourceIdentity\(/);
 assert.match(r22,/resolveR23SourceIdentity\(/);
 assert.match(r21,/verifyR23SourceEvidence\(/);
 for(const source of [r20,r21,r22]){
  assert.match(source,/ZGMINI_EARNINGS_R23_SOURCE_IDENTITY\.mjs/);
  assert.doesNotMatch(source,/config\?\.source\s*===\s*APPROVED_SOURCE/);
 }
 for(const name of sidecarNames.slice(0,3)){
  const file=path.join(sidecarDir,name);
  const output=execFileSync(process.execPath,[file,'--self-test'],{encoding:'utf8',timeout:15000});
  assert.match(output,/SELF_TEST_PASS|"status":"PASS"/);
 }
});

// T7
test('T7 Hook remains Core-only; official E1-R4, SQLite, D1, Task and API remain outside scope',()=>{
 const fx=setup({lock:true});
 try{
  const run=runHook(fx);
  assert.equal(run.result.status,'PREVIOUS_OBSERVATION_RUNNING_OR_UNKNOWN');assert.equal(run.spawnCalls,0);
  const [r20,r21,r22]=sidecarNames.slice(0,3).map(n=>fs.readFileSync(path.join(sidecarDir,n),'utf8'));
  assert.match(r20,/new DatabaseSync\(DB,\{readOnly:true/);assert.match(r20,/PRAGMA query_only=ON/);
  assert.match(r22,/new DatabaseSync\(DB,\{readOnly:true/);assert.match(r22,/PRAGMA query_only=ON/);
  assert.doesNotMatch(r20,/\.prepare\(['"](?:INSERT|UPDATE|DELETE|REPLACE)\b/i);
  assert.doesNotMatch(r22,/\.prepare\(['"](?:INSERT|UPDATE|DELETE|REPLACE)\b/i);
  assert.doesNotMatch(r20+r21+r22,/D1\.prepare|fetch\(|https?:\/\/|schtasks|Register-ScheduledTask/i);
  assert.match(r21,/local-earnings-risk-provisional-observations-r21\.json/);
  const local=fs.readFileSync(path.join(repoRoot,'scripts/pc-writer/local-cycle.mjs'),'utf8');
  assert.match(local,/pinnedCycleMetadata\(\)\?\.coreRelease\?\.source/);
  assert.match(local,/dispatchEarningsRiskProvisionalR23\(\{[\s\S]*?nativeCoreReleaseSource[\s\S]*?\}\)/);
  assert.doesNotMatch(local,/config\.source\s*=/);
  const hook=fs.readFileSync(path.join(repoRoot,'scripts/pc-writer/earnings-risk-provisional-r23-hook.mjs'),'utf8');
  assert.match(hook,/NATIVE_CORE_RELEASE/);
  assert.doesNotMatch(hook,/config\.source\s*=/);
 }finally{fs.rmSync(fx.tmp,{recursive:true,force:true});}
});
