import test from 'node:test';
import assert from 'node:assert/strict';
import {marketInspectionDateIndex,inspectedMarketScores} from '../lib/us-market-inspection-r1.mjs';
const indexes={usa:marketInspectionDateIndex([{date:'2026-10-21',score:20},{date:'2026-10-22',score:35}]),nasdaq:marketInspectionDateIndex([{date:'2026-10-21',score:0}]),dow:marketInspectionDateIndex([{date:'2026-10-22',score:100}]),russell:marketInspectionDateIndex([{date:'2026-10-21',score:26.5},{date:'2026-10-22',score:null}])};
test('exact historical date, zero and missing',()=>{
 assert.deepEqual(inspectedMarketScores(indexes,{date:'2026-10-21'}),{usa:20,nasdaq:0,dow:null,russell:26.5});
 assert.deepEqual(inspectedMarketScores(indexes,{date:'2026-10-22'}),{usa:35,nasdaq:null,dow:100,russell:null});
 assert.deepEqual(inspectedMarketScores(indexes,{date:'2026-10-24'}),{usa:null,nasdaq:null,dow:null,russell:null});
});
test('actual intraday tooltip, New York day, invalid value',()=>{
 assert.deepEqual(inspectedMarketScores(indexes,{date:'2026-10-22T01:30:00Z',score:17.3},'usa'),{usa:17.3,nasdaq:0,dow:null,russell:26.5});
 assert.equal(inspectedMarketScores(indexes,{date:'2026-10-21',score:91.2},'nasdaq').nasdaq,91.2);
 assert.equal(inspectedMarketScores(indexes,{date:'2026-10-21',score:NaN},'usa').usa,null);
});
test('actual plotted comparison row and invalid date',()=>{
 assert.deepEqual(inspectedMarketScores(indexes,{date:'2026-10-21'},null,{usa:21,nasdaq:0}),{usa:21,nasdaq:0,dow:null,russell:26.5});
 assert.deepEqual(inspectedMarketScores(indexes,{date:'invalid',score:10},'usa'),{usa:null,nasdaq:null,dow:null,russell:null});
});

test('weekend and Thanksgiving reference preceding scheduled session only',()=>{
 const data={
  usa:marketInspectionDateIndex([{date:'2026-11-22',score:14.9},{date:'2026-11-26',score:29.5}]),
  nasdaq:marketInspectionDateIndex([{date:'2026-11-20',score:23.2},{date:'2026-11-25',score:24.7},{date:'2026-11-27',score:23.2}]),
  dow:marketInspectionDateIndex([{date:'2026-11-20',score:31},{date:'2026-11-25',score:37}]),
  russell:marketInspectionDateIndex([{date:'2026-11-19',score:12},{date:'2026-11-25',score:0}]),
 };
 assert.deepEqual(inspectedMarketScores(data,{date:'2026-11-22',score:14.9},'usa'),{usa:14.9,nasdaq:23.2,dow:31,russell:null});
 assert.deepEqual(inspectedMarketScores(data,{date:'2026-11-26',score:29.5},'usa'),{usa:29.5,nasdaq:24.7,dow:37,russell:0});
 assert.deepEqual(inspectedMarketScores(data,{date:'2026-11-26'},null,{usa:29.5,nasdaq:null,dow:null,russell:null}),{usa:29.5,nasdaq:24.7,dow:37,russell:0});
 assert.deepEqual(inspectedMarketScores(data,{date:'2026-11-27'}),{usa:null,nasdaq:23.2,dow:null,russell:null});
 assert.deepEqual(inspectedMarketScores(data,{date:'2026-11-23'}),{usa:null,nasdaq:null,dow:null,russell:null});
 assert.deepEqual(inspectedMarketScores(data,{date:'2026-11-26T21:00:00Z',score:29.5},'usa'),{usa:29.5,nasdaq:24.7,dow:37,russell:0});
});
test('a real same-day score wins; no look-ahead or stale missing session fallback',()=>{
 const data={nasdaq:marketInspectionDateIndex([{date:'2026-11-20',score:20},{date:'2026-11-22',score:33},{date:'2026-11-27',score:80}])};
 assert.equal(inspectedMarketScores(data,{date:'2026-11-22'}).nasdaq,33);
 assert.equal(inspectedMarketScores(data,{date:'2026-11-26'}).nasdaq,null);
 assert.equal(inspectedMarketScores(data,{date:'2026-11-21'}).nasdaq,20);
});
