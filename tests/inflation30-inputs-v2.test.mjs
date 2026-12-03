import test from 'node:test';
import assert from 'node:assert/strict';
import {nativeInflationInput,selectInflation30SnapshotsAsOf,normalizeInflation30InputsV2,calculateInflation30HistoryV2,INFLATION30_MIXED_METHOD} from '../lib/market-score/inflation30-inputs-v2.mjs';
import {INFLATION30_WEIGHTS} from '../lib/market-score/inflation30-v1.mjs';
import {normalizeInflation30Inputs} from '../lib/market-score/inflation30-inputs-v1.mjs';
import {INFLATION_CAUSAL_19} from '../lib/inflation-causal-public-catalog.mjs';
import {INFLATION_CANDIDATES_7} from '../lib/inflation-causal-candidates-public-7-catalog.mjs';
const MS=86400000;
const NATIVE={"2":{"series":"EMM_EPMR_PTE_NUS_DPG","frequency":"WEEKLY"},"3":{"series":"DHHNGSP","frequency":"DAILY"},"18":{"series":"DTWEXBGS","frequency":"DAILY"}};
const fixture=(weekly=false)=>{let arr=[];for(let t=Date.UTC(2019,0,1),i=0;t<=Date.UTC(2026,11,2);t+=MS,i++){let d=new Date(t);if(weekly?d.getUTCDay()===1:[1,2,3,4,5].includes(d.getUTCDay()))arr.push({date:d.toISOString().slice(0,10),value:100+i/300+Math.sin(i/37)*4})}return arr};
const now=Date.parse('2026-12-03T00:00:00Z'),daily=fixture(),weekly=fixture(true);
const src=(id,observations,sourceStoredAt="2026-12-02T23:00:00Z")=>({series:NATIVE[id].series,observations,sourceStoredAt});
test('daily and weekly use independent latest dates and comparable annual change',()=>{
 const d=nativeInflationInput(src('3',daily),'3',now),w=nativeInflationInput(src('2',weekly),'2',now);
 assert.equal(d.row.status,'READY');assert.equal(d.row.observationDate,'2026-12-02');
 assert.equal(w.row.status,'READY');assert.equal(w.row.observationDate,'2026-11-30');
 const p=weekly.at(-1),prev=weekly.find(v=>v.date===new Date(Date.parse(p.date)-364*MS).toISOString().slice(0,10));
 assert.equal(w.row.yoy,100*(p.value/prev.value-1));
});
test('no future release or future snapshot; same input until release',()=>{
 const s=src('18',[...daily,{date:'2026-12-03',value:999,availableAt:'2026-12-03T22:00:00Z'}]);
 assert.deepEqual(nativeInflationInput(s,'18',now),nativeInflationInput(s,'18',now+3600000));
 assert.equal(nativeInflationInput(s,'18',now).row.observationDate,'2026-12-02');
 assert.equal(nativeInflationInput(src('3',daily,'2026-12-04T00:00:00Z'),'3',now).row,null);
});
test('weekly exact annual lag required; genuine missing input remains missing',()=>{
 const lag=new Date(Date.parse(weekly.at(-1).date)-364*MS).toISOString().slice(0,10);
 assert.equal(nativeInflationInput(src('2',weekly.filter(v=>v.date!==lag)),'2',now).reason,'NATIVE_YEAR_COMPARISON_UNAVAILABLE');
});
test('as-of snapshot selection does not backdate revised data',()=>{
 const a=src('3',daily.slice(0,-2),'2026-12-01T00:00:00Z'),b=src('3',daily,'2026-12-03T01:00:00Z');
 assert.equal(selectInflation30SnapshotsAsOf({'3':[b,a]},now)['3'],a);
 assert.equal(selectInflation30SnapshotsAsOf({'3':[b]},now)['3'],undefined);
});
test('full mixed frequency 30 factors, different monthly and quarterly vintages, weights unchanged',()=>{
 const monthly=Array.from({length:203},(_,i)=>({date:new Date(Date.UTC(2010,i,1)).toISOString().slice(0,10),value:100+i/3+Math.sin(i)*2}));
 const sources={};
 const series={corePce:'PCEPILFE',coreCpi:'CPILFESL',cpi:'CPIAUCSL',inflationExpectations:'EXPINF5YR',headlinePce:'PCEPI'};
 const put=(id,name,observations)=>{sources[id]={series:name,observations,sourceStoredAt:'2026-12-02T23:00:00Z'};};
 for(const [id,name] of Object.entries(series))put(id,name,monthly.slice(0,id==='corePce'?201:203).map(r=>({...r,value:id==='inflationExpectations'?2+Math.sin(r.value):r.value+(name.includes('CPI')?2:0)})));
 for(const m of [...INFLATION_CAUSAL_19,...INFLATION_CANDIDATES_7]){
  let obs=m.id==='2'?weekly:['3','18'].includes(m.id)?daily:['13','14'].includes(m.id)?monthly.filter(r=>[1,4,7,10].includes(Number(r.date.slice(5,7)))):monthly;
  if(m.id==='31')obs=monthly.map(r=>({...r,value:3+Math.sin(r.value)}));
  if(m.id==='21')obs=monthly.map(r=>({...r,value:Math.sin(r.value)}));
  if(['26','29','24','28'].includes(m.id))obs=obs.map((r,i)=>({...r,value:r.value+Number(m.id)/9*Math.sin(i/5+Number(m.id))}));
  put(m.id,m.series,obs);
 }
 const out=normalizeInflation30InputsV2({sources,asOf:'2026-12-03',now});
 assert.equal(out.result.status,'READY',JSON.stringify(out.reasons));
 assert.equal(out.result.methodologyVersion,INFLATION30_MIXED_METHOD);
 assert.equal(out.result.indicators.length,30);
 assert.equal(Object.values(INFLATION30_WEIGHTS).reduce((a,b)=>a+b,0),100);
 assert.equal(out.rows['3'].observationDate,'2026-12-02');
 assert.equal(out.rows['2'].observationDate,'2026-11-30');
 assert.notEqual(out.rows.corePce.observationDate,out.rows.cpi.observationDate);
 // Reproduce the confirmed 21-month inventory history, without assuming a new release.
 const short={...sources,'28':{...sources['28'],observations:sources['28'].observations.filter(p=>p.date>='2025-01-01'&&p.date<='2026-09-01')}};
 assert.equal(short['28'].observations.length,21);
 const reduced=normalizeInflation30InputsV2({sources:short,asOf:'2026-12-03',now});
 assert.equal(reduced.rows['28'].observationDate,'2026-09-01');
 assert.equal(reduced.rows['28'].referenceYoy.length,8);
 assert.equal(reduced.result.status,'READY',JSON.stringify(reduced.reasons));
 const score28=reduced.result.indicators.find(p=>p.id==='28').score;
 const row=reduced.rows['28'];
 const center=xs=>{const a=[...xs].sort((a,b)=>a-b),i=Math.floor(a.length/2);return a.length%2?a[i]:(a[i-1]+a[i])/2};
 const median=center(row.referenceYoy),mad=1.4826*center(row.referenceYoy.map(x=>Math.abs(x-median)));
 const current=row.alignedProductionYoy-100*((1+row.yoy/100)/(1+row.alignedDeflatorYoy/100)-1);
 assert.ok(mad>0);
 assert.ok(Math.abs(score28-Math.max(0,Math.min(100,75-25*(current-median)/mad)))<1e-10);
 for(const indicator of reduced.result.indicators.filter(p=>p.id!=='28'))
  assert.deepEqual(indicator,out.result.indicators.find(p=>p.id===indicator.id));
 assert.ok(Math.abs(reduced.result.score-out.result.score)<=1+1e-10);
 const next=normalizeInflation30InputsV2({sources:short,asOf:'2027-01-03',now:Date.parse('2027-01-03T00:00:00Z')});
 assert.equal(next.result.status,'READY',JSON.stringify(next.reasons));
 assert.equal(next.rows['28'].observationDate,'2026-09-01');
 assert.equal(next.result.indicators.find(p=>p.id==='28').score,score28);
 const legacy=normalizeInflation30Inputs({sources:short,asOf:'2026-12-03',now});
 assert.equal(legacy.rows['28'].status,'PARTIAL');
 assert.ok(legacy.result.missingFactors.includes('28'));
 // One prior annual comparison has zero MAD: it cannot produce a fabricated score.
 const sparse={...short,'28':{...short['28'],observations:short['28'].observations.slice(-14)}};
 const insufficient=normalizeInflation30InputsV2({sources:sparse,asOf:'2026-12-03',now});
 assert.equal(insufficient.rows['28'].referenceYoy.length,1);
 assert.ok(insufficient.result.missingFactors.includes('28'));
 assert.equal(insufficient.result.indicators.find(p=>p.id==='28').score,null);
 const absent=normalizeInflation30InputsV2({sources:{...short,'28':undefined},asOf:'2026-12-03',now});
 assert.equal(absent.reasons['28'],'STORED_SERIES_UNAVAILABLE');
 assert.ok(absent.result.missingFactors.includes('28'));
 const histories=Object.fromEntries(Object.entries(sources).map(([id,s])=>[id,[s]]));
 const trend=calculateInflation30HistoryV2({evaluationDates:['2026-12-01','2026-12-02','2026-12-03'],histories,now});
 assert.equal(trend[0].value,null);assert.equal(trend[1].value,out.result.score);assert.equal(trend[2].value,out.result.score);
});

test('date-only release metadata preserves known observations without inventing an earlier release',()=>{
 const same=src('18',daily.map(r=>r.date==='2026-12-02'?{...r,availableAt:'2026-12-02'}:r));
 assert.equal(nativeInflationInput(same,'18',now).row.observationDate,'2026-12-02');
 const future=src('18',[...daily,{date:'2026-12-03',value:999,availableAt:'2026-12-03'}]);
 assert.equal(nativeInflationInput(future,'18',now).row.observationDate,'2026-12-02');
});

import {attachStoredDomainScoreComparisons} from '../scripts/pc-writer/market-snapshot-comparisons.mjs';
test('V2 trend comparison excludes prior V1 snapshot',()=>{
 const domain={id:'inflation',methodologyVersion:'CM_INFLATION_30_V2',source:'STORED_INFLATION30',status:'READY',score:70,asOfDate:'2026-12-03',trend:[{label:'2026-11-26',value:65},{label:'2026-12-03',value:70}]};
 const body={asOfDate:'2026-12-03',domains:[domain]};
 attachStoredDomainScoreComparisons(body,[{date:'2026-11-26',body:{status:'SUCCESS',domains:[{...domain,methodologyVersion:'CM_INFLATION_30_V1',asOfDate:'2026-11-26',score:5}]}}]);
 assert.equal(domain.scoreComparisons.week,5);
});

// Official October 2025 CPI comparison gap, synthetic stored observations.
const cpiGapMonths=Array.from({length:202},(_,i)=>({date:new Date(Date.UTC(2010,i,1)).toISOString().slice(0,10),value:100+i/3+Math.sin(i)*2}));
const cpiGapIds={coreCpi:'CPILFESL',cpi:'CPIAUCSL','22':'CUSR0000SEHA','23':'CUSR0000SEHC01'};
function cpiGapSources(gaps=['2025-10-01']){
 const sourceStoredAt='2026-12-02T23:00:00Z';
 return Object.fromEntries(Object.entries({...cpiGapIds,corePce:'PCEPILFE',headlinePce:'PCEPI'}).map(([id,series])=>[id,{series,sourceStoredAt,observations:cpiGapMonths.filter(x=>!Object.hasOwn(cpiGapIds,id)||!gaps.includes(x.date))}]));
}
test('V2 uses the immediately preceding exact CPI comparison, without filling missing October 2025 or changing V1',()=>{
 const sources=cpiGapSources(),input={sources,asOf:'2026-12-03',now};
 const v1=normalizeInflation30Inputs(input),v2=normalizeInflation30InputsV2(input);
 for(const id of Object.keys(cpiGapIds)){
  assert.equal(v1.rows[id].status,'PARTIAL');
  assert.equal(v1.rows[id].observationDate,'2026-10-01');
  assert.equal(v2.rows[id].status,'READY',JSON.stringify(v2.reasons));
  assert.equal(v2.rows[id].observationDate,'2026-09-01');
  const rows=sources[id].observations;
  assert.equal(v2.rows[id].yoy,100*(rows.find(x=>x.date==='2026-09-01').value/rows.find(x=>x.date==='2025-09-01').value-1));
  assert.equal(rows.some(x=>x.date==='2025-10-01'),false);
  assert.ok(Number.isFinite(v2.result.indicators.find(x=>x.id===id).score));
 }
});
test('V2 prefers a complete latest month, does not skip multiple months or use a future vintage',()=>{
 const run=sources=>normalizeInflation30InputsV2({sources,asOf:'2026-12-03',now});
 const full=run(cpiGapSources([]));
 for(const id of Object.keys(cpiGapIds))assert.equal(full.rows[id].observationDate,'2026-10-01');
 const missing=run(cpiGapSources(['2025-10-01','2025-09-01']));
 for(const id of Object.keys(cpiGapIds))assert.equal(missing.rows[id].status,'PARTIAL');
 const future=cpiGapSources();future['22'].sourceStoredAt='2026-12-04T00:00:00Z';
 assert.equal(run(future).rows['22'],undefined);
});

test('V2 nonfuel imports use only the immediately preceding exact YoY for an absent base',()=>{
 const run=(gaps,sourceStoredAt='2026-12-02T23:00:00Z')=>{
  const observations=cpiGapMonths.filter(x=>!gaps.includes(x.date));
  const input={sources:{'19':{series:'IREXFUELS',sourceStoredAt,observations}},asOf:'2026-12-03',now};
  return {v1:normalizeInflation30Inputs(input),v2:normalizeInflation30InputsV2(input),observations};
 };
 const gap=run(['2025-10-01']);
 assert.equal(gap.v1.rows['19'].status,'PARTIAL');
 assert.equal(gap.v1.rows['19'].observationDate,'2026-10-01');
 assert.equal(gap.v2.rows['19'].status,'READY');
 assert.equal(gap.v2.rows['19'].observationDate,'2026-09-01');
 const value=date=>gap.observations.find(x=>x.date===date).value;
 assert.equal(gap.v2.rows['19'].yoy,100*(value('2026-09-01')/value('2025-09-01')-1));
 assert.ok(gap.v2.rows['19'].referenceYoy.length>=12);
 assert.ok(Number.isFinite(gap.v2.result.indicators.find(x=>x.id==='19').score));
 assert.equal(gap.observations.some(x=>x.date==='2025-10-01'),false);
 assert.equal(run([]).v2.rows['19'].observationDate,'2026-10-01');
 assert.equal(run(['2025-10-01','2025-09-01']).v2.rows['19'].status,'PARTIAL');
 assert.equal(run([], '2026-12-04T00:00:00Z').v2.rows['19'],undefined);
 const sparse={sources:{'19':{series:'IREXFUELS',sourceStoredAt:'2026-12-02T23:00:00Z',observations:gap.observations.filter(x=>x.date>='2025-09-01')}},asOf:'2026-12-03',now};
 assert.equal(normalizeInflation30InputsV2(sparse).rows['19'].status,'PARTIAL');
});
