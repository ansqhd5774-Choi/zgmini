import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {E1_R5_SCORE_KEYS,E1_R5_WEIGHTS} from '../lib/market-score/earnings-e1-r5.mjs';
import {EARNINGS_REFERENCE_MODE} from '../lib/market-score/earnings-e1-r5-reference-history.mjs';
import {readEarningsReferenceDisplay2258} from '../scripts/pc-writer/earnings-r5-reference-display-2258.mjs';
const asOf='2026-12-11',fingerprint='a'.repeat(64);
function domain(date,value){
 const indicators=E1_R5_SCORE_KEYS.map(id=>({id,status:'READY',score:value,asOfDate:date,
  source:id==='S6'?'BEA NIPA A051RC':id==='S11'?'BLS PRS85006111':'SEC EDGAR Company Facts'}));
 const score=indicators.reduce((sum,row)=>sum+E1_R5_WEIGHTS[row.id]*row.score,0);
 return {id:'earnings',source:'EARNINGS_E1',status:'READY',methodologyVersion:'E1-R5',
  score,missingFactors:[],indicators};
}
function point(date,value){
 return {date,score:value,status:'READY',components:Object.fromEntries(E1_R5_SCORE_KEYS.map(k=>[k,value])),
  comparableCount:16,cfoDate:'2025-09-04',beaPeriod:'2025-06-30',ulcPeriod:'2025-06-30',missing:[]};
}
function fixture(t){
 const base=fs.mkdtempSync(path.join(os.tmpdir(),'earnings-reference-display-'));
 t.after(()=>fs.rmSync(base,{recursive:true,force:true}));
 const current=domain(asOf,70),prior=domain('2026-12-04',55);
 const body={status:'SUCCESS',asOfDate:asOf,domains:[current]};
 const snapshot={date:'2026-12-04',storedAt:Date.parse('2026-12-04T12:00:00Z'),
  body:{status:'SUCCESS',asOfDate:'2026-12-04',domains:[prior]}};
 const input={sourceFingerprint:fingerprint,asOf};
 const reference={version:'E1-R5-OBSERVATION-REFERENCE-R1',mode:EARNINGS_REFERENCE_MODE,
  universeMode:'CURRENT_UNIVERSE',methodologyVersion:'E1-R5',asOf,sourceFingerprint:fingerprint,
  points:[point('2026-12-04',40),point('2025-12-20',35)]};
 const opts={base,body,storedHistory:[snapshot],
  inspect:async()=>({input,candidateSha256:'b'.repeat(64)}),
  readCache:async({directory,input:actual,recheck})=>{
   assert.equal(directory,path.join(base,'earnings-reference-2258'));
   assert.equal(actual.sourceFingerprint,fingerprint);
   assert.equal((await recheck()).sourceFingerprint,fingerprint);
   return {status:'READY',reference,cacheHit:true};
  }};
 return {opts,current,reference,snapshot};
}
test('read-only display merges verified actual E1-R5 scores over NOT PIT references',async t=>{
 const f=fixture(t),r=await readEarningsReferenceDisplay2258(f.opts);
 assert.equal(r.status,'READY');assert.equal(r.productionWrites,0);assert.equal(r.publication,false);
 const points=f.current.earningsReferenceHistory.points;
 assert.equal(points.find(p=>p.date==='2026-12-04').score,55);
 assert.equal(points.find(p=>p.date==='2026-12-04').kind,'VERIFIED_ACTUAL');
 assert.equal(points.find(p=>p.date==='2025-12-20').score,35);
 assert.equal(points.find(p=>p.date==='2025-12-20').kind,EARNINGS_REFERENCE_MODE);
 assert.equal(points.at(-1).date,asOf);assert.equal(points.at(-1).score,70);
 assert.equal(f.current.score,70);
});
test('cache missing or busy returns unavailable and leaves domain unchanged',async t=>{
 const f=fixture(t),before=structuredClone(f.current);
 f.opts.readCache=async()=>({status:'REFERENCE_CACHE_MISSING',reference:null});
 const r=await readEarningsReferenceDisplay2258(f.opts);
 assert.equal(r.status,'REFERENCE_CACHE_MISSING');
 assert.deepEqual(f.current,before);
});
test('candidate date mismatch and unverified current score fail closed',async t=>{
 const f=fixture(t);
 f.opts.inspect=async()=>({input:{...f.opts.inspect.input,asOf:'2026-12-10',sourceFingerprint:fingerprint},candidateSha256:'b'.repeat(64)});
 assert.equal((await readEarningsReferenceDisplay2258(f.opts)).status,'REFERENCE_CURRENT_DATE_MISMATCH');
 const g=fixture(t);g.current.score+=1;
 assert.equal((await readEarningsReferenceDisplay2258(g.opts)).status,'EARNINGS_CURRENT_SCORE_MISMATCH');
});
test('conflicting actual revisions are excluded rather than selected',async t=>{
 const f=fixture(t),different=domain('2026-12-04',45);
 f.opts.storedHistory.push({date:'2026-12-04',storedAt:Date.parse('2026-12-04T15:00:00Z'),
  body:{status:'SUCCESS',asOfDate:'2026-12-04',domains:[different]}});
 const r=await readEarningsReferenceDisplay2258(f.opts);
 assert.equal(r.status,'READY');assert.equal(r.conflictedActualDates,1);
 const row=f.current.earningsReferenceHistory.points.find(p=>p.date==='2026-12-04');
 assert.equal(row.score,40);assert.equal(row.kind,EARNINGS_REFERENCE_MODE);
});
test('reference read exception does not throw into Writer caller',async t=>{
 const f=fixture(t);f.opts.readCache=async()=>{throw Error('fixture')};
 const r=await readEarningsReferenceDisplay2258(f.opts);
 assert.equal(r.status,'REFERENCE_CACHE_READ_UNVERIFIED');
 assert.equal(r.productionWrites,0);
});
test('Writer invokes reference adapter before validation and score persistence without gating it',()=>{
 const writer=fs.readFileSync('scripts/pc-writer/run-local.mjs','utf8');
 const call=writer.indexOf('readEarningsReferenceDisplay2258({base,body,storedHistory})');
 assert.ok(call>0);
 assert.ok(call<writer.indexOf('assertCompleteMarket(body);'));
 assert.ok(call<writer.indexOf('writeScore(body,now)'));
 assert.match(writer,/catch\{\s*report\.earningsReference=\{status:'REFERENCE_DISPLAY_UNAVAILABLE'/);
});
