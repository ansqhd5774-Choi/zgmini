import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {readyEconomicCalendarDisplayWindow} from '../lib/economic-ready-calendar-display-r1.mjs';

const interpretation='금리 R3: 정책금리 20% + 2년물 25% + 10년 실질금리 30% + 10Y-3M 장단기 금리차 25%. 0=극단적 금리 스트레스, 100=매우 완화적.';
const rateDomain=()=>({
 id:'rates',status:'READY',score:55,modelVersion:'RATE_R3',freshness:'CURRENT',
 interpretation,updatedAt:'2026-12-06',missingFactors:[],
 indicators:['policy','nominal','real','curve'].map(componentId=>({
  componentId,status:'READY',score:55,asOfDate:'2026-12-03',
  sourceKey:componentId==='policy'?'EFFR.targetRateFrom/targetRateTo':'H15',
  valueType:componentId==='policy'?'range':'number',
 })),
 trend:[
  {label:'2026-11-27',value:53},
  {label:'2026-12-03',value:54},
 ],
});

test('RATE_R3 with verified asynchronous source dates extends only display geometry to current day',()=>{
 const domain=rateDomain(),before=structuredClone(domain);
 const window=readyEconomicCalendarDisplayWindow(domain,'2026-12-06','2026-12-07','1W');
 assert.ok(window);
 assert.deepEqual(window.points,[{date:'2026-12-03',score:54}]);
 assert.deepEqual(window.latestPoint,{date:'2026-12-03',score:54});
 assert.deepEqual(window.retentionSegments,[{
  from:{date:'2026-12-03',score:54},
  to:{date:'2026-12-07',score:54},
  sourceAt:Date.parse('2026-12-03T00:00:00Z'),kind:'UNVERIFIED_RETAINED',
 }]);
 assert.equal(window.status,'UNVERIFIED_RETAINED');
 assert.deepEqual(window.periods,{week:null,month:null,threeMonth:null,sixMonth:null,year:null});
 assert.deepEqual(domain,before,'display projection must not mutate the stored rate domain');
});

test('RATE_R3 does not fabricate an endpoint when stored history is absent or invalid',()=>{
 for(const trend of [[],[{label:'2026-02-30',value:54}]]){
  const domain={...rateDomain(),trend};
  assert.equal(readyEconomicCalendarDisplayWindow(domain,'2026-12-06','2026-12-07','1W'),null);
 }
});

test('RATE_R3 still rejects invalid score provenance, model, or non-READY source state',()=>{
 for(const patch of [
  {modelVersion:'RATE_R2'},
  {status:'PARTIAL'},
  {freshness:'HARD_STALE'},
  {indicators:rateDomain().indicators.map((x,i)=>i===0?{...x,status:'PARTIAL'}:x)},
 ]){
  assert.equal(readyEconomicCalendarDisplayWindow({...rateDomain(),...patch},'2026-12-06','2026-12-07','1W'),null);
 }
});

test('RATE_R3 verified same-day point must still match the published headline',()=>{
 const domain=rateDomain();
 domain.trend.push({label:'2026-12-06',value:54});
 assert.equal(readyEconomicCalendarDisplayWindow(domain,'2026-12-06','2026-12-07','1W'),null);
});

test('economic detail connects RATE_R3 calendar projection to numeric date axis and display-only retention renderer props',()=>{
 const detail=readFileSync(new URL('../app/economic-indicators/economic-detail-panel.tsx',import.meta.url),'utf8');
 const renderer=readFileSync(new URL('../app/market-fear-greed-chart-renderer.tsx',import.meta.url),'utf8');
 assert.match(detail,/readyEconomicCalendarDisplayWindow\(domain,payload\?\.asOfDate,calendarDay\?\?payload\?\.asOfDate,"1Y",Boolean\(error\),liquidityDiagnostic\)/);
 assert.match(detail,/const calendarWindow=consumptionWindow\?\?breadthWindow\?\?readyCalendarWindow/);
 assert.match(detail,/const displayChart:MarketFearGreedChartPoint\[\]=calendarWindow\?\.points\?\?chart/);
 assert.match(detail,/timeAxis=\{calendarWindow\?\.timeAxis\} retentionSegments=\{calendarWindow\?\.retentionSegments/);
 assert.match(detail,/calendarAxisInspection=\{Boolean\(calendarWindow\)\}/);
 assert.match(detail,/id!=="rates"\|\|\(score!==null&&rateChartCurrent\)/);
 assert.match(renderer,/ticks=\{timeAxis\?\.ticks\?\?axisTicks\}/);
 assert.match(renderer,/validChartRetention\(timeAxis\?\.domain,retentionSegments\)/);
 assert.match(renderer,/timeAxisInspectionRows\(data\)/);
});
