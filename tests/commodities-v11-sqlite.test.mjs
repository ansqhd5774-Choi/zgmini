import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {localDatabase} from '../scripts/pc-writer/local-db.mjs';
import {marketOperationalStore,storedMarketResponse,readStoredMarketInputs} from '../worker/market-operational-store.mjs';
import {COMMODITIES_FRED_IDS} from '../scripts/pc-writer/commodities-v11-collector.mjs';
import {COMMODITIES_BATCH,collectAndStoreCommodities} from '../scripts/pc-writer/commodities-v11-storage.mjs';
test('commodity private SQLite roundtrip, invalid write protection and public isolation',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'commodity-v11-')),file=join(dir,'core.sqlite');
 let db=localDatabase(file);
 try{
 const now=Date.parse('2026-12-25'),asOf='2026-12-25',secret=987654.321;
 let store=marketOperationalStore(db);
 const series=Object.fromEntries(COMMODITIES_FRED_IDS.map(id=>[id,[{date:'2026-11-01',value:1}]]));
 const coverage=Object.fromEntries(COMMODITIES_FRED_IDS.map(id=>[id,{validCount:1,windowReady:false,stale_flag:false}]));
 const paidRows=value=>Array.from({length:756},(_,i)=>({date:new Date(Date.parse('2026-12-22')-(755-i)*86400000).toISOString().slice(0,10),value}));
 const paidCoverage={validCount:756,lastDate:'2026-12-22',window756Ready:true,missingStoredSpySessions:0,outsideStoredSpySessions:0};
 await collectAndStoreCommodities({store,now,collectFred:async()=>({source:'FRED',asOf,series,coverage,verifiedFreshCount:23}),readPrecious:async()=>({source:'MARKETPARQUET_PAID',priceMode:'SPLIT_ADJUSTED_DAILY_CLOSE',rawPublished:false,series:{P1:paidRows(secret),P2:paidRows(2)},coverage:{P1:paidCoverage,P2:paidCoverage}})});
 db.close();db=localDatabase(file);store=marketOperationalStore(db);
 const saved=await store.readInput(COMMODITIES_BATCH);
 assert.equal(saved.body.precious.series.P1[0].value,secret);
 assert.equal(saved.storedAt,now);
 await assert.rejects(store.writeInput(COMMODITIES_BATCH,{...saved.body,fred:{...saved.body.fred,series:{}}},now),/INPUT_NOT_VALID/);
 assert.deepEqual(await store.readInput(COMMODITIES_BATCH),saved);
 assert.doesNotMatch(JSON.stringify(await readStoredMarketInputs(store,now)),/987654|commoditiesV11Private/);
 const response=await storedMarketResponse(new Request('https://fixture.invalid/api/market-score'),{store,now});
 assert.equal(response.status,503);
 assert.doesNotMatch(await response.text(),/987654|commoditiesV11Private|SPLIT_ADJUSTED_DAILY_CLOSE/);
 const publicBody={overall:{status:'READY',score:61.2},domains:[],commodities:{score:61.2,indicators:[{id:'P1',score:45},{id:'P2',score:60}]}};
 await db.prepare('INSERT INTO market_public_snapshots_v1 VALUES(?,?,?)').bind('current',JSON.stringify(publicBody),now).run();
 for(const accept of ['application/json','application/x-ndjson']){
  const ok=await storedMarketResponse(new Request('https://fixture.invalid/api/market-score',{headers:{accept}}),{store,now});
  assert.equal(ok.status,200);
  const raw=await ok.text();
  assert.doesNotMatch(raw,/987654|commoditiesV11Private|SPLIT_ADJUSTED_DAILY_CLOSE/);
  const decoded=JSON.parse(raw);
  assert.deepEqual((accept==='application/json'?decoded:decoded.body).commodities,publicBody.commodities);
 }
 }finally{db.close();rmSync(dir,{recursive:true,force:true});}
});

test('Native SQLite commodity input reaches handler and guarded publication plan',async()=>{
 const {createMarketScoreR1Handler}=await import('../worker/market-score-r1.mjs');
 const {COMMODITIES_V11_ITEMS}=await import('../lib/market-score/commodities-v11-catalog.mjs');
 const {DOMAIN_WEIGHTS,COMPOSITE_MODEL_VERSION}=await import('../lib/market-score/composite-model-r1.mjs');
 const {marketPlan}=await import('../scripts/pc-writer/publish.mjs');
 const dir=mkdtempSync(join(tmpdir(),'commodity-native-')),db=localDatabase(join(dir,'core.sqlite'));
 try{
 const asOf='2026-12-25',now=Date.parse(asOf),series={},paid={},coverage={};
 for(const i of COMMODITIES_V11_ITEMS){
 const rows=i.frequency==='daily'?Array.from({length:1200},(_,j)=>({date:new Date(now-(1199-j)*86400000).toISOString().slice(0,10),value:987654.321})):Array.from({length:59},(_,j)=>({date:new Date(Date.UTC(2022,j,1)).toISOString().slice(0,10),value:987654.321}));
 if(i.source==='FRED'){series[i.seriesId]=rows;coverage[i.seriesId]={validCount:rows.length,windowReady:true,stale_flag:false};}else paid[i.id]=rows;
 }
 const store=marketOperationalStore(db);
 await store.writeInput(COMMODITIES_BATCH,{method:'COMMODITIES_V11_PRIVATE_R1',asOf,fred:{source:'FRED',asOf,series,coverage},precious:{status:'STORED',source:'MARKETPARQUET_PAID',priceMode:'SPLIT_ADJUSTED_DAILY_CLOSE',rawPublished:false,series:paid,coverage:{}}},now);
 const handler=createMarketScoreR1Handler({env:{DB:db},now:()=>new Date(now),collectInputs:async()=>({series:{},external:{}}),orchestrate:()=>({snapshot:{diagnostics:{}}})});
 const response=await handler(new Request('https://fixture.invalid/api/market-score'));
 assert.equal(response.status,200);
 const actual=(await response.json()).domains.find(d=>d.id==='commodities');
 assert.equal(actual.score,50);assert.equal(actual.overheat,50);assert.equal(actual.indicators.length,25);assert.equal(actual.sectors.length,5);assert.equal(actual.trend.length,365);
 // Other domains are synthetic ready fixtures; exercise the real Native publication gate and SQL plan.
 const body={status:'SUCCESS',modelVersion:COMPOSITE_MODEL_VERSION,asOfDate:asOf,overall:{status:'READY',score:50,trend:[{label:asOf,value:50}]},domains:DOMAIN_WEIGHTS.map(d=>d.id==='commodities'?actual:{...d,status:'READY',score:50,trend:[],indicators:[]})};
 const {attachStoredDomainScoreComparisons}=await import('../scripts/pc-writer/market-snapshot-comparisons.mjs');
 attachStoredDomainScoreComparisons(body,[]);
 assert.deepEqual(actual.scoreComparisons,{week:null,month:null,threeMonth:null,sixMonth:null,year:null});
 const {verifiedEconomicCommodityScore,verifiedEconomicCommodityChart,isEconomicCommodityChartCurrent}=await import('../lib/economic-commodity-stored-display-r4.mjs');
 assert.equal(verifiedEconomicCommodityScore(actual,asOf),50);
 const chart=verifiedEconomicCommodityChart(actual,asOf,50);
 assert.equal(chart.length,365);
 assert.equal(isEconomicCommodityChartCurrent(chart,actual,asOf,50),true);
 const plan=marketPlan(body,now,'fixture-lease',null);
 for(const mutate of [
  d=>{d.indicators[11].close=987654.321;},
  d=>{d.indicators[11].source='MARKETPARQUET_FREE';},
  d=>{d.sectors[0].weight=0.5;},
  d=>{d.trend[0].rawPrice=987654.321;},
  d=>{d.rawSeries=[987654.321];},
  d=>{d.overheat=99;},
  d=>{d.indicators.pop();},
  d=>{d.scoreComparisons.rawPrice=987654.321;},
  d=>{d.scoreComparisons.week=101;}
 ]){
  const altered=structuredClone(body);mutate(altered.domains.find(d=>d.id==='commodities'));
  assert.equal(verifiedEconomicCommodityScore(altered.domains.find(d=>d.id==='commodities'),asOf),null);
  assert.throws(()=>marketPlan(altered,now,'fixture-lease',null),/MARKET_REQUIRED_SCORE_MISSING/);
 }
 assert.equal(plan.filter(p=>p.sql.includes('INSERT INTO market_public_snapshots_v1')).length,2);
 assert.doesNotMatch(JSON.stringify(plan),/987654|commoditiesV11Private|SPLIT_ADJUSTED_DAILY_CLOSE/);
 }finally{db.close();rmSync(dir,{recursive:true,force:true});}
});
