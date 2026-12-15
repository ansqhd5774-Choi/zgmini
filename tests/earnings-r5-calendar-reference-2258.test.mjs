import test from 'node:test';
import assert from 'node:assert/strict';
import {E1_R5_SCORE_KEYS,E1_R5_WEIGHTS} from '../lib/market-score/earnings-e1-r5.mjs';
import {EARNINGS_REFERENCE_DISPLAY_MODE} from '../lib/economic-earnings-stored-display-r4.mjs';
import {readyEconomicCalendarDisplayWindow} from '../lib/economic-ready-calendar-display-r1.mjs';
const asOf='2026-12-11',fingerprint='a'.repeat(64);
function dateAt(daysBack){return new Date(Date.parse(asOf+'T00:00:00Z')-daysBack*86400000).toISOString().slice(0,10);}
function domain(){
 const indicators=E1_R5_SCORE_KEYS.map(id=>({id,status:'READY',score:70,asOfDate:asOf}));
 const score=indicators.reduce((sum,row)=>sum+E1_R5_WEIGHTS[row.id]*row.score,0);
 const points=Array.from({length:365},(_,i)=>({date:dateAt(365-i),score:65,kind:EARNINGS_REFERENCE_DISPLAY_MODE}));
 points[0]={date:dateAt(365),score:50,kind:'VERIFIED_ACTUAL'};
 points[100]={date:points[100].date,score:null,kind:EARNINGS_REFERENCE_DISPLAY_MODE};
 points.push({date:asOf,score,kind:'VERIFIED_ACTUAL'});
 return {id:'earnings',status:'READY',methodologyVersion:'E1-R5',score,missingFactors:[],indicators,
  trend:[{label:asOf,value:score}],earningsReferenceHistory:{
   mode:EARNINGS_REFERENCE_DISPLAY_MODE,universeMode:'CURRENT_UNIVERSE',methodologyVersion:'E1-R5',
   asOf,sourceFingerprint:fingerprint,actualHistoryMode:'VERIFIED_STORED_E1_R5_SNAPSHOTS',points,
  }};
}
test('earnings READY calendar renders 365-day NOT PIT reference and retains null gaps',()=>{
 const d=domain(),window=readyEconomicCalendarDisplayWindow(d,asOf,asOf,'1Y');
 assert.ok(window);assert.equal(window.reconstructed,true);
 assert.equal(window.points.length,366);
 assert.equal(window.points[0].date,dateAt(365));assert.equal(window.points[0].score,50);
 assert.equal(window.points[100].score,null);
 assert.equal(window.points.at(-1).date,asOf);assert.equal(window.points.at(-1).score,d.score);
 assert.equal(window.periods.year,20);
 assert.equal(window.actualPeriods.year,null,'actual-only comparison is kept distinct');
});
test('invalid earnings reference falls back to existing actual saved chart only',()=>{
 const d=domain();d.earningsReferenceHistory.sourceFingerprint='invalid';
 const window=readyEconomicCalendarDisplayWindow(d,asOf,asOf,'1Y');
 assert.ok(window);assert.notEqual(window.reconstructed,true);
 assert.deepEqual(window.points,[{date:asOf,score:d.score}]);
 assert.equal(window.periods.year,null);
});
test('partial earnings score is not promoted into a reference calendar',()=>{
 const d={id:'earnings',status:'READY',methodologyVersion:'E1-R5',score:null,indicators:[]};
 assert.equal(readyEconomicCalendarDisplayWindow(d,'2026-12-11','2026-12-11','1Y'),null);
});
test('detail panel routes earnings through the ready calendar and labels NOT PIT',async()=>{
 const fs=await import('node:fs');
 const source=fs.readFileSync('app/economic-indicators/economic-detail-panel.tsx','utf8');
 assert.match(source,/readyEconomicCalendarDisplayWindow\(domain,payload\?\.asOfDate/);
 assert.match(source,/earningsReferenceComparisons/);
});
test('dashboard wires earningsReferenceHistory through readyEconomicCalendarDisplayWindow with mini geometry and gap preservation',async()=>{
 const d=domain(),window=readyEconomicCalendarDisplayWindow(d,asOf,asOf,'1Y');
 assert.ok(window?.mini?.path,'1Y earnings mini chart path is built');
 assert.ok(window.mini.path.includes('M'),'mini SVG path contains segments');
 const fs=await import('node:fs');
 const source=fs.readFileSync('app/dashboard-ui.tsx','utf8');
 assert.match(source,/earningsReferenceHistory\?:unknown;/);
 assert.match(source,/readyEconomicCalendarDisplayWindow\(earningsDomain,asOf,calendarDay\?\?asOf/);
 assert.match(source,/r55DomainIds\[index\]==='earnings'\?earningsCalendar:null/);
 assert.match(source,/r55DomainIds\[index\]==='earnings'&&Boolean\(earningsCalendar&&'reconstructed' in earningsCalendar&&earningsCalendar\.reconstructed\)/);
});
