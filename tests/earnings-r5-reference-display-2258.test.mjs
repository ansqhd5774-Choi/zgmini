import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {E1_R5_SCORE_KEYS,E1_R5_WEIGHTS} from '../lib/market-score/earnings-e1-r5.mjs';
import {EARNINGS_REFERENCE_MODE} from '../lib/market-score/earnings-e1-r5-reference-history.mjs';
import {verifiedEconomicEarningsReferenceChart,earningsGapGuides} from '../lib/economic-earnings-stored-display-r4.mjs';
import {readEarningsReferenceDisplay2258} from '../scripts/pc-writer/earnings-r5-reference-display-2258.mjs';
import {referenceInspection2258,referenceDates2258} from '../scripts/pc-writer/earnings-r5-reference-refresh-2258.mjs';
import {resolveEarningsReferenceCache} from '../scripts/pc-writer/earnings-r5-reference-cache-store.mjs';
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

test('real cache store and Writer share the canonical identity returned by production inspection',async t=>{
 const f=fixture(t);
 const raw={productionFingerprint:'1'.repeat(64),r3LedgerSha256:'2'.repeat(64),documentCorpusSha256:'3'.repeat(64),
  calculatorSha256:'4'.repeat(64),asOf,dates:f.reference.points.map(p=>p.date)};
 assert.equal(raw.sourceFingerprint,undefined);
 const inspected=referenceInspection2258(raw,'b'.repeat(64));
 assert.match(inspected.input.sourceFingerprint,/^[a-f0-9]{64}$/);
 assert.equal(raw.sourceFingerprint,undefined);
 const reference={...f.reference,sourceFingerprint:inspected.input.sourceFingerprint,
  points:[...f.reference.points].sort((a,b)=>a.date.localeCompare(b.date))};
 const saved=await resolveEarningsReferenceCache({directory:path.join(f.opts.base,'earnings-reference-2258'),
  input:inspected.input,recheck:async()=>inspected.input,calculate:async()=>({status:'RESEARCH_CURRENT_PARITY_PASS',asOf,parity:{score:true,components:true,raw:true,historyCounts:true},reference:reference.points})});
 assert.equal(saved.status,'READY');
 const {readCache:unused,...options}=f.opts;
 void unused;
 const result=await readEarningsReferenceDisplay2258({...options,inspect:async()=>referenceInspection2258(raw,'b'.repeat(64))});
 assert.equal(result.status,'READY');assert.equal(result.cacheHit,true);
 assert.equal(f.current.earningsReferenceHistory.sourceFingerprint,inspected.input.sourceFingerprint);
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
 f.opts.inspect=async()=>({input:{sourceFingerprint:fingerprint,asOf:'2026-12-10'},candidateSha256:'b'.repeat(64)});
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

async function seedYesterdayCache(base,{yesterday='2026-12-15',today='2026-12-16'}={}){
 const dates=referenceDates2258(yesterday);
 const raw={productionFingerprint:'1'.repeat(64),r3LedgerSha256:'2'.repeat(64),
  documentCorpusSha256:'3'.repeat(64),calculatorSha256:'4'.repeat(64),asOf:yesterday,dates};
 const inspected=referenceInspection2258(raw,'b'.repeat(64));
 const points=dates.map((d,i)=>point(d,30+(i%30)));
 const saved=await resolveEarningsReferenceCache({
  directory:path.join(base,'earnings-reference-2258'),input:inspected.input,
  recheck:async()=>inspected.input,
  calculate:async()=>({status:'RESEARCH_CURRENT_PARITY_PASS',asOf:yesterday,
   parity:{score:true,components:true,raw:true,historyCounts:true},reference:points}),
 });
 assert.equal(saved.status,'READY');
 const todayDates=referenceDates2258(today);
 const todayRaw={...raw,asOf:today,dates:todayDates};
 const todayInspected=referenceInspection2258(todayRaw,'c'.repeat(64));
 return {yesterday,today,inspected,todayInspected};
}
test('rollover uses verified prior cache with stored actual gap day without interrupting 1Y chart',async t=>{
 const f=fixture(t);
 const {yesterday,today,todayInspected}=await seedYesterdayCache(f.opts.base);
 const current=domain(today,74),gapActual=domain(yesterday,73);
 const body={status:'SUCCESS',asOfDate:today,domains:[current]};
 const storedHistory=[{date:yesterday,storedAt:Date.parse(yesterday+'T15:00:00Z'),
  body:{status:'SUCCESS',asOfDate:yesterday,domains:[gapActual]}}];
 const r=await readEarningsReferenceDisplay2258({base:f.opts.base,body,storedHistory,inspect:async()=>todayInspected});
 assert.equal(r.status,'READY_CARRYOVER');
 assert.equal(r.carryoverFromAsOf,yesterday);
 assert.equal(r.points,366);
 assert.equal(current.earningsReferenceHistory.asOf,today);
 const pts=current.earningsReferenceHistory.points;
 assert.equal(pts.find(p=>p.date===yesterday).kind,'VERIFIED_ACTUAL');
 assert.equal(pts.find(p=>p.date===yesterday).score,73);
 assert.equal(pts.find(p=>p.date===today).kind,'VERIFIED_ACTUAL');
 assert.equal(pts.find(p=>p.date===today).score,74);
 assert.equal(verifiedEconomicEarningsReferenceChart(current,today,current.score).length,366);
});
test('busy refresh lock during rollover still serves verified carryover cache',async t=>{
 const f=fixture(t);
 const {yesterday,today,todayInspected}=await seedYesterdayCache(f.opts.base);
 const lockDir=path.join(f.opts.base,'earnings-reference-2258','earnings-reference-cache-r1.json.lock');
 fs.mkdirSync(lockDir,{recursive:true});
 const current=domain(today,74),gapActual=domain(yesterday,73);
 const body={status:'SUCCESS',asOfDate:today,domains:[current]};
 const storedHistory=[{date:yesterday,storedAt:Date.parse(yesterday+'T15:00:00Z'),
  body:{status:'SUCCESS',asOfDate:yesterday,domains:[gapActual]}}];
 const r=await readEarningsReferenceDisplay2258({base:f.opts.base,body,storedHistory,inspect:async()=>todayInspected});
 assert.equal(r.status,'READY_CARRYOVER');
 assert.equal(fs.existsSync(lockDir),true);
});
test('carryover rejects tampered or expired cache and keeps an unobserved day null',async t=>{
 const f1=fixture(t);
 const s1=await seedYesterdayCache(f1.opts.base);
 const cacheFile=path.join(f1.opts.base,'earnings-reference-2258','earnings-reference-cache-r1.json');
 const tampered=JSON.parse(fs.readFileSync(cacheFile,'utf8'));
 tampered.reference.points[0].score=99;
 fs.writeFileSync(cacheFile,JSON.stringify(tampered));
 const c1=domain(s1.today,74);
 const r1=await readEarningsReferenceDisplay2258({base:f1.opts.base,body:{status:'SUCCESS',asOfDate:s1.today,domains:[c1]},
  storedHistory:[{date:s1.yesterday,storedAt:Date.parse(s1.yesterday+'T15:00:00Z'),body:{status:'SUCCESS',asOfDate:s1.yesterday,domains:[domain(s1.yesterday,73)]}}],
  inspect:async()=>s1.todayInspected});
 assert.notEqual(r1.status,'READY_CARRYOVER');assert.equal(c1.earningsReferenceHistory,undefined);

 const f2=fixture(t);
 const s2=await seedYesterdayCache(f2.opts.base,{yesterday:'2026-11-30',today:'2026-12-16'});
 const c2=domain(s2.today,74);
 const r2=await readEarningsReferenceDisplay2258({base:f2.opts.base,body:{status:'SUCCESS',asOfDate:s2.today,domains:[c2]},
  storedHistory:[{date:s2.yesterday,storedAt:Date.parse(s2.yesterday+'T15:00:00Z'),body:{status:'SUCCESS',asOfDate:s2.yesterday,domains:[domain(s2.yesterday,73)]}}],
  inspect:async()=>s2.todayInspected});
 assert.notEqual(r2.status,'READY_CARRYOVER');assert.equal(c2.earningsReferenceHistory,undefined);

 const f3=fixture(t);
 const s3=await seedYesterdayCache(f3.opts.base);
 const c3=domain(s3.today,74);
 const r3=await readEarningsReferenceDisplay2258({base:f3.opts.base,body:{status:'SUCCESS',asOfDate:s3.today,domains:[c3]},
  storedHistory:[],inspect:async()=>s3.todayInspected});
 assert.equal(r3.status,'READY_CARRYOVER');
 assert.equal(c3.earningsReferenceHistory.points.find(p=>p.date===s3.yesterday).score,null);
});


test('four-day Christmas/weekend rollover retains daily reference with null holiday slots',async t=>{
 const f=fixture(t);
 const {yesterday,today,todayInspected}=await seedYesterdayCache(f.opts.base,{yesterday:'2026-12-24',today:'2026-12-28'});
 const current=domain(today,74),before=structuredClone(current);
 const r=await readEarningsReferenceDisplay2258({base:f.opts.base,
  body:{status:'SUCCESS',asOfDate:today,domains:[current]},
  storedHistory:[{date:yesterday,storedAt:Date.parse(yesterday+'T15:00:00Z'),body:{status:'SUCCESS',asOfDate:yesterday,domains:[domain(yesterday,73)]}}],
  inspect:async()=>todayInspected});
 assert.equal(r.status,'READY_CARRYOVER');
 assert.equal(r.productionWrites,0);
 const points=current.earningsReferenceHistory.points;
 for(const date of ['2026-12-25','2026-12-26','2026-12-27']){
  assert.deepEqual(points.find(p=>p.date===date),{date,score:null,kind:EARNINGS_REFERENCE_MODE});
 }
 assert.deepEqual(points.at(-1),{date:today,score:74,kind:'VERIFIED_ACTUAL'});
 const chart=verifiedEconomicEarningsReferenceChart(current,today,current.score);
 assert.equal(chart.length,366);
 assert.ok(earningsGapGuides(chart).some(g=>g.from.date===yesterday&&g.to.date===today));
 assert.equal(current.score,before.score);
 assert.deepEqual(current.indicators,before.indicators);
});
