import test from 'node:test';
import assert from 'node:assert/strict';
import {evaluateCore8TicStressWindows} from '../scripts/pc-writer/fund-flow-core8-tic-backtest.mjs';
const throughDate='2026-12-22';
const rows=Array.from({length:156},(_,i)=>({observationDate:new Date(Date.UTC(2014,i,1)).toISOString().slice(0,10),value:100+i}));
const make=r=>({method:'FUND_FLOW_CORE8_R1',frequency:'monthly',unit:'USD_M',series:Object.fromEntries(['FORLTEQTYPOS99996','FORTREASPOS99990','FORTREASPOS99991'].map(id=>[id,r]))});

test('all four TIC windows verify exact source units, historical dates and phase1 exclusion',()=>{
 const b=make(rows),before=structuredClone(b),r=evaluateCore8TicStressWindows(b,{throughDate});
 assert.equal(r.status,'TIC_COMPONENTS_VERIFIED');
 assert.deepEqual(r.reports.map(w=>w.evaluations),[6,12,6,13]);
 assert.ok(r.reports.every(w=>w.verifiedEvaluations===w.evaluations&&w.sourceAmountsMatch&&w.ticOnlyWeightsValid&&w.phase1TicExcluded));
 assert.equal(r.historyMode,'CURRENT_VINTAGE_NOT_PIT');
 assert.equal(r.scope,'TIC_COMPONENTS_ONLY');assert.equal(r.fullCore8BacktestComplete,false);
 assert.equal(r.publicationAllowed,false);assert.equal(r.releaseDatesVerified,false);
 assert.equal(r.remainingFactors.length,6);assert.deepEqual(b,before);
});
test('recent-only storage cannot be mistaken for a completed 2020/2022/2023 backtest',()=>{
 const r=evaluateCore8TicStressWindows(make(rows.slice(-60)),{throughDate});
 assert.equal(r.status,'PARTIAL');assert.equal(r.reports[0].verifiedEvaluations,0);
 assert.equal(r.reports[0].status,'INPUTS_INSUFFICIENT');
});
test('wrong unit or impossible as-of fails instead of manufacturing observations',()=>{
 assert.throws(()=>evaluateCore8TicStressWindows({...make(rows),unit:'USD_B'},{throughDate}),/CORE8_TIC_BACKTEST_CONTEXT/);
 assert.throws(()=>evaluateCore8TicStressWindows(make(rows),{throughDate:'2026-02-30'}),/CORE8_TIC_BACKTEST_CONTEXT/);
});
