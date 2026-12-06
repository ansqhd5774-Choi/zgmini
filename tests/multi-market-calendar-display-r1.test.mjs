import test from 'node:test';
import assert from 'node:assert/strict';
import {composeMarketCalendarWindows} from '../lib/multi-market-calendar-display-r1.mjs';
import {calendarScoreDisplayWindow} from '../lib/calendar-score-display-window-r1.mjs';
const window=(key,rows,state='UNKNOWN',displayDay='2026-12-06')=>calendarScoreDisplayWindow({key,rows,state,displayDay,period:'1W'});
test('independent market tails do not become another market observation',()=>{
 const a=window('nasdaq',[{date:'2026-12-04',score:40}],'MARKET_CLOSED');
 const b=window('dow',[{date:'2026-12-02',score:60},{date:'2026-12-03',score:null}]);
 const inputs=[{id:'nasdaq',window:a},{id:'dow',window:b}],before=structuredClone(inputs);
 const result=composeMarketCalendarWindows(inputs);
 assert.deepEqual(result.rows,[{date:'2026-12-02',dow:60},{date:'2026-12-03',dow:null},{date:'2026-12-04',nasdaq:40}]);
 assert.equal(result.retentionBySeries.nasdaq[0].kind,'VERIFIED_HOLD');
 assert.equal(result.retentionBySeries.dow[0].kind,'UNVERIFIED_RETAINED');
 assert.deepEqual(inputs,before);
});
test('mismatched domains, duplicate markets and invalid observations fail closed',()=>{
 const a=window('a',[{date:'2026-12-04',score:40}]);
 const b=window('b',[{date:'2026-12-03',score:60}]);
 const pair=x=>[{id:'nasdaq',window:a},{id:'dow',window:x}];
 assert.equal(composeMarketCalendarWindows(pair({...b,timeAxis:{...b.timeAxis,domain:[0,1]}})),null);
 assert.equal(composeMarketCalendarWindows([{id:'nasdaq',window:a},{id:'nasdaq',window:b}]),null);
 assert.equal(composeMarketCalendarWindows(pair({...b,points:[...b.points,...b.points]})),null);
 assert.equal(composeMarketCalendarWindows(pair({...b,points:[{date:'2026-12-07',score:60}]})),null);
 assert.equal(composeMarketCalendarWindows(pair({...b,retentionSegments:[{...b.retentionSegments[0],kind:'invalid'}]})),null);
});
