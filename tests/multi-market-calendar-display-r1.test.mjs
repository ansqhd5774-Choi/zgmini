import test from 'node:test';
import assert from 'node:assert/strict';
import {composeMarketCalendarWindows,marketObservedSegments} from '../lib/multi-market-calendar-display-r1.mjs';
const ms=day=>Date.parse(day+'T00:00:00Z');
const axis={domain:[ms('2026-12-09'),ms('2026-12-16')],ticks:[ms('2026-12-09'),ms('2026-12-16')],labels:new Map()};
const make=(id,points,retentionSegments=[])=>({id,window:{timeAxis:axis,points,retentionSegments}});
test('numeric multi-market calendar combines only real observations on shared date axis',()=>{
 const n=make('nasdaq',[{date:'2026-12-10',score:50},{date:'2026-12-14',score:60}]);
 const d=make('dow',[{date:'2026-12-11',score:70},{date:'2026-12-14',score:75}]);
 const original=structuredClone([n.window.points,d.window.points]);
 const result=composeMarketCalendarWindows([n,d]);
 assert.ok(result);
 assert.equal(result.timeAxis,axis);
 assert.deepEqual(result.rows,[
  {date:'2026-12-10',nasdaq:50},
  {date:'2026-12-11',dow:70},
  {date:'2026-12-14',nasdaq:60,dow:75}]);
 assert.deepEqual([n.window.points,d.window.points],original);
 assert.equal(result.rows.some(p=>p.date==='2026-12-16'),false);
});
test('an explicit null market session splits only that series; unknown slots are never numeric',()=>{
 const n=make('nasdaq',[{date:'2026-12-10',score:50},{date:'2026-12-11',score:null},{date:'2026-12-14',score:60}]);
 const d=make('dow',[{date:'2026-12-10',score:20},{date:'2026-12-11',score:21},{date:'2026-12-14',score:22}]);
 const result=composeMarketCalendarWindows([n,d]);
 assert.ok(result);
 assert.deepEqual(marketObservedSegments(result.rows,'nasdaq'),[]);
 assert.equal(marketObservedSegments(result.rows,'dow').length,2);
 assert.equal(result.rows.find(p=>p.date==='2026-12-11').nasdaq,null);
});
test('validated retained tails keep per-market provenance without becoming scored observations',()=>{
 const hold={from:{date:'2026-12-14',score:60},to:{date:'2026-12-16',score:60},sourceAt:ms('2026-12-14'),kind:'UNVERIFIED_RETAINED'};
 const result=composeMarketCalendarWindows([
  make('nasdaq',[{date:'2026-12-14',score:60}],[hold]),
  make('russell',[{date:'2026-12-14',score:20}])]);
 assert.ok(result);
 assert.deepEqual(result.retentionBySeries.nasdaq,[hold]);
 assert.deepEqual(result.retentionBySeries.russell,[]);
 assert.equal(result.rows.at(-1).date,'2026-12-14');
});
test('rejects collisions, inconsistent axes, out-of-range dates and fabricated values',()=>{
 const n=make('nasdaq',[{date:'2026-12-14',score:60}]);
 const d=make('dow',[{date:'2026-12-14',score:70}]);
 const bad=[
  [n,n],
  [n,make('unknown',[{date:'2026-12-14',score:70}])],
  [n,{...d,window:{...d.window,timeAxis:{...axis,domain:[ms('2026-12-10'),ms('2026-12-16')]}}}],
  [n,make('dow',[{date:'2026-12-17',score:70}])],
  [n,make('dow',[{date:'2026-12-14',score:101}])],
  [n,make('dow',[{date:'2026-12-14',score:70},{date:'2026-12-14',score:71}])],
  [n,make('dow',[{date:'not-date',score:70}])],
  [n,make('dow',[{date:'2026-12-14',score:70}],[{from:{date:'2026-12-14',score:70},to:{date:'2026-12-16',score:71},sourceAt:ms('2026-12-14'),kind:'VERIFIED_HOLD'}])]
 ];
 for(const inputs of bad)assert.equal(composeMarketCalendarWindows(inputs),null);
 assert.equal(composeMarketCalendarWindows([n]),null);
 assert.equal(composeMarketCalendarWindows([n,d,d,d,d]),null);
});

test('missing market observation at another market session splits that market line',()=>{
 const n=make('nasdaq',[{date:'2026-12-10',score:50},{date:'2026-12-14',score:60}]);
 const d=make('dow',[{date:'2026-12-10',score:20},{date:'2026-12-11',score:21},{date:'2026-12-14',score:22}]);
 const combined=composeMarketCalendarWindows([n,d]);
 assert.ok(combined);
 assert.equal(marketObservedSegments(combined.rows,'nasdaq').length,0);
 assert.equal(marketObservedSegments(combined.rows,'dow').length,2);
});
