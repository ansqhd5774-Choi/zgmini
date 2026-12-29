import test from 'node:test';
import assert from 'node:assert/strict';
import {dollarFxExpectedObservation,economicDollarFxCalendarDisplayWindow} from '../lib/economic-dollar-fx-calendar-display-r1.mjs';
const at=s=>Date.parse(s);
test('H10 winter cutoff and Christmas observation',()=>{
 assert.equal(dollarFxExpectedObservation('2026-12-29',at('2026-12-28T21:14:59Z')),'2026-12-18');
 assert.equal(dollarFxExpectedObservation('2026-12-29',at('2026-12-28T21:15:00Z')),'2026-12-24');
 assert.equal(dollarFxExpectedObservation('2026-12-29',at('2026-12-29T07:00:00Z')),'2026-12-24');
});
test('weekend, summer cutoff and unknown holiday schedule',()=>{
 assert.equal(dollarFxExpectedObservation('2026-12-27',at('2026-12-27T12:00:00Z')),'2026-12-18');
 assert.equal(dollarFxExpectedObservation('2026-06-09',at('2026-06-08T20:14:59Z')),'2026-05-29');
 assert.equal(dollarFxExpectedObservation('2026-06-09',at('2026-06-08T20:15:00Z')),'2026-06-05');
 assert.equal(dollarFxExpectedObservation('2026-09-08',at('2026-09-08T12:00:00Z')),null);
 assert.equal(dollarFxExpectedObservation('2028-01-04',at('2028-01-04T12:00:00Z')),null);
});
const names=['달러 수준 부담','단기 달러 모멘텀','중기 달러 모멘텀','달러 변동성'];
function fixture(day='2026-12-24'){
 return {id:'dollarFx',methodologyVersion:'DOLLAR_FX_R54_1',status:'READY',score:27,observationDate:day,updatedAt:day,missingFactors:[],scoreComparisons:{week:5.1,month:5.7,threeMonth:-9.5,sixMonth:2.1,year:-35.7},indicators:names.map((name,i)=>({id:'dollar-fx-54-'+(i+1),name,source:'Federal Reserve Broad Dollar Index / DTWEXBGS',status:'READY',observationDate:day,score:27,value:100})),trend:[{date:'2026-12-17',score:22},{date:day,score:27}]};
}
test('verified display tail does not mutate stored data or five comparisons',()=>{
 const d=fixture(),before=structuredClone(d);
 const v=economicDollarFxCalendarDisplayWindow(d,'2026-12-29','2026-12-29',false,at('2026-12-29T07:00:00Z'));
 assert.ok(v);assert.deepEqual(v.displayPoints.at(-1),{date:'2026-12-29',score:27});
 assert.equal(v.points.at(-1).date,'2026-12-24');
 assert.ok(v.retentionSegments.some(s=>s.kind==='VERIFIED_HOLD'&&s.to.date==='2026-12-29'));
 assert.deepEqual(d,before);
});
test('overdue, source failure and non-ready fail closed',()=>{
 const now=at('2026-12-29T07:00:00Z'),day='2026-12-29';
 assert.equal(economicDollarFxCalendarDisplayWindow(fixture('2026-12-18'),day,day,false,now),null);
 assert.equal(economicDollarFxCalendarDisplayWindow(fixture(),day,day,true,now),null);
 assert.equal(economicDollarFxCalendarDisplayWindow({...fixture(),status:'PARTIAL'},day,day,false,now),null);
});
