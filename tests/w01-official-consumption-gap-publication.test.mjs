import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {consumptionAcceptedDisplayWindow} from '../lib/consumption-accepted-display-window.mjs';
import {verifiedConsumptionGapDisplay,verifiedEconomicConsumptionChart,verifiedEconomicConsumptionScore,consumptionGapDisplayIndicators,consumptionGapGuides} from '../lib/economic-consumption-stored-display-r4.mjs';
import {projectOfficialConsumptionGapDisplay,hasOfficialConsumptionGap,R5_OFFICIAL_GAP} from '../worker/consumption-r5-reader.mjs';
import {calculateConsumptionR5} from '../lib/market-score/consumption-r5.mjs';
import {DOMAIN_WEIGHTS,COMPOSITE_MODEL_VERSION,buildCompositeMarketScore} from '../lib/market-score/composite-model-r1.mjs';
import {INFLATION30_WEIGHTS} from '../lib/market-score/inflation30-v1.mjs';
import {isOfficialConsumptionGapPartialMarket,assertCompleteMarket} from '../worker/market-publication-validation.mjs';
import {marketPlan} from '../scripts/pc-writer/publish.mjs';
const asOf='2026-12-04';
const ids=[
 'realPce','realPcePerCapita','realIncome','employmentRatio','realPayroll',
 'savingRate','consumerDebtService','consumerDelinquency','realGoods','realServices',
 'category1','category2','privateEmployment','weeklyEarnings','cpi',
];
function pending(){
 const series=Object.fromEntries(ids.map(id=>[id,Array.from({length:166},(_,i)=>{
  const date=new Date(Date.UTC(2013,i,1)).toISOString().slice(0,10);
  return {observationDate:date,availableDate:date,value:100*Math.exp(i*.002)};
 })]));
 for(const id of ['employmentRatio','realPayroll','cpi'])series[id].find(r=>r.observationDate==='2025-10-01').value=null;
 return {storedAt:Date.parse('2026-12-04T06:43:11Z'),body:{series,categoryIds:['category1','category2']}};
}
test('only the exact official null YoY observations qualify; numeric result stays null',()=>{
 const p=pending(),before=structuredClone(p);
 const calc=calculateConsumptionR5(p.body,{asOfDate:asOf,allowOfficialPriorGapRenorm:false});
 assert.equal(calc.updatedAt,'2026-10-01');
 assert.equal(calc.score,null);
 assert.deepEqual(calc.missingFactors,['employment','payroll']);
 assert.equal(hasOfficialConsumptionGap(p,asOf),true);
 assert.deepEqual(p,before);
});
test('unrelated missing data, missing release, stale pending, future pending, another month and imputation cannot qualify',()=>{
 for(const change of [
 p=>p.storedAt-=8*86400000,p=>p.storedAt=Date.parse('2026-12-06'),
 p=>p.body.series.employmentRatio.find(r=>r.observationDate==='2025-10-01').value=10,
 p=>p.body.series.cpi.find(r=>r.observationDate==='2025-10-01').availableDate='2027-01-01',
 p=>p.body.series.privateEmployment.at(-1).value=null,
 p=>p.body.series.realIncome.at(-1).value=null,
 p=>p.body.series.realPce.pop(),
 p=>p.body.series.realPayroll.splice(p.body.series.realPayroll.findIndex(r=>r.observationDate==='2025-10-01'),1),
 ]){const p=pending();change(p);assert.equal(hasOfficialConsumptionGap(p,asOf),false);}
});
function partial(){
 const base=buildCompositeMarketScore(DOMAIN_WEIGHTS.map(d=>d.id==='consumption'?{id:d.id,status:'PARTIAL',score:null,missingFactors:['R5_COLLECTION_STALE',R5_OFFICIAL_GAP]}:{id:d.id,status:'READY',score:50}),{updatedAt:asOf+'T06:00:00Z'});
 return {status:'SUCCESS',...base,asOfDate:asOf,domains:base.domains.map(d=>d.id==='consumption'?{...d,methodologyVersion:'CONSUMPTION_R5',asOfDate:asOf,historyMode:'CURRENT_VINTAGE_ONLY',lookAheadSafe:false}:d.id==='inflation'?{...d,methodologyVersion:'CM_INFLATION_30_V2',asOfDate:asOf,freshness:'CURRENT_VINTAGE_ONLY',trend:[{date:asOf,score:50}],indicators:Object.entries(INFLATION30_WEIGHTS).map(([id,w])=>({id,status:'READY',weight:w/100,score:50,observationDate:asOf}))}:d)};
}
test('exact V2 verified independent domains through the original CAS publication plan',()=>{
 const body=partial();
 assert.equal(body.dataQuality.coverageWeight,93);
 assert.equal(body.overall.score,null);
 assert.equal(body.dataQuality.reweighted,false);
 assert.equal(isOfficialConsumptionGapPartialMarket(body),true);
 assert.doesNotThrow(()=>assertCompleteMarket(body));
 const plan=marketPlan(body,Date.parse(asOf+'T06:00:00Z'),'test-lease',-1);
 assert.match(plan[0].sql,/lease_id=\?/);
 assert.match(plan[0].sql,/stored_at/);
 assert.equal(plan.filter(r=>r.sql.includes('INSERT INTO market_public_snapshots_v1')).length,2);
});
test('reject generic stale, other gaps, stale V2, extra missing domains, invalid weights, invented total, rights violation',()=>{
 const changes=[
 b=>b.domains.find(d=>d.id==='consumption').missingFactors.pop(),
 b=>b.domains.find(d=>d.id==='consumption').score=0,
 b=>b.domains.find(d=>d.id==='consumption').trend=[{value:20}],
 b=>b.domains.find(d=>d.id==='rates').status='PARTIAL',
 b=>b.domains.find(d=>d.id==='inflation').methodologyVersion='CM_INFLATION_30_V1',
 b=>b.domains.find(d=>d.id==='inflation').indicators.pop(),
 b=>b.domains.find(d=>d.id==='inflation').asOfDate='2026-12-03',
 b=>b.domains.find(d=>d.id==='inflation').trend=[],
 b=>b.domains.find(d=>d.id==='inflation').weight=9,
 b=>b.dataQuality.reweighted=true,
 b=>b.dataQuality.coverageWeight=100,
 b=>b.overall.score=50,
 b=>b.overall.trend=[{value:50}],
 b=>b.domains.find(d=>d.id==='rates').indicators=[{source:'MarketParquet Free Sample',score:50}],
 ];
 for(const change of changes){const b=partial();change(b);assert.equal(isOfficialConsumptionGapPartialMarket(b),false);assert.throws(()=>assertCompleteMarket(b),/MARKET_REQUIRED_SCORE_MISSING/);}
});

function stagedPending(){
 const p=pending();
 p.body.collectionEvidence={version:'CONSUMPTION_R5_STAGE_V1',acquiredAt:Object.fromEntries(['release','pce','income','employmentRatio','privateEmployment','weeklyEarnings','cpi','consumerDebtService','consumerDelinquency'].map(id=>[id,p.storedAt]))};
 p.body.sourceVersion='CONSUMPTION_R5:'+createHash('sha256').update(JSON.stringify(p.body)).digest('hex');
 return p;
}
test('verified gap display preserves numeric contract and independent history',()=>{
 const b=partial(),d=b.domains.find(d=>d.id==='consumption'),p=stagedPending();
 d.consumptionDisplay=projectOfficialConsumptionGapDisplay(p,asOf);
 assert.ok(verifiedConsumptionGapDisplay(d,asOf));
 assert.equal(d.consumptionDisplay.factors.filter(f=>f.status==='READY').length,11);
 assert.equal(verifiedEconomicConsumptionScore(d,asOf),null);
 assert.equal(b.overall.score,null);
 const chart=verifiedEconomicConsumptionChart(d,asOf,null);
 assert.equal(chart.length,13);assert.equal(chart.at(-1).score,null);
 assert.ok(chart.some(p=>typeof p.score==='number'));
 assert.equal(consumptionGapGuides(chart).length,0);
 assert.equal(consumptionGapDisplayIndicators(d,asOf).length,13);
 assert.doesNotThrow(()=>assertCompleteMarket(b));
});
test('display extension fails closed without changing original partial eligibility',()=>{
 const p=stagedPending();p.body.series.realIncome.at(-1).value+=1;
 assert.equal(projectOfficialConsumptionGapDisplay(p,asOf),null);
 const b=partial(),d=b.domains.find(d=>d.id==='consumption');
 d.consumptionDisplay=projectOfficialConsumptionGapDisplay(stagedPending(),asOf);
 for(const mutate of [x=>x.factors[5].score=0,x=>x.trend.at(-1).value=25,x=>x.factors[0].rawSeries=[],x=>x.sourceStoredAt-=8*86400000,x=>x.trend[1].date=x.trend[0].date]){
  const invalid=structuredClone(d);mutate(invalid.consumptionDisplay);
  assert.equal(verifiedConsumptionGapDisplay(invalid,asOf),null);
  assert.deepEqual(verifiedEconomicConsumptionChart(invalid,asOf,null),[]);
  const bad=structuredClone(b);bad.domains[bad.domains.findIndex(x=>x.id==='consumption')]=invalid;
  assert.equal(isOfficialConsumptionGapPartialMarket(bad),false);
 }
 delete d.consumptionDisplay;
 assert.equal(isOfficialConsumptionGapPartialMarket(b),true);
});

function acceptedBeforeGap(){
 const a=stagedPending();
 for(const rows of Object.values(a.body.series))rows.splice(rows.findIndex(row=>row.observationDate==='2026-10-01'));
 a.storedAt=Date.parse('2026-11-25T04:45:25Z');
 delete a.body.sourceVersion;delete a.body.collectionEvidence;
 a.body.sourceVersion='CONSUMPTION_R5:'+createHash('sha256').update(JSON.stringify(a.body)).digest('hex');
 return a;
}
test('official gap preserves last accepted score and real preceding boundary separately',()=>{
 const p=stagedPending(),a=acceptedBeforeGap(),b=partial(),d=b.domains.find(x=>x.id==='consumption');
 const historical=calculateConsumptionR5(a.body,{asOfDate:'2026-11-25'});
 d.consumptionDisplay=projectOfficialConsumptionGapDisplay(p,asOf,a);
 const x=verifiedConsumptionGapDisplay(d,asOf);
 assert.ok(x?.lastAccepted);assert.equal(x.lastAccepted.score,historical.score);assert.equal(x.lastAccepted.date,'2026-09-01');
 assert.equal(x.boundary.date,'2025-09-01');assert.equal(x.trend.length,13);assert.equal(x.trend[0].value,null);
 const chart=verifiedEconomicConsumptionChart(d,asOf,null),guides=consumptionGapGuides(chart);
 assert.equal(chart.length,14);assert.equal(chart[1].score,null);assert.equal(chart.at(-1).score,null);
 assert.deepEqual(guides.map(g=>[g.from.date,g.to.date]),[['2025-09-01','2025-11-01']]);
 assert.equal(verifiedEconomicConsumptionScore(d,asOf),null);assert.equal(b.overall.score,null);assert.doesNotThrow(()=>assertCompleteMarket(b));
 for(const mutate of [y=>y.lastAccepted.score=101,y=>y.lastAccepted.date='2026-10-01',y=>y.lastAccepted.evaluatedAsOf='2026-12-06',y=>y.boundary.date='2025-08-01',y=>y.boundary.value=null]){
  const bad=structuredClone(d);mutate(bad.consumptionDisplay);assert.equal(verifiedConsumptionGapDisplay(bad,asOf),null);
 }
 a.body.series.realIncome[0].value+=1;
 const rejected=projectOfficialConsumptionGapDisplay(p,asOf,a);assert.ok(rejected);assert.equal(rejected.lastAccepted,undefined);assert.equal(rejected.boundary,undefined);
});


test('current-vintage calendar window remains available when its last valid month precedes the accepted headline',()=>{
 const b=partial(),d=b.domains.find(x=>x.id==='consumption');
 d.consumptionDisplay=projectOfficialConsumptionGapDisplay(stagedPending(),asOf,acceptedBeforeGap());
 const display=d.consumptionDisplay;
 assert.equal(display.lastAccepted.date,'2026-09-01');
 // A later current-vintage month can be PARTIAL while the separately accepted
 // headline remains valid. The current-vintage chart must not require date equality.
 const september=display.trend.find(point=>point.date==='2026-09-01');
 assert.ok(september);
 september.value=null;september.status='PARTIAL';
 const validated=verifiedConsumptionGapDisplay(d,asOf);
 assert.ok(validated);
 assert.equal(validated.lastAccepted.date,'2026-09-01');
 const sourceBefore=structuredClone(d);
 const currentVintage=verifiedEconomicConsumptionChart(d,asOf,null);
 assert.equal(currentVintage.findLast(point=>typeof point.score==='number')?.date,'2026-08-01');
 assert.equal(currentVintage.at(-1).date,'2026-10-01');
 assert.equal(currentVintage.at(-1).score,null);
 const window=consumptionAcceptedDisplayWindow(d,asOf);
 assert.ok(window,'different accepted and current-vintage dates must not suppress the calendar window');
 assert.deepEqual(window.timeAxis.domain,[Date.parse('2025-12-04'),Date.parse(asOf)]);
 assert.equal(window.timeAxis.ticks.at(-1),Date.parse(asOf));
 assert.equal(window.latestPoint.date,'2026-08-01');
 assert.equal(window.points.find(point=>point.date==='2026-09-01').score,null);
 assert.equal(window.points.at(-1).date,'2026-10-01');
 assert.equal(window.points.at(-1).score,null);
 const tail=window.retentionSegments.at(-1);
 assert.equal(tail.from.date,'2026-08-01');
 assert.equal(tail.to.date,asOf);
 assert.equal(tail.from.score,window.latestPoint.score);
 assert.equal(tail.to.score,window.latestPoint.score);
 assert.equal(tail.kind,'OFFICIAL_GAP_RETAINED');
 assert.ok(Object.values(window.periods).some(v=>v!==null));
  assert.equal(window.periods.week,0);
  assert.equal(window.periods.month,0);
  assert.equal(window.periods.threeMonth,0);
 // Neither the saved headline nor the original PARTIAL/current-vintage input changes.
 assert.equal(verifiedEconomicConsumptionScore(d,asOf),null);
 assert.equal(d.score,null);
 assert.equal(b.overall.score,null);
 assert.deepEqual(d,sourceBefore);
});

test('consumption current calendar window preserves official gap and separate retained geometry',()=>{
 const b=partial(),d=b.domains.find(x=>x.id==='consumption');
 d.consumptionDisplay=projectOfficialConsumptionGapDisplay(stagedPending(),asOf,acceptedBeforeGap());
 const x=verifiedConsumptionGapDisplay(d,asOf);assert.ok(x?.lastAccepted&&x.boundary);
 const before=structuredClone(d),window=consumptionAcceptedDisplayWindow(d,asOf);
 assert.deepEqual(window.timeAxis.domain,[Date.parse('2025-12-04'),Date.parse(asOf)]);
 assert.equal(window.points[0].date,'2026-01-01');assert.equal(window.points.at(-1).date,'2026-10-01');assert.equal(window.points.at(-1).score,null);
 assert.equal(window.timeAxis.ticks.at(-1),Date.parse(asOf));
 const last=window.latestPoint,tail=window.retentionSegments[0];assert.equal(last.date,'2026-09-01');assert.equal(tail.from.score,last.score);assert.equal(tail.to.score,last.score);assert.equal(tail.to.date,asOf);assert.equal(tail.kind,'OFFICIAL_GAP_RETAINED');
 assert.ok(window.mini.retainedPath.endsWith('214.000,'+(57-last.score*.54).toFixed(3)));
 assert.ok(Object.values(window.periods).some(v=>v!==null));
  assert.equal(window.periods.week,0);
  assert.equal(window.periods.month,0);
  assert.equal(window.periods.threeMonth,0);
 assert.deepEqual(d,before);assert.equal(d.score,null);assert.equal(b.overall.score,null);
 const revised=structuredClone(d);revised.consumptionDisplay.lastAccepted.score=0;assert.deepEqual(consumptionAcceptedDisplayWindow(revised,asOf),window);
 const missing=structuredClone(d);const p=missing.consumptionDisplay.trend.find(p=>p.date==='2026-06-01');p.value=null;p.status='PARTIAL';assert.equal(consumptionAcceptedDisplayWindow(missing,asOf).points.find(p=>p.date==='2026-06-01').score,null);
 const invalid=structuredClone(d);invalid.consumptionDisplay.lastAccepted.score=101;assert.equal(consumptionAcceptedDisplayWindow(invalid,asOf),null);
 const later=consumptionAcceptedDisplayWindow(d,asOf,'2026-12-06','1W');assert.deepEqual(later.timeAxis.domain,[Date.parse('2026-11-29'),Date.parse('2026-12-06')]);assert.equal(later.points.length,0);assert.equal(later.latestPoint,null);assert.equal(later.retentionSegments[0].kind,'OFFICIAL_GAP_RETAINED');assert.equal(later.retentionSegments[0].from.date,'2026-11-29');
 assert.equal(consumptionAcceptedDisplayWindow(d,asOf,'2026-12-03'),null);assert.equal(consumptionAcceptedDisplayWindow(d,asOf,asOf,'1Y',true).retentionSegments[0].kind,'UNVERIFIED_RETAINED');
});

