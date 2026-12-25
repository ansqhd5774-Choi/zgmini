import test from 'node:test';
import assert from 'node:assert/strict';
import {spliceOfrTenors,restoreSecRatioMetadata,SEC_CORE8_APPROVED_WEIGHTS} from '../scripts/pc-writer/fund-flow-core8-funding-storage.mjs';
import {assertCore8Url,collectCore8Funding,OFR_SPLIT_IDS} from '../scripts/pc-writer/fund-flow-core8-provider.mjs';
test('OFR splice retains old dates and joins only matching replacement observations',()=>{
 const row=(observationDate,value)=>({observationDate,value});
 assert.deepEqual(spliceOfrTenors([row('2025-08-13',10)],[row('2025-08-15',4),row('2025-08-18',7)],[row('2025-08-15',6)]),[row('2025-08-13',10),row('2025-08-15',10)]);
 assert.throws(()=>spliceOfrTenors([], [row('2025-08-15',4)],[]),/CORE8_OFR_SPLIT_MISSING/);
 for(const id of ['REPO-DVP_OV_B27-P','REPO-DVP_OV_B830-P'])assert.doesNotThrow(()=>assertCore8Url('https://data.financialresearch.gov/v1/series/timeseries?mnemonic='+id));
});
test('SEC restore is scoped to verified workbook and complete rows',()=>{
 const summary={status:'READY_CURRENT_VINTAGE_RAW',sourceUrl:'https://www.sec.gov/files/im-investment-registered-fund-statistics-xlsx-202606.xlsx',unit:null,sourceReleaseDate:null};
 const rows=Array.from({length:87},(_,i)=>({observationDate:new Date(Date.UTC(2019,3+i,1)).toISOString().slice(0,10),allNetRatio:1,indexNetRatio:2,nonIndexNetRatio:-1,allOutflowRatio:-3,value:1}));
 assert.equal(restoreSecRatioMetadata(summary,rows).unit,'PERCENT_OF_LAGGED_NET_ASSETS');
 assert.equal(restoreSecRatioMetadata(summary,rows).sourceReleaseDate,null);
 assert.equal(summary.unit,null);
 assert.equal(restoreSecRatioMetadata(summary,rows.slice(1)).unit,null);
 assert.equal(restoreSecRatioMetadata({...summary,sourceUrl:'https://example.com/'},rows).unit,null);
 assert.equal(restoreSecRatioMetadata(summary,[...rows.slice(1),rows[1]]).unit,null);
});

import {scoreSecCore8} from '../lib/market-score/fund-flow-core8-sec-score.mjs';
test('owner-approved SEC blends average both component percentiles without implicit defaults',()=>{
 const rows=Array.from({length:60},(_,i)=>({observationDate:new Date(Date.UTC(2021,0+i,1)).toISOString().slice(0,10),allNetRatio:i/100,indexNetRatio:i/50,nonIndexNetRatio:-i/100,allOutflowRatio:-1-i/100,value:i/100}));
 const options={asOf:'2025-12-31',sourceUrl:'fixture'};
 const approved=scoreSecCore8(rows,{...options,weights:SEC_CORE8_APPROVED_WEIGHTS});
 const unapproved=scoreSecCore8(rows,options);
 for(const id of ['C4_FUND_NET_FLOW','C5_INDEX_NONINDEX_OUTFLOW']){
  assert.deepEqual(SEC_CORE8_APPROVED_WEIGHTS[id],[0.5,0.5]);
  assert.ok(approved[id].component_scores.every(Number.isFinite));
  assert.equal(approved[id].derived_score,approved[id].component_scores.reduce((a,b)=>a+b,0)/2);
  assert.equal(unapproved[id].derived_score,null);
 }
});

test('recent funding batch skips only when both replacement series are populated',async()=>{
 const now=Date.parse('2026-12-24T04:00:00Z');
 const row=[{observationDate:'2026-12-22',value:1}];
 for(const series of [{},{[OFR_SPLIT_IDS[0]]:row},{[OFR_SPLIT_IDS[0]]:row,[OFR_SPLIT_IDS[1]]:[]},{[OFR_SPLIT_IDS[0]]:[],[OFR_SPLIT_IDS[1]]:row}]){
  let calls=0;
  const store={readInput:async()=>({storedAt:now-1000,body:{series}}),writeInput:async()=>assert.fail('failed fetch must not write')};
  await assert.rejects(collectCore8Funding({store,now,quotaFetch:async()=>{calls++;return {ok:false,status:503};}}),/CORE8_PROVIDER_HTTP_503/);
  assert.equal(calls,1);
 }
 const store={readInput:async()=>({storedAt:now-1000,body:{series:Object.fromEntries(OFR_SPLIT_IDS.map(id=>[id,row]))}})};
 assert.deepEqual(await collectCore8Funding({store,now,quotaFetch:async()=>assert.fail('complete recent batch must skip')}),{status:'SKIPPED_RECENT_BATCH'});
});
