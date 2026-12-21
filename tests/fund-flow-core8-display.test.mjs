import test from 'node:test';
import assert from 'node:assert/strict';
import {buildCore8} from '../lib/market-score/fund-flow-core8-r1.mjs';
import {verifiedEconomicFundFlowCore8 as verify} from '../lib/economic-fund-flow-stored-display-r4.mjs';
const options={asOf:'2026-12-22',mode:'phase1'};
const input={raw_value:0,previous_raw:-1,unit:'USD_B',frequency:'weekly',observation_date:'2026-12-16',samples:Array(52).fill(0)};
test('Core8 valid raw zero and missing rows',()=>{
 const c=buildCore8({C1_NET_LIQ:input},options);
 assert.equal(c.score,50);assert.equal(verify(c),c);
 assert.equal(c.rows.C1_NET_LIQ.previous_raw,-1);
 assert.equal(c.rows.C4_FUND_NET_FLOW.data_status,'MISSING');
});
test('Core8 insufficient samples preserve raw and null score',()=>{
 const c=buildCore8({C1_NET_LIQ:{...input,samples:[]}},options);
 assert.equal(verify(c),c);assert.equal(c.rows.C1_NET_LIQ.score,null);
 assert.equal(c.rows.C1_NET_LIQ.raw_value,0);
});
test('Core8 rejects missing field, invalid status and forbidden weight',()=>{
 const c=buildCore8({C1_NET_LIQ:input},options);
 for(const mutate of [x=>delete x.rows.C1_NET_LIQ.previous_raw,x=>x.rows.C1_NET_LIQ.data_status='MISSING',x=>x.rows.C4_FUND_NET_FLOW.weight_effective=.1,x=>x.score=99]){
  const copy=structuredClone(c);mutate(copy);assert.equal(verify(copy),null);
 }
});
