import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {runEarningsReferenceAfterNativeCore2258} from '../scripts/pc-writer/earnings-r5-reference-native-supervisor-2258.mjs';
import {shouldAttemptEarningsReferenceAfterNativeCore} from '../scripts/pc-writer/core-release-native.mjs';
const source='a'.repeat(40),manifestSha256='b'.repeat(64);
const taskText='<Task><Settings><MultipleInstancesPolicy>IgnoreNew</MultipleInstancesPolicy><ExecutionTimeLimit>PT1H</ExecutionTimeLimit></Settings></Task>';
const taskBytes=Buffer.from(taskText),taskSha256=createHash('sha256').update(taskBytes).digest('hex');
const runId='12345678-1234-4234-8234-123456789012',started=1000000000000;
const cycleId='22345678-1234-4234-8234-123456789012';
const hash=b=>createHash('sha256').update(b).digest('hex');
const coreReceipt=(patch={})=>({
 status:'COMPLETE',coreCheckoutSourceSha:source,coreCycleId:cycleId,
 collectionExit:0,publicationExit:0,
 coreReleaseExecution:{schema:'ZGMINI_CORE_RELEASE_EXECUTION_V1',runId,coreRelease:{source,manifestSha256}},
 coreResultLineage:{status:'VERIFIED',coreCycleId:cycleId,allBusinessDataVerified:true,
  collection:{coreCycleId:cycleId,status:'COMPLETE'},writer:{coreCycleId:cycleId,source,status:'VERIFIED',mode:'PUBLISH'}},
 ...patch,
});
function fixture(patch={}){
 let time=started+1000,task=taskBytes,core=coreReceipt(),lock=false,memory=4096,heavyBusy=false,leaseReleases=0;
 let calculations=0,admissions=0,writes=[];
 const args={
  base:'fixture',source,manifestSha256,taskSha256,runId,taskStartedAtMs:started,
  readTaskBytes:()=>task,readCoreReceipt:()=>core,isCoreLocked:()=>lock,freeMemoryMiB:()=>memory,
  acquireResourceLease:()=>heavyBusy?null:()=>{leaseReleases++;},
  now:()=>time,saveReceipt:(_base,r)=>writes.push(r),
  runCycle:async p=>{const allowed=await p.admit();admissions++;if(!allowed)return {status:'REFERENCE_REFRESH_DEFERRED',cacheHit:false,referencePoints:0};calculations++;return {status:'READY',cacheHit:false,referencePoints:365};},
  ...patch,
 };
 return {args,writes,calculations:()=>calculations,admissions:()=>admissions,
  setTime:v=>time=v,setTask:v=>task=v,setCore:v=>core=v,setLock:v=>lock=v,setMemory:v=>memory=v,setHeavyBusy:v=>heavyBusy=v,leaseReleases:()=>leaseReleases};
}
test('verified successful Core completion admits bounded reference work',async()=>{
 const f=fixture(),r=await runEarningsReferenceAfterNativeCore2258(f.args);
 assert.equal(r.status,'READY');assert.equal(r.admission,'ADMITTED');
 assert.equal(r.referencePoints,365);assert.equal(f.calculations(),1);
 assert.equal(f.writes.length,1);assert.equal(f.writes[0].productionWrites,0);
 assert.equal(f.writes[0].d1Writes,0);assert.equal(f.leaseReleases(),1);
});
test('publication-gap Core receipt admits reference work only for complete same-cycle collection and Writer',async()=>{
 const f=fixture();
 f.setCore(coreReceipt({
  status:'PUBLICATION_NOT_VERIFIED',
  publicationExit:1,
  coreResultLineage:{status:'VERIFIED',coreCycleId:cycleId,allBusinessDataVerified:false,
   collection:{coreCycleId:cycleId,status:'COMPLETE'},
   writer:{coreCycleId:cycleId,source,status:'VERIFIED_WITH_GAPS',mode:'PUBLISH'}},
 }));
 const r=await runEarningsReferenceAfterNativeCore2258(f.args);
 assert.equal(r.status,'READY');
 assert.equal(r.admission,'ADMITTED');
 assert.equal(r.coreStatus,'PUBLICATION_NOT_VERIFIED');
 assert.equal(r.writerStatus,'VERIFIED_WITH_GAPS');
 assert.equal(r.publicationExit,1);
 assert.equal(r.allBusinessDataVerified,false);
 assert.equal(f.calculations(),1);
 assert.equal(f.leaseReleases(),1);
});
test('verified successful cadence reuse admits stored E1-R5 input without a provider fetch',async()=>{
 const f=fixture();
 const receipt=coreReceipt({status:'PUBLICATION_NOT_VERIFIED',publicationExit:1,collectionStatus:'SKIPPED',
  publicationPolicy:{publishAllowed:true,collectionDegraded:false,inputPolicy:'NORMAL_STORED_INPUTS'},
  coreResultLineage:{status:'VERIFIED',coreCycleId:cycleId,allBusinessDataVerified:false,
   collection:{coreCycleId:cycleId,status:'SKIPPED',sourceStatus:'SKIPPED_SUCCESS_CADENCE'},
   writer:{coreCycleId:cycleId,source,status:'VERIFIED_WITH_GAPS',mode:'PUBLISH'}}});
 f.setCore(receipt);
 const r=await runEarningsReferenceAfterNativeCore2258(f.args);
 assert.equal(r.status,'READY');assert.equal(r.collectionStatus,'SKIPPED');
 assert.equal(r.collectionSourceStatus,'SKIPPED_SUCCESS_CADENCE');assert.equal(f.calculations(),1);
 for(const mutate of [r=>delete r.coreResultLineage.collection.sourceStatus,
  r=>r.coreResultLineage.collection.sourceStatus='QUOTA_GUARD',
  r=>r.publicationPolicy.collectionDegraded=true,
  r=>r.publicationPolicy.publishAllowed=false,
  r=>r.publicationPolicy.inputPolicy='VALID_STORED_INPUTS_ONLY',
  r=>r.collectionExit=1,
  r=>r.coreResultLineage.collection.coreCycleId='another-cycle']){
  const next=structuredClone(receipt);mutate(next);const bad=fixture();bad.setCore(next);
  const denied=await runEarningsReferenceAfterNativeCore2258(bad.args);
  assert.equal(denied.status,'DEFERRED');assert.equal(bad.calculations(),0);
 }
});
test('failed collection, unverified Writer, or invalid Native release still prevents reference calculation',async()=>{
 const cases=[
  coreReceipt({status:'PUBLICATION_NOT_VERIFIED',publicationExit:1,collectionExit:1}),
  coreReceipt({status:'PUBLICATION_NOT_VERIFIED',publicationExit:1,
   coreResultLineage:{status:'UNVERIFIED',coreCycleId:cycleId,allBusinessDataVerified:false,
    collection:{coreCycleId:cycleId,status:'COMPLETE'},
    writer:{coreCycleId:cycleId,source,status:'VERIFIED_WITH_GAPS',mode:'PUBLISH'}}}),
  coreReceipt({status:'PUBLICATION_NOT_VERIFIED',publicationExit:1,
   coreResultLineage:{status:'VERIFIED',coreCycleId:cycleId,allBusinessDataVerified:false,
    collection:{coreCycleId:cycleId,status:'PARTIAL'},
    writer:{coreCycleId:cycleId,source,status:'VERIFIED_WITH_GAPS',mode:'PUBLISH'}}}),
  coreReceipt({status:'PUBLICATION_NOT_VERIFIED',publicationExit:1,
   coreResultLineage:{status:'VERIFIED',coreCycleId:cycleId,allBusinessDataVerified:false,
    collection:{coreCycleId:cycleId,status:'COMPLETE'},
    writer:{coreCycleId:cycleId,source,status:'FAILED',mode:'PUBLISH'}}}),
  coreReceipt({coreReleaseExecution:{schema:'ZGMINI_NATIVE_CORE_RELEASE_V1',runId,coreRelease:{source,manifestSha256}}}),
 ];
 for(const c of cases){const f=fixture();f.setCore(c);const r=await runEarningsReferenceAfterNativeCore2258(f.args);assert.equal(r.status,'DEFERRED');assert.equal(f.calculations(),0);}
});
test('Core lock must be released before reference entry',async()=>{
 const f=fixture();f.setLock(true);const r=await runEarningsReferenceAfterNativeCore2258(f.args);
 assert.equal(r.code,'REFERENCE_CORE_LOCK_REMAINS');assert.equal(f.calculations(),0);
});
test('exact Native Task XML hash is required',async()=>{
 const f=fixture();f.setTask(Buffer.from(taskText+' '));const r=await runEarningsReferenceAfterNativeCore2258(f.args);
 assert.equal(r.code,'REFERENCE_TASK_IDENTITY_MISMATCH');assert.equal(f.calculations(),0);
});
test('Task must be IgnoreNew and have an explicit execution limit',async()=>{
 for(const text of [
  taskText.replace('IgnoreNew','Parallel'),
  '<Task><Settings><MultipleInstancesPolicy>IgnoreNew</MultipleInstancesPolicy></Settings></Task>'
 ]){
  const b=Buffer.from(text),f=fixture({taskSha256:hash(b)});f.setTask(b);
  const r=await runEarningsReferenceAfterNativeCore2258(f.args);
  assert.equal(r.code,'REFERENCE_TASK_POLICY_UNVERIFIED');assert.equal(f.calculations(),0);
 }
});
test('free memory below existing heavy-job policy defers miss',async()=>{
 const f=fixture();f.setMemory(1535);const r=await runEarningsReferenceAfterNativeCore2258(f.args);
 assert.equal(r.status,'DEFERRED');assert.equal(r.admission,'FREE_MEMORY_BELOW_EXISTING_POLICY');assert.equal(f.calculations(),0);
});
test('insufficient remaining Task budget defers miss',async()=>{
 const f=fixture();f.setTime(started+40*60*1000);const r=await runEarningsReferenceAfterNativeCore2258(f.args);
 assert.equal(r.status,'DEFERRED');assert.equal(r.admission,'TASK_BUDGET_INSUFFICIENT');assert.equal(f.calculations(),0);
});
test('Task and Core completion are rechecked immediately before calculator admission',async()=>{
 const f=fixture({runCycle:async p=>{f.setTask(Buffer.from(taskText+' '));const ok=await p.admit();return {status:ok?'READY':'REFERENCE_REFRESH_DEFERRED',cacheHit:false,referencePoints:0};}});
 let r=await runEarningsReferenceAfterNativeCore2258(f.args);assert.equal(r.admission,'TASK_IDENTITY_CHANGED');assert.equal(f.leaseReleases(),1);
 const g=fixture({runCycle:async p=>{g.setCore(coreReceipt({publicationExit:1}));const ok=await p.admit();return {status:ok?'READY':'REFERENCE_REFRESH_DEFERRED',cacheHit:false,referencePoints:0};}});
 r=await runEarningsReferenceAfterNativeCore2258(g.args);assert.equal(r.admission,'CORE_RECEIPT_CHANGED');assert.equal(g.leaseReleases(),1);
});
test('verified cache hit bypasses heavy memory admission',async()=>{
 const f=fixture({freeMemoryMiB:()=>0,runCycle:async()=>({status:'READY',cacheHit:true,referencePoints:365})});
 const r=await runEarningsReferenceAfterNativeCore2258(f.args);
 assert.equal(r.status,'READY');assert.equal(r.cacheHit,true);assert.equal(f.admissions(),0);assert.equal(f.calculations(),0);
});

test('existing Controller heavy resource lease serializes reference misses',async()=>{
 const f=fixture();f.setHeavyBusy(true);
 const r=await runEarningsReferenceAfterNativeCore2258(f.args);
 assert.equal(r.status,'DEFERRED');assert.equal(r.admission,'HEAVY_RESOURCE_LEASE_BUSY');
 assert.equal(f.calculations(),0);assert.equal(f.leaseReleases(),0);
});
test('acquired Controller heavy resource lease is released after calculator result',async()=>{
 const f=fixture();const r=await runEarningsReferenceAfterNativeCore2258(f.args);
 assert.equal(r.status,'READY');assert.equal(f.leaseReleases(),1);
});
test('lease owner release failure is retained as STATE_UNKNOWN',async()=>{
 const f=fixture({acquireResourceLease:()=>()=>{throw Error('lease owner changed');}});
 const r=await runEarningsReferenceAfterNativeCore2258(f.args);
 assert.equal(r.status,'STATE_UNKNOWN');assert.equal(r.code,'REFERENCE_HEAVY_LEASE_RELEASE_UNVERIFIED');
});

test('memory is checked again after acquiring the shared Controller lease',async()=>{
 const samples=[4096,1535],f=fixture({freeMemoryMiB:()=>samples.shift()??1535});
 const r=await runEarningsReferenceAfterNativeCore2258(f.args);
 assert.equal(r.status,'DEFERRED');assert.equal(r.admission,'FREE_MEMORY_BELOW_EXISTING_POLICY');
 assert.equal(f.calculations(),0);assert.equal(f.leaseReleases(),1);
});

test('executor timeout keeps the registered Task completion reserve',async()=>{
 let captured=null;
 const f=fixture({runCycle:async p=>{captured=p.timeoutMs;return {status:'READY',cacheHit:true,referencePoints:365};}});
 const r=await runEarningsReferenceAfterNativeCore2258(f.args);
 assert.equal(r.status,'READY');
 const expected=60*60*1000-1000-30*1000-3*60*1000;
 assert.equal(captured,expected);
});

test('Native parent only offers reference admission after observed Core child exit 0 or 1',()=>{
 assert.equal(shouldAttemptEarningsReferenceAfterNativeCore({state:'CHILD_EXIT_OBSERVED',exitCode:0}),true);
 assert.equal(shouldAttemptEarningsReferenceAfterNativeCore({state:'CHILD_EXIT_OBSERVED',exitCode:1}),true);
 assert.equal(shouldAttemptEarningsReferenceAfterNativeCore({state:'CHILD_EXIT_OBSERVED',exitCode:2}),false);
 assert.equal(shouldAttemptEarningsReferenceAfterNativeCore({state:'CHILD_EXIT_UNCERTAIN',exitCode:1}),false);
 assert.equal(shouldAttemptEarningsReferenceAfterNativeCore({state:'CLAIM_UNVERIFIED',exitCode:0}),false);
});
