import test from 'node:test';
import assert from 'node:assert/strict';
import {backfillStoredR10Archive as run} from '../scripts/pc-writer/asset-r10-archive-backfill.mjs';
test('R10 uses only remaining shared budget after existing ETF work',async()=>{
 let call;
 const store={paidDates:()=>['2023-11-27'],collectPaidDaily:async(b,o)=>{call=o;return {status:'RUNNING',downloaded:1};}};
 const r=await run('fixture',{budget:5,prior:{status:'PARTIAL',downloaded:3},store});
 assert.equal(call.start,'2023-11-28');assert.equal(call.end,'2023-11-29');assert.equal(call.maxFiles,2);
 assert.deepEqual(call.assetTypes,['stock_daily']);assert.equal(r.missingBefore,715);
});
test('exhausted or uncertain prior effects do not start another collection',async()=>{
 const store={paidDates:()=>{throw Error('unexpected read');}};
 for(const prior of [{status:'PARTIAL',downloaded:5},{status:'FAILED_PREVIOUS_INPUTS_PRESERVED',downloaded:null},{status:'RUNNING_OTHER_CONSUMER',downloaded:0}]){
  assert.equal((await run('fixture',{budget:5,prior,store})).downloaded,0);
 }
});
