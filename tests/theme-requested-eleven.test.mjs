import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {themeEtfDashboardSeries} from '../lib/theme-etf-dashboard.mjs';
import {dashboardThemeLegend} from '../lib/theme-legend-selection.mjs';
import {assignThemeColors} from '../lib/theme-series-colors.mjs';
const review=JSON.parse(fs.readFileSync(new URL('../config/theme-requested-eleven-20261230.json',import.meta.url)));
test('requested ticker exclusions preserve fund identity instead of relabelling closed products',()=>{
 const excluded=new Set(review.excludedETFs.map(e=>e.ticker));
 assert.deepEqual([...excluded].sort(),['BJK','LUX','TEMP','WWOW']);
 assert.equal(new Set(review.themes.map(t=>t.id)).size,10);
 assert.equal(new Set(review.themes.map(t=>t.label)).size,10);
 for(const t of review.themes)for(const e of t.etfs){
  assert.ok(!excluded.has(e.ticker));assert.ok(e.aumUsd>0&&Number.isFinite(e.aumUsd));
  assert.match(e.sourceUrl,/^https:\/\/www\.sec\.gov\/Archives\/edgar\/data\//);
  assert.ok(e.aumAsOf<='2026-12-29');assert.ok(t.scopeNote);
 }
 assert.deepEqual(review.themes.find(t=>t.id==='casino-sports-betting').etfs.map(e=>e.ticker),['BETZ']);
 assert.equal(review.themes.find(t=>t.id==='environmental-services-waste').label,'환경서비스·폐기물');
 assert.deepEqual(review.themes.find(t=>t.id==='data-center-liquid-cooling').etfs.map(e=>e.ticker),['COOL']);
 assert.deepEqual(review.deferredThemes.map(t=>t.label),['명품·프리미엄 소비']);
});
test('expanded paid feed includes all ready themes while unprovided luxury is never invented',()=>{
 const names=[...Array.from({length:29},(_,i)=>'existing-'+i),...review.themes.map(t=>t.label)];
 const feed={version:'ZGMINI_THEME_PAID_HOURLY_V1',status:'READY',observationDate:'2026-12-29',themes:names.map((theme,i)=>({theme,score:20+i,history:[{date:'2026-12-28',score:19+i},{date:'2026-12-29',score:20+i}]}))};
 const {series,data}=themeEtfDashboardSeries(feed);
 assert.equal(series.length,39);assert.equal(data.length,2);
 assert.ok(!series.some(s=>s.id==='명품·프리미엄 소비'));
 assert.equal(new Set(Object.values(assignThemeColors(series.map(s=>s.id),{},()=>.12))).size,39);
 for(const t of review.themes){const hidden=new Set(names.filter(n=>n!==t.label));assert.deepEqual(dashboardThemeLegend(series,hidden).map(s=>s.id),[t.label]);}
 assert.equal(dashboardThemeLegend(series,new Set(names)).length,0);
});
