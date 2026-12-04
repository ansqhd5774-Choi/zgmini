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
