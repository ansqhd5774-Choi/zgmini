import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {coreConfigIdentity,readCoreConfig,acceptPinnedCycleLock,buildLegacyCoreInvocationReceipt} from './core-release-native.mjs';
test('only DB/account bindings are fixed; source selection and live policy flags remain mutable',()=>{const c={enabled:true,collectionTarget:'pc',source:'a'.repeat(40),account:'one',core:'db1',history:'db2'};for(const x of [{source:'b'.repeat(40),coreRelease:{source:'b'.repeat(40)}},{enabled:false},{dailyQuota:9}])assert.equal(coreConfigIdentity(c),coreConfigIdentity({...c,...x}));for(const x of [{account:'two'},{core:'db3'},{history:'db4'},{collectionTarget:'other'}])assert.notEqual(coreConfigIdentity(c),coreConfigIdentity({...c,...x}));assert.equal(coreConfigIdentity(c),coreConfigIdentity(Object.fromEntries(Object.entries(c).reverse())));});
test('legacy invocation neither claims a release nor changes configuration semantics',t=>{const dir=fs.mkdtempSync(path.join(os.tmpdir(),'core-native-legacy-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));const file=path.join(dir,'config.json'),cfg={enabled:false,source:'legacy'};fs.writeFileSync(file,JSON.stringify(cfg));assert.deepEqual(readCoreConfig(file),cfg);assert.equal(acceptPinnedCycleLock(),false);});

test('completed Core receipt joins exact child cycle/source and preserves partial business state',async()=>{const {coreCompletionLineage}=await import('./core-release-native.mjs');const id='12345678-1234-4234-8234-123456789abc',source='a'.repeat(40),c=JSON.stringify({coreCycleId:id,at:'2026-12-06T00:00:00.000Z',status:'COMPLETE'}),w=JSON.stringify({coreCycleId:id,source,at:'2026-12-06T00:01:00.000Z',status:'VERIFIED_WITH_GAPS',mode:'PUBLISH'});const r=coreCompletionLineage(c,w,id,source);assert.equal(r.status,'VERIFIED');assert.equal(r.allBusinessDataVerified,false);assert.equal(r.writer.status,'VERIFIED_WITH_GAPS');assert.equal(coreCompletionLineage(c,w,'another-cycle',source).status,'UNVERIFIED');assert.equal(coreCompletionLineage(c,w,id,'b'.repeat(40)).status,'UNVERIFIED');assert.equal(coreCompletionLineage(c,'not-json',id,source).status,'UNVERIFIED');});

const legacySource='72e78ff9fa311840b573973198db2a48fdda76ad';
const legacyRunId='22720000-6912-4e7c-9a51-202612120008';
const legacyCycleId='8813b946-fcc3-41d8-9095-0066ae117afe';
const legacyParentPid=48100,legacyChildPid=48120;
function legacyInvocationFixture(overrides={}){
 const input={
  source:legacySource,runId:legacyRunId,childExitCode:0,childPid:legacyChildPid,
  parentPid:legacyParentPid,parentCreatedAtMs:Date.parse('2026-12-12T22:40:00.000Z'),
  parentExecutable:'E:/ZGmini/runtime/node.exe',
  parentCommandLine:'"E:\\ZGmini\\runtime\\node.exe" "E:\\ZGmini\\data\\pc-writer\\core-release-entry.mjs" --publish',
  startedAtMs:Date.parse('2026-12-12T22:41:00.000Z'),finishedAtMs:Date.parse('2026-12-12T22:41:06.000Z'),
  headBefore:legacySource,headAfter:legacySource,
  completionFileSha256:'a'.repeat(64),previousCompletionFileSha256:'b'.repeat(64),
  completion:{
   at:'2026-12-12T22:41:05.000Z',lane:'core',status:'COMPLETE',
   collectionExit:0,publicationExit:0,coreCycleId:legacyCycleId,
   coreCycleStartedAt:'2026-12-12T22:41:00.000Z',
   coreCheckoutSourceSha:legacySource,coreProcessPid:legacyChildPid,
   coreParentPid:legacyParentPid,coreOriginEvidence:'TASK_ENGINE_WMI_CAPTURED_AT_START',
   coreOriginCode:'CORE_TASK_ENGINE_CAPTURED_AT_START',
   coreNodeCreatedAtMs:Date.parse('2026-12-12T22:41:00.000Z'),
   coreEntrypointSha256:'c'.repeat(64),
   coreProofFileSha256:{
    'core-cycle-id.mjs':'d'.repeat(64),
    'core-origin-runtime.mjs':'e'.repeat(64),
    'core-origin-wmi.mjs':'f'.repeat(64),
   },
  },
 };
 return {...input,...overrides,completion:{...input.completion,...(overrides.completion??{})}};
}

test('Legacy invocation receipt binds the actual fixed parent, child, Legacy HEAD and Core Cycle',()=>{
 const result=buildLegacyCoreInvocationReceipt(legacyInvocationFixture());
 assert.equal(result.status,'VERIFIED');
 assert.equal(result.receipt.schema,'ZGMINI_LEGACY_CORE_INVOCATION_V1');
 assert.equal(result.receipt.taskOriginVerified,true);
 assert.equal(result.receipt.source,legacySource);
 assert.equal(result.receipt.runId,legacyRunId);
 assert.equal(result.receipt.coreCycleId,legacyCycleId);
 assert.equal(result.receipt.parentPid,legacyParentPid);
 assert.equal(result.receipt.childPid,legacyChildPid);
});

test('Legacy invocation accepts COMPLETE_WITH_COLLECTION_GAPS while preserving the partial status',()=>{
 const result=buildLegacyCoreInvocationReceipt(legacyInvocationFixture({
  completion:{
   status:'COMPLETE_WITH_COLLECTION_GAPS',
   collectionStatus:'PARTIAL',
  },
 }));
 assert.equal(result.status,'VERIFIED');
 assert.equal(result.receipt.coreStatus,'COMPLETE_WITH_COLLECTION_GAPS');
});

test('Legacy invocation rejects a child exit other than zero',()=>{
 assert.equal(buildLegacyCoreInvocationReceipt(legacyInvocationFixture({childExitCode:2})).status,'UNVERIFIED');
});

test('Legacy invocation rejects a stale Core report that was not rewritten by this run',()=>{
 const f=legacyInvocationFixture();
 f.previousCompletionFileSha256=f.completionFileSha256;
 assert.equal(buildLegacyCoreInvocationReceipt(f).code,'LEGACY_CORE_COMPLETION_FILE_NOT_FRESH');
});

test('Legacy invocation rejects changed Legacy HEAD before or after execution',()=>{
 assert.equal(buildLegacyCoreInvocationReceipt(legacyInvocationFixture({headBefore:'b'.repeat(40)})).code,'LEGACY_CORE_SOURCE_NOT_STABLE');
 assert.equal(buildLegacyCoreInvocationReceipt(legacyInvocationFixture({headAfter:'b'.repeat(40)})).code,'LEGACY_CORE_SOURCE_NOT_STABLE');
});

test('Legacy invocation rejects PID, parent or process creation mismatches',()=>{
 assert.equal(buildLegacyCoreInvocationReceipt(legacyInvocationFixture({childPid:legacyChildPid+1})).code,'LEGACY_CORE_PARENT_CHILD_MISMATCH');
 assert.equal(buildLegacyCoreInvocationReceipt(legacyInvocationFixture({parentPid:legacyParentPid+1})).code,'LEGACY_CORE_PARENT_CHILD_MISMATCH');
 assert.equal(buildLegacyCoreInvocationReceipt(legacyInvocationFixture({
  completion:{coreNodeCreatedAtMs:1797072065000},
 })).code,'LEGACY_CORE_TIMELINE_INVALID');
});

test('Legacy invocation rejects missing Task Engine origin proof',()=>{
 assert.equal(buildLegacyCoreInvocationReceipt(legacyInvocationFixture({
  completion:{coreOriginEvidence:'START_ONLY_UNVERIFIED'},
 })).code,'LEGACY_CORE_TASK_ORIGIN_UNVERIFIED');
});

test('Legacy invocation rejects source, lane, Cycle and completion exit mismatches',()=>{
 assert.equal(buildLegacyCoreInvocationReceipt(legacyInvocationFixture({
  completion:{coreCheckoutSourceSha:'b'.repeat(40)},
 })).code,'LEGACY_CORE_COMPLETION_NOT_VERIFIED');
 assert.equal(buildLegacyCoreInvocationReceipt(legacyInvocationFixture({
  completion:{lane:'korea'},
 })).code,'LEGACY_CORE_COMPLETION_NOT_VERIFIED');
 assert.equal(buildLegacyCoreInvocationReceipt(legacyInvocationFixture({
  completion:{coreCycleId:'another-cycle'},
 })).code,'LEGACY_CORE_COMPLETION_NOT_VERIFIED');
 assert.equal(buildLegacyCoreInvocationReceipt(legacyInvocationFixture({
  completion:{publicationExit:1},
 })).code,'LEGACY_CORE_COMPLETION_NOT_VERIFIED');
});

test('Legacy invocation rejects malformed producer identity and parent command line',()=>{
 assert.equal(buildLegacyCoreInvocationReceipt(legacyInvocationFixture({
  completion:{coreEntrypointSha256:'bad'},
 })).code,'LEGACY_CORE_PRODUCER_MANIFEST_INVALID');
 assert.equal(buildLegacyCoreInvocationReceipt(legacyInvocationFixture({
  parentCommandLine:'node.exe arbitrary.mjs',
 })).code,'LEGACY_CORE_FIXED_LAUNCHER_IDENTITY_INVALID');
});

test('Legacy receipt records the same actual source and process identities without claiming Native provenance',()=>{
 const result=buildLegacyCoreInvocationReceipt(legacyInvocationFixture());
 assert.equal(result.status,'VERIFIED');
 assert.equal(Object.hasOwn(result.receipt,'nativeOriginVerified'),false);
 assert.equal(Object.hasOwn(result.receipt,'coreRelease'),false);
 assert.equal(result.receipt.completionFileSha256,'a'.repeat(64));
});

