import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {coreConfigIdentity,readCoreConfig,acceptPinnedCycleLock} from './core-release-native.mjs';
test('only DB/account bindings are fixed; source selection and live policy flags remain mutable',()=>{const c={enabled:true,collectionTarget:'pc',source:'a'.repeat(40),account:'one',core:'db1',history:'db2'};for(const x of [{source:'b'.repeat(40),coreRelease:{source:'b'.repeat(40)}},{enabled:false},{dailyQuota:9}])assert.equal(coreConfigIdentity(c),coreConfigIdentity({...c,...x}));for(const x of [{account:'two'},{core:'db3'},{history:'db4'},{collectionTarget:'other'}])assert.notEqual(coreConfigIdentity(c),coreConfigIdentity({...c,...x}));assert.equal(coreConfigIdentity(c),coreConfigIdentity(Object.fromEntries(Object.entries(c).reverse())));});
test('legacy invocation neither claims a release nor changes configuration semantics',t=>{const dir=fs.mkdtempSync(path.join(os.tmpdir(),'core-native-legacy-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));const file=path.join(dir,'config.json'),cfg={enabled:false,source:'legacy'};fs.writeFileSync(file,JSON.stringify(cfg));assert.deepEqual(readCoreConfig(file),cfg);assert.equal(acceptPinnedCycleLock(),false);});
