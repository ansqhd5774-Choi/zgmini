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

import {readVerifiedEarningsReferenceCache} from '../scripts/pc-writer/earnings-r5-reference-cache-store.mjs';
test('read-only cache hit preserves bytes and does not calculate',async t=>{
 const f=fixture(t);const expected=await resolveEarningsReferenceCache(f.opts);const before=fs.readFileSync(f.file);
 const actual=await readVerifiedEarningsReferenceCache(f.opts);
 assert.equal(actual.status,'READY');assert.deepEqual(actual.reference,expected.reference);assert.equal(f.calls(),1);assert.deepEqual(fs.readFileSync(f.file),before);assert.deepEqual(fs.readdirSync(f.opts.directory),[path.basename(f.file)]);
});
test('read-only missing cache does not create directory',async t=>{
 const f=fixture(t),directory=path.join(f.opts.directory,'missing');
 assert.equal((await readVerifiedEarningsReferenceCache({...f.opts,directory})).status,'REFERENCE_CACHE_MISSING');assert.equal(fs.existsSync(directory),false);assert.equal(f.calls(),0);
});
test('read-only malformed cache remains untouched',async t=>{
 const f=fixture(t);fs.writeFileSync(f.file,'{broken');assert.equal((await readVerifiedEarningsReferenceCache(f.opts)).status,'REFERENCE_CACHE_INVALID');assert.equal(fs.readFileSync(f.file,'utf8'),'{broken');assert.equal(f.calls(),0);
});
test('read-only rejects wrong fingerprint and malformed reference',async t=>{
 const f=fixture(t);await resolveEarningsReferenceCache(f.opts);
 assert.equal((await readVerifiedEarningsReferenceCache({...f.opts,input:{...input,calculatorSha256:'e'.repeat(64)}})).status,'REFERENCE_CACHE_INVALID');
 const cache=JSON.parse(fs.readFileSync(f.file,'utf8'));cache.reference.points[0].score=101;fs.writeFileSync(f.file,JSON.stringify(cache));
 assert.equal((await readVerifiedEarningsReferenceCache(f.opts)).status,'REFERENCE_CACHE_INVALID');
});
test('read-only awaits identity recheck and rejects changes or errors',async t=>{
 const f=fixture(t);await resolveEarningsReferenceCache(f.opts);
 assert.equal((await readVerifiedEarningsReferenceCache({...f.opts,recheck:async()=>({...input,r3LedgerSha256:'e'.repeat(64)})})).status,'INPUT_CHANGED');
 assert.equal((await readVerifiedEarningsReferenceCache({...f.opts,recheck:async()=>{throw Error('fixture')}})).status,'REFERENCE_CACHE_READ_UNVERIFIED');
});
test('read-only respects existing lock and lock appearing during recheck',async t=>{
 const f=fixture(t);await resolveEarningsReferenceCache(f.opts);fs.mkdirSync(f.file+'.lock');
 assert.equal((await readVerifiedEarningsReferenceCache(f.opts)).status,'REFERENCE_CACHE_BUSY');assert.ok(fs.existsSync(f.file+'.lock'));fs.rmdirSync(f.file+'.lock');
 assert.equal((await readVerifiedEarningsReferenceCache({...f.opts,recheck:async()=>{fs.mkdirSync(f.file+'.lock');return input}})).status,'REFERENCE_CACHE_BUSY');assert.ok(fs.existsSync(f.file+'.lock'));
});
test('read-only preserves valid PARTIAL null point',async t=>{
 const f=fixture(t);const mixed=structuredClone(result),p=mixed.reference[0],k=E1_R5_SCORE_KEYS[0];p.status='PARTIAL';p.score=null;p.components[k]=null;p.missing=[k];
 assert.equal((await resolveEarningsReferenceCache({...f.opts,calculate:async()=>mixed})).status,'READY');
 const a=await readVerifiedEarningsReferenceCache(f.opts);assert.equal(a.status,'READY');assert.equal(a.reference.points[0].status,'PARTIAL');assert.equal(a.reference.points[0].score,null);assert.equal(a.reference.points[1].score,70);
});
test('read-only rejects cache replaced during recheck',async t=>{
 const f=fixture(t);await resolveEarningsReferenceCache(f.opts);
 const a=await readVerifiedEarningsReferenceCache({...f.opts,recheck:async()=>{fs.appendFileSync(f.file,' ');return input}});
 assert.equal(a.status,'REFERENCE_CACHE_CHANGED');
});
test('read-only rejects invalid arguments without touching files',async t=>{
 const f=fixture(t);assert.equal((await readVerifiedEarningsReferenceCache({...f.opts,recheck:null})).status,'REFERENCE_CACHE_ARGUMENT_INVALID');assert.deepEqual(fs.readdirSync(f.opts.directory),[]);
});
