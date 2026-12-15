import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash,randomUUID} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {runPinnedCoreReference2258,schedulePinnedCoreReference2258} from '../scripts/pc-writer/core-reference-completion-2258.mjs';
import {launchPinnedCore} from '../scripts/pc-writer/core-release-launcher.mjs';
import {shouldAttemptEarningsReferenceAfterNativeCore} from '../scripts/pc-writer/core-release-native.mjs';
function fixture(){
 const pid=123,started=1800000000000,source='a'.repeat(40),requestId=randomUUID(),runId=randomUUID();
 const claim={lane:'core',runId,source,owner:pid+':'+started,closureSha256:'b'.repeat(64),executionConfigSha256:'c'.repeat(64)};
 const manifest={source,requestId,closureSha256:claim.closureSha256,executionConfigSha256:claim.executionConfigSha256,launcherBinding:{taskSha256:'d'.repeat(64)}};
 const bytes=Buffer.from(JSON.stringify(manifest)),manifestSha256=createHash('sha256').update(bytes).digest('hex');
 const core={coreCheckoutSourceSha:source,coreReleaseExecution:{runId,launcherPid:pid,launcherCreatedAtMs:started,coreRelease:{source,requestId,manifestSha256}}};
 let calls=0,options;
 return {pid,claim,manifest,bytes,core,get calls(){return calls},get options(){return options},
  dependencies:{pid,read:file=>file.endsWith('core-runtime.json')?bytes:Buffer.from(JSON.stringify(core)),supervise:async x=>{calls++;options=x;return {status:'READY'}}}};
}
test('same authenticated Native parent delegates pinned context to existing Supervisor',async()=>{
 const f=fixture();assert.equal((await runPinnedCoreReference2258(f.claim,f.dependencies)).status,'READY');
 assert.equal(f.calls,1);assert.equal(f.options.runId,f.claim.runId);assert.equal(f.options.source,f.claim.source);
 assert.equal(f.options.taskStartedAtMs,1800000000000);assert.equal(f.options.taskSha256,'d'.repeat(64));
});
test('other parent, another run, changed manifest and wrong closure never invoke Reference',async()=>{
 for(const change of [f=>f.claim.owner='124:1800000000000',f=>f.core.coreReleaseExecution.runId=randomUUID(),f=>f.core.coreReleaseExecution.launcherCreatedAtMs++,f=>f.core.coreReleaseExecution.coreRelease.manifestSha256='f'.repeat(64),f=>f.claim.closureSha256='f'.repeat(64)]){
  const f=fixture();change(f);await assert.rejects(runPinnedCoreReference2258(f.claim,f.dependencies));assert.equal(f.calls,0);
 }
});
test('scheduler accepts observed exit 1 once, releases lifetime hold, and preserves caller outcome',async()=>{
 const claim={lane:'core',runId:randomUUID(),owner:'123:1800000000000'},outcome={state:'CHILD_EXIT_OBSERVED',exitCode:1};
 let held=0,released=0,calls=0;
 const deps={platform:'win32',pid:123,hold:()=>++held,release:()=>released++,run:async()=>{calls++}};
 assert.equal(schedulePinnedCoreReference2258(claim,outcome,deps),true);
 assert.equal(schedulePinnedCoreReference2258(claim,outcome,deps),false);
 await new Promise(resolve=>setImmediate(resolve));
 assert.deepEqual(outcome,{state:'CHILD_EXIT_OBSERVED',exitCode:1});assert.equal(held,1);assert.equal(released,1);assert.equal(calls,1);
 for(const result of [{state:'OUTCOME_UNKNOWN',exitCode:1},{state:'CHILD_EXIT_OBSERVED',exitCode:2}])assert.equal(schedulePinnedCoreReference2258({...claim,runId:randomUUID()},result,deps),false);
 assert.equal(schedulePinnedCoreReference2258({...claim,lane:'korea',runId:randomUUID()},outcome,deps),false);
 assert.equal(shouldAttemptEarningsReferenceAfterNativeCore({...outcome,referenceScheduled:true}),false);
});
test('scheduler failure is recorded without retry and always releases parent hold',async()=>{
 let failures=0,released=0;
 assert.equal(schedulePinnedCoreReference2258({lane:'core',runId:randomUUID(),owner:'123:1800000000000'},
  {state:'CHILD_EXIT_OBSERVED',exitCode:1},{platform:'win32',pid:123,hold:()=>1,release:()=>released++,run:async()=>{throw Error('private')},failed:()=>failures++}),true);
 await new Promise(resolve=>setImmediate(resolve));assert.equal(failures,1);assert.equal(released,1);
});
test('historical synchronous bootstrap calling actual Launcher schedules after one child exit',()=>{
 const root='E:\\ZGmini\\projects\\core-releases\\'+'a'.repeat(40),node='E:\\ZGmini\\runtime\\node.exe';let spawns=0,receipts=0,after=0;
 const claim={lane:'core',runId:randomUUID(),owner:'123:1800000000000',fence:1,source:'a'.repeat(40),closureSha256:'b'.repeat(64),executionConfigSha256:'c'.repeat(64),canonicalRoot:root};
 const outcome=launchPinnedCore({authority:{claimSelectedRelease:()=>claim,verifyLaunchClaim:()=>true,recordLaunchOutcome:()=>receipts++,reconcileUnverifiedClaim:()=>assert.fail()},runtime:{platform:'win32',projectsRoot:'E:\\ZGmini\\projects',nodePath:node,execPath:node},fs:{realpathSync:x=>x,statSync:()=>({isFile:()=>true})},spawn:()=>{spawns++;return {status:1}},afterCore:(c,o)=>{assert.equal(receipts,1);assert.equal(c,claim);assert.equal(o.exitCode,1);after++;return true}});
 assert.equal(outcome.exitCode,1);assert.equal(outcome.referenceScheduled,true);assert.equal(spawns,1);assert.equal(after,1);
});
test('unawaited bootstrap hook keeps parent alive only until existing async work settles',()=>{
 const url=new URL('../scripts/pc-writer/core-reference-completion-2258.mjs',import.meta.url).href;
 const script=`import {schedulePinnedCoreReference2258 as schedule} from ${JSON.stringify(url)}; schedule({lane:'core',runId:'${randomUUID()}',owner:process.pid+':1800000000000'},{state:'CHILD_EXIT_OBSERVED',exitCode:1},{platform:'win32',run:async()=>{await new Promise(r=>setTimeout(r,30));console.log('REFERENCE_FINISHED')}});process.exitCode=1;`;
 const r=spawnSync(process.execPath,['--input-type=module','-e',script],{encoding:'utf8',timeout:5000});
 assert.equal(r.status,1,r.stderr);assert.match(r.stdout,/REFERENCE_FINISHED/);
});
