import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {DAILY_THEME_INPUTS,hasDailyThemeInput,validPaidThemeRecord,PAID_DAILY_MODE} from '../worker/theme-paid-contract.mjs';
import {calculateMixedPaidThemes} from '../scripts/pc-writer/theme-paid-mixed.mjs';
import {calculatePaidThemes} from '../scripts/pc-writer/theme-paid-calculate.mjs';

const plan=JSON.parse(fs.readFileSync(new URL('../config/theme-22-expansion-20261231.json',import.meta.url)));
test('22 requested themes have an explicit disposition; unsuitable tickers are not silently substituted',()=>{
 assert.equal(plan.requestedThemeCount,22);
 assert.equal(plan.existingPublicThemes,40);
 assert.equal(plan.themes.length+plan.pending.length,22);
 assert.equal(new Set([...plan.themes,...plan.pending].map(t=>t.id)).size,22);
 assert.deepEqual(plan.pending.map(t=>t.id).sort(),['energy-storage','geothermal-energy','smart-cities']);
 assert.equal(plan.themes.some(t=>t.etfs.some(e=>['FIVG','SMCT'].includes(e.ticker))),false);
 assert.deepEqual(plan.themes.find(t=>t.id==='nextgen-telecom').etfs.map(e=>e.ticker),['NXTG']);
 assert.ok(plan.excludedEtfs.find(e=>e.ticker==='FIVG')?.sourceUrl.startsWith('https://www.defianceetfs.com/'));
});
test('each selected roster binds a daily contract and dated official AUM; existing AI/software stays separate',()=>{
 for(const t of plan.themes){
  const etfs=t.etfs.map(e=>e.ticker);
  assert.deepEqual(DAILY_THEME_INPUTS[t.id],etfs);
  assert.ok(hasDailyThemeInput({id:t.id,etfs}));
  assert.equal(new Set(etfs).size,etfs.length);
  for(const e of t.etfs){
   assert.ok(Number.isFinite(e.aumUsd)&&e.aumUsd>0);
   assert.ok(/^\d{4}-\d{2}-\d{2}$/.test(e.aumAsOf));
   assert.equal(new Date(e.aumAsOf+'T00:00:00Z').toISOString().slice(0,10),e.aumAsOf);
   assert.ok(e.sourceUrl.startsWith('https://')&&e.holdingsUrl.startsWith('https://'));
   assert.match(e.evidenceSha256,/^[a-f0-9]{64}$/);
  }
 }
 assert.deepEqual(DAILY_THEME_INPUTS['ai-software-etf'],['WISE','IGV','XSW','AIQ']);
 assert.deepEqual(DAILY_THEME_INPUTS.software,['IGV','XSW']);
 assert.equal(hasDailyThemeInput({id:'generative-ai',etfs:['SPY']}),false);
 for(const p of plan.pending)assert.equal(hasDailyThemeInput({id:p.id,etfs:p.candidateEtfs}),false);
});
function fixture(){
 const themes=[{id:'existing-hourly',label:'기존 시간봉',etfs:['AAA']},...plan.themes.map(t=>({id:t.id,label:t.label,etfs:t.etfs.map(e=>e.ticker)}))].map(t=>({...t,enabled:true,public:true,methodologyVersion:'ETF_ONLY_T40_R20_V40_ADAPTIVE_R2_DATED_ISSUER_AUM_R32'}));
 const dates=Array.from({length:800},(_,i)=>new Date(Date.UTC(2024,0,1+i)).toISOString().slice(0,10));
 const symbols=[...new Set(themes.flatMap(t=>t.etfs)),'SPY'];
 const series=Object.fromEntries(symbols.map((s,k)=>[s,dates.map((date,i)=>({date,close:100+i*(k+1)/30+Math.sin(i/(k+5))*3,timestamp:date+'T20:00:00Z'}))]));
 const dailySeries=Object.fromEntries(symbols.map((s,k)=>[s,dates.map((date,i)=>({date,close:100+i*(k+1)/40+Math.cos(i/(k+8))*5}))]));
 return {registry:{themes},series,dailySeries,aumByTheme:Object.fromEntries(themes.map(t=>[t.id,t.etfs.map(ticker=>({ticker,aumUsd:100,aumAsOf:'2024-01-01'}))])),phases:{confirmed:dates.at(-1),provisional:dates.at(-1),sourceLatest:dates.at(-1),confirmedLagHours:0,provisionalLagHours:0,clockBasis:'PROVIDER_PUBLISHED_PROXY_BAR_END'},sourceStoredAt:'2026-12-31T00:00:00Z',registrySha256:'a'.repeat(64),sourceVersion:'b'.repeat(64)};
}
test('all new mapped themes use daily inputs with unchanged R25/R32; old hourly record is identical',()=>{
 const x=fixture(),r=calculateMixedPaidThemes(x);
 assert.equal(r.record.themes.length,plan.themes.length+1);
 assert.ok(validPaidThemeRecord(r.record));
 const old=calculatePaidThemes({...x,registry:{themes:[x.registry.themes[0]]}}).record.themes[0];
 assert.deepEqual(r.record.themes.find(t=>t.id===old.id),old);
 const expected=calculatePaidThemes({...x,series:x.dailySeries,registry:{themes:x.registry.themes.slice(1)}}).record.themes;
 for(const t of expected){const actual=r.record.themes.find(p=>p.id===t.id);assert.deepEqual(actual.history,t.history);assert.equal(actual.sourcePriceMode,PAID_DAILY_MODE);}
});
test('one missing real close does not hide it with hourly data or block unrelated additions',()=>{
 const x=fixture();x.dailySeries.SNSR.pop();const r=calculateMixedPaidThemes(x);
 assert.equal(r.record.themes.some(t=>t.id==='internet-of-things'),false);
 assert.deepEqual(r.record.dataQuality.pendingPublicIds,['internet-of-things']);
 assert.equal(r.record.themes.length,plan.themes.length);
 assert.ok(validPaidThemeRecord(r.record));
});
