import test from 'node:test';
import assert from 'node:assert/strict';
import {GROWTH_R2_FEATURES,GROWTH_R2_METHOD} from '../lib/market-score/growth-r2-contract.mjs';
import {selectGrowthReferenceRows,growthReferenceStart,calculateGrowthReference} from '../lib/market-score/growth-r2-reference-history-r1.mjs';
import {evaluateStoredGrowthAt,hashIdentity} from '../lib/market-score/growth-r2-evaluation-r1.mjs';
import {verifiedGrowthBackcast,verifiedGrowthActualHistory} from '../lib/economic-growth-stored-display-r4.mjs';
import {attachGrowthDailyHistory} from '../worker/growth-r2-daily-history.mjs';
import {readyEconomicCalendarDisplayWindow} from '../lib/economic-ready-calendar-display-r1.mjs';
const asOf='2026-12-11';
const row=(time,value,observationDate='2026-10-01')=>({candidateId:'G010',observationDate,availableAt:time,harmonizedValue:value,pitEligible:false});
test('seed second precision and forward millisecond precision are compatible',()=>{
 const a=row('2026-11-01T00:00:00Z',1),b=row('2026-11-01T00:00:00.001Z',2);
 for(const rows of [[a,b],[b,a]])assert.equal(selectGrowthReferenceRows([],rows,asOf).find(x=>x.candidateId==='G010'&&x.observationDate==='2026-10-01').harmonizedValue,2);
 assert.equal(selectGrowthReferenceRows([],[a,row('2026-11-01T00:00:00.000Z',2)],asOf),null);
});
test('reject invalid dates; skip future observations and revisions',()=>{
 assert.equal(selectGrowthReferenceRows([],[row('2026-02-30T00:00:00Z',1)],asOf),null);
 const a=row('2026-11-01T00:00:00Z',1),b=row('2026-12-12T00:00:00Z',2),c=row('2026-11-01T00:00:00Z',3,'2027-01-01');
 const picked=selectGrowthReferenceRows([],[a,b,c],asOf);
 assert.equal(picked.find(x=>x.candidateId==='G010'&&x.observationDate==='2026-10-01').harmonizedValue,1);
 assert.ok(!picked.some(x=>x.observationDate>asOf));
 assert.equal(growthReferenceStart('2024-02-29'),'2023-02-28');
});
function domain(date,score){
 return {id:'growth',status:'READY',score,methodologyVersion:GROWTH_R2_METHOD.methodologyVersion,
 freshness:'STORED_D1_HISTORY_ONLY',interpretation:'Growth R2: 24/24 stored feature history -> expanding percentile -> approved W2 weights; no missing reweight',missingFactors:[],
 indicators:GROWTH_R2_FEATURES.map(f=>({id:f.featureId,source:f.provider,status:'READY',score,observationDate:'2026-10-01',availableAt:'2026-11-01T00:00:00.000Z'})),
 trend:[{label:date,value:score}]};
}
test('actual history is separate, strict same-day and wins over validated reference',()=>{
 const d=domain(asOf,60),body={status:'SUCCESS',asOfDate:asOf,domains:[d]};
 const date='2026-12-04',prior=domain(date,55);
 const snapshots=[{date,storedAt:Date.parse(date+'T12:00:00Z'),body:{status:'SUCCESS',asOfDate:date,domains:[prior]}},{date:'2026-12-03',storedAt:Date.parse(date+'T12:00:00Z'),body:{status:'SUCCESS',asOfDate:'2026-12-03',domains:[prior]}}];
 const trend=structuredClone(d.trend);
 attachGrowthDailyHistory(body,snapshots);
 assert.deepEqual(d.trend,trend);
 assert.deepEqual(verifiedGrowthActualHistory(d,asOf),[{date,score:55},{date:asOf,score:60}]);
 d.inputSnapshotId='a'.repeat(64);
 const start=growthReferenceStart(asOf),points=Array.from({length:365},(_,i)=>({date:new Date(Date.parse(start)+i*86400000).toISOString().slice(0,10),value:40,status:'READY'}));
 d.growthBackcast={historyMode:'CURRENT_VINTAGE_OBSERVATION_PERIOD_NOT_PIT',policy:'GROWTH_R2_DAILY_OBSERVATION_REFERENCE_V1',lookAheadSafe:false,methodologyVersion:d.methodologyVersion,asOfDate:asOf,inputSnapshotId:d.inputSnapshotId,points};
 assert.ok(verifiedGrowthBackcast(d,asOf));
 const view=readyEconomicCalendarDisplayWindow(d,asOf,asOf,'1Y');
 assert.equal(view.points.length,366);assert.equal(view.points.find(p=>p.date===date).score,55);assert.equal(view.periods.week,5);assert.equal(view.periods.year,20);assert.equal(view.actualPeriods.year,null);
 d.growthBackcast.lookAheadSafe=true;
 assert.equal(verifiedGrowthBackcast(d,asOf),null);
 assert.equal(readyEconomicCalendarDisplayWindow(d,asOf,asOf,'1Y').points.length,2);
});
test('current score and reference have separate clocks and identities',async()=>{
 const rows=GROWTH_R2_FEATURES.flatMap((f,i)=>[8,9,10].map(m=>({candidateId:f.featureId,observationDate:'2026-'+String(m).padStart(2,'0')+'-01',availableAt:'2026-11-01T00:00:00.000Z',harmonizedValue:i+m,pitEligible:true,sourceHash:'test'})));
 const result=evaluateStoredGrowthAt(rows,asOf),inputSnapshotId=await hashIdentity(result.identity);
 assert.equal(result.coverage,24);
 const b=calculateGrowthReference(rows,[],{asOf,currentScore:result.score,inputSnapshotId});
 assert.equal(b.points.length,365);
 assert.equal(b.lookAheadSafe,false);
 assert.equal(calculateGrowthReference(rows,[],{asOf,currentScore:result.score-1,inputSnapshotId}),null);
});
