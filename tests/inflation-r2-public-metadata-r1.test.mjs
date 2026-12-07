import test from "node:test";
import assert from "node:assert/strict";
import {projectInflationMethodologyVersion} from "../worker/market-score-r1.mjs";

test("public composite projection preserves Inflation R2 methodologyVersion",()=>{
  const composite=[
    {id:"inflation",status:"READY",score:68.3},
    {id:"breadth",status:"PARTIAL",score:null},
  ];
  const source=[
    {id:"inflation",methodologyVersion:"INFLATION_R2_R29_56"},
    {id:"breadth",methodologyVersion:"B1-R3"},
  ];
  const out=projectInflationMethodologyVersion(composite,source);
  assert.equal(out[0].methodologyVersion,"INFLATION_R2_R29_56");
  assert.deepEqual(out[1],composite[1]);
});

test("inflation methodology projection never fabricates a marker",()=>{
  const out=projectInflationMethodologyVersion(
    [{id:"inflation",status:"PARTIAL",score:null}],
    [{id:"inflation",methodologyVersion:null}],
  );
  assert.equal(out[0].methodologyVersion,null);
});

test("mixed-frequency V2 preserves its actual evaluation date when carried",()=>{
 const source=[{id:"inflation",methodologyVersion:"CM_INFLATION_30_V2",asOfDate:"2026-12-02"}];
 const out=projectInflationMethodologyVersion([{id:"inflation",status:"READY",score:68.3,asOfDate:"2026-12-03"}],source);
 assert.equal(out[0].methodologyVersion,"CM_INFLATION_30_V2");
 assert.equal(out[0].asOfDate,"2026-12-02");
});

import {INFLATION30_WEIGHTS,INFLATION30_BACKCAST_POLICY} from '../lib/market-score/inflation30-v1.mjs';
import {buildCmR1DomainResults} from '../lib/market-score/domain-adapter-r1.mjs';
import {buildCompositeMarketScore} from '../lib/market-score/composite-model-r1.mjs';
test('separate backcast survives public projection but not composite history',()=>{
 const asOfDate='2026-12-04';
 const trend=[{label:'2026-12-03',value:null},{label:asOfDate,value:50}];
 const indicators=Object.entries(INFLATION30_WEIGHTS).map(([id,w])=>({id,weight:w/100,score:50,status:'READY',observationDate:asOfDate}));
 const inflationBackcast={historyMode:'CURRENT_VINTAGE_OBSERVATION_PERIOD_NOT_PIT',lookAheadSafe:false,methodologyVersion:'CM_INFLATION_30_V2',asOfDate,calculatedAt:asOfDate+'T12:00:00.000Z',points:[{label:'2026-12-03',value:40,privateField:'never publish'}],privateField:'never publish'};
 const input={id:'inflation',status:'READY',score:50,trend,indicators,missingFactors:[],freshness:'CURRENT_VINTAGE_ONLY',methodologyVersion:'CM_INFLATION_30_V2',asOfDate,inflationBackcast};
 const domains=buildCmR1DomainResults({publicDomains:{inflation:input}});
 const composite=buildCompositeMarketScore(domains,{updatedAt:asOfDate+'T12:00:00.000Z'});
 const out=projectInflationMethodologyVersion(composite.domains,domains).find(d=>d.id==='inflation');
 assert.deepEqual(out.trend,trend);
 assert.equal(out.score,50);
 assert.equal(out.inflationBackcast.lookAheadSafe,false);
 assert.deepEqual(out.inflationBackcast.points,[{label:'2026-12-03',value:40}]);
 assert.equal(out.inflationBackcast.privateField,undefined);
 assert.equal(composite.domains.find(d=>d.id==='inflation').inflationBackcast,undefined);
});

test('partial historical metadata survives only the inflation display projection',()=>{
 const asOfDate='2026-12-05',day='2025-12-05';
 const trend=[{label:day,value:null},{label:asOfDate,value:50}];
 const indicators=Object.entries(INFLATION30_WEIGHTS).map(([id,w])=>({id,weight:w/100,score:50,status:'READY',observationDate:asOfDate}));
 const inflationBackcast={historyMode:'CURRENT_VINTAGE_OBSERVATION_PERIOD_NOT_PIT',policy:INFLATION30_BACKCAST_POLICY,lookAheadSafe:false,methodologyVersion:'CM_INFLATION_30_V2',asOfDate,calculatedAt:asOfDate+'T12:00:00.000Z',points:[{label:day,value:40,coverage:99,missingFactors:['28'],raw:'private'}]};
 const input={id:'inflation',status:'READY',score:50,trend,indicators,missingFactors:[],freshness:'CURRENT_VINTAGE_ONLY',methodologyVersion:'CM_INFLATION_30_V2',asOfDate,inflationBackcast};
 const domains=buildCmR1DomainResults({publicDomains:{inflation:input}});
 const composite=buildCompositeMarketScore(domains,{updatedAt:asOfDate+'T12:00:00.000Z'});
 const out=projectInflationMethodologyVersion(composite.domains,domains).find(d=>d.id==='inflation');
 assert.deepEqual(out.trend,trend);
 assert.equal(out.score,50);
 assert.equal(out.inflationBackcast.policy,INFLATION30_BACKCAST_POLICY);
 assert.deepEqual(out.inflationBackcast.points,[{label:day,value:40,coverage:99,missingFactors:['28']}]);
 assert.equal(composite.domains.find(d=>d.id==='inflation').inflationBackcast,undefined);
 for(const invalid of [
  {...inflationBackcast,policy:'UNKNOWN'},
  {...inflationBackcast,points:[{label:day,value:40,coverage:98,missingFactors:['28']}]},
  {...inflationBackcast,points:[{label:day,value:40,coverage:96,missingFactors:['22','22']}]},
  {...inflationBackcast,points:[{label:day,value:40,coverage:99,missingFactors:['4']}]},
 ]){
  const projected=projectInflationMethodologyVersion(composite.domains,[{...input,inflationBackcast:invalid}]).find(d=>d.id==='inflation');
  assert.equal(projected.inflationBackcast,undefined);
  assert.equal(projected.score,50);
  assert.deepEqual(projected.trend,trend);
 }
});

import {readyEconomicCalendarDisplayWindow} from '../lib/economic-ready-calendar-display-r1.mjs';
test('approved inflation display comparisons use calendar endpoints, not uncertified tail',()=>{
 const asOfDate='2026-12-05',day='2025-12-05',week='2026-11-28';
 const trend=[{label:day,value:null},{label:week,value:null},{label:asOfDate,value:50}];
 const indicators=Object.entries(INFLATION30_WEIGHTS).map(([id,w])=>({id,weight:w/100,score:50,status:'READY',observationDate:asOfDate}));
 const inflationBackcast={historyMode:'CURRENT_VINTAGE_OBSERVATION_PERIOD_NOT_PIT',policy:INFLATION30_BACKCAST_POLICY,lookAheadSafe:false,methodologyVersion:'CM_INFLATION_30_V2',asOfDate,calculatedAt:asOfDate+'T12:00:00.000Z',points:[{label:day,value:40,coverage:99,missingFactors:['28']},{label:week,value:45,coverage:100,missingFactors:[]}]};
 const input={id:'inflation',status:'READY',score:50,trend,indicators,missingFactors:[],freshness:'CURRENT_VINTAGE_ONLY',methodologyVersion:'CM_INFLATION_30_V2',asOfDate,inflationBackcast};
 const before=structuredClone(input);
 const same=readyEconomicCalendarDisplayWindow(input,asOfDate,asOfDate);
 assert.ok(same);
 assert.deepEqual(same.periods,{week:5,month:null,threeMonth:null,sixMonth:null,year:10});
 assert.equal(same.retentionSegments.length,0);
 assert.deepEqual(same.latestPoint,{date:asOfDate,score:50});
 const later=readyEconomicCalendarDisplayWindow(input,asOfDate,'2026-12-06');
 assert.ok(later);
 assert.deepEqual(later.periods,{week:null,month:null,threeMonth:null,sixMonth:null,year:null});
 assert.equal(later.retentionSegments[0].kind,'UNVERIFIED_RETAINED');
 assert.deepEqual(later.latestPoint,{date:asOfDate,score:50});
 const unapproved=structuredClone(input);
 delete unapproved.inflationBackcast.policy;
 assert.equal(readyEconomicCalendarDisplayWindow(unapproved,asOfDate,asOfDate).periods.year,null);
 const invalid=structuredClone(input);
 invalid.inflationBackcast.points[0].coverage=98;
 assert.equal(readyEconomicCalendarDisplayWindow(invalid,asOfDate,asOfDate).periods.year,null);
 assert.deepEqual(input,before);
});
