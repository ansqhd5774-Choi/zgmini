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

import {storedMarketResponse as original} from '../worker/market-operational-store.mjs';
import {storedMarketResponse as candidate} from '../worker/candidate-market-operational-store.mjs';
test('Core8 survives public JSON and NDJSON readers without changing official R54 score',async()=>{
 const now=Date.parse('2026-12-22T00:00:00Z');
 const core8=buildCore8({C1_NET_LIQ:input,C2_RETAIL_MMF:{...input,samples:[]}},options);
 const body={overall:{score:71},domains:[{id:'fundFlows',methodologyVersion:'FUND_FLOW_R54_1',score:63}],fundFlowCore8:core8};
 const persisted=JSON.stringify(body);
 for(const reader of [original,candidate]){
  for(const accept of ['application/json','application/x-ndjson']){
   const response=await reader(new Request('https://candidate/api/market-score',{headers:{accept}}),{now,store:{readScore:async()=>({body:JSON.parse(persisted),storedAt:now})}});
   assert.equal(response.status,200);
   const decoded=JSON.parse(await response.text());
   const actual=accept==='application/x-ndjson'?decoded.body:decoded;
   if(accept==='application/x-ndjson')assert.equal(decoded.type,'complete');
   assert.deepEqual(actual.fundFlowCore8,core8);
   assert.equal(verify(actual.fundFlowCore8),actual.fundFlowCore8);
   assert.equal(Object.keys(actual.fundFlowCore8.rows).length,8);
   for(const row of Object.values(actual.fundFlowCore8.rows))assert.equal(Object.keys(row).length,12);
   assert.deepEqual(actual.overall,body.overall);
   assert.deepEqual(actual.domains,body.domains);
  }
 }
});
