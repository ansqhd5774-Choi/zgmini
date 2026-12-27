import test from 'node:test';
import assert from 'node:assert/strict';
import {COMMODITIES_V11_ITEMS as items,COMMODITIES_V11_SECTORS as sectors} from '../lib/market-score/commodities-v11-catalog.mjs';
import {midrank,aggregateSectors,sectorScores,calculateCommodities} from '../lib/market-score/commodities-v11-engine.mjs';
test('catalog: 25 items, 5 daily, 20 monthly, 100% weight',()=>{
 assert.equal(items.length,25);assert.equal(new Set(items.map(i=>i.id)).size,25);
 assert.equal(items.filter(i=>i.window===756).length,5);assert.equal(items.filter(i=>i.window===36).length,20);
 assert.ok(Math.abs(sectors.reduce((s,i)=>s+i.weight,0)-1)<1e-12);
});
for(const [name,values,expected,favorable] of [['A',[92,78,70,90,65],83,17],['B',[12,18,62,28,15],23.6,76.4],['C',[45,88,75,40,60],58.75,41.25],['D',[40,30,55,92,50],55.6,44.4]]){
 test('fixed scenario '+name,()=>{
 const r=aggregateSectors(Object.fromEntries(sectors.map((s,i)=>[s.id,values[i]])));
 assert.equal(r.overheat,expected);assert.equal(r.marketFavorable,favorable);
 assert.equal(Math.round(r.overheat*10)/10,name==='C'?58.8:expected);
 assert.equal(Math.round(r.marketFavorable*10)/10,name==='C'?41.3:favorable);
 });
}
test('midrank ties, missing values, exact windows',()=>{
 assert.equal(midrank([1,2,2,4,2],5),50);
 assert.equal(midrank([1,'.',null,NaN,2],2),75);
 assert.equal(midrank([1,2],3),null);
 assert.equal(midrank(Array.from({length:756},(_,i)=>i),756),755.5/756*100);
 assert.equal(midrank(Array(36).fill(7),36),50);
});
test('oil redundancy and half-missing preservation',()=>{
 const input=Object.fromEntries(items.map(i=>[i.id,{score:50,stale_flag:false}]));
 input.E1.score=100;input.E2.score=0;input.E3.score=20;input.E4.score=80;
 assert.equal(sectorScores(input).SEC_E.score,50);
 input.E1.stale_flag=true;input.E2.stale_flag=true;
 assert.deepEqual(sectorScores(input,{SEC_E:{score:72}}).SEC_E,{score:72,stale_flag:true});
 assert.equal(sectorScores(input).SEC_E.score,null);
});
test('monthly forward fill, stale preservation and no raw price output',()=>{
 const series={E4:Array.from({length:36},(_,i)=>({date:new Date(Date.UTC(2023,i,1)).toISOString().slice(0,10),value:123456+i}))};
 const r=calculateCommodities({series,asOf:'2025-12-25'});
 assert.equal(r.items.E4.score,98.61);assert.equal(r.items.E4.stale_flag,false);
 const later=calculateCommodities({series,asOf:'2026-04-01',previous:r});
 assert.deepEqual(later.items.E4,{score:98.61,stale_flag:true});
 assert.equal(later.items.E1.score,null);assert.equal(later.overheat,null);
 assert.doesNotMatch(JSON.stringify(r),/123456/);
});
