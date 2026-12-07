import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildWindow,prepareSeries,projectWindow,periodDelta} from '../lib/chart-time-window-r1.mjs';
import {hasChartRetention,validChartRetention,timeAxisInspectionRows,inspectTimeAxisPoint,validCategoricalChartRetention,hasCategoricalChartRetention,categoricalRetentionChartData} from '../lib/chart-time-axis-retention-r1.mjs';
const day=d=>Date.parse(d),domain=[day('2025-12-06'),day('2026-12-06')];
const segment={from:{date:'2026-09-01',score:41.5},to:{date:'2026-12-06',score:41.5},sourceAt:day('2026-09-01'),kind:'OFFICIAL_GAP_RETAINED'};
const data=[{date:'2026-06-01',score:20},{date:'2026-09-01',score:41.5},{date:'2026-10-01',score:null}];
const rows=timeAxisInspectionRows(data),x=d=>(day(d)-domain[0])/(domain[1]-domain[0])*390;
test('calendar contract and observed-only history',()=>{const window=buildWindow({asOf:'2026-12-06',period:'1Y'});assert.deepEqual([window.start,window.end],domain);const source=data.map(p=>({...p,seriesKey:'v1'}));const p=projectWindow(prepareSeries({key:'v1',rows:source}),window,'OFFICIAL_GAP');assert.equal(p.tail.kind,'OFFICIAL_GAP_RETAINED');assert.equal(p.observed.at(-1).score,null);assert.equal(periodDelta(prepareSeries({key:'v1',rows:source}),window,'OFFICIAL_GAP','1W'),null);assert.equal(source.length,3);});
test('retention validates fixed domain, constant score and provenance',()=>{assert.equal(hasChartRetention(domain,[segment]),true);for(const bad of [{...segment,to:{...segment.to,score:50}},{...segment,sourceAt:domain[1]},{...segment,kind:'unknown'},{...segment,to:{...segment.to,date:'2026-12-07'}},{...segment,from:{...segment.from,score:NaN}}])assert.deepEqual(validChartRetention(domain,[bad]),[]);assert.equal(hasChartRetention(undefined,[segment]),false);});
test('numeric inspection never reports retention or null as actual observation',()=>{assert.equal(inspectTimeAxisPoint(rows,domain,[segment],x('2026-06-01'),0,390)?.date,'2026-06-01');assert.equal(inspectTimeAxisPoint(rows,domain,[segment],x('2026-09-01'),0,390)?.date,'2026-09-01');assert.equal(inspectTimeAxisPoint(rows,domain,[segment],x('2026-10-01'),0,390),null);assert.equal(inspectTimeAxisPoint(rows,domain,[segment],390,0,390),null);assert.equal(inspectTimeAxisPoint(rows,domain,[segment],0,0,390),null);assert.equal(inspectTimeAxisPoint(rows,domain,[segment],-1,0,390),null);assert.equal(inspectTimeAxisPoint(rows,domain,[segment],0,0,0),null);assert.equal(inspectTimeAxisPoint([],domain,[segment],200,0,390),null);});
test('old renderer contract remains default and retention does not suppress main stroke',()=>{const source=readFileSync(new URL('../app/market-fear-greed-chart-renderer.tsx',import.meta.url),'utf8');assert.match(source,/calendarAxisInspection=false/);assert.match(source,/stroke=\{lineSegments \? 'none' : color\}/);assert.match(source,/acceptedRetention\.map/);assert.match(source,/connectNulls=\{false\}/);assert.match(source,/gapGuides\.map/);assert.match(source,/numericInspection\?timeAxisInspectionRows\(data\):\[\]/);});

import {economicCalendarReadyIds,readyEconomicCalendarDisplayWindow} from '../lib/economic-ready-calendar-display-r1.mjs';
import {calendarScoreDisplayWindow} from '../lib/calendar-score-display-window-r1.mjs';
test('READY adapter registers every non-breadth economic domain without generic approval bypass',()=>{
 assert.deepEqual(economicCalendarReadyIds,['inflation','employment','rates','credit','growth','consumption','earnings','liquidity','fundFlows','dollarFx','commodities']);
 for(const id of economicCalendarReadyIds){
  assert.equal(readyEconomicCalendarDisplayWindow({id,status:'READY',score:50,trend:[{label:'2026-12-04',value:50}]},'2026-12-04','2026-12-06'),null,id);
  assert.equal(readyEconomicCalendarDisplayWindow({id,status:'PARTIAL',score:50},'2026-12-04','2026-12-06'),null,id);
 }
 assert.equal(readyEconomicCalendarDisplayWindow({id:'__proto__',status:'READY',score:50},'2026-12-04','2026-12-06'),null);
});
test('verified saved history still uses fixed current calendar axis, no inferred release coverage',()=>{
 const rows=[{date:'2026-01-01',score:20},{date:'2026-06-01',score:null},{date:'2026-09-01',score:50}],before=structuredClone(rows);
 const x=calendarScoreDisplayWindow({key:'verified-source',rows,displayDay:'2026-12-06'});
 assert.deepEqual(x.timeAxis.domain,[Date.parse('2025-12-06'),Date.parse('2026-12-06')]);
 assert.deepEqual(x.points,rows);assert.deepEqual(rows,before);
 assert.equal(x.latestPoint.date,'2026-09-01');assert.equal(x.retentionSegments[0].kind,'UNVERIFIED_RETAINED');assert.equal(x.mini.retainedDashed,true);
 assert.deepEqual(x.periods,{week:null,month:null,threeMonth:null,sixMonth:null,year:null});
});

test('verified predecessor coverage is separate left-edge geometry, not an observation',()=>{
 const rows=[{date:'2026-11-27',score:40,holdUntil:'2026-11-29'},{date:'2026-12-01',score:50}];
 const before=structuredClone(rows);
 const x=calendarScoreDisplayWindow({key:'edge',rows,displayDay:'2026-12-05',period:'1W'});
 const edge=x.retentionSegments.find(s=>s.from.date==='2026-11-28');
 assert.deepEqual(edge,{from:{date:'2026-11-28',score:40},to:{date:'2026-11-29',score:40},sourceAt:Date.parse('2026-11-27'),kind:'VERIFIED_HOLD'});
 assert.deepEqual(x.points,[{date:'2026-12-01',score:50}]);
 assert.equal(inspectTimeAxisPoint(timeAxisInspectionRows(x.points),x.timeAxis.domain,x.retentionSegments,0,0,390),null);
 assert.deepEqual(rows,before);
 const unverified=calendarScoreDisplayWindow({key:'edge',rows:rows.map(({date,score})=>({date,score})),displayDay:'2026-12-05',period:'1W'});
 assert.equal(unverified.retentionSegments.some(s=>s.from.date==='2026-11-28'),false);
});

test('retention exclusion does not suppress actual points before rendered segment start',()=>{
 const domain=[day('2026-12-01'),day('2026-12-11')];
 const data=[{date:'2026-12-02',score:30},{date:'2026-12-04',score:40},{date:'2026-12-10',score:60}];
 const segment={from:{date:'2026-12-06',score:40},to:{date:'2026-12-08',score:40},sourceAt:day('2026-12-04'),kind:'VERIFIED_HOLD'};
 const rows=timeAxisInspectionRows(data);
 const x=d=>(day(d)-domain[0])/(domain[1]-domain[0])*390;
 assert.equal(inspectTimeAxisPoint(rows,domain,[segment],x('2026-12-05'),0,390)?.date,'2026-12-04');
 assert.equal(inspectTimeAxisPoint(rows,domain,[segment],x('2026-12-07'),0,390),null);
 assert.equal(inspectTimeAxisPoint(rows,domain,[segment],x('2026-12-10'),0,390)?.date,'2026-12-10');
});

test('categorical retention extends only display slots and never creates a score observation',()=>{
 const points=[{date:'2026-12-04',score:41.5},{date:'2026-12-01',score:null}],before=structuredClone(points);
 const held={from:{date:'2026-12-04',score:41.5},to:{date:'2026-12-07',score:41.5},sourceAt:day('2026-12-04'),kind:'UNVERIFIED_RETAINED'};
 assert.equal(hasCategoricalChartRetention([held]),true);
 assert.deepEqual(validCategoricalChartRetention([held]),[held]);
 const rows=categoricalRetentionChartData(points,[held]);
 assert.deepEqual(rows,[{date:'2026-12-01',score:null},{date:'2026-12-04',score:41.5},{date:'2026-12-07',score:null,displayOnly:true}]);
 assert.deepEqual(points,before);
 assert.equal(rows.filter(row=>typeof row.score==='number').length,1);
 assert.equal(rows.at(-1).displayOnly,true);
});
test('categorical retention rejects invalid dates, changing score and unknown kind',()=>{
 const good={from:{date:'2026-12-04',score:41.5},to:{date:'2026-12-07',score:41.5},sourceAt:day('2026-12-04'),kind:'UNVERIFIED_RETAINED'};
 for(const bad of [{...good,to:{...good.to,date:'2026-02-30'}},{...good,to:{...good.to,score:42}},{...good,sourceAt:day('2026-12-05')},{...good,kind:'UNKNOWN'},{...good,to:{...good.to,date:'2026-12-03'}}])assert.deepEqual(validCategoricalChartRetention([bad]),[]);
});
