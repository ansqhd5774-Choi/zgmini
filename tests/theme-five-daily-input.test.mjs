import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {calculatePaidThemes} from '../scripts/pc-writer/theme-paid-calculate.mjs';
import {calculateMixedPaidThemes} from '../scripts/pc-writer/theme-paid-mixed.mjs';
import {parseSelectedDaily,selectedDailySql,syncPaidDaily,readPaidDaily} from '../scripts/pc-writer/theme-paid-hourly-source.mjs';
import {DAILY_THEME_INPUTS,PAID_DAILY_MODE,PAID_HOURLY_MODE,PAID_MIXED_MODE,validPaidThemeRecord} from '../worker/theme-paid-contract.mjs';
const H='a'.repeat(64),method='ETF_ONLY_T40_R20_V40_ADAPTIVE_R2_DATED_ISSUER_AUM_R32';
const dates=Array.from({length:800},(_,i)=>new Date(Date.UTC(2024,0,1+i)).toISOString().slice(0,10));
function fixture(){
 const themes=[{id:'existing',label:'기존',etfs:['AAA']},...Object.entries(DAILY_THEME_INPUTS).filter(([id])=>['travel-tourism','casino-sports-betting','pet-care','obesity-treatment','environmental-services-waste'].includes(id)).map(([id,etfs])=>({id,label:id,etfs}))].map(t=>({...t,enabled:true,public:true,methodologyVersion:method}));
 const symbols=[...new Set(themes.flatMap(t=>t.etfs)),'SPY'];
 const series=Object.fromEntries(symbols.map((s,k)=>[s,dates.map((date,i)=>({date,close:100+i*(k+1)/20+Math.sin(i/(k+5))*3,timestamp:date+'T20:00:00Z'}))]));
 const dailySeries=Object.fromEntries(symbols.map((s,k)=>[s,dates.map((date,i)=>({date,close:100+i*(k+1)/25+Math.cos(i/(k+8))*5}))]));
 return {registry:{themes},series,dailySeries,aumByTheme:Object.fromEntries(themes.map(t=>[t.id,t.etfs.map(ticker=>({ticker,aumUsd:100,aumAsOf:'2024-01-01'}))])),phases:{confirmed:dates.at(-1),provisional:dates.at(-1),sourceLatest:dates.at(-1),confirmedLagHours:0,provisionalLagHours:0,clockBasis:'PROVIDER_PUBLISHED_PROXY_BAR_END'},sourceStoredAt:'2026-12-29T22:00:00Z',registrySha256:H,sourceVersion:H,now:Date.parse('2026-12-30T00:00:00Z')};
}
test('five additions use separate daily prices and daily SPY; existing hourly result is byte-identical',()=>{
 const x=fixture(),before=structuredClone(x),r=calculateMixedPaidThemes(x);
 const old=calculatePaidThemes({...x,registry:{themes:[x.registry.themes[0]]}});
 assert.deepEqual(r.record.themes.find(t=>t.id==='existing'),old.record.themes[0]);
 assert.equal(r.record.themes.length,6);assert.equal(r.record.sourcePriceMode,PAID_MIXED_MODE);
 for(const t of r.record.themes.filter(t=>t.id!=='existing')){
  const expected=calculatePaidThemes({...x,series:x.dailySeries,registry:{themes:[x.registry.themes.find(p=>p.id===t.id)]}}).record.themes[0];
  assert.deepEqual(t.history,expected.history);assert.equal(t.sourcePriceMode,PAID_DAILY_MODE);
 }
 assert.ok(validPaidThemeRecord(r.record));assert.deepEqual(x,before);
});
test('missing latest daily bar is not filled from hourly, prior close, or zero',()=>{
 const x=fixture();x.dailySeries.AWAY.pop();const r=calculateMixedPaidThemes(x);
 assert.equal(r.record.themes.some(t=>t.id==='travel-tourism'),false);
 assert.deepEqual(r.record.dataQuality.pendingPublicIds,['travel-tourism']);
 assert.equal(r.record.themes.length,5);
});
test('daily source failure does not block hourly publication or silently switch input',()=>{
 const x=fixture();delete x.dailySeries;const r=calculateMixedPaidThemes(x);
 assert.equal(r.record.themes.length,1);assert.equal(r.record.sourcePriceMode,PAID_HOURLY_MODE);
 assert.equal(r.record.dataQuality.pendingPublicIds.length,5);assert.ok(validPaidThemeRecord(r.record));
});
test('published hourly theme cannot migrate to daily under the same history identity',()=>{
 const x=fixture();x.previousThemes=[{id:'travel-tourism',history:[],sourcePriceMode:PAID_HOURLY_MODE}];
 assert.throws(()=>calculateMixedPaidThemes(x),/PUBLISHED_INPUT_MODE_CHANGE/);
});
test('contract rejects daily labels on existing themes, wrong ETF rosters and dishonest top-level mode',()=>{
 const record=calculateMixedPaidThemes(fixture()).record;
 for(const change of [r=>r.themes.find(t=>t.id==='existing').sourcePriceMode=PAID_DAILY_MODE,r=>r.themes.find(t=>t.id==='pet-care').etfs=['SPY'],r=>r.sourcePriceMode=PAID_HOURLY_MODE]){
  const r=structuredClone(record);change(r);assert.equal(validPaidThemeRecord(r),false);
 }
});
test('daily parser rejects duplicates, invalid numbers and truncation without filling dates',()=>{
 const q={columns:['trade_date','observations'],rows:[['2026-12-29',[{symbol:'AWAY',close:10}]]],truncated:false};
 const opts={symbols:['AWAY','SPY'],start:'2026-12-28',end:'2026-12-29'};
 assert.deepEqual(parseSelectedDaily(q,opts),{AWAY:[{date:'2026-12-29',close:10}],SPY:[]});
 for(const change of [r=>r.truncated=true,r=>r.rows[0][1].push({symbol:'AWAY',close:11}),r=>r.rows[0][1][0].close=null]){const r=structuredClone(q);change(r);assert.throws(()=>parseSelectedDaily(r,opts));}
 assert.throws(()=>selectedDailySql(["AWAY';DROP"]));
});
test('daily source cache has separate mode, verifies hashes and reuses completed chunks',async()=>{
 const base=fs.mkdtempSync(path.join(os.tmpdir(),'theme-daily-'));
 try{
  fs.writeFileSync(path.join(base,'providers.env'),'MARKETPARQUET_API_KEY=fixture');let queries=0;
  const fetchImpl=async(_url,options)=>{const call=JSON.parse(options.body).params;
   const value=call.name==='list_datasets'?{plan:'full',mcp_included:true,datasets:[{dataset:'etf_daily',coverage:['2026-12-29','2026-12-29']}]}:(queries++,{columns:['trade_date','observations'],rows:[['2026-12-29',[{symbol:'SPY',close:100}]]],truncated:false,row_count:1});
   if(call.name!=='list_datasets')assert.equal(call.arguments.timeframe,'daily');
   return new Response(JSON.stringify({jsonrpc:'2.0',id:1,result:{structuredContent:value}}));};
  const options={symbols:['SPY'],start:'2026-12-29',fetchImpl};
  assert.equal((await syncPaidDaily(base,options)).acquired,1);
  assert.equal((await syncPaidDaily(base,options)).acquired,0);assert.equal(queries,1);
  const saved=readPaidDaily(base,['SPY']);assert.equal(saved.priceMode,PAID_DAILY_MODE);
  assert.deepEqual(saved.series.SPY,[{date:'2026-12-29',close:100}]);
 }finally{fs.rmSync(base,{recursive:true,force:true});}
});
