import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {compositeSummaryCalendarWindow,compositeSummaryCalendarPoints} from '../lib/market-score/composite-summary-calendar-axis-r1.mjs';
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');

test('all five multi-day periods anchor to KST current display calendar day, not latest observation',()=>{
 for(const days of [7,30,90,180,365]){
  const w=compositeSummaryCalendarWindow('2026-12-16',days);
  assert.ok(w);
  assert.equal(w.end,Date.parse('2026-12-16T14:59:59.999Z'));
  assert.equal(w.end-w.start,days*86400000);
  const input=[{label:'2026-12-09',value:40},{label:'2026-12-12T12:00:00.000Z',value:44}];
  const before=structuredClone(input);
  const points=compositeSummaryCalendarPoints(input,w);
  assert.ok(points.every(p=>p.label!=='2026-12-16'),'no synthetic current observation');
  assert.deepEqual(input,before,'source histories are immutable');
 }
});
test('no unknown or future archive data becomes an observation, zero remains valid',()=>{
 const w=compositeSummaryCalendarWindow('2026-12-16',7);
 const input=[
  {label:'2026-12-10',value:0},
  {label:'2026-12-12T12:30:00.000Z',value:57},
  {label:'2026-12-16T06:30:00.000Z',value:64},
  {label:'2026-12-16T15:00:00.000Z',value:88},
  {label:'2026-12-17',value:88},
  {label:'2026-02-30',value:22},
  {label:'2026-12-15',value:null},
  {label:'2026-12-15',value:101},
  {label:'2026-12-15',value:NaN},
  {label:'2026-12-01',value:33},
 ];
 assert.deepEqual(compositeSummaryCalendarPoints(input,w),input.slice(0,3));
});
test('bad display clock and 1D/session mode never receive a calendar-axis override',()=>{
 for(const day of ['2026-02-30','2026-13-01','2026-12-16T14:20:00Z',null,undefined,'2026-12-16/'])
  assert.equal(compositeSummaryCalendarWindow(day,7),null);
 for(const period of [1,2,3,31,93,186,366,0,'7',NaN])
  assert.equal(compositeSummaryCalendarWindow('2026-12-16',period),null);
});
test('only composite dashboard passes display clock; tooltip, old data, axis and arrows untouched',()=>{
 const dashboard=read('app/dashboard-ui.tsx'),chart=read('components/dashboard-summary-chart.tsx');
 assert.match(dashboard,/<SummaryTrend regimePoints=\{[^}]+\} data=\{overallTrend\} calendarEndDay=\{calendarDay\}/);
 assert.match(chart,/function timeScaledTrend\(data:DashboardPoint\[\],periodDays:number\)/);
 assert.match(chart,/const window=compositeSummaryCalendarWindow\(calendarEndDay,periodDays\)/);
 assert.match(chart,/const permitted=compositeSummaryCalendarPoints\(data,window\)\?\?\[\]/);
 assert.match(chart,/return \{points,start:window\.start,end:window\.end\}/);
 assert.match(chart,/<Area type="linear" dataKey="value"[^>]*connectNulls=\{true\}/);
 assert.doesNotMatch(chart,/retentionSegments=|verifiedHold=|chartRows\.push\(/);
 assert.doesNotMatch(dashboard,/const overallDayChange=compositeDayDelta\(verifiedOverallHistory,overallRawScore\)/);
 assert.doesNotMatch(dashboard,/const overallPeriodChange=compositePeriodDelta\(verifiedOverallHistory,overallRawScore,periodDays\)/);
});
