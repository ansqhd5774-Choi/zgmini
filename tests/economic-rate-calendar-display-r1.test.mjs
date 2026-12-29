import test from 'node:test';
import assert from 'node:assert/strict';
import {economicRateCalendarDisplayWindow as view,rateReleaseBusinessDay,rateExpectedObservation} from '../lib/economic-rate-calendar-display-r1.mjs';
import {verifiedEconomicRateChart} from '../lib/economic-rate-stored-display-r4.mjs';
import {inspectTimeAxisPoint,timeAxisInspectionRows} from '../lib/chart-time-axis-retention-r1.mjs';
const day='2026-12-28';
const fixture=()=>({id:'rates',status:'READY',modelVersion:'RATE_R3',freshness:'CURRENT',score:40,updatedAt:'2026-12-24',missingFactors:[],interpretation:'금리 R3: 정책금리 20% + 2년물 25% + 10년 실질금리 30% + 10Y-3M 장단기 금리차 25%.',indicators:['policy','nominal','real','curve'].map(componentId=>({componentId,status:'READY',score:40,asOfDate:'2026-12-24'})),trend:[{label:'2026-12-21',value:35},{label:'2026-12-24',value:40}]});
test('official Christmas exception separates board and banking days',()=>{
 assert.equal(rateReleaseBusinessDay('2026-12-24'),true);
 assert.equal(rateReleaseBusinessDay('2026-12-24',true),false);
 for(const d of ['2026-12-25','2026-12-26','2026-12-27'])assert.equal(rateReleaseBusinessDay(d),false);
 assert.equal(rateExpectedObservation(day),'2026-12-24');
 assert.equal(rateExpectedObservation('2026-12-29'),'2026-12-28');
 assert.equal(rateExpectedObservation('2028-01-03'),null);
});
test('render-only horizontal tail and exact endpoint hover preserve original observations',()=>{
 const d=fixture(),before=JSON.stringify(d),actual=verifiedEconomicRateChart(d,day,40),v=view(d,day);
 assert.ok(v);assert.deepEqual(v.points,actual);
 assert.deepEqual(v.displayPoints.slice(-5),['24','25','26','27','28'].map(x=>({date:'2026-12-'+x,score:40})));
 assert.equal(v.displayRetentionSegments.length,0);
 assert.deepEqual(inspectTimeAxisPoint(timeAxisInspectionRows(v.displayPoints),v.timeAxis.domain,v.displayRetentionSegments,100,0,100),{date:day,score:40});
 assert.equal(JSON.stringify(d),before);
});
test('failure, stale, mismatch, overdue, unknown and future evaluation fail closed',()=>{
 assert.equal(view(fixture(),day,day,true),null);
 for(const patch of [{freshness:'SOFT_STALE'},{status:'UNAVAILABLE'},{trend:[{label:'2026-12-24',value:39}]},{trend:[{label:'2026-12-23',value:40}]}])assert.equal(view({...fixture(),...patch},day),null);
 assert.equal(view(fixture(),'2026-12-29'),null);
 assert.equal(view(fixture(),day,'2026-12-29'),null);
});
test('new actual observation wins, no synthetic extension over same-day observation',()=>{
 const d=fixture();d.trend.push({label:day,value:40});
 assert.equal(view(d,day),null);
 assert.equal(verifiedEconomicRateChart(d,day,40).at(-1).date,day);
});
