import test from 'node:test';
import assert from 'node:assert/strict';
import {calculateConsumptionR5} from '../lib/market-score/consumption-r5.mjs';
import {calculateConsumptionR65,CONSUMPTION_R65} from '../lib/market-score/consumption-r65.mjs';
import {projectConsumptionR5Public} from '../worker/consumption-r5-reader.mjs';
import {attachConsumptionDailyHistory} from '../worker/consumption-daily-history.mjs';
import {consumptionReadyDisplayWindow} from '../lib/consumption-accepted-display-window.mjs';
import {verifiedEconomicConsumptionChart,verifiedEconomicConsumptionScore} from '../lib/economic-consumption-stored-display-r4.mjs';

const AS_OF='2026-10-31';
const ids=['realPce','realPcePerCapita','realIncome','employmentRatio','realPayroll','savingRate','consumerDebtService','consumerDelinquency','realGoods','realServices','cpi','privateEmployment','weeklyEarnings',...Array.from({length:16},(_,i)=>'category'+i)];
const fixture=()=>({categoryIds:ids.slice(13),series:Object.fromEntries(ids.map((id,k)=>[id,Array.from({length:227},(_,j)=>{
 const d=new Date(Date.UTC(2008,j,1)).toISOString().slice(0,10);
 return {observationDate:d,availableDate:d,value:id==='employmentRatio'?60+Math.sin(j/8)+j*.002:100*Math.exp(.002*j+.02*Math.sin(j/7+k))};
}).filter((_,j)=>!['consumerDebtService','consumerDelinquency'].includes(id)||j%3===0)]))});
const row=(x,id,date)=>x.series[id].find(r=>r.observationDate===date);
const factor=(r,id)=>r.indicators.find(x=>x.id===id);
const run=(x,asOfDate=AS_OF)=>calculateConsumptionR65(x,{asOfDate});
const gap=()=>{const x=fixture();for(const id of ['employmentRatio','realPayroll','cpi'])row(x,id,'2025-10-01').value=null;return x;};
test('normal R6.5 preserves R5 score and each factor',()=>{
 const x=fixture(),a=calculateConsumptionR5(x,{asOfDate:AS_OF}),b=run(x);
 assert.equal(b.status,'READY');assert.equal(b.score,a.score);assert.equal(b.coverageWeight,100);assert.equal(b.alternativeWeight,0);
 assert.deepEqual(b.indicators.map(f=>f.score),a.indicators.map(f=>f.score));
});
test('official gap recovers both factors, preserves source and verifies projection',()=>{
 const x=gap(),before=JSON.stringify(x),r=run(x);
 assert.equal(r.status,'READY');assert.equal(r.coverageWeight,100);assert.equal(r.alternativeWeight,15);
 for(const id of ['employment','payroll']){assert.deepEqual(factor(r,id).comparisonLags,[11,13]);assert.ok(factor(r,id).referenceCount>=108);}
 const d={...projectConsumptionR5Public(r,x),id:'consumption',freshness:'STORED_MONTHLY_R65'};
 assert.equal(d.methodologyVersion,CONSUMPTION_R65);assert.equal(d.indicators.length,15);
 assert.equal(factor(d,'employment').availableAt,'2026-10-01');
 assert.equal(verifiedEconomicConsumptionScore(d,AS_OF),r.score);
 assert.equal(Object.hasOwn(d,'rows'),false);assert.equal(JSON.stringify(x),before);
 assert.equal(verifiedEconomicConsumptionScore({...d,alternativeWeight:0},AS_OF),null);
 assert.equal(verifiedEconomicConsumptionScore({...d,score:d.score+1},AS_OF),null);
});
test('missing current source preserves private partial weighted score but no READY',()=>{
 const x=fixture();row(x,'employmentRatio','2026-10-01').value=null;
 const r=run(x);assert.equal(r.status,'PARTIAL');assert.equal(r.coverageWeight,92.5);assert.equal(r.alternativeWeight,0);
 const v=r.indicators.filter(f=>f.area&&Number.isFinite(f.score));assert.ok(Math.abs(r.score-v.reduce((s,f)=>s+f.score*f.weight,0)/92.5)<1e-10);
 assert.equal(r.trend.at(-1).value,null);
});
test('unknown null and missing CPI evidence do not trigger substitution',()=>{
 const x=fixture();row(x,'realPayroll','2025-10-01').value=null;
 const r=run(x);assert.equal(r.status,'PARTIAL');assert.equal(factor(r,'payroll').officialGapCode,null);
 const y=fixture();row(y,'employmentRatio','2025-09-01').value=null;
 assert.equal(run(y,'2026-09-30').alternativeWeight,0);
});
test('future comparison excluded and next actual month returns to normal',()=>{
 const x=gap();row(x,'employmentRatio','2025-11-01').availableDate='2027-01-01';
 assert.deepEqual(factor(run(x),'employment').comparisonLags,[10,13,14]);
 const r=run(gap(),'2026-11-30');assert.equal(r.updatedAt,'2026-11-01');assert.equal(r.status,'READY');assert.equal(r.alternativeWeight,0);
});
test('missing entire input and insufficient reference remain incomplete',()=>{
 const r=run({series:{}});assert.equal(r.score,null);assert.equal(r.coverageWeight,0);
 const x=gap();x.series.employmentRatio=x.series.employmentRatio.slice(-25);
 const q=run(x);assert.equal(factor(q,'employment').score,null);assert.equal(q.status,'PARTIAL');
});

test('#2168 independently released November employment updates October PCE headline without rewriting monthly history',()=>{
 const x=gap();
 for(const id of ids)if(id!=='employmentRatio')x.series[id]=x.series[id].filter(p=>p.observationDate<='2026-10-01');
 row(x,'employmentRatio','2026-11-01').availableDate='2026-12-04';
 const before=run(x,'2026-12-03'),after=run(x,'2026-12-09');
 assert.equal(before.status,'READY');assert.equal(after.status,'READY');
 assert.equal(factor(before,'employment').observationDate,'2026-10-01');
 assert.equal(factor(after,'employment').observationDate,'2026-11-01');
 assert.equal(factor(after,'payroll').observationDate,'2026-10-01');
 assert.equal(after.coverageWeight,100);
 assert.deepEqual(after.trend,before.trend);
 assert.ok(Math.abs(after.score-before.score-(factor(after,'employment').score-factor(before,'employment').score)*.075)<1e-10);
 const d={...projectConsumptionR5Public(after,x),id:'consumption',freshness:'STORED_MONTHLY_R65'};
 assert.equal(factor(d,'employment').availableAt,'2026-12-04');
 assert.equal(verifiedEconomicConsumptionScore(d,'2026-12-09'),after.score);
 assert.equal(Object.hasOwn(d,'currentEvaluation'),false);
});
test('#2168 daily chart uses genuine stored snapshot dates plus current atomic calculation',()=>{
 const x=fixture(),r=run(x),d={...projectConsumptionR5Public(r,x),id:'consumption',freshness:'STORED_MONTHLY_R65'};
 const day='2026-10-31',prior='2026-10-30';
 const snapshot=(date,patch={})=>({date,storedAt:Date.parse(date+'T12:00:00Z'),body:{asOfDate:date,domains:[{...d,historyMode:'STORED_DAILY_R65',updatedAt:date,...patch}]}});
 const monthly=structuredClone(d.trend);
 attachConsumptionDailyHistory(d,[snapshot(prior),snapshot('2026-10-29',{historyMode:'CURRENT_VINTAGE_ONLY'}),snapshot('2026-11-01')],day,'2025-10-31');
 assert.deepEqual(d.trend.map(p=>p.date),['2026-10-29',prior,day]);
 assert.deepEqual(d.monthlyTrend,monthly);
 assert.equal(d.updatedAt,day);
 assert.equal(verifiedEconomicConsumptionScore(d,day),r.score);
 const chart=verifiedEconomicConsumptionChart(d,day,r.score);
 assert.deepEqual(chart,[{date:'2026-10-29',score:r.score},{date:prior,score:r.score},{date:day,score:r.score}]);
 const view=consumptionReadyDisplayWindow(d,day,day);
 assert.ok(view);assert.equal(view.retentionSegments.length,0);
 assert.equal(view.latestPoint.date,day);
 assert.equal(view.periods.week,null);
 assert.ok(view.points.some(p=>p.date<prior));
 assert.equal(view.periods.year,null);
});

test('daily history accepts only actual dated R65 snapshots and preserves separate monthly curve',()=>{
 const d={id:'consumption',methodologyVersion:'CONSUMPTION_R65',status:'READY',score:40,updatedAt:'2026-10-01',trend:[{date:'2026-10-01',value:39,status:'READY'}]};
 const snap=(date,asOfDate=date,storedDay=date,methodologyVersion='CONSUMPTION_R65')=>({date,storedAt:Date.parse(storedDay+'T12:00:00Z'),body:{asOfDate,domains:[{...d,score:38,methodologyVersion}]}});
 attachConsumptionDailyHistory(d,[snap('2026-12-09'),snap('2026-12-08','2026-12-07'),snap('2026-12-07','2026-12-07','2026-12-08'),snap('2026-12-06','2026-12-06','2026-12-06','CONSUMPTION_R5')],'2026-12-10','2025-12-10');
 assert.deepEqual(d.trend,[{date:'2026-12-09',value:38,status:'READY'},{date:'2026-12-10',value:40,status:'READY'}]);
 assert.deepEqual(d.monthlyTrend,[{date:'2026-10-01',value:39,status:'READY'}]);
});

test('PC Writer attaches consumption history before local write',async()=>{
 const {readFile}=await import('node:fs/promises');
 const src=await readFile(new URL('../scripts/pc-writer/run-local.mjs',import.meta.url),'utf8');
 assert.ok(src.includes('attachConsumptionDailyHistory(consumption,storedHistory'));
 assert.ok(src.indexOf('attachConsumptionDailyHistory(consumption,storedHistory')<src.indexOf('await marketOperationalStore(core).writeScore(body,now)'));
});

test('#2168 actual monthly predecessor clips left edge without adding an observation',()=>{
 const x=fixture(),r=run(x),d={...projectConsumptionR5Public(r,x),id:'consumption',freshness:'STORED_MONTHLY_R65'};
 const day='2026-10-31';
 attachConsumptionDailyHistory(d,[],day,'2025-10-31');
 d.monthlyTrend=[{date:'2025-10-01',value:32,status:'READY'},{date:'2025-11-01',value:40,status:'READY'},...d.monthlyTrend.filter(p=>p.date>'2025-11-01')];
 const view=consumptionReadyDisplayWindow(d,day,day);
 assert.deepEqual(view.leftRenderPredecessor,{date:'2025-10-01',score:32});
 assert.ok(view.points.every(p=>p.date>='2025-10-31'));
 assert.equal(view.latestPoint.date,day);
 assert.equal(view.periods.year,null);
 assert.equal(view.retentionSegments.length,0);
 const missing={...d,monthlyTrend:d.monthlyTrend.filter(p=>p.date!=='2025-11-01')};
 assert.equal(consumptionReadyDisplayWindow(missing,day,day).leftRenderPredecessor,null);
 const partial={...d,monthlyTrend:d.monthlyTrend.map(p=>p.date==='2025-10-01'?{...p,status:'PARTIAL',value:null}:p)};
 assert.equal(consumptionReadyDisplayWindow(partial,day,day).leftRenderPredecessor,null);
});

test('#2168 dashboard and detail share the R65 calendar with actual monthly history and daily endpoint',async()=>{
 const x=fixture(),r=run(x),d={...projectConsumptionR5Public(r,x),id:'consumption',freshness:'STORED_MONTHLY_R65'};
 const day='2026-10-31';
 attachConsumptionDailyHistory(d,[],day,'2025-10-31');
 d.monthlyTrend=[{date:'2025-10-01',value:32,status:'READY'},{date:'2025-11-01',value:40,status:'READY'},...d.monthlyTrend.filter(p=>p.date>'2025-11-01')];
 const view=consumptionReadyDisplayWindow(d,day,day,'1Y');
 assert.ok(view.points.length>3);
 assert.ok(view.mini.path.startsWith('M6.000,'));
 assert.ok(view.mini.path.includes('L214.000,'));
 assert.equal(view.latestPoint.score,d.score);
 assert.equal(view.latestPoint.date,day);
 assert.equal(view.periods.year,null);
 assert.ok(view.points.every(p=>p.date>='2025-10-31'));
 const {readFile}=await import('node:fs/promises');
 const dashboard=await readFile(new URL('../app/dashboard-ui.tsx',import.meta.url),'utf8');
 assert.ok(dashboard.includes("consumptionDomain?.status==='READY'?consumptionReadyDisplayWindow:consumptionAcceptedDisplayWindow"));
 assert.ok(dashboard.includes('calendarGeometry={calendar?.mini}'));
 assert.ok(dashboard.includes("r55DomainIds[index]==='consumption'?consumptionCalendar:r55DomainIds[index]==='growth'?growthCalendar:r55DomainIds[index]==='earnings'?earningsCalendar:null"));
});

test('#2223 optional backcast is distinct, actual daily scores win, display comparisons remain separately identified',async()=>{
 const {calculateConsumptionBackcast}=await import('../lib/market-score/consumption-r65-backcast.mjs');
 const {verifiedConsumptionBackcast}=await import('../lib/economic-consumption-stored-display-r4.mjs');
 const x=fixture(),day='2026-10-31',r=run(x,day),d={...projectConsumptionR5Public(r,x),id:'consumption',freshness:'STORED_MONTHLY_R65'};
 const prior='2026-10-30',snapshot={date:prior,storedAt:Date.parse(prior+'T12:00:00Z'),body:{asOfDate:prior,domains:[{...d,score:12.34}]}};
 attachConsumptionDailyHistory(d,[snapshot],day,'2025-10-31');
 const actual=structuredClone(d.trend);
 d.consumptionBackcast=calculateConsumptionBackcast(x,{asOf:day,sourceStoredAt:Date.parse(day),currentScore:r.score});
 assert.ok(verifiedConsumptionBackcast(d,day));
 const view=consumptionReadyDisplayWindow(d,day,day);
 assert.equal(view.reconstructed,true);
 assert.equal(view.points.find(p=>p.date===prior).score,12.34);
 assert.equal(view.latestPoint.score,r.score);
 assert.equal(view.actualPeriods.week,null);
 const targets={week:'2026-10-24',month:'2026-09-30',threeMonth:'2026-07-31',sixMonth:'2026-04-30',year:'2025-10-31'};
 for(const [key,date] of Object.entries(targets)){
  const point=view.points.find(p=>p.date===date);assert.ok(point&&Number.isFinite(point.score));
  assert.equal(view.periods[key],Math.round((r.score-point.score)*10)/10);
 }
 assert.deepEqual(d.trend,actual);
 const corrupt={...d,consumptionBackcast:{...d.consumptionBackcast,lookAheadSafe:true}};
 assert.equal(verifiedConsumptionBackcast(corrupt,day),null);
 assert.notEqual(consumptionReadyDisplayWindow(corrupt,day,day).reconstructed,true);
});
