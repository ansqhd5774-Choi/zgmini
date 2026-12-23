import test from 'node:test';
import assert from 'node:assert/strict';
import {buildCore8,netLiquidityChanges} from '../lib/market-score/fund-flow-core8-r1.mjs';
test('SEC composite is not replaced by raw percentile',()=>{
 const id='C4_FUND_NET_FLOW';
 const row={raw_value:10,derived_score:73,frequency:'monthly',observation_date:'2026-11-01',samples:Array(60).fill(10)};
 const options={asOf:'2026-12-22T04:47:21Z',mode:'core'};
 const result=buildCore8({[id]:row},options);
 assert.equal(result.rows[id].score,73);
 assert.equal(result.rows[id].as_of,'2026-12-22T04:47:21.000Z');
 assert.equal(buildCore8({[id]:{...row,derived_score:null}},options).rows[id].score,null);
});
test('net liquidity change uses exact four-week baseline',()=>{
 const points=(a,b)=>[{observationDate:'2026-11-18',value:a},{observationDate:'2026-12-16',value:b}];
 const series={WALCL:points(7000000,7100000),WTREGEN:points(500000,510000),RRPONTSYD:points(100,110)};
 const options={asOf:'2026-12-22'};
 assert.equal(netLiquidityChanges(series,options).at(-1).change,80);
 assert.equal(netLiquidityChanges(series,{...options,weeks:13}).at(-1).change,null);
});
