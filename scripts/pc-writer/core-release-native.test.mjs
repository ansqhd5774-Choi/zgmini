import test from 'node:test';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {coreConfigIdentity,readCoreConfig,acceptPinnedCycleLock,shouldAttemptEarningsReferenceAfterNativeCore,buildLegacyCoreInvocationReceipt,writeFixedCoreLastRunReceipt,persistLegacyCoreReceipt} from './core-release-native.mjs';
test('only DB/account bindings are fixed; source selection and live policy flags remain mutable',()=>{const c={enabled:true,collectionTarget:'pc',source:'a'.repeat(40),account:'one',core:'db1',history:'db2'};for(const x of [{source:'b'.repeat(40),coreRelease:{source:'b'.repeat(40)}},{enabled:false},{dailyQuota:9}])assert.equal(coreConfigIdentity(c),coreConfigIdentity({...c,...x}));for(const x of [{account:'two'},{core:'db3'},{history:'db4'},{collectionTarget:'other'}])assert.notEqual(coreConfigIdentity(c),coreConfigIdentity({...c,...x}));assert.equal(coreConfigIdentity(c),coreConfigIdentity(Object.fromEntries(Object.entries(c).reverse())));});
test('legacy invocation neither claims a release nor changes configuration semantics',t=>{const dir=fs.mkdtempSync(path.join(os.tmpdir(),'core-native-legacy-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));const file=path.join(dir,'config.json'),cfg={enabled:false,source:'legacy'};fs.writeFileSync(file,JSON.stringify(cfg));assert.deepEqual(readCoreConfig(file),cfg);assert.equal(acceptPinnedCycleLock(),false);});

test('completed Core receipt joins exact child cycle/source and preserves partial business state',async()=>{const {coreCompletionLineage}=await import('./core-release-native.mjs');const id='12345678-1234-4234-8234-123456789abc',source='a'.repeat(40),c=JSON.stringify({coreCycleId:id,at:'2026-12-06T00:00:00.000Z',status:'COMPLETE'}),w=JSON.stringify({coreCycleId:id,source,at:'2026-12-06T00:01:00.000Z',status:'VERIFIED_WITH_GAPS',mode:'PUBLISH'});const r=coreCompletionLineage(c,w,id,source);assert.equal(r.status,'VERIFIED');assert.equal(r.allBusinessDataVerified,false);assert.equal(r.writer.status,'VERIFIED_WITH_GAPS');assert.equal(coreCompletionLineage(c,w,'another-cycle',source).status,'UNVERIFIED');assert.equal(coreCompletionLineage(c,w,id,'b'.repeat(40)).status,'UNVERIFIED');assert.equal(coreCompletionLineage(c,'not-json',id,source).status,'UNVERIFIED');});

const fixedNativeEntrySource=fs.readFileSync(new URL('./core-release-native.mjs',import.meta.url),'utf8');
const legacyEntryStart=fixedNativeEntrySource.indexOf("if(!cfg.coreRelease){");
const legacyEntryEnd=fixedNativeEntrySource.indexOf("const selector=cfg.coreRelease",legacyEntryStart);
const legacyEntrySource=fixedNativeEntrySource.slice(legacyEntryStart,legacyEntryEnd);

test('fixed Legacy branch verifies immutable checkout identity before and after the child',()=>{
 assert.ok(legacyEntryStart>=0&&legacyEntryEnd>legacyEntryStart);
 assert.match(legacyEntrySource,/git',\['rev-parse','HEAD'\]/);
 assert.match(legacyEntrySource,/headBefore===cfg\.source/);
 assert.match(legacyEntrySource,/const headBefore=execFileSync\('git',\['rev-parse','HEAD'\]/);
 assert.match(legacyEntrySource,/const headAfter=execFileSync\('git',\['rev-parse','HEAD'\]/);
 assert.match(legacyEntrySource,/const worktreeCleanBefore=/);
 assert.match(legacyEntrySource,/const worktreeCleanAfter=/);
 assert.match(legacyEntrySource,/headBefore,headAfter,[\s\S]*?worktreeCleanBefore,worktreeCleanAfter,configSha256,configStable,completion/);
 assert.match(legacyEntrySource,/CORE_RELEASE_LEGACY_SOURCE_STOP/);
});

test('fixed Legacy branch retains the original Node/local-cycle command, cwd and inherited stdio',()=>{
 assert.match(legacyEntrySource,/spawnSync\(NODE,\[root\+'\/scripts\/pc-writer\/local-cycle\.mjs','--publish'\]/);
 assert.match(legacyEntrySource,/cwd:root,windowsHide:true,stdio:'inherit'/);
 assert.doesNotMatch(legacyEntrySource,/ZGMINI_PC_HOME|env:/);
 assert.match(legacyEntrySource,/process\.exitCode=r\.status\?\?1;return/);
});

test('Legacy invocation parent is independently observed through fixed Node WMI identity',()=>{
 assert.match(legacyEntrySource,/const parent=me\(nativeProcesses\(\),process\.pid\)/);
 assert.match(legacyEntrySource,/parentExecutable:parent\.ExecutablePath/);
 assert.match(legacyEntrySource,/parentCommandLine:parent\.CommandLine/);
 assert.match(legacyEntrySource,/parentCreatedAtMs:Date\.parse\(parent\.created\)/);
});

test('Legacy completion report preimage is bounded and fixed-path protected',()=>{
 assert.match(legacyEntrySource,/const completionPath=HOME\+'\/local-cycle-last-run\.json'/);
 assert.match(legacyEntrySource,/fixedFile\(completionPath,HOME\)/);
 assert.match(legacyEntrySource,/prior\.length>0&&prior\.length<=2_000_000/);
 assert.match(legacyEntrySource,/completionFileSha256:digest\(bytes\)/);
 assert.match(legacyEntrySource,/previousCompletionFileSha256/);
});

test('Legacy receipt is emitted only for observed zero child exit and verified completion',()=>{
 assert.match(legacyEntrySource,/!r\.error&&!r\.signal&&r\.status===0&&Number\.isSafeInteger\(r\.pid\)/);
 assert.match(legacyEntrySource,/buildLegacyCoreInvocationReceipt\(/);
 assert.match(legacyEntrySource,/legacyInvocationStatus:legacyInvocation\.status/);
 assert.match(legacyEntrySource,/legacyInvocation:legacyInvocation\.status==='VERIFIED'\?legacyInvocation\.receipt:null/);
});

test('Legacy fixed entry snapshots and rechecks the fixed config bytes',()=>{
 assert.match(fixedNativeEntrySource,/fixedFile\(HOME\+'\/config\.json',HOME\)/);
 assert.match(legacyEntrySource,/configSha256=digest\(configBytes\)/);
 assert.match(legacyEntrySource,/configAfterBytes=fs\.readFileSync\(fixedFile\(HOME\+'\/config\.json',HOME\)\)/);
 assert.match(legacyEntrySource,/configAfter\.enabled===true/);
 assert.match(legacyEntrySource,/!configAfter\.coreRelease/);
});

test('Legacy receipt is isolated to the existing launcher last-run file; Task, config and DB are not changed',()=>{
 assert.match(fixedNativeEntrySource,/const target=path\.join\(root,'local-core-release-last-run\.json'\)/);
 assert.match(legacyEntrySource,/persistLegacyCoreReceipt\(HOME,receipt\)/);
 assert.match(fixedNativeEntrySource,/export function writeFixedCoreLastRunReceipt/);
 assert.equal((fixedNativeEntrySource.match(/writeFixedCoreLastRunReceipt\(HOME,receipt\)/g)||[]).length,1);
 assert.doesNotMatch(fixedNativeEntrySource,/writeFileSync\(HOME\+'\/local-core-release-last-run\.json'/);
 assert.doesNotMatch(legacyEntrySource,/schtasks|Set-ScheduledTask|Register-ScheduledTask|Unregister-ScheduledTask/);
 assert.doesNotMatch(legacyEntrySource,/config\.json.*writeFileSync|writeFileSync.*config\.json/);
 assert.doesNotMatch(legacyEntrySource,/CREATE TABLE|ALTER TABLE|sqlite3|D1/);
});

test('fixed last-run receipt atomically replaces and verifies the exact target bytes',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'core-last-run-atomic-'));
 try{
  const target=path.join(dir,'local-core-release-last-run.json');
  fs.writeFileSync(target,'{"old":true}');
  const receipt={status:'CHILD_EXIT_OBSERVED',runId:'stable-run',legacyInvocationStatus:'UNVERIFIED'};
  const result=writeFixedCoreLastRunReceipt(dir,receipt);
  assert.equal(result.status,'WRITTEN_VERIFIED');
  assert.equal(fs.readFileSync(target,'utf8'),JSON.stringify(receipt));
  assert.equal(result.sha256,createHashForTest(fs.readFileSync(target)));
  assert.deepEqual(fs.readdirSync(dir),['local-core-release-last-run.json']);
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});

test('fixed last-run receipt refuses a hard-linked destination without changing the external file',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'core-last-run-hardlink-'));
 try{
  const external=path.join(dir,'external.json');
  const target=path.join(dir,'local-core-release-last-run.json');
  fs.writeFileSync(external,'{"preserve":true}');
  fs.linkSync(external,target);
  assert.throws(()=>writeFixedCoreLastRunReceipt(dir,{status:'NEW'}),/CORE_LAST_RUN_FILE_IDENTITY_STOP/);
  assert.equal(fs.readFileSync(external,'utf8'),'{"preserve":true}');
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});

test('fixed last-run receipt refuses a directory at the target path',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'core-last-run-directory-'));
 try{
  const target=path.join(dir,'local-core-release-last-run.json');
  fs.mkdirSync(target);
  assert.throws(()=>writeFixedCoreLastRunReceipt(dir,{status:'NEW'}),/CORE_LAST_RUN_FILE_IDENTITY_STOP/);
  assert.equal(fs.statSync(target).isDirectory(),true);
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});

test('Legacy receipt write failure preserves the observed child exit and removes attestation',()=>{
 const original={status:'CHILD_EXIT_OBSERVED',exitCode:0,legacyInvocationStatus:'VERIFIED',legacyInvocation:{schema:'proof'}};
 const actual=persistLegacyCoreReceipt('unused-temp-root',original,{write:()=>{throw Error('private-path-or-message');}});
 assert.equal(actual.exitCode,0);
 assert.equal(actual.status,'CHILD_EXIT_OBSERVED');
 assert.equal(actual.legacyInvocation,null);
 assert.equal(actual.legacyInvocationStatus,'UNVERIFIED');
 assert.equal(actual.legacyInvocationCode,'LEGACY_CORE_RECEIPT_WRITE_FAILED');
 assert.equal(JSON.stringify(actual).includes('private-path-or-message'),false);
 assert.equal(original.legacyInvocationStatus,'VERIFIED');
});

test('Legacy receipt persistence preserves nonzero and unknown child outcomes',()=>{
 for(const original of [{status:'CHILD_EXIT_OBSERVED',exitCode:2},{status:'OUTCOME_UNKNOWN',code:'ETIMEDOUT'}]){
  const actual=persistLegacyCoreReceipt('unused-temp-root',original,{write:()=>{throw Error('refused');}});
  assert.equal(actual.status,original.status);
  assert.equal(actual.exitCode,original.exitCode);
  assert.equal(actual.code,original.code);
  assert.equal(actual.legacyInvocationStatus,'UNVERIFIED');
 }
});

const createHashForTest=bytes=>createHash('sha256').update(bytes).digest('hex');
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
  headBefore:legacySource,headAfter:legacySource,worktreeCleanBefore:true,worktreeCleanAfter:true,
  configSha256:'9'.repeat(64),configStable:true,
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

test('Legacy invocation rejects a PC config changed during the child run',()=>{
 assert.equal(buildLegacyCoreInvocationReceipt(legacyInvocationFixture({configStable:false})).code,'LEGACY_CORE_CONFIG_NOT_STABLE');
 assert.equal(buildLegacyCoreInvocationReceipt(legacyInvocationFixture({configSha256:'invalid'})).code,'LEGACY_CORE_CONFIG_NOT_STABLE');
});

test('Legacy invocation rejects a dirty tracked worktree before or after execution',()=>{
 assert.equal(buildLegacyCoreInvocationReceipt(legacyInvocationFixture({worktreeCleanBefore:false})).code,'LEGACY_CORE_SOURCE_NOT_STABLE');
 assert.equal(buildLegacyCoreInvocationReceipt(legacyInvocationFixture({worktreeCleanAfter:false})).code,'LEGACY_CORE_SOURCE_NOT_STABLE');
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


test('reference sidecar considers only observed Core exits 0 or 1; Supervisor still validates the completion receipt',()=>{
 assert.equal(shouldAttemptEarningsReferenceAfterNativeCore({state:'CHILD_EXIT_OBSERVED',exitCode:0}),true);
 assert.equal(shouldAttemptEarningsReferenceAfterNativeCore({state:'CHILD_EXIT_OBSERVED',exitCode:1}),true);
 assert.equal(shouldAttemptEarningsReferenceAfterNativeCore({state:'CHILD_EXIT_OBSERVED',exitCode:2}),false);
 assert.equal(shouldAttemptEarningsReferenceAfterNativeCore({state:'CHILD_EXIT_UNCERTAIN',exitCode:1}),false);
 assert.equal(shouldAttemptEarningsReferenceAfterNativeCore({state:'CLAIM_UNVERIFIED',exitCode:0}),false);
});

test('Core lineage preserves exact same-cycle successful-cadence source status',async()=>{
 const {coreCompletionLineage}=await import('./core-release-native.mjs');
 const id='12345678-1234-4234-8234-123456789abc',source='a'.repeat(40);
 const r=coreCompletionLineage(JSON.stringify({coreCycleId:id,status:'SKIPPED',sourceStatus:'SKIPPED_SUCCESS_CADENCE'}),
  JSON.stringify({coreCycleId:id,source,status:'VERIFIED_WITH_GAPS',mode:'PUBLISH'}),id,source);
 assert.equal(r.status,'VERIFIED');assert.equal(r.collection.sourceStatus,'SKIPPED_SUCCESS_CADENCE');
 assert.equal(r.allBusinessDataVerified,false);
});
