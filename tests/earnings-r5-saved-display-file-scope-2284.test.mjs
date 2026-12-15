import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {E1_R5_SCORE_KEYS,E1_R5_WEIGHTS} from '../lib/market-score/earnings-e1-r5.mjs';
import {EARNINGS_REFERENCE_MODE} from '../lib/market-score/earnings-e1-r5-reference-history.mjs';
import {inspectEarningsSavedWriterDisplay2258} from '../scripts/pc-writer/earnings-r5-saved-display-readonly-2258.mjs';

test('file-only permission can inspect the two granted saved outputs without parent or file realpath',t=>{
 const base=fs.mkdtempSync(path.join(os.tmpdir(),'earnings-file-scope-2284-'));
 t.after(()=>fs.rmSync(base,{recursive:true,force:true}));
 const date='2026-12-11';
 const indicators=E1_R5_SCORE_KEYS.map(id=>({id,status:'READY',score:70,asOfDate:date,
  source:id==='S6'?'BEA NIPA A051RC':id==='S11'?'BLS PRS85006111':'SEC EDGAR Company Facts'}));
 const score=indicators.reduce((sum,row)=>sum+E1_R5_WEIGHTS[row.id]*row.score,0);
 const points=Array.from({length:365},(_,i)=>({
  date:new Date(Date.parse(date+'T00:00:00Z')+(i-365)*86400000).toISOString().slice(0,10),
  score:40,kind:EARNINGS_REFERENCE_MODE
 }));
 points.push({date,score,kind:'VERIFIED_ACTUAL'});
 const domain={id:'earnings',source:'EARNINGS_E1',status:'READY',methodologyVersion:'E1-R5',
  score,missingFactors:[],indicators,earningsReferenceHistory:{
   mode:EARNINGS_REFERENCE_MODE,universeMode:'CURRENT_UNIVERSE',methodologyVersion:'E1-R5',
   asOf:date,sourceFingerprint:'a'.repeat(64),actualHistoryMode:'VERIFIED_STORED_E1_R5_SNAPSHOTS',points
  }};
 const writer={status:'VERIFIED',mode:'PUBLISH',at:'2026-12-11T13:00:00.000Z',
  source:'b'.repeat(40),earningsReference:{status:'READY',mode:EARNINGS_REFERENCE_MODE,
   cacheHit:true,points:points.length,actualPoints:1,referencePoints:points.length-1,
   productionWrites:0,publication:false}};
 fs.writeFileSync(path.join(base,'local-writer-last-run.json'),JSON.stringify(writer));
 fs.writeFileSync(path.join(base,'local-market-result.json'),JSON.stringify({
  status:'SUCCESS',asOfDate:date,domains:[domain]
 }));
 const fileSystem={
  lstatSync:fs.lstatSync.bind(fs),
  readFileSync:fs.readFileSync.bind(fs),
  realpathSync:{native(){throw Error('REALPATH_OUTSIDE_FILE_ONLY_GRANT');}}
 };
 const result=inspectEarningsSavedWriterDisplay2258({base,fileSystem});
 assert.equal(result.status,'OBSERVED');
 assert.equal(result.currentScoreVerified,true);
 assert.equal(result.displayVerified,true);
 assert.equal(result.cacheRead,'NOT_ATTEMPTED');
 assert.equal(result.providerCalls,0);
 assert.equal(result.productionWrites,0);
 assert.equal(result.d1Writes,0);
});
