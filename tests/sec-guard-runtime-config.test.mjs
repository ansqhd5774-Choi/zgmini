import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import os from 'node:os';
import {secGuardOptionsFromEnv} from '../scripts/pc-writer/sec-guard-runtime-config.mjs';

test('SEC protection remains disabled without explicit operator enable',()=>{
 assert.deepEqual(secGuardOptionsFromEnv({}),{secSharedGuard:false});
 assert.deepEqual(secGuardOptionsFromEnv({ZGMINI_SEC_SHARED_GUARD_ENABLED:'false'}),{secSharedGuard:false});
});
test('invalid explicit SEC enable state fails closed',()=>{
 assert.throws(()=>secGuardOptionsFromEnv({ZGMINI_SEC_SHARED_GUARD_ENABLED:'yes'}),
  e=>e?.code==='SEC_GUARD_ENABLE_FLAG_INVALID');
});
test('enabled SEC protection without a shared root is rejected',()=>{
 assert.throws(()=>secGuardOptionsFromEnv({ZGMINI_SEC_SHARED_GUARD_ENABLED:'true'}),
  e=>e?.code==='SEC_GLOBAL_PERMIT_SCOPE_REQUIRED');
 assert.throws(()=>secGuardOptionsFromEnv({ZGMINI_SEC_SHARED_GUARD_ENABLED:'true',ZGMINI_SEC_SHARED_STATE_ROOT:'relative'}),
  e=>e?.code==='SEC_GLOBAL_PERMIT_SCOPE_REQUIRED');
});
test('multiple collectors select exactly the same canonical SEC root',()=>{
 const root=path.join(os.tmpdir(),'zgmini-sec-common');
 const options={ZGMINI_SEC_SHARED_GUARD_ENABLED:'true',ZGMINI_SEC_SHARED_STATE_ROOT:root};
 assert.deepEqual(secGuardOptionsFromEnv(options),{secSharedGuard:true,secSharedBase:path.resolve(root)});
 assert.equal(secGuardOptionsFromEnv(options).secSharedBase,secGuardOptionsFromEnv(options).secSharedBase);
});

import fs from 'node:fs';
import os from 'node:os';
import {inspectSecGuardRuntimeContext} from '../scripts/pc-writer/sec-guard-runtime-config.mjs';

test('runtime diagnostic distinguishes UNSET/FALSE without reading an untrusted root',()=>{
 const unset=inspectSecGuardRuntimeContext({});
 assert.deepEqual(unset,{flagState:'UNSET',rootState:'UNSET',enabled:false,rootStatus:'NOT_CHECKED',ledgerStatus:'NOT_CHECKED'});
 const disabled=inspectSecGuardRuntimeContext({ZGMINI_SEC_SHARED_GUARD_ENABLED:'false',ZGMINI_SEC_SHARED_STATE_ROOT:'relative'});
 assert.deepEqual(disabled,{flagState:'FALSE',rootState:'INVALID',enabled:false,rootStatus:'NOT_CHECKED',ledgerStatus:'NOT_CHECKED'});
});

test('runtime diagnostic reports configured root and pre-existing ledger without creating either',t=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'zgmini-sec-runtime-'));
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 const env={ZGMINI_SEC_SHARED_GUARD_ENABLED:'true',ZGMINI_SEC_SHARED_STATE_ROOT:root};
 const missing=inspectSecGuardRuntimeContext(env);
 assert.equal(missing.flagState,'TRUE');assert.equal(missing.rootStatus,'EXISTS_VERIFIED');assert.equal(missing.ledgerStatus,'MISSING');
 assert.deepEqual(fs.readdirSync(root),[]);
 const ledger=path.join(root,'sec-shared-reservations.json');
 fs.writeFileSync(ledger,JSON.stringify({version:1,lastReservedAt:null,cooldownUntil:0}),{flag:'wx'});
 const valid=inspectSecGuardRuntimeContext(env);
 assert.equal(valid.rootStatus,'EXISTS_VERIFIED');assert.equal(valid.ledgerStatus,'VALID');
 assert.deepEqual(JSON.parse(fs.readFileSync(ledger,'utf8')),{version:1,lastReservedAt:null,cooldownUntil:0});
});

test('runtime diagnostic never reports raw path and classifies invalid ledger safely',t=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'zgmini-sec-runtime-'));
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 fs.writeFileSync(path.join(root,'sec-shared-reservations.json'),JSON.stringify({version:7,private:'DO_NOT_REPORT'}));
 const result=inspectSecGuardRuntimeContext({ZGMINI_SEC_SHARED_GUARD_ENABLED:'true',ZGMINI_SEC_SHARED_STATE_ROOT:root});
 assert.equal(result.ledgerStatus,'INVALID');
 assert.doesNotMatch(JSON.stringify(result),/DO_NOT_REPORT|zgmini-sec-runtime/);
});
