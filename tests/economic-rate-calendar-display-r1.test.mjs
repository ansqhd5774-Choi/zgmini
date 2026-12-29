import test from 'node:test';
import assert from 'node:assert/strict';
import {economicRateCalendarDisplayWindow as view,rateReleaseBusinessDay,rateExpectedObservation,rateDueSourceDates,verifiedRateSourceDates} from '../lib/economic-rate-calendar-display-r1.mjs';
import {verifiedEconomicRateChart} from '../lib/economic-rate-stored-display-r4.mjs';
import {inspectTimeAxisPoint,timeAxisInspectionRows} from '../lib/chart-time-axis-retention-r1.mjs';
const day='2026-12-28';
const fixture=()=>({sourcePublicationKinds:{policy:'NYFED_EFFR',nominal:'FED_BOARD_H15',real:'FED_BOARD_H15',curveTen:'FED_BOARD_H15',curveThree:'FED_BOARD_H15',curve:'DERIVED_INTERSECTION'},sourceObservationDates:{policy:'2026-12-24',nominal:'2026-12-23',real:'2026-12-23',curveTen:'2026-12-23',curveThree:'2026-12-23',curve:'2026-12-23'},id:'rates',status:'READY',modelVersion:'RATE_R3',freshness:'CURRENT',score:40,updatedAt:'2026-12-24',missingFactors:[],interpretation:'금리 R3: 정책금리 20% + 2년물 25% + 10년 실질금리 30% + 10Y-3M 장단기 금리차 25%.',indicators:['policy','nominal','real','curve'].map(componentId=>({componentId,status:'READY',score:40,asOfDate:'2026-12-24'})),trend:[{label:'2026-12-21',value:35},{label:'2026-12-24',value:40}]});
test('official Christmas exception separates board and banking days',()=>{
 assert.equal(rateReleaseBusinessDay('2026-12-24'),true);
 assert.equal(rateReleaseBusinessDay('2026-12-24',true),false);
 for(const d of ['2026-12-25','2026-12-26','2026-12-27'])assert.equal(rateReleaseBusinessDay(d),false);
 assert.equal(rateExpectedObservation(day),'2026-12-24');
 assert.equal(rateExpectedObservation('2026-12-29',Date.parse('2026-12-29T02:00:00Z')),'2026-12-24');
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
 assert.equal(view(fixture(),'2026-12-29','2026-12-29',false,Date.parse('2026-12-29T03:00:00Z')),null);
 assert.equal(view(fixture(),day,'2026-12-29',false,Date.parse('2026-12-29T03:00:00Z')),null);
});
test('new actual observation wins, no synthetic extension over same-day observation',()=>{
 const d=fixture();d.trend.push({label:day,value:40});
 assert.equal(view(d,day,day,false,Date.parse('2026-12-28T14:01:00Z')),null);
 assert.equal(verifiedEconomicRateChart(d,day,40).at(-1).date,day);
});

test('New York publication cutoffs are independent of KST rollover',()=>{
 const early=Date.parse('2026-12-28T13:59:00Z'),effr=Date.parse('2026-12-28T14:01:00Z');
 const before=rateDueSourceDates(day,early),after=rateDueSourceDates(day,effr);
 assert.equal(before.policy,'2026-12-23');
 assert.equal(after.policy,'2026-12-24');
 assert.equal(after.nominal,'2026-12-23','Board release postponed on 2026-12-24');
 assert.equal(view(fixture(),day,day,false,early),null,'no forward hold before EFFR deadline');
 assert.ok(view(fixture(),day,day,false,effr));
 const h15Before=rateDueSourceDates('2026-12-29',Date.parse('2026-12-28T21:14:00Z'));
 const h15After=rateDueSourceDates('2026-12-29',Date.parse('2026-12-28T21:16:00Z'));
 assert.equal(h15Before.nominal,'2026-12-23');
 assert.equal(h15After.nominal,'2026-12-28');
 assert.equal(h15After.policy,'2026-12-24');
 const effrBefore=rateDueSourceDates('2026-12-29',Date.parse('2026-12-29T13:59:00Z'));
 const effrAfter=rateDueSourceDates('2026-12-29',Date.parse('2026-12-29T14:01:00Z'));
 assert.equal(effrBefore.policy,'2026-12-24');
 assert.equal(effrAfter.policy,'2026-12-28');
 assert.equal(effrAfter.nominal,'2026-12-28');
});
test('independent source metadata, missing releases and cross-factor asynchrony fail closed',()=>{
 assert.deepEqual(verifiedRateSourceDates(fixture(),day),fixture().sourceObservationDates);
 for(const key of Object.keys(fixture().sourceObservationDates)){
  for(const bad of [null,'2026-12-22','2026-12-29','2026-02-30']){
   const d=fixture();d.sourceObservationDates[key]=bad;
   assert.equal(view(d,day),null,key+'='+bad);
  }
 }
 for(const bad of [null,{},[],{policy:'2026-12-24'}]){
  const d=fixture();d.sourceObservationDates=bad;assert.equal(view(d,day),null);
 }
 const d=fixture();d.sourceObservationDates.policy='2026-12-23';
 assert.equal(view(d,day),null,'target-rate display date must never substitute EFFR date');
});
test('asynchronous December 29 release holds new last observation without reweighting',()=>{
 const at=Date.parse('2026-12-29T03:00:00Z'),d=fixture();
 d.sourceObservationDates={policy:'2026-12-24',nominal:'2026-12-28',real:'2026-12-28',curveTen:'2026-12-28',curveThree:'2026-12-28',curve:'2026-12-28'};
 d.trend.push({label:'2026-12-28',value:40});d.updatedAt='2026-12-28';
 const saved=JSON.stringify(d),v=view(d,'2026-12-28','2026-12-29',false,at);
 assert.ok(v);assert.equal(v.points.at(-1).date,'2026-12-28');
 assert.equal(v.displayPoints.at(-1).date,'2026-12-29');
 assert.deepEqual(inspectTimeAxisPoint(timeAxisInspectionRows(v.displayPoints),v.timeAxis.domain,v.displayRetentionSegments,100,0,100),{date:'2026-12-29',score:40});
 assert.equal(JSON.stringify(d),saved);
});

test('Treasury XML December 24 observation is distinct from closed Board H.15',()=>{
 const d=fixture();
 for(const key of ['nominal','real','curveTen','curveThree']){
  d.sourcePublicationKinds[key]='TREASURY_XML';
  d.sourceObservationDates[key]='2026-12-24';
 }
 d.sourceObservationDates.curve='2026-12-24';
 const at=Date.parse('2026-12-28T14:01:00Z');
 const expected=rateDueSourceDates(day,at,d.sourcePublicationKinds);
 assert.deepEqual(expected,d.sourceObservationDates);
 assert.ok(view(d,day,day,false,at),'24 Dec verified Treasury quotes must not be treated as missing H.15');
 const missing=structuredClone(d);missing.sourceObservationDates.real='2026-12-23';
 assert.equal(view(missing,day,day,false,at),null,'Treasury source missing latest due observation');
 const unknown=structuredClone(d);unknown.sourcePublicationKinds.real='UNKNOWN';
 assert.equal(view(unknown,day,day,false,at),null,'unapproved provenance');
 const missingKind=structuredClone(d);delete missingKind.sourcePublicationKinds;
 assert.equal(view(missingKind,day,day,false,at),null,'missing transport identity');
});
test('mixed H15/Treasury curve is an intersection, not a fictional newer point',()=>{
 const d=fixture(),at=Date.parse('2026-12-28T14:02:00Z');
 d.sourcePublicationKinds.curveTen='TREASURY_XML';
 d.sourceObservationDates.curveTen='2026-12-24';
 // Curve intersection remains Dec 23 because the 3-month H.15 leg is closed.
 assert.equal(rateDueSourceDates(day,at,d.sourcePublicationKinds).curve,'2026-12-23');
 assert.deepEqual(verifiedRateSourceDates(d,day,at),d.sourceObservationDates);
 assert.ok(view(d,day,day,false,at));
 d.sourceObservationDates.curve='2026-12-24';
 assert.equal(view(d,day,day,false,at),null,'intersection date cannot jump to newer leg');
});
