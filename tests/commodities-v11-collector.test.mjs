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


import {collectCommoditiesFred,COMMODITIES_FRED_IDS} from '../scripts/pc-writer/commodities-v11-collector.mjs';
const fredResponse=observations=>({ok:true,status:200,json:async()=>({count:observations.length,observations})});
test('FRED fixed 23 IDs, authenticated initial backfill and valid observations',async()=>{
 const ids=[];
 const result=await collectCommoditiesFred({fredApiKey:'fixture-key',asOf:'2026-12-25',quotaFetch:async url=>{
  const u=new URL(url);ids.push(u.searchParams.get('series_id'));
  assert.equal(u.searchParams.get('api_key'),'fixture-key');assert.equal(u.searchParams.get('observation_start'),'2022-01-01');
  return fredResponse([{date:'2026-11-01',value:'.'},{date:'2026-12-22',value:'10'}]);
 }});
 assert.equal(new Set(ids).size,23);assert.deepEqual(ids,COMMODITIES_FRED_IDS);assert.equal(result.verifiedFreshCount,23);
});
test('90-day overlap upserts revisions without deleting prior valid rows',async()=>{
 const result=await collectCommoditiesFred({fredApiKey:'fixture-key',asOf:'2026-12-25',previous:{DCOILWTICO:[{date:'2022-01-03',value:5},{date:'2026-12-20',value:9}]},quotaFetch:async url=>{
  const u=new URL(url);if(u.searchParams.get('series_id')==='DCOILWTICO')assert.equal(u.searchParams.get('observation_start'),'2026-09-21');
  return fredResponse([{date:'2026-12-20',value:'11'},{date:'2026-12-22',value:'12'}]);
 }});
 assert.deepEqual(result.series.DCOILWTICO,[{date:'2022-01-03',value:5},{date:'2026-12-20',value:11},{date:'2026-12-22',value:12}]);
});
test('HTTP 200 stale series and provider failure preserve stored data',async()=>{
 const previous={DCOILWTICO:[{date:'2026-12-20',value:9}]};
 const result=await collectCommoditiesFred({fredApiKey:'fixture-key',asOf:'2026-12-25',previous,quotaFetch:async url=>{
  if(new URL(url).searchParams.get('series_id')==='DCOILWTICO')return fredResponse([{date:'2026-09-22',value:'2'}]);
  return {ok:false,status:429};
 }});
 assert.deepEqual(result.series.DCOILWTICO,previous.DCOILWTICO);assert.equal(result.coverage.DCOILWTICO.status,'STALE_SOURCE_PRESERVE');assert.equal(result.verifiedFreshCount,0);
});

import {collectAndStoreCommodities,COMMODITIES_BATCH} from '../scripts/pc-writer/commodities-v11-storage.mjs';
test('private storage reuses previous observations and preserves precious input on failure',async()=>{
 const previous={DCOILWTICO:[{date:'2026-12-20',value:9}]};
 const precious={series:{P1:[{date:'2026-12-20',value:10}],P2:[{date:'2026-12-20',value:11}]},coverage:{}};
 let written;
 const store={readInput:async key=>{assert.equal(key,COMMODITIES_BATCH);return {body:{method:'COMMODITIES_V11_PRIVATE_R1',asOf:'2026-12-24',fred:{series:previous},precious}};},writeInput:async(key,body)=>{assert.equal(key,COMMODITIES_BATCH);written=body;}};
 const result=await collectAndStoreCommodities({store,base:'fixture',now:Date.parse('2026-12-25'),collectFred:async args=>{assert.deepEqual(args.previous,previous);return {series:Object.fromEntries(COMMODITIES_FRED_IDS.map(id=>[id,previous[id]??[]])),coverage:{},verifiedFreshCount:0};},readPrecious:async()=>{throw Error('fixture');}});
 assert.equal(result.status,'PARTIAL');assert.deepEqual(written.precious.series,precious.series);assert.equal(written.precious.status,'FAILED_PRESERVE_EXISTING');
});

test('private storage rejects history loss, duplicate, reversed and future observations',async()=>{
 const old=[{date:'2026-11-01',value:1},{date:'2026-12-01',value:2}];
 for(const rows of [[old[1]],[...old,old[1]],[...old].reverse(),[...old,{date:'2027-01-01',value:3}]]){
  const store={readInput:async()=>({body:{method:'COMMODITIES_V11_PRIVATE_R1',fred:{series:{DCOILWTICO:old}}}}),writeInput:async()=>assert.fail('invalid write')};
  await assert.rejects(collectAndStoreCommodities({store,now:Date.parse('2026-12-25'),collectFred:async()=>({series:Object.fromEntries(COMMODITIES_FRED_IDS.map(id=>[id,id==='DCOILWTICO'?rows:[]]))})}),/COMMODITIES_STORAGE_/);
 }
});
test('same-day stale coverage cannot suppress refresh',async()=>{
 const series=Object.fromEntries(COMMODITIES_FRED_IDS.map(id=>[id,[]]));
 const coverage=Object.fromEntries(COMMODITIES_FRED_IDS.map(id=>[id,{windowReady:true,stale_flag:id==='DCOILWTICO'}]));
 let calls=0;
 const store={readInput:async()=>({body:{method:'COMMODITIES_V11_PRIVATE_R1',asOf:'2026-12-25',fred:{series,coverage,verifiedFreshCount:23},precious:{status:'STORED'}}}),writeInput:async()=>{}};
 await collectAndStoreCommodities({store,now:Date.parse('2026-12-25'),collectFred:async()=>{calls++;return {series,coverage,verifiedFreshCount:23}},readPrecious:async()=>{throw Error('fixture')}});
 assert.equal(calls,1);
});

const readyCoverage={status:'COLLECTED',httpStatus:200,recentWithin90Days:true,windowReady:true,stale_flag:false};
function paidFixture(last='2026-12-23'){
 const rows=Array.from({length:756},(_,i)=>({date:new Date(Date.parse(last)-(755-i)*86400000).toISOString().slice(0,10),value:10}));
 const c={validCount:756,lastDate:last,window756Ready:true,missingStoredSpySessions:0,outsideStoredSpySessions:0};
 return {source:'MARKETPARQUET_PAID',priceMode:'SPLIT_ADJUSTED_DAILY_CLOSE',rawPublished:false,status:'STORED',series:{P1:rows,P2:rows},coverage:{P1:{...c},P2:{...c}}};
}
test('same-day retry selects only failed FRED input and reuses valid paid history',async()=>{
 const series=Object.fromEntries(COMMODITIES_FRED_IDS.map(id=>[id,[]]));
 const coverage=Object.fromEntries(COMMODITIES_FRED_IDS.map(id=>[id,{...readyCoverage,stale_flag:id==='DCOILWTICO'}]));
 let body={method:'COMMODITIES_V11_PRIVATE_R1',asOf:'2026-12-25',fred:{series,coverage},precious:paidFixture()};
 const store={readInput:async()=>({body}),writeInput:async(k,b)=>{body=b;}};
 const args={store,now:Date.parse('2026-12-25'),collectFred:async({seriesIds})=>{
 assert.deepEqual(seriesIds,['DCOILWTICO']);return {series:{DCOILWTICO:[]},coverage:{DCOILWTICO:readyCoverage}};
 },readPrecious:async()=>assert.fail('paid reread')};
 assert.equal((await collectAndStoreCommodities(args)).status,'STORED');
 assert.equal((await collectAndStoreCommodities({...args,collectFred:async()=>assert.fail('duplicate FRED')})).status,'REUSED_STORED');
});
test('paid stale, missing, short and regressed history preserve previous rows',async()=>{
 const series=Object.fromEntries(COMMODITIES_FRED_IDS.map(id=>[id,[]]));
 const coverage=Object.fromEntries(COMMODITIES_FRED_IDS.map(id=>[id,readyCoverage]));
 const prior=paidFixture();
 for(const mutate of [p=>{p.coverage.P2.missingStoredSpySessions=1;},p=>{p.series.P1=p.series.P1.slice(1);},p=>{p.series.P2=p.series.P2.slice(0,-1);}]){
 let body={method:'COMMODITIES_V11_PRIVATE_R1',asOf:'2026-12-25',fred:{series,coverage},precious:{...prior,status:'FAILED_PRESERVE_EXISTING'}};
 const store={readInput:async()=>({body}),writeInput:async(k,b)=>{body=b;}};
 const next=paidFixture();mutate(next);
 const result=await collectAndStoreCommodities({store,now:Date.parse('2026-12-25'),collectFred:async()=>assert.fail('duplicate FRED'),readPrecious:async()=>next});
 assert.equal(result.status,'PARTIAL');assert.deepEqual(body.precious.series,prior.series);
 }
 const stale=paidFixture('2026-12-01');let body={method:'COMMODITIES_V11_PRIVATE_R1',asOf:'2026-12-25',fred:{series,coverage},precious:stale};
 const result=await collectAndStoreCommodities({store:{readInput:async()=>({body}),writeInput:async(k,b)=>{body=b;}},now:Date.parse('2026-12-25'),collectFred:async()=>assert.fail('duplicate FRED'),readPrecious:async()=>stale});
 assert.equal(result.status,'PARTIAL');assert.equal(body.precious.status,'FAILED_PRESERVE_EXISTING');
});
