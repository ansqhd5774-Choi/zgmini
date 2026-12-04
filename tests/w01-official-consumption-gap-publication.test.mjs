import test from 'node:test';
import assert from 'node:assert/strict';
import {hasOfficialConsumptionGap,R5_OFFICIAL_GAP} from '../worker/consumption-r5-reader.mjs';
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
 const calc=calculateConsumptionR5(p.body,{asOfDate:asOf});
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
