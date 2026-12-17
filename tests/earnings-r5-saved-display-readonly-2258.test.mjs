import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {E1_R5_SCORE_KEYS,E1_R5_WEIGHTS} from '../lib/market-score/earnings-e1-r5.mjs';
import {EARNINGS_REFERENCE_MODE} from '../lib/market-score/earnings-e1-r5-reference-history.mjs';
import {inspectEarningsSavedWriterDisplay2258} from '../scripts/pc-writer/earnings-r5-saved-display-readonly-2258.mjs';

const currentDate='2026-12-11';
const fingerprint='a'.repeat(64);
const day=value=>new Date(typeof value==='number'?value:Date.parse(value+'T00:00:00Z')).toISOString().slice(0,10);
const shift=(date,days)=>day(Date.parse(date+'T00:00:00Z')+days*86400000);

function fixture(t){
 const base=fs.mkdtempSync(path.join(os.tmpdir(),'earnings-saved-display-2258-'));
 t.after(()=>fs.rmSync(base,{recursive:true,force:true}));
 const indicators=E1_R5_SCORE_KEYS.map(id=>({
  id,status:'READY',score:70,asOfDate:currentDate,
  source:id==='S6'?'BEA NIPA A051RC':id==='S11'?'BLS PRS85006111':'SEC EDGAR Company Facts',
 }));
 const score=indicators.reduce((sum,row)=>sum+E1_R5_WEIGHTS[row.id]*row.score,0);
 const points=Array.from({length:365},(_,i)=>{
  const date=shift(currentDate,i-365);
  return date===shift(currentDate,-7)
   ?{date,score:55,kind:'VERIFIED_ACTUAL'}
   :{date,score:40,kind:EARNINGS_REFERENCE_MODE};
 });
 points.push({date:currentDate,score,kind:'VERIFIED_ACTUAL'});
 const domain={
  id:'earnings',source:'EARNINGS_E1',status:'READY',methodologyVersion:'E1-R5',
  score,missingFactors:[],indicators,
  earningsReferenceHistory:{
   mode:EARNINGS_REFERENCE_MODE,universeMode:'CURRENT_UNIVERSE',
   methodologyVersion:'E1-R5',asOf:currentDate,sourceFingerprint:fingerprint,
   actualHistoryMode:'VERIFIED_STORED_E1_R5_SNAPSHOTS',points,
  },
 };
 const writer={
  status:'VERIFIED',mode:'PUBLISH',at:'2026-12-11T13:00:00.000Z',
  source:'b'.repeat(40),
  earningsReference:{
   status:'READY',mode:EARNINGS_REFERENCE_MODE,cacheHit:true,
   points:points.length,actualPoints:2,referencePoints:points.length-2,
   productionWrites:0,publication:false,
  },
 };
 const body={status:'SUCCESS',asOfDate:currentDate,domains:[domain]};
 fs.writeFileSync(path.join(base,'local-writer-last-run.json'),JSON.stringify(writer));
 fs.writeFileSync(path.join(base,'local-market-result.json'),JSON.stringify(body));
 return {base,writer,body,points};
}

test('saved Writer report and E1-R5 display are verified without reading cache',t=>{
 const f=fixture(t);
 const beforeWriter=fs.readFileSync(path.join(f.base,'local-writer-last-run.json'));
 const beforeMarket=fs.readFileSync(path.join(f.base,'local-market-result.json'));
 const r=inspectEarningsSavedWriterDisplay2258({base:f.base});
 assert.equal(r.status,'OBSERVED');
 assert.equal(r.code,'EARNINGS_SAVED_WRITER_DISPLAY_OBSERVED');
 assert.equal(r.writerSource,'b'.repeat(40));
 assert.equal(r.writerStatus,'VERIFIED');
 assert.equal(r.writerMode,'PUBLISH');
 assert.equal(r.writerReferenceStatus,'READY');
 assert.equal(r.writerReferenceMode,EARNINGS_REFERENCE_MODE);
 assert.equal(r.writerReportedCacheHit,true);
 assert.equal(r.currentDate,currentDate);
 assert.equal(r.currentScoreVerified,true);
 assert.equal(r.displayVerified,true);
 assert.equal(r.displayMode,EARNINGS_REFERENCE_MODE);
 assert.equal(r.displayPoints,366);
 assert.equal(r.actualPoints,2);
 assert.equal(r.referencePoints,364);
 assert.equal(r.lastPointDate,currentDate);
 assert.equal(r.lastPointKind,'VERIFIED_ACTUAL');
 assert.equal(r.verifiedChartPoints,366);
 assert.ok(Object.values(r.gates).every(Boolean));
 assert.equal(r.cacheRead,'NOT_ATTEMPTED');
 assert.equal(r.cacheValid,null);
 assert.equal(r.cacheHitIndependentlyVerified,null);
 assert.equal(r.providerCalls,0);
 assert.equal(r.productionWrites,0);
 assert.equal(r.d1Writes,0);
 assert.equal(r.publicApiVerified,false);
 assert.deepEqual(fs.readFileSync(path.join(f.base,'local-writer-last-run.json')),beforeWriter);
 assert.deepEqual(fs.readFileSync(path.join(f.base,'local-market-result.json')),beforeMarket);
});

test('invalid current score does not get reported as observed',t=>{
 const f=fixture(t);
 f.body.domains[0].score+=1;
 fs.writeFileSync(path.join(f.base,'local-market-result.json'),JSON.stringify(f.body));
 const r=inspectEarningsSavedWriterDisplay2258({base:f.base});
 assert.equal(r.status,'STATE_UNKNOWN');
 assert.equal(r.code,'EARNINGS_SAVED_CURRENT_SCORE_UNVERIFIED');
 assert.equal(r.cacheRead,'NOT_ATTEMPTED');
});

test('missing reference display reports current score but not a verified chart',t=>{
 const f=fixture(t);
 delete f.body.domains[0].earningsReferenceHistory;
 fs.writeFileSync(path.join(f.base,'local-market-result.json'),JSON.stringify(f.body));
 const r=inspectEarningsSavedWriterDisplay2258({base:f.base});
 assert.equal(r.status,'OBSERVED');
 assert.equal(r.currentScoreVerified,true);
 assert.equal(r.displayVerified,false);
 assert.equal(r.displayPoints,0);
 assert.equal(r.verifiedChartPoints,0);
 assert.equal(r.gates.displayProvenance,false);
 assert.equal(r.cacheRead,'NOT_ATTEMPTED');
});

test('wrong lineage or missing current endpoint fails display gates',t=>{
 const f=fixture(t);
 f.body.domains[0].earningsReferenceHistory.actualHistoryMode='RECONSTRUCTED_ONLY';
 f.body.domains[0].earningsReferenceHistory.points.pop();
 fs.writeFileSync(path.join(f.base,'local-market-result.json'),JSON.stringify(f.body));
 const r=inspectEarningsSavedWriterDisplay2258({base:f.base});
 assert.equal(r.status,'OBSERVED');
 assert.equal(r.displayVerified,false);
 assert.equal(r.gates.displayProvenance,false);
 assert.equal(r.gates.displayLastPoint,false);
 assert.equal(r.verifiedChartPoints,0);
});

test('missing saved outputs fail closed and return no raw values',t=>{
 const f=fixture(t);
 fs.unlinkSync(path.join(f.base,'local-market-result.json'));
 const r=inspectEarningsSavedWriterDisplay2258({base:f.base});
 assert.equal(r.status,'STATE_UNKNOWN');
 assert.equal(r.code,'EARNINGS_SAVED_WRITER_OR_MARKET_RESULT_UNAVAILABLE');
 assert.equal(r.providerCalls,0);
 assert.equal(r.productionWrites,0);
 assert.equal(Object.hasOwn(r,'score'),false);
 assert.equal(Object.hasOwn(r,'raw'),false);
});

test('saved Writer output can be inspected using only the two exact authorized file paths',t=>{
 const f=fixture(t);
 const pc=path.join(f.base,'pc-writer');
 fs.mkdirSync(pc);
 const writerFile=path.join(pc,'local-writer-last-run.json');
 const marketFile=path.join(pc,'local-market-result.json');
 fs.copyFileSync(path.join(f.base,'local-writer-last-run.json'),writerFile);
 fs.copyFileSync(path.join(f.base,'local-market-result.json'),marketFile);
 const r=inspectEarningsSavedWriterDisplay2258({writerFile,marketFile});
 assert.equal(r.status,'OBSERVED');
 assert.equal(r.currentScoreVerified,true);
 assert.equal(r.displayVerified,true);
 assert.equal(r.cacheRead,'NOT_ATTEMPTED');
 assert.equal(r.productionWrites,0);
});


test('exact-file grant reads only the two authorized paths without realpath traversal',t=>{
 const f=fixture(t);
 const pc=path.join(f.base,'pc-writer');
 fs.mkdirSync(pc);
 const writerFile=path.join(pc,'local-writer-last-run.json');
 const marketFile=path.join(pc,'local-market-result.json');
 fs.copyFileSync(path.join(f.base,'local-writer-last-run.json'),writerFile);
 fs.copyFileSync(path.join(f.base,'local-market-result.json'),marketFile);
 const reads=[];
 const fileSystem={
  lstatSync:file=>fs.lstatSync(file),
  readFileSync:file=>{reads.push(file);return fs.readFileSync(file);},
  realpathSync:{native:()=>{throw Error('REALPATH_OUTSIDE_EXACT_FILE_GRANT');}},
 };
 const result=inspectEarningsSavedWriterDisplay2258({writerFile,marketFile,fileSystem});
 assert.equal(result.status,'OBSERVED');
 assert.equal(result.currentScoreVerified,true);
 assert.equal(result.displayVerified,true);
 assert.deepEqual(reads,[writerFile,marketFile]);
 assert.equal(result.cacheRead,'NOT_ATTEMPTED');
 assert.equal(result.productionWrites,0);
 assert.equal(result.d1Writes,0);
});
