import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {coreConfigIdentity,readCoreConfig,acceptPinnedCycleLock,shouldAttemptEarningsReferenceAfterNativeCore} from './core-release-native.mjs';
test('only DB/account bindings are fixed; source selection and live policy flags remain mutable',()=>{const c={enabled:true,collectionTarget:'pc',source:'a'.repeat(40),account:'one',core:'db1',history:'db2'};for(const x of [{source:'b'.repeat(40),coreRelease:{source:'b'.repeat(40)}},{enabled:false},{dailyQuota:9}])assert.equal(coreConfigIdentity(c),coreConfigIdentity({...c,...x}));for(const x of [{account:'two'},{core:'db3'},{history:'db4'},{collectionTarget:'other'}])assert.notEqual(coreConfigIdentity(c),coreConfigIdentity({...c,...x}));assert.equal(coreConfigIdentity(c),coreConfigIdentity(Object.fromEntries(Object.entries(c).reverse())));});
test('legacy invocation neither claims a release nor changes configuration semantics',t=>{const dir=fs.mkdtempSync(path.join(os.tmpdir(),'core-native-legacy-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));const file=path.join(dir,'config.json'),cfg={enabled:false,source:'legacy'};fs.writeFileSync(file,JSON.stringify(cfg));assert.deepEqual(readCoreConfig(file),cfg);assert.equal(acceptPinnedCycleLock(),false);});

test('completed Core receipt joins exact child cycle/source and preserves partial business state',async()=>{const {coreCompletionLineage}=await import('./core-release-native.mjs');const id='12345678-1234-4234-8234-123456789abc',source='a'.repeat(40),c=JSON.stringify({coreCycleId:id,at:'2026-12-06T00:00:00.000Z',status:'COMPLETE'}),w=JSON.stringify({coreCycleId:id,source,at:'2026-12-06T00:01:00.000Z',status:'VERIFIED_WITH_GAPS',mode:'PUBLISH'});const r=coreCompletionLineage(c,w,id,source);assert.equal(r.status,'VERIFIED');assert.equal(r.allBusinessDataVerified,false);assert.equal(r.writer.status,'VERIFIED_WITH_GAPS');assert.equal(coreCompletionLineage(c,w,'another-cycle',source).status,'UNVERIFIED');assert.equal(coreCompletionLineage(c,w,id,'b'.repeat(40)).status,'UNVERIFIED');assert.equal(coreCompletionLineage(c,'not-json',id,source).status,'UNVERIFIED');});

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
