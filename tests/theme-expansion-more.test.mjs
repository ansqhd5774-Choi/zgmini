import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {themeEtfDashboardSeries} from '../lib/theme-etf-dashboard.mjs';
import {dashboardThemeLegend} from '../lib/theme-legend-selection.mjs';
import {assignThemeColors} from '../lib/theme-series-colors.mjs';
const added=JSON.parse(fs.readFileSync(new URL('../config/theme-expansion-more-20261229.json',import.meta.url)));
const prior=JSON.parse(fs.readFileSync(new URL('../config/theme-expansion-20261229.json',import.meta.url)));

test('additional themes have independent identity and dated USD issuer evidence',()=>{
 const ids=added.themes.map(t=>t.id),names=added.themes.map(t=>t.label);
 assert.equal(new Set(ids).size,7);assert.equal(new Set(names).size,7);
 for(const t of added.themes){
  assert.ok(!prior.themes.some(p=>p.id===t.id||p.label===t.label));
  assert.ok(t.scopeNote&&t.etfs.length);
  assert.equal(new Set(t.etfs.map(e=>e.ticker)).size,t.etfs.length);
  for(const e of t.etfs){
   assert.ok(Number.isFinite(e.aumUsd)&&e.aumUsd>0);
   assert.ok(/^\d{4}-\d{2}-\d{2}$/.test(e.aumAsOf)&&e.aumAsOf<='2026-12-28');
   assert.match(e.sourceUrl,/^https:\/\/www\.sec\.gov\/Archives\/edgar\/data\//);
   assert.match(e.holdingsUrl,/^https:\/\//);assert.equal(e.operatorGrade,'A');
  }
 }
 assert.notEqual(added.themes.find(t=>t.id==='lithium-battery').label,'전고체 배터리');
});

test('30 live-shaped themes remain selectable without restoring deselected defaults',()=>{
 const names=[...Array.from({length:23},(_,i)=>'existing-'+i),...added.themes.map(t=>t.label)];
 const feed={version:'ZGMINI_THEME_PAID_HOURLY_V1',status:'READY',observationDate:'2026-12-28',
  themes:names.map((theme,i)=>({theme,score:20+i,history:[{date:'2026-12-24',score:19+i},{date:'2026-12-28',score:20+i}]}))};
 const {series}=themeEtfDashboardSeries(feed);
 assert.equal(series.length,30);
 const colors=assignThemeColors(series.map(s=>s.id),{},()=>.123456);
 assert.equal(new Set(Object.values(colors)).size,30);
 for(const name of added.themes.map(t=>t.label)){
  const hidden=new Set(names.filter(n=>n!==name));
  assert.deepEqual(dashboardThemeLegend(series,hidden).map(s=>s.id),[name]);
 }
 assert.equal(dashboardThemeLegend(series,new Set(names)).length,0);
});
