import test from 'node:test';
import assert from 'node:assert/strict';
import {buildCommoditiesV11PublicDomain} from '../lib/market-score/commodities-v11-public-domain.mjs';
import {COMMODITIES_V11_ITEMS} from '../lib/market-score/commodities-v11-catalog.mjs';
test('private commodity projection publishes scores only and fixed catalog',()=>{
 const asOfDate='2026-12-25',series={},paid={};
 for(const i of COMMODITIES_V11_ITEMS){
 const rows=i.frequency==='daily'?Array.from({length:1200},(_,j)=>({date:new Date(Date.parse(asOfDate)-(1199-j)*86400000).toISOString().slice(0,10),value:987654.321+j})):Array.from({length:59},(_,j)=>({date:new Date(Date.UTC(2022,j,1)).toISOString().slice(0,10),value:987654.321+j}));
 if(i.source==='FRED')series[i.seriesId]=rows;else paid[i.id]=rows;
 }
 const batch={method:'COMMODITIES_V11_PRIVATE_R1',asOf:asOfDate,fred:{series,coverage:{}},precious:{status:'STORED',series:paid}};
 const r=buildCommoditiesV11PublicDomain({batch,asOfDate});
 assert.equal(r.status,'READY');assert.equal(r.indicators.length,25);assert.equal(r.sectors.length,5);
 assert.equal(r.trend.length,365);assert.equal(r.trend.at(-1).value,r.score);
 assert.ok(Math.abs(r.score+r.overheat-100)<1e-8);
 assert.doesNotMatch(JSON.stringify(r),/987654|SPLIT_ADJUSTED_DAILY_CLOSE|commoditiesV11Private/);
 assert.equal(r.lookAheadSafe,false);
});
test('missing private batch cannot fall back to legacy commodity scores',()=>{
 const r=buildCommoditiesV11PublicDomain({asOfDate:'2026-12-25'});
 assert.equal(r.status,'PARTIAL');assert.equal(r.score,null);assert.deepEqual(r.trend,[]);
});
