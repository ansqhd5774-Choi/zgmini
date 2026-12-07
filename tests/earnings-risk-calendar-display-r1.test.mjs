import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {earningsRiskCalendarDisplayWindow} from '../lib/earnings-risk-calendar-display-r1.mjs';
import {EARNINGS_RISK_HISTORY_KIND} from '../lib/market-score/earnings-recession-history-r1.mjs';

const METHOD='EARNINGS_RECESSION_DIAGNOSTIC_R1';
const asOf='2026-10-20',displayDay='2026-12-07';
const matched=()=>({
 status:'READY',score:84.6875,asOfDate:asOf,methodologyVersion:METHOD,
 riskFactorsMethodologyVersion:METHOD,riskHistoryKind:EARNINGS_RISK_HISTORY_KIND,
 riskTrend:[
  {date:'2026-06-30',score:82.5},
  {date:'2026-09-30',score:83.25},
  {date:asOf,score:84.6875},
 ],
});
const fiscal=()=>({
 status:'READY',score:84.6875,asOfDate:asOf,methodologyVersion:METHOD,
 riskFactorsMethodologyVersion:METHOD,riskHistoryKind:'E1_R4_STORED_PERIOD_CURRENT_VINTAGE_NOT_PIT',
 riskHistoryMode:'CURRENT_VINTAGE_NOT_PIT',riskFactorsSource:'E1_R4_STORED_PC_REPLAY',
 riskFinancialPeriodEnd:'2026-06-30',
 riskTrend:[
  {date:'2025-06-30',score:null},
  {date:'2025-09-30',score:null},
  {date:'2025-12-31',score:null},
  {date:'2026-03-31',score:85.06617038875103},
  {date:'2026-06-30',score:84.6875},
 ],
});

test('matched diagnostic history keeps evaluation dates and adds only an UNKNOWN calendar tail',()=>{
 const p=matched(),before=structuredClone(p);
 const window=earningsRiskCalendarDisplayWindow(p,displayDay,p.riskTrend,'1Y');
 assert.ok(window);
  const oneYearStart=Date.parse('2025-12-07T00:00:00Z');
  assert.deepEqual(window.points,p.riskTrend.filter(row=>Date.parse(row.date+'T00:00:00Z')>=oneYearStart).map(row=>({date:row.date,score:row.score})));
 assert.deepEqual(window.latestPoint,{date:asOf,score:p.score});
 assert.deepEqual(window.retentionSegments,[{
  from:{date:asOf,score:p.score},to:{date:displayDay,score:p.score},
  sourceAt:Date.parse(asOf+'T00:00:00Z'),kind:'UNVERIFIED_RETAINED',
 }]);
 assert.equal(window.tailState,'UNKNOWN');
 assert.equal(window.historyKind,EARNINGS_RISK_HISTORY_KIND);
 assert.equal(window.sourceEndpoint,asOf);
 assert.equal(window.status,'UNVERIFIED_RETAINED');
 assert.deepEqual(window.periods,{week:null,month:null,threeMonth:null,sixMonth:null,year:null});
 assert.equal(window.timeAxis.domain[1],Date.parse(displayDay+'T00:00:00Z'));
 assert.deepEqual(p,before,'diagnostic score and dated stored snapshots remain unchanged');
});

test('fiscal E1-R4 replay keeps quarter-end null slots and never moves the financial endpoint to evaluation day',()=>{
 const p=fiscal(),before=structuredClone(p);
 const window=earningsRiskCalendarDisplayWindow(p,displayDay,
  p.riskTrend.map(row=>({date:row.date,score:row.score})),'1Y');
 const oneYearStart=Date.parse('2025-12-07T00:00:00Z');
 assert.ok(window);
 assert.deepEqual(window.points,p.riskTrend.filter(row=>Date.parse(row.date+'T00:00:00Z')>=oneYearStart).map(row=>({date:row.date,score:row.score})));
 assert.deepEqual(window.latestPoint,{date:'2026-06-30',score:p.score});
 assert.deepEqual(window.retentionSegments,[{
  from:{date:'2026-06-30',score:p.score},to:{date:displayDay,score:p.score},
  sourceAt:Date.parse('2026-06-30T00:00:00Z'),kind:'UNVERIFIED_RETAINED',
 }]);
 assert.equal(window.tailState,'UNKNOWN');
 assert.equal(window.historyKind,'E1_R4_STORED_PERIOD_CURRENT_VINTAGE_NOT_PIT');
 assert.equal(window.sourceEndpoint,'2026-06-30');
  assert.ok(p.riskTrend.some(row=>row.date==='2025-09-30'&&row.score===null),'older fiscal null quarter remains in source history');
 assert.ok(!window.points.some(row=>row.date===asOf));
 assert.deepEqual(window.periods,{week:null,month:null,threeMonth:null,sixMonth:null,year:null});
 assert.deepEqual(p,before,'fiscal source endpoint, missing quarters and stored risk score are immutable');
});

test('a source failure remains SOURCE_FAILED and does not promote the retained line to VERIFIED_HOLD',()=>{
 for(const p of [matched(),fiscal()]){
  const points=p.riskTrend.map(row=>({date:row.date,score:row.score}));
  const window=earningsRiskCalendarDisplayWindow(p,displayDay,points,'1Y',true);
  assert.ok(window);
  assert.equal(window.tailState,'SOURCE_FAILED');
  assert.equal(window.status,'UNVERIFIED_RETAINED');
  assert.equal(window.retentionSegments.at(-1).kind,'UNVERIFIED_RETAINED');
  assert.deepEqual(window.periods,{week:null,month:null,threeMonth:null,sixMonth:null,year:null});
 }
});

test('wrong model, source/history mode, fiscal endpoint, date or score never gets a calendar tail',()=>{
 const invalid=[
  {...matched(),methodologyVersion:'E1-R5'},
  {...matched(),riskFactorsMethodologyVersion:'E1-R5'},
  {...matched(),riskHistoryKind:'UNVERIFIED'},
  {...matched(),riskTrend:[...matched().riskTrend.slice(0,-1),{date:asOf,score:80}]},
  {...matched(),riskTrend:matched().riskTrend.slice(0,-1)},
  {...fiscal(),riskHistoryMode:'CURRENT_VINTAGE'},
  {...fiscal(),riskFactorsSource:'E1_R4_LEGACY_COMPATIBILITY'},
  {...fiscal(),riskFinancialPeriodEnd:'2026-06-29'},
  {...fiscal(),riskTrend:[...fiscal().riskTrend.slice(0,-1),{date:'2026-06-30',score:80}]},
 ];
 for(const p of invalid){
  const points=(p.riskTrend??[]).map(row=>({date:row.date,score:row.score}));
  assert.equal(earningsRiskCalendarDisplayWindow(p,displayDay,points,'1Y'),null);
 }
 assert.equal(earningsRiskCalendarDisplayWindow(matched(),'2026-10-19',matched().riskTrend,'1Y'),null);
 assert.equal(earningsRiskCalendarDisplayWindow(matched(),'2026-02-30',matched().riskTrend,'1Y'),null);
});

test('active risk-only panel wires calendar display additively and preserves fiscal gap and comparison contracts',()=>{
 const panel=readFileSync(new URL('../app/earnings-recession/earnings-risk-only-panel.tsx',import.meta.url),'utf8');
 assert.match(panel,/useChartCalendarDay\(\)/);
 assert.match(panel,/earningsRiskCalendarDisplayWindow\(/);
 assert.match(panel,/data-chart-tail-state=\{calendarWindow\?\.tailState\?\?"NOT_PROJECTED"\}/);
 assert.match(panel,/MarketFearGreedChart data=\{displayTrend\}/);
 assert.match(panel,/timeAxis=\{calendarWindow\?\.timeAxis\}/);
 assert.match(panel,/retentionSegments=\{calendarWindow\?\.retentionSegments as import\("\.\.\/market-fear-greed-chart"\)\.MarketRetentionSegment\[\]\|undefined\}/);
 assert.match(panel,/const fiscalReconstruction=payload\?\.riskHistoryKind==="E1_R4_STORED_PERIOD_CURRENT_VINTAGE_NOT_PIT"/);
  assert.match(panel,/trend\.map\(x=>\(\{label:x.date,value:x.score\}\)\)/);
 assert.match(panel,/\?\{week:null,month:null,threeMonth:null,sixMonth:null,year:null\}/);
 assert.match(panel,/const ending=fiscalReconstruction\?payload\.riskFinancialPeriodEnd:payload\.asOfDate/);
});
