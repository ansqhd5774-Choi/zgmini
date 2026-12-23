import test from 'node:test';
import assert from 'node:assert/strict';
import {evaluateCore8Stress,STRESS_WINDOWS} from '../scripts/pc-writer/fund-flow-core8-backtest.mjs';
test('four stress windows retain missing data and prohibit publication',async()=>{
 const store={readInput:async()=>null,writeInput:async()=>{throw Error('WRITE_FORBIDDEN');}};
 const r=await evaluateCore8Stress(store);
 assert.equal(r.publicationAllowed,false);
 assert.equal(r.fullCore8BacktestComplete,false);
 assert.equal(r.releaseDatesVerified,false);
 assert.equal(r.vintage,'CURRENT_VINTAGE_NOT_PIT');
 assert.deepEqual(r.windows.map(w=>w.id),STRESS_WINDOWS.map(w=>w[0]));
 for(const w of r.windows){
  assert.ok(w.evaluations.length>0);
  for(const e of w.evaluations){
   assert.ok(e.asOf>=w.start&&e.asOf<=w.end);
   assert.equal(new Date(e.asOf).getUTCDay(),3);
   assert.equal(e.score,null);
   for(const row of Object.values(e.rows)){
    assert.equal(row.data_status,'MISSING');
    assert.equal(row.weight_effective,0);
    assert.equal(row.raw_value,null);
   }
  }
 }
});
