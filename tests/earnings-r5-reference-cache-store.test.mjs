import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {E1_R5_SCORE_KEYS} from '../lib/market-score/earnings-e1-r5.mjs';
import {resolveEarningsReferenceCache,inspectEarningsReferenceLock} from '../scripts/pc-writer/earnings-r5-reference-cache-store.mjs';
const input={productionFingerprint:'a'.repeat(64),r3LedgerSha256:'b'.repeat(64),documentCorpusSha256:'c'.repeat(64),calculatorSha256:'d'.repeat(64),asOf:'2026-12-11',dates:['2025-12-11','2026-09-11']};
const point=date=>({date,score:70,status:'READY',components:Object.fromEntries(E1_R5_SCORE_KEYS.map(k=>[k,70])),missing:[],comparableCount:16,cfoDate:'2025-12-01',beaPeriod:'2025-09-30',ulcPeriod:'2025-09-30'});
const result={status:'RESEARCH_CURRENT_PARITY_PASS',asOf:input.asOf,parity:{score:true,components:true,raw:true,historyCounts:true},reference:input.dates.map(point)};
function fixture(t){
 const directory=fs.mkdtempSync(path.join(os.tmpdir(),'e1-r5-cache-store-'));t.after(()=>fs.rmSync(directory,{recursive:true,force:true}));
 let calls=0;
 const opts={directory,input,calculate:async()=>{calls++;return structuredClone(result)},recheck:async()=>input};
 return {opts,file:path.join(directory,'earnings-reference-cache-r1.json'),calls:()=>calls};
}
test('first calculation writes exact cache, subsequent hit does not recalculate',async t=>{const f=fixture(t);const a=await resolveEarningsReferenceCache(f.opts);assert.equal(a.status,'READY');assert.equal(a.cacheHit,false);assert.ok(fs.existsSync(f.file));const before=fs.readFileSync(f.file);const b=await resolveEarningsReferenceCache(f.opts);assert.equal(b.cacheHit,true);assert.equal(f.calls(),1);assert.deepEqual(a.reference,b.reference);assert.deepEqual(fs.readFileSync(f.file),before)});
test('changed input during calculation never publishes cache',async t=>{const f=fixture(t);const a=await resolveEarningsReferenceCache({...f.opts,recheck:async()=>({...input,productionFingerprint:'e'.repeat(64)})});assert.equal(a.status,'INPUT_CHANGED');assert.equal(fs.existsSync(f.file),false)});
test('current parity failure retains previous cache bytes',async t=>{const f=fixture(t);await resolveEarningsReferenceCache(f.opts);const before=fs.readFileSync(f.file);const changed={...input,calculatorSha256:'e'.repeat(64)};const a=await resolveEarningsReferenceCache({...f.opts,input:changed,calculate:async()=>({...result,parity:{...result.parity,score:false}}),recheck:async()=>changed});assert.equal(a.status,'CURRENT_PARITY_FAILED');assert.deepEqual(fs.readFileSync(f.file),before)});
test('incomplete reference coverage does not replace valid cache',async t=>{const f=fixture(t);await resolveEarningsReferenceCache(f.opts);const before=fs.readFileSync(f.file);const changed={...input,calculatorSha256:'e'.repeat(64)};const a=await resolveEarningsReferenceCache({...f.opts,input:changed,calculate:async()=>({...result,reference:result.reference.slice(0,1)}),recheck:async()=>changed});assert.equal(a.status,'REFERENCE_NOT_READY');assert.deepEqual(fs.readFileSync(f.file),before)});
test('damaged cache is recalculated and replaced',async t=>{const f=fixture(t);fs.writeFileSync(f.file,'{broken');const a=await resolveEarningsReferenceCache(f.opts);assert.equal(a.status,'READY');assert.equal(a.cacheHit,false);assert.equal(f.calls(),1);assert.doesNotThrow(()=>JSON.parse(fs.readFileSync(f.file,'utf8')))});
test('cache hit still rejects changed source',async t=>{const f=fixture(t);await resolveEarningsReferenceCache(f.opts);const a=await resolveEarningsReferenceCache({...f.opts,recheck:async()=>({...input,r3LedgerSha256:'e'.repeat(64)})});assert.equal(a.status,'INPUT_CHANGED');assert.equal(f.calls(),1)});
test('calculation error preserves prior cache and leaves no temp files',async t=>{const f=fixture(t);await resolveEarningsReferenceCache(f.opts);const before=fs.readFileSync(f.file);const changed={...input,calculatorSha256:'e'.repeat(64)};await assert.rejects(resolveEarningsReferenceCache({...f.opts,input:changed,calculate:async()=>{throw Error('FIXTURE_FAILURE')},recheck:async()=>changed}),/FIXTURE_FAILURE/);assert.deepEqual(fs.readFileSync(f.file),before);assert.deepEqual(fs.readdirSync(f.opts.directory),['earnings-reference-cache-r1.json'])});

test('overlapping requests do not execute duplicate calculations',async t=>{
 const f=fixture(t);
 let release,entered;
 const gate=new Promise(r=>{release=r});
 const ready=new Promise(r=>{entered=r});
 const first=resolveEarningsReferenceCache({...f.opts,calculate:async()=>{entered();await gate;return structuredClone(result)}});
 try{await ready;const second=await resolveEarningsReferenceCache(f.opts);assert.equal(second.status,'REFERENCE_CACHE_BUSY');assert.equal(f.calls(),0);}
 finally{release();await first;}
 assert.equal(fs.existsSync(f.file+'.lock'),false);
 assert.equal((await resolveEarningsReferenceCache(f.opts)).cacheHit,true);
});
test('existing lock is never silently removed or bypassed',async t=>{
 const f=fixture(t);fs.mkdirSync(f.file+'.lock');
 const a=await resolveEarningsReferenceCache(f.opts);
 assert.equal(a.status,'REFERENCE_CACHE_BUSY');assert.equal(f.calls(),0);
 assert.ok(fs.existsSync(f.file+'.lock'));assert.equal(fs.existsSync(f.file),false);
});

test('active lock exposes owner diagnostics and releases after calculation',async t=>{
 const f=fixture(t);
 assert.equal(inspectEarningsReferenceLock(f.opts.directory).status,'ABSENT');
 const a=await resolveEarningsReferenceCache({...f.opts,calculate:async()=>{
  const owner=inspectEarningsReferenceLock(f.opts.directory);
  assert.equal(owner.status,'PROCESS_EXISTS');assert.equal(owner.pid,process.pid);
  assert.equal(owner.recovery,'DO_NOT_REMOVE');return structuredClone(result);
 }});
 assert.equal(a.status,'READY');assert.equal(inspectEarningsReferenceLock(f.opts.directory).status,'ABSENT');
});
test('unverified orphan lock remains untouched',async t=>{
 const f=fixture(t);fs.mkdirSync(f.file+'.lock');
 assert.equal(inspectEarningsReferenceLock(f.opts.directory).status,'OWNER_UNVERIFIED');
 assert.ok(fs.existsSync(f.file+'.lock'));
});
