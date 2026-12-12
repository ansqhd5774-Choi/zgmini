import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {E1_R5_SCORE_KEYS,E1_R5_WEIGHTS} from '../lib/market-score/earnings-e1-r5.mjs';
import {EARNINGS_REFERENCE_MODE} from '../lib/market-score/earnings-e1-r5-reference-history.mjs';
import {inspectEarningsReferenceRuntimeEvidence2258} from '../scripts/pc-writer/earnings-r5-reference-display-2258.mjs';

const currentDate='2026-12-11',fingerprint='a'.repeat(64);
const day=value=>new Date(typeof value==='number'?value:Date.parse(value+'T00:00:00Z')).toISOString().slice(0,10);
const shift=(date,days)=>day(Date.parse(date+'T00:00:00Z')+days*86400000);
function makeDomain(){
 const indicators=E1_R5_SCORE_KEYS.map(id=>({id,status:'READY',score:70,asOfDate:currentDate,
  source:id==='S6'?'BEA NIPA A051RC':id==='S11'?'BLS PRS85006111':'SEC EDGAR Company Facts'}));
 const score=indicators.reduce((sum,row)=>sum+E1_R5_WEIGHTS[row.id]*row.score,0);
 const points=Array.from({length:365},(_,i)=>{
  const date=shift(currentDate,i-365);
  return date==='2026-12-04'?{date,score:55,kind:'VERIFIED_ACTUAL'}:
   {date,score:40,kind:EARNINGS_REFERENCE_MODE};
 });
 points.push({date:currentDate,score,kind:'VERIFIED_ACTUAL'});
 return {id:'earnings',source:'EARNINGS_E1',status:'READY',methodologyVersion:'E1-R5',
  score,missingFactors:[],indicators,
  earningsReferenceHistory:{
   mode:EARNINGS_REFERENCE_MODE,universeMode:'CURRENT_UNIVERSE',methodologyVersion:'E1-R5',
   asOf:currentDate,sourceFingerprint:fingerprint,
   actualHistoryMode:'VERIFIED_STORED_E1_R5_SNAPSHOTS',points,
  }};
}
function fixture(t){
 const base=fs.mkdtempSync(path.join(os.tmpdir(),'earnings-reference-runtime-'));
 t.after(()=>fs.rmSync(base,{recursive:true,force:true}));
 const domain=makeDomain(),history=domain.earningsReferenceHistory.points;
 const writer={
  status:'VERIFIED',mode:'PUBLISH',at:'2026-12-11T13:00:00.000Z',source:'b'.repeat(40),
  earningsReference:{status:'READY',mode:EARNINGS_REFERENCE_MODE,cacheHit:true,
   points:history.length,actualPoints:2,referencePoints:364,conflictedActualDates:0,
   productionWrites:0,publication:false},
 };
 const body={status:'SUCCESS',asOfDate:currentDate,domains:[domain]};
 fs.writeFileSync(path.join(base,'local-writer-last-run.json'),JSON.stringify(writer));
 fs.writeFileSync(path.join(base,'local-market-result.json'),JSON.stringify(body));
 const reference={points:Array.from({length:365},(_,i)=>({date:shift(currentDate,i-365)}))};
 const opts={
  base,
  inspect:async()=>({input:{asOf:currentDate,sourceFingerprint:fingerprint},candidateSha256:'c'.repeat(64)}),
  readCache:async({directory,input,recheck})=>{
   assert.equal(directory,path.join(base,'earnings-reference-2258'));
   assert.equal(input.sourceFingerprint,fingerprint);
   assert.equal((await recheck()).sourceFingerprint,fingerprint);
   return {status:'READY',cacheHit:true,reference};
  },
 };
 return {opts,writer,body,reference};
}

test('actual Writer output and cache produce verified E1-R5 NOT PIT reference display evidence',async t=>{
 const f=fixture(t),r=await inspectEarningsReferenceRuntimeEvidence2258(f.opts);
 assert.equal(r.status,'PASS');
 assert.equal(r.code,'EARNINGS_R5_REFERENCE_WRITER_DISPLAY_VERIFIED');
 assert.equal(r.writerSource,'b'.repeat(40));
 assert.equal(r.currentDate,currentDate);
 assert.equal(r.scoreVerified,true);
 assert.equal(r.cacheHit,true);
 assert.equal(r.cacheReferencePoints,365);
 assert.equal(r.displayPoints,366);
 assert.equal(r.actualPoints,2);
 assert.equal(r.referencePoints,364);
 assert.equal(r.chartVerifiedPoints,366);
 assert.ok(Object.values(r.gates).every(Boolean));
 assert.equal(r.productionWrites,0);
 assert.equal(r.providerCalls,0);
 assert.equal(r.d1Writes,0);
 assert.equal(r.publicApiVerified,false);
});

test('cache missing returns PARTIAL without changing any saved bytes',async t=>{
 const f=fixture(t),before=fs.readFileSync(path.join(f.opts.base,'local-market-result.json'));
 f.opts.readCache=async()=>({status:'REFERENCE_CACHE_MISSING',reference:null,cacheHit:false});
 const r=await inspectEarningsReferenceRuntimeEvidence2258(f.opts);
 assert.equal(r.status,'PARTIAL');
 assert.equal(r.code,'REFERENCE_CACHE_MISSING');
 assert.deepEqual(fs.readFileSync(path.join(f.opts.base,'local-market-result.json')),before);
 assert.equal(r.productionWrites,0);
});

test('Writer counts inconsistent with stored display are not accepted',async t=>{
 const f=fixture(t);
 f.writer.earningsReference.referencePoints=363;
 fs.writeFileSync(path.join(f.opts.base,'local-writer-last-run.json'),JSON.stringify(f.writer));
 const r=await inspectEarningsReferenceRuntimeEvidence2258(f.opts);
 assert.equal(r.status,'PARTIAL');
 assert.equal(r.gates.writerCountsMatch,false);
});

test('future, wrong-mode or invalid final current point fails display verification',async t=>{
 const f=fixture(t);
 f.body.domains[0].earningsReferenceHistory.points.at(-1).kind=EARNINGS_REFERENCE_MODE;
 fs.writeFileSync(path.join(f.opts.base,'local-market-result.json'),JSON.stringify(f.body));
 const r=await inspectEarningsReferenceRuntimeEvidence2258(f.opts);
 assert.equal(r.status,'PARTIAL');
 assert.equal(r.gates.displayLastPoint,false);
});

test('unsafe report path and unavailable local result fail closed',async t=>{
 const f=fixture(t);
 fs.unlinkSync(path.join(f.opts.base,'local-market-result.json'));
 const r=await inspectEarningsReferenceRuntimeEvidence2258(f.opts);
 assert.equal(r.status,'STATE_UNKNOWN');
 assert.equal(r.code,'EARNINGS_LOCAL_RESULT_OR_WRITER_REPORT_UNAVAILABLE');
});
