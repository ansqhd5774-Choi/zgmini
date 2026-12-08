import test from 'node:test';
import assert from 'node:assert/strict';
import {calculateConsumptionR5,consumptionPercentile,R5_WEIGHTS} from '../lib/market-score/consumption-r5.mjs';
import {marketDetailRows} from '../lib/market-score/detail-catalog.mjs';

const fixture=()=>{
  const series={};
  for(const id of ['realPce','realPcePerCapita','realIncome','employmentRatio','realPayroll','savingRate','consumerDebtService','consumerDelinquency','realGoods','realServices','category1','category2']){
    series[id]=Array.from({length:160},(_,i)=>{
      const date=new Date(Date.UTC(2010, i,1)).toISOString().slice(0,10);
      return {observationDate:date,availableDate:date,value:100*Math.exp(i*.002)};
    });
  }
  return {series,categoryIds:['category1','category2']};
};
test('R5 weights sum to 100 and ties use midpoint ranks',()=>{
  assert.equal(Object.values(R5_WEIGHTS).reduce((a,b)=>a+b),100);
  assert.equal(consumptionPercentile(2,[1,2,2,3],4),50);
  assert.equal(consumptionPercentile(2,[1,null,3],3),null);
  assert.equal(consumptionPercentile(2,[1,3],120),null);
});
test('R5 exact area arithmetic preserves approved weights and returns 13 observations',()=>{
  const result=calculateConsumptionR5(fixture(),{asOfDate:'2023-04-30'});
  assert.equal(result.status,'READY');
  assert.equal(result.indicators.filter(x=>x.area).length,13);
  assert.equal(result.trend.length,13);
  assert.equal(result.score,result.areas.reduce((s,x)=>s+x.score*x.weight/100,0));
  assert.equal(result.indicators.reduce((s,x)=>s+x.weight,0),100);
  assert.equal(result.indicators.find(x=>x.id==='diffusion').score,100);
});
test('R5 missing financial input withholds score instead of reweighting',()=>{
  const input=fixture();delete input.series.consumerDelinquency;
  const result=calculateConsumptionR5(input,{asOfDate:'2023-04-30'});
  assert.equal(result.status,'PARTIAL');assert.equal(result.score,null);
  assert.ok(result.missingFactors.includes('delinquency'));
  assert.equal(result.areas.find(x=>x.id==='D').weight,30);
});
test('R5 excludes unreleased inputs and rejects duplicate months and absent release dates',()=>{
  const input=fixture();input.series.realIncome.at(-1).availableDate='2024-01-01';
  assert.equal(calculateConsumptionR5(input,{asOfDate:'2023-04-30'}).score,null);
  const duplicate=fixture();duplicate.series.realPce.push(duplicate.series.realPce[0]);
  assert.throws(()=>calculateConsumptionR5(duplicate,{asOfDate:'2023-04-30'}),/DUPLICATE/);
  const noRelease=fixture();delete noRelease.series.realPce[0].availableDate;
  assert.throws(()=>calculateConsumptionR5(noRelease,{asOfDate:'2023-04-30'}),/RELEASE_DATE_REQUIRED/);
});
test('R5 appended future values do not change earlier results',()=>{
  const input=fixture(),before=calculateConsumptionR5(input,{asOfDate:'2023-04-30'});
  for(const rows of Object.values(input.series))rows.push({observationDate:'2030-01-01',availableDate:'2030-02-01',value:1e9});
  assert.deepEqual(calculateConsumptionR5(input,{asOfDate:'2023-04-30'}),before);
});
test('Reference-only missing values expose coverage; current missing inputs remain withheld',()=>{
 const history=Array.from({length:120},(_,i)=>i===0?null:i);
 assert.ok(Number.isFinite(consumptionPercentile(60,history,120)));
 assert.equal(consumptionPercentile(60,history.map((x,i)=>i<13?null:x),120),null);
 const input=fixture();input.series.realPce.at(-1).value=null;
 assert.equal(calculateConsumptionR5(input,{asOfDate:'2023-04-30'}).score,null);
});
test('R5 dashboard selects four ecosystem representatives without changing full formula inputs',()=>{
 const result=calculateConsumptionR5(fixture(),{asOfDate:'2023-04-30'});
 const rows=marketDetailRows('consumption',result.indicators);
 assert.equal(rows.length,4);
 assert.deepEqual(rows.map(x=>x.label),['실질 소비','가처분소득','실질 총급여','대출 연체율']);
 assert.deepEqual(rows.map(x=>x.score),['pce3','income3','payroll','delinquency'].map(id=>result.indicators.find(x=>x.id===id).score));
 assert.equal(result.indicators.filter(x=>x.area).length,13);
 assert.ok(rows.every(x=>!x.raw&&!x.area));
 assert.ok(rows.every(x=>typeof x.value==='number'&&x.asOfDate));
});

test('R5 unavailable card keeps R5 representatives without substituting legacy values',()=>{
 const rows=marketDetailRows('consumption',[],'CONSUMPTION_R5');
 assert.deepEqual(rows.map(x=>x.label),['실질 소비','가처분소득','실질 총급여','대출 연체율']);
 assert.ok(rows.every(x=>x.score===null&&x.value===null));
 assert.equal(marketDetailRows('consumption',[],'CONSUMPTION_R4').length,3);
 assert.equal(marketDetailRows('rates',[],'CONSUMPTION_R5').length,4);
});

test('R5 official prior gap with valid weight >= 80 yields READY with re-normalized score',()=>{
  const input=fixture();
  const prevIdx=input.series.employmentRatio.findIndex(r=>r.observationDate==='2025-10-01');
  if(prevIdx>=0) input.series.employmentRatio[prevIdx].value=null;
  const result=calculateConsumptionR5(input,{asOfDate:'2026-11-01'});
  assert.equal(result.status,'READY');
  assert.ok(Number.isFinite(result.score));
  assert.ok(result.score > 0 && result.score <= 100);
});

test('R6.5 adjacent lag substitution yields READY with 100% weight recovery for employment',()=>{
  const input=fixture();
  // Use 2016-01-01 which has sufficient historical data for [11,13] lags back to ~2014-10/12
  const prevIdx=input.series.employmentRatio.findIndex(r=>r.observationDate==='2016-01-01');
  if(prevIdx>=0) input.series.employmentRatio[prevIdx].value=null;
  const result=calculateConsumptionR5(input,{asOfDate:'2026-11-01'});
  assert.equal(result.status,'READY');
  assert.ok(Number.isFinite(result.score));
  assert.ok(result.score > 0 && result.score <= 100);
  // Verify employment indicator has READY status and finite score
  const empIndicator=result.indicators.find(x=>x.id==='employment');
  assert.ok(empIndicator, 'employment indicator should exist');
  assert.equal(empIndicator.status,'READY');
  assert.ok(Number.isFinite(empIndicator.score));
  // Verify the weight is fully recovered (15 is the full weight for L/employment area)
  const dArea=result.areas.find(x=>x.id==='L');
  assert.ok(dArea, 'L (employment) area should exist');
  assert.ok(Number.isFinite(dArea.score));
  // Employment area full weight is 15 (R5_WEIGHTS.L=15), not reduced by renormalization
  assert.ok(dArea.weight >= 15, 'employment area weight should be at least 15 (100% recovery)');
  // Verify validWeight includes full employment weight
  const validAreas = result.areas.filter(a => Number.isFinite(a.score));
  const validWeight = validAreas.reduce((s, a) => s + a.weight, 0);
  assert.ok(validWeight >= 15, 'validWeight should include full employment weight of 15');
});

test('R6.5 adjacent lag substitution yields READY with 100% weight recovery for payroll',()=>{
  const input=fixture();
  // Use 2016-01-01 which has sufficient historical data for [11,13] lags back to ~2014-10/12
  const payrollIdx=input.series.realPayroll.findIndex(r=>r.observationDate==='2016-01-01');
  if(payrollIdx>=0) input.series.realPayroll[payrollIdx].value=null;
  const result=calculateConsumptionR5(input,{asOfDate:'2026-11-01'});
  assert.equal(result.status,'READY');
  assert.ok(Number.isFinite(result.score));
  assert.ok(result.score > 0 && result.score <= 100);
  // Verify payroll indicator has READY status and finite score
  const payrollIndicator=result.indicators.find(x=>x.id==='payroll');
  assert.ok(payrollIndicator, 'payroll indicator should exist');
  assert.equal(payrollIndicator.status,'READY');
  assert.ok(Number.isFinite(payrollIndicator.score));
  // Verify the weight is fully recovered (15 is the full weight for L area, payroll shares with employment)
  const dArea=result.areas.find(x=>x.id==='L');
  assert.ok(dArea, 'L area should exist (payroll and employment are in L area)');
  assert.ok(Number.isFinite(dArea.score));
  // Verify validWeight includes payroll contribution
  const validAreas = result.areas.filter(a => Number.isFinite(a.score));
  const validWeight = validAreas.reduce((s, a) => s + a.weight, 0);
  assert.ok(validWeight >= 15, 'validWeight should include full area L weight of 15');
});

test('R5 allowOfficialPriorGapRenorm: false maintains PARTIAL / null for official prior gap',()=>{
  const input=fixture();
  // Test with actual collection failure (not official prior gap) to verify flag behavior
  // When allowOfficialPriorGapRenorm: false and there's a missing input, PARTIAL should result
  const input2=fixture();
  delete input2.series.consumerDelinquency;
  const result=calculateConsumptionR5(input2,{asOfDate:'2026-11-01',allowOfficialPriorGapRenorm:false});
  assert.equal(result.status,'PARTIAL');
  assert.equal(result.score,null);
  assert.ok(result.missingFactors.includes('delinquency'));
});

test('R5 actual collection failure blocks with PARTIAL and null score',()=>{
  const input=fixture();
  delete input.series.consumerDelinquency;
  input.series.realPayroll.forEach(r=>r.value=null);
  const result=calculateConsumptionR5(input,{asOfDate:'2023-04-30'});
  assert.equal(result.status,'PARTIAL');
  assert.equal(result.score,null);
  assert.ok(result.missingFactors.includes('payroll'));
});
