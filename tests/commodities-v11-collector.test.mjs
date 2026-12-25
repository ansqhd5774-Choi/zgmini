import test from 'node:test';
import assert from 'node:assert/strict';
import {readCommoditiesPreciousInputs} from '../scripts/pc-writer/commodities-v11-collector.mjs';
const dates=['2022-01-03','2022-01-04'];
const row=date=>({date,close:10});
const fixture=()=>({source:'MARKETPARQUET_PAID',priceMode:'SPLIT_ADJUSTED_DAILY_CLOSE',proofs:dates.map(date=>({date,sha256:'a'.repeat(64)})),series:{GLD:dates.map(row),SLV:[row(dates[1])],SPY:dates.map(row)}});
const options=()=>({listDates:()=>dates,readSeries:async()=>fixture()});
test('reads existing verified ETF store and reports stored-session coverage',async()=>{
 const o=options();o.readSeries=async(base,args)=>{assert.deepEqual(args,{symbols:['GLD','SLV','SPY'],dates});return fixture();};
 const r=await readCommoditiesPreciousInputs('fixture',o);
 assert.equal(r.coverage.P1.validCount,2);assert.equal(r.coverage.P2.missingRate,0.5);
 assert.equal(r.coverage.P2.firstDate,dates[1]);assert.equal(r.coverage.P1.lastDate,dates[1]);
 assert.equal(r.coverage.P1.window756Ready,false);assert.equal(r.rawPublished,false);
});
test('rejects missing proof, duplicate rows and nonpositive prices',async()=>{
 for(const mutate of [r=>r.proofs.pop(),r=>r.series.GLD.push(row(dates[1])),r=>r.series.GLD[0].close=0]){
  const o=options();o.readSeries=async()=>{const r=fixture();mutate(r);return r;};
  await assert.rejects(readCommoditiesPreciousInputs('fixture',o),/COMMODITIES_PAID_/);
 }
});
test('empty store never calls provider or fabricates coverage',async()=>{
 const r=await readCommoditiesPreciousInputs('fixture',{listDates:()=>[],readSeries:()=>assert.fail('unexpected read')});
 assert.equal(r.coverage.P1.validCount,0);assert.equal(r.coverage.P2.missingRate,null);
});
