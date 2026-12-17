import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {E1_R5_SCORE_KEYS} from '../lib/market-score/earnings-e1-r5.mjs';
import {referenceDates2258,refreshEarningsReference2258} from '../scripts/pc-writer/earnings-r5-reference-refresh-2258.mjs';
const asOf='2026-12-11',dates=referenceDates2258(asOf);
const input={productionFingerprint:'a'.repeat(64),r3LedgerSha256:'b'.repeat(64),documentCorpusSha256:'c'.repeat(64),calculatorSha256:'d'.repeat(64),asOf,dates};
const identity={input,candidateSha256:'f'.repeat(64)};
const point=date=>({date,score:70,status:'READY',components:Object.fromEntries(E1_R5_SCORE_KEYS.map(k=>[k,70])),missing:[],comparableCount:16,cfoDate:'2025-12-01',beaPeriod:'2025-09-30',ulcPeriod:'2025-09-30'});
const result={status:'RESEARCH_CURRENT_PARITY_PASS',asOf,parity:{score:true,components:true,raw:true,historyCounts:true},reference:dates.map(point)};
function fixture(t){
 const directory=fs.mkdtempSync(path.join(os.tmpdir(),'e1-r5-refresh-'));t.after(()=>fs.rmSync(directory,{recursive:true,force:true}));
 let calls=0,admissions=0;
 const opts={base:directory,directory,inspect:async()=>structuredClone(identity),admit:async()=>{admissions++;return true},execute:async args=>{calls++;assert.deepEqual(args,{base:directory,dates,reuseBls:true,reuseSec:true,reuseGuidance:true,batchSize:24});return structuredClone(result)}};
 return {opts,file:path.join(directory,'earnings-reference-cache-r1.json'),calls:()=>calls,admissions:()=>admissions};
}
test('365 distinct prior calendar dates, excluding candidate date, including leap day',()=>{
 assert.equal(dates.length,365);assert.equal(dates[0],'2025-12-11');assert.equal(dates.at(-1),'2026-12-10');assert.equal(new Set(dates).size,365);
 assert.ok(referenceDates2258('2024-03-01').includes('2024-02-29'));assert.throws(()=>referenceDates2258('2026-02-30'),/REFERENCE_ASOF_INVALID/);
});
test('miss calculates once via delegated executor; hit skips admission and execution',async t=>{
 const f=fixture(t),a=await refreshEarningsReference2258(f.opts);assert.equal(a.status,'READY');assert.equal(a.cacheHit,false);assert.equal(a.reference.points.length,365);
 const bytes=fs.readFileSync(f.file),b=await refreshEarningsReference2258(f.opts);assert.equal(b.status,'READY');assert.equal(b.cacheHit,true);assert.equal(f.calls(),1);assert.equal(f.admissions(),1);assert.deepEqual(fs.readFileSync(f.file),bytes);
});
test('admission denial defers without calculation or residual lock',async t=>{
 const f=fixture(t),a=await refreshEarningsReference2258({...f.opts,admit:async()=>false});assert.equal(a.status,'REFERENCE_REFRESH_DEFERRED');assert.equal(f.calls(),0);assert.deepEqual(fs.readdirSync(f.opts.directory),[]);
});
test('candidate change before delegated calculation is rejected',async t=>{
 const f=fixture(t);let reads=0;
 const a=await refreshEarningsReference2258({...f.opts,inspect:async()=>({...identity,candidateSha256:++reads===1?identity.candidateSha256:'e'.repeat(64)})});
 assert.equal(a.status,'INPUT_CHANGED');assert.equal(f.calls(),0);assert.equal(fs.existsSync(f.file),false);
});
test('changed candidate during calculation never replaces old cache',async t=>{
 const f=fixture(t);await refreshEarningsReference2258(f.opts);const before=fs.readFileSync(f.file);
 const changed={...identity,input:{...input,calculatorSha256:'e'.repeat(64)}};let complete=false;
 const a=await refreshEarningsReference2258({...f.opts,inspect:async()=>({...changed,candidateSha256:complete?'1'.repeat(64):identity.candidateSha256}),execute:async()=>{complete=true;return structuredClone(result)}});
 assert.equal(a.status,'INPUT_CHANGED');assert.deepEqual(fs.readFileSync(f.file),before);
});
test('busy existing lock is respected without admission or calculation',async t=>{
 const f=fixture(t);fs.mkdirSync(f.file+'.lock');const a=await refreshEarningsReference2258(f.opts);assert.equal(a.status,'REFERENCE_CACHE_BUSY');assert.equal(f.calls(),0);assert.equal(f.admissions(),0);assert.ok(fs.existsSync(f.file+'.lock'));
});
test('parity failure and executor exception preserve previous cache',async t=>{
 const f=fixture(t);await refreshEarningsReference2258(f.opts);const before=fs.readFileSync(f.file);
 const inspect=async()=>({...identity,input:{...input,calculatorSha256:'e'.repeat(64)}});
 const a=await refreshEarningsReference2258({...f.opts,inspect,execute:async()=>({...result,parity:{...result.parity,raw:false}})});assert.equal(a.status,'CURRENT_PARITY_FAILED');
 const b=await refreshEarningsReference2258({...f.opts,inspect,execute:async()=>{throw Error('fixture')}});assert.equal(b.status,'REFERENCE_REFRESH_FAILED');assert.deepEqual(fs.readFileSync(f.file),before);assert.deepEqual(fs.readdirSync(f.opts.directory),[path.basename(f.file)]);
});
test('unverified inputs and incomplete date scope are rejected',async t=>{
 const f=fixture(t);assert.equal((await refreshEarningsReference2258({...f.opts,inspect:async()=>{throw Error('fixture')}})).status,'REFERENCE_INPUT_UNVERIFIED');
 assert.equal((await refreshEarningsReference2258({...f.opts,inspect:async()=>({...identity,input:{...input,dates:dates.slice(1)}})})).status,'REFERENCE_IDENTITY_INVALID');
 assert.equal(f.calls(),0);assert.equal(f.admissions(),0);
});
test('valid PARTIAL point remains null after refresh and cache hit',async t=>{
 const f=fixture(t),mixed=structuredClone(result),p=mixed.reference[0],k=E1_R5_SCORE_KEYS[0];p.status='PARTIAL';p.score=null;p.components[k]=null;p.missing=[k];
 assert.equal((await refreshEarningsReference2258({...f.opts,execute:async()=>mixed})).status,'READY');
 const b=await refreshEarningsReference2258(f.opts);assert.equal(b.status,'READY');assert.equal(b.reference.points[0].score,null);assert.equal(b.reference.points[0].status,'PARTIAL');assert.equal(f.calls(),0);
});

test('fast verified hit skips full corpus inspection and heavy execution',async t=>{
 const f=fixture(t);await refreshEarningsReference2258(f.opts);
 let fast=0,full=0;
 const result=await refreshEarningsReference2258({...f.opts,
  inspectFast:async()=>{fast++;return structuredClone(identity)},
  inspect:async()=>{full++;throw Error('full scan must not run')}});
 assert.equal(result.status,'READY');assert.equal(result.cacheHit,true);
 assert.equal(fast,2);assert.equal(full,0);assert.equal(f.calls(),1);
});
test('fast miss still requires full verification before calculation',async t=>{
 const f=fixture(t);let full=0;
 const result=await refreshEarningsReference2258({...f.opts,
  inspectFast:async()=>structuredClone(identity),
  inspect:async()=>{full++;throw Error('unverified corpus')}});
 assert.equal(result.status,'REFERENCE_INPUT_UNVERIFIED');
 assert.equal(full,1);assert.equal(f.calls(),0);
});
test('fast busy cache does not start full scan or calculation',async t=>{
 const f=fixture(t);fs.mkdirSync(f.file+'.lock');let full=0;
 const result=await refreshEarningsReference2258({...f.opts,
  inspectFast:async()=>structuredClone(identity),
  inspect:async()=>{full++;return structuredClone(identity)}});
 assert.equal(result.status,'REFERENCE_CACHE_BUSY');assert.equal(full,0);assert.equal(f.calls(),0);
});

test('bounded child timeout is returned without hiding it behind refresh failure',async t=>{
 const f=fixture(t);
 const r=await refreshEarningsReference2258({...f.opts,execute:async()=>{throw Object.assign(Error('private detail'),{code:'REFERENCE_CHILD_TIMEOUT'});}});
 assert.equal(r.status,'REFERENCE_CHILD_TIMEOUT');
 assert.equal(r.reference,null);
 assert.equal(JSON.stringify(r).includes('private detail'),false);
});
test('reference 2258 forward and identity pin the production earnings-e1-r5-guidance-r2 parser',()=>{
 const repoRoot=path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/,'$1')),'..');
 const refTarget='../../lib/market-score/earnings-e1-r5-guidance-r2.mjs';
 for(const rel of ['scripts/pc-writer/earnings-r5-production-forward.mjs','scripts/pc-writer/earnings-r5-reference-forward-2258.mjs','scripts/pc-writer/earnings-r5-guidance-reuse-2258.mjs']){
  const text=fs.readFileSync(path.join(repoRoot,rel),'utf8');
  assert.ok(text.includes(refTarget),`${rel} must import ${refTarget}`);
  assert.equal(text.includes('earnings-e1-r5-guidance-native-2258.mjs'),false,`${rel} must not use stale guidance-native-2258 copy`);
 }
 const idText=fs.readFileSync(path.join(repoRoot,'scripts/pc-writer/earnings-r5-reference-identity-2258.mjs'),'utf8');
 assert.ok(idText.includes('"lib/market-score/earnings-e1-r5-guidance-r2.mjs"'));
 assert.equal(idText.includes('earnings-e1-r5-guidance-native-2258.mjs'),false);
});
