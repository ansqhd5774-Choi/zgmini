import test from 'node:test';
import assert from 'node:assert/strict';
import {netLiquidityUsdB,percentile,freshness,buildCore8,readCore8FredSeries} from '../lib/market-score/fund-flow-core8-r1.mjs';
test('units and missing',()=>{assert.equal(netLiquidityUsdB(7000000,800000,200),6000);assert.equal(netLiquidityUsdB(null,0,0),null)});
test('midrank and minimum',()=>{assert.equal(percentile(1,Array(52).fill(1),'weekly'),50);assert.equal(percentile(1,Array(51).fill(1),'weekly'),null);assert.equal(percentile(2,Array(250).fill(1),'daily',{reverse:true}),0)});
test('freshness boundaries',()=>{assert.deepEqual(freshness('2026-12-01','2026-12-15','weekly'),{is_stale:false,factor:1});assert.equal(freshness('2026-12-01','2026-12-16','weekly').factor,.5);assert.equal(freshness('2026-11-01','2026-12-01','weekly').factor,0);assert.equal(freshness('2026-12-18','2026-12-22','daily').factor,1)});
test('schema, missing and normalized weights',()=>{const row={raw_value:0,frequency:'weekly',samples:Array(52).fill(0),observation_date:'2026-12-16'};const out=buildCore8({C1_NET_LIQ:row},{asOf:'2026-12-22',mode:'phase1'});assert.equal(out.score,50);assert.equal(out.rows.C1_NET_LIQ.weight_effective,1);assert.equal(out.rows.C1_NET_LIQ.previous_raw,null);assert.equal(Object.keys(out.rows.C1_NET_LIQ).length,12);assert.equal(out.rows.C2_RETAIL_MMF.data_status,'MISSING');assert.equal(buildCore8({}, {asOf:'2026-12-22',mode:'core'}).score,null)});
test('stored macro only; absent WALCL not fabricated',async()=>{let calls=0;const out=await readCore8FredSeries({readInput:async key=>{calls++;assert.equal(key,'macro');return {body:{series:{WTREGEN:[{value:1}]}}}}});assert.equal(calls,1);assert.deepEqual(out.WALCL,[]);assert.equal(out.WTREGEN.length,1)});

import {alignNetLiquidity,rollingSamples} from '../lib/market-score/fund-flow-core8-r1.mjs';
import {assertCore8Url,collectCore8Candidate,selectStoredSecCore8} from '../scripts/pc-writer/fund-flow-core8-provider.mjs';
test('holiday RRP alignment without forward fill',()=>{const row=(observationDate,value)=>({observationDate,value});const series={WALCL:[row('2026-12-16',7000000)],WTREGEN:[row('2026-12-16',800000)],RRPONTSYD:[row('2026-12-15',200)]};assert.deepEqual(alignNetLiquidity(series,{asOf:'2026-12-22',holidays:['2026-12-16']}),[row('2026-12-16',6000)]);assert.deepEqual(alignNetLiquidity(series,{asOf:'2026-12-22'}),[])});
test('rolling excludes future releases and conflicting duplicates',()=>{const row={observationDate:'2026-12-16',value:1};assert.deepEqual(rollingSamples([{...row,releaseDate:'2026-12-23'}],'2026-12-22','weekly'),[]);assert.throws(()=>rollingSamples([row,{...row,value:2}],'2026-12-22','weekly'))});
test('derived-only status',()=>{const x=buildCore8({C1_NET_LIQ:{derived_score:70,frequency:'weekly',observation_date:'2026-12-16'}},{asOf:'2026-12-22',mode:'phase1'});assert.equal(x.rows.C1_NET_LIQ.data_status,'DERIVED_SCORE_ONLY');assert.equal(x.score,70)});
test('OFR forbidden routes',()=>{for(const path of ['/v1/series/search','/v1/series/metadata','/v1/metadata/series','/v1/series/datasets'])assert.throws(()=>assertCore8Url('https://data.financialresearch.gov'+path),/CORE8_OFR_PATH_DENIED/)});
test('candidate collector only requests six allowed inputs',async()=>{const urls=[];await collectCore8Candidate({fredApiKey:'fixture',quotaFetch:async u=>{urls.push(u);return {ok:true,json:async()=>({})}}});assert.equal(urls.length,6);assert.ok(!urls.some(u=>/WALCL|WTREGEN|RRPONTSYD/.test(u)))});
test('SEC ratios retain unit',()=>{const unit='PERCENT_OF_LAGGED_NET_ASSETS';const rows=selectStoredSecCore8({status:'READY_CURRENT_VINTAGE_RAW',unit,rows:[{allNetRatio:1,indexNetRatio:2,nonIndexNetRatio:3,allOutflowRatio:4}]});assert.equal(rows[0].unit,unit);assert.equal(rows[0].allOutflow,4)});

import {buildSavedLiquidityCore8} from '../lib/market-score/fund-flow-core8-r1.mjs';
function liquidityFixture(){
 const series={WALCL:[],WTREGEN:[],RRPONTSYD:[]};
 for(let i=0;i<70;i++){
 const observationDate=new Date(Date.UTC(2025,7,20)+i*7*86400000).toISOString().slice(0,10);
 for(const [id,value] of Object.entries({WALCL:7000000+i*1000,WTREGEN:800000,RRPONTSYD:200}))series[id].push({observationDate,value});
 }
 return series;
}
test('saved liquidity uses change percentile not balance for both windows',()=>{
 const series=liquidityFixture(),asOf=series.WALCL.at(-1).observationDate;
 for(const weeks of [4,13]){
 const out=buildSavedLiquidityCore8(series,{asOf,weeks});
 assert.equal(out.rows.C1_NET_LIQ.raw_value,6069);
 assert.equal(out.rows.C1_NET_LIQ.previous_raw,6068);
 assert.equal(out.score,50);
 }
});
test('missing exact baseline keeps raw balance but disables score',()=>{
 const series=liquidityFixture(),asOf=series.WALCL.at(-1).observationDate;
 series.WALCL.splice(65,1);
 const out=buildSavedLiquidityCore8(series,{asOf});
 assert.equal(out.rows.C1_NET_LIQ.raw_value,6069);
 assert.equal(out.rows.C1_NET_LIQ.score,null);
 assert.equal(out.rows.C1_NET_LIQ.weight_effective,0);
});

import {weeklyChanges,deriveWeeklyCore8} from '../lib/market-score/fund-flow-core8-r1.mjs';
test('C2 C3 exact weekly changes and directions',()=>{
 const asOf='2026-12-16';
 const rows=[52,13,4,0].map((weeks,i)=>({observationDate:new Date(Date.parse(asOf)-weeks*7*86400000).toISOString().slice(0,10),value:[100,125,150,200][i]}));
 const result=deriveWeeklyCore8({WRMFNS:rows,DPSACBW027SBOG:rows},asOf);
 assert.ok(Math.abs(result.C2_RETAIL_MMF.change4w.at(-1).change-100/3)<1e-9);
 assert.equal(result.C2_RETAIL_MMF.change52w.at(-1).change,100);
 assert.ok(Math.abs(result.C3_BANK_DEPOSITS.change13w.at(-1).change-60)<1e-9);
 assert.equal(result.C2_RETAIL_MMF.reverse,true);
 assert.equal(result.C3_BANK_DEPOSITS.reverse,false);
});
test('weekly changes reject absent zero and future baselines',()=>{
 const asOf='2026-12-16',latest={observationDate:asOf,value:100};
 assert.equal(weeklyChanges([latest],{asOf,weeks:4}).at(-1).change,null);
 assert.equal(weeklyChanges([{observationDate:'2026-11-18',value:0},latest,{observationDate:'2026-12-23',value:200}],{asOf,weeks:4}).at(-1).change,null);
 assert.throws(()=>weeklyChanges([latest],{asOf,weeks:3}),/CORE8_CHANGE_WINDOW/);
});

import {readSavedCore8Score} from '../scripts/pc-writer/fund-flow-core8-funding-storage.mjs';
test('saved Writer candidate integrates weekly inputs without funding data',async()=>{
 const asOf='2026-12-16';
 const rows=Array.from({length:104},(_,i)=>({observationDate:new Date(Date.parse(asOf)-(103-i)*7*86400000).toISOString().slice(0,10),value:100+i}));
 const store={readInput:async key=>key==='fundFlowCore8'?{body:{series:{WRMFNS:rows,DPSACBW027SBOG:rows}}}:null};
 const out=await readSavedCore8Score(store,{asOf,mode:'phase1'});
 assert.equal(out.method,'FUND_FLOW_CORE8_R1');
 assert.equal(out.rows.C2_RETAIL_MMF.raw_value,203);
 assert.equal(out.rows.C3_BANK_DEPOSITS.previous_raw,202);
 assert.ok(Number.isFinite(out.rows.C2_RETAIL_MMF.score));
 assert.ok(Number.isFinite(out.rows.C3_BANK_DEPOSITS.score));
 assert.equal(out.rows.C2_RETAIL_MMF.weight_effective,.5);
 assert.equal(out.rows.C3_BANK_DEPOSITS.weight_effective,.5);
 assert.equal(out.rows.C8_SHORT_FUNDING.weight_effective,0);
});

test('saved SEC C4 and C5 retain ratio raw data without unapproved score or dollar substitution',async()=>{
 const rows=[{observationDate:'2026-10-31',allNetRatio:1,indexNetRatio:2,nonIndexNetRatio:-1,allOutflowRatio:3},{observationDate:'2026-11-30',allNetRatio:2,indexNetRatio:3,nonIndexNetRatio:-1,allOutflowRatio:4}];
 const summary={status:'READY_CURRENT_VINTAGE_RAW',unit:'PERCENT_OF_LAGGED_NET_ASSETS',sourceUrl:'https://www.sec.gov/',sourceReleaseDate:'2026-12-10'};
 const store={readInput:async key=>key==='fundFlows'?{body:{external:{registeredFundFlowRows:rows},providerSummary:{secFundFlows:summary}}}:null};
 const result=await readSavedCore8Score(store,{asOf:'2026-12-16',mode:'phase1'});
 const c5=result.rows.C5_INDEX_NONINDEX_OUTFLOW;
 assert.equal(c5.raw_value,2);
 assert.equal(c5.previous_raw,1);
 assert.equal(c5.unit,'PERCENT_OF_LAGGED_NET_ASSETS');
 assert.equal(c5.data_status,'RAW_PRESENT');
 assert.equal(c5.score,null);
 assert.equal(c5.weight_effective,0);
 const c4=result.rows.C4_FUND_NET_FLOW;
 assert.equal(c4.data_status,'RAW_PRESENT');
 assert.equal(c4.raw_value,2);
 assert.equal(c4.previous_raw,1);
 assert.equal(c4.unit,'PERCENT_OF_LAGGED_NET_ASSETS');
 assert.equal(c4.score,null);
 assert.equal(c4.weight_effective,0);
});

test('NY Fed date range accepts only exact paths and valid ordered dates',()=>{
 const base='https://markets.newyorkfed.org/api/rates/secured/sofr/search.json';
 const valid=base+'?startDate=2024-02-29&endDate=2026-12-22';
 assert.equal(assertCore8Url(valid),valid);
 for(const suffix of ['?startDate=2025-02-29&endDate=2026-12-22','?startDate=2026-12-23&endDate=2026-12-22','?startDate=2026-12-01','?startDate=2026-12-01&endDate=2026-12-22&extra=1','?startDate=2026-12-01&startDate=2026-12-22','?startDate=2026-12-01&endDate=2026-12-22#fragment'])assert.throws(()=>assertCore8Url(base+suffix),/CORE8_NYFED_PATH_DENIED/);
 assert.throws(()=>assertCore8Url(base.replace('search.json','last/1300.json')),/CORE8_NYFED_PATH_DENIED/);
 assert.throws(()=>assertCore8Url(base.replace('secured/sofr','secured/other')+'?startDate=2026-12-01&endDate=2026-12-22'),/CORE8_NYFED_PATH_DENIED/);
});
test('candidate uses deterministic date range for both NY Fed endpoints',async()=>{
 const urls=[];
 await collectCore8Candidate({fredApiKey:'fixture',now:Date.parse('2026-12-22T00:00:00Z'),n:5,quotaFetch:async u=>{urls.push(new URL(u));return {ok:true,json:async()=>({})};}});
 const ny=urls.filter(u=>u.hostname==='markets.newyorkfed.org');
 assert.deepEqual(ny.map(u=>u.pathname),['/api/rates/secured/sofr/search.json','/api/rp/results/search.json']);
 for(const u of ny){assert.equal(u.searchParams.get('startDate'),'2026-12-01');assert.equal(u.searchParams.get('endDate'),'2026-12-22');}
});

 test('owner-approved Core8 weights and stale renormalization',async()=>{
 const {IDS,WEIGHTS}=await import('../lib/market-score/fund-flow-core8-r1.mjs');
 assert.deepEqual(WEIGHTS.core,[25,7,8,20,5,10,5,20]);
 const inputs=Object.fromEntries(IDS.map((id,i)=>[id,{derived_score:10*(i+1),frequency:'monthly',observation_date:'2026-12-01'}]));
 const result=buildCore8(inputs,{asOf:'2026-12-24',mode:'core'});
 assert.deepEqual(IDS.map(id=>result.rows[id].weight_effective),WEIGHTS.core.map(w=>w/100));
 assert.ok(Math.abs(result.score-44.8)<1e-9);
 inputs[IDS[3]].observation_date='2026-06-01';
 const stale=buildCore8(inputs,{asOf:'2026-12-24',mode:'core'});
 assert.equal(stale.rows[IDS[3]].weight_effective,0);
 assert.ok(Math.abs(stale.rows[IDS[0]].weight_effective-25/80)<1e-9);
 });
