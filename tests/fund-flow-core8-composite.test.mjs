import test from 'node:test';
import assert from 'node:assert/strict';
import {buildSavedLiquidityCore8,deriveWeeklyCore8,percentile} from '../lib/market-score/fund-flow-core8-r1.mjs';
import {readSavedCore8Score} from '../scripts/pc-writer/fund-flow-core8-funding-storage.mjs';
const asOf='2026-12-16', options={asOf,mode:'phase1'};
const series=Array.from({length:160},(_,i)=>({observationDate:new Date(Date.parse(asOf)-(159-i)*7*86400000).toISOString().slice(0,10),value:1000+i+20*Math.sin(i/8)}));
test('C2 and C3 use both weekly windows with correct direction and minimum samples',()=>{
 const inputs={WRMFNS:series,DPSACBW027SBOG:series};
 const derived=deriveWeeklyCore8(inputs,asOf);
 const result=buildSavedLiquidityCore8(inputs,options);
 for(const [id,long] of [['C2_RETAIL_MMF','change52w'],['C3_BANK_DEPOSITS','change13w']]){
  const d=derived[id];
  const scores=[d.change4w,d[long]].map(rows=>percentile(rows.at(-1).change,rows.map(r=>r.change),'weekly',{reverse:d.reverse}));
  assert(scores.every(Number.isFinite));
  assert.equal(result.rows[id].score,(scores[0]+scores[1])/2);
  assert.equal(result.rows[id].previous_raw,series.at(-2).value);
 }
 const short=buildSavedLiquidityCore8({WRMFNS:series.slice(-80),DPSACBW027SBOG:series.slice(-60)},options);
 for(const id of ['C2_RETAIL_MMF','C3_BANK_DEPOSITS']){
  assert.equal(short.rows[id].score,null);
  assert.equal(short.rows[id].data_status,'RAW_PRESENT');
  assert.equal(short.rows[id].weight_effective,0);
 }
});
test('SEC Table 3.2 fallback preserves ratio units and zero phase1 weights',async()=>{
 const body={external:{registeredFundFlowRows:[{observationDate:'2026-10-01',allNetRatio:1,indexNetRatio:2,nonIndexNetRatio:-1,allOutflowRatio:3},{observationDate:'2026-11-01',allNetRatio:2,indexNetRatio:3,nonIndexNetRatio:-1,allOutflowRatio:4}]},providerSummary:{secFundFlows:{status:'READY_CURRENT_VINTAGE_RAW',unit:'PERCENT_OF_LAGGED_NET_ASSETS',sourceReleaseDate:'2026-12-10',sourceUrl:'https://www.sec.gov/'}}};
 const store={readInput:async id=>id==='fundFlows'?{body}:null};
 const result=await readSavedCore8Score(store,options);
 for(const id of ['C4_FUND_NET_FLOW','C5_INDEX_NONINDEX_OUTFLOW']){
  const row=result.rows[id];
  assert.equal(row.raw_value,2);
  assert.equal(row.previous_raw,1);
  assert.equal(row.unit,'PERCENT_OF_LAGGED_NET_ASSETS');
  assert.equal(row.data_status,'RAW_PRESENT');
  assert.equal(row.weight_effective,0);
 }
});
