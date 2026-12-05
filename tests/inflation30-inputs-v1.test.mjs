import test from 'node:test';
import assert from 'node:assert/strict';
import {calculateInflation30,INFLATION30_WEIGHTS,INFLATION30_BACKCAST_POLICY,resolveInflation30BackcastScore} from '../lib/market-score/inflation30-v1.mjs';
import {normalizeInflation30Inputs} from '../lib/market-score/inflation30-inputs-v1.mjs';
import {calculateStoredInflation30} from '../scripts/pc-writer/inflation30-stored-domain-v1.mjs';
import {verifiedEconomicInflationScore,verifiedEconomicInflationChart,verifiedInflationBackcast,inflationChartDisplay} from '../lib/economic-inflation-stored-display-r4.mjs';
import {INFLATION_CAUSAL_19} from '../lib/inflation-causal-public-catalog.mjs';
import {INFLATION_CANDIDATES_7} from '../lib/inflation-causal-candidates-public-7-catalog.mjs';
const now=Date.parse('2026-12-03T12:00:00Z'),asOf='2026-12-03';
const seq=(n,start=2010)=>Array.from({length:n},(_,i)=>({date:new Date(Date.UTC(start,i,1)).toISOString().slice(0,10),value:100+i/3+Math.sin(i)*2}));
const source=(series,observations)=>({series,observations,sourceStoredAt:'2026-12-03T01:00:00Z'});
test('30 weights unchanged, missing data is not reweighted',()=>{
 assert.equal(Object.keys(INFLATION30_WEIGHTS).length,30);
 assert.equal(Object.values(INFLATION30_WEIGHTS).reduce((a,b)=>a+b,0),100);
 const out=calculateInflation30({rows:{}});
 assert.equal(out.score,null);assert.equal(out.missingFactors.length,30);
});
test('exact observation month alignment, insufficient inventory history never becomes a score',()=>{
 const sources={'28':source('MTM/TI',seq(21,2025)),'29':source('GMF',seq(200)),'24':source('WPSFD4',seq(200)),'26':source('DPCERA3M086SBEA',seq(200))};
 const out=normalizeInflation30Inputs({sources,now,asOf});
 assert.ok(out.rows['28'].referenceYoy.length<12);
 assert.ok(out.result.missingFactors.includes('28'));
 assert.equal(out.result.score,null);
});
test('short reference, exact lag gap, future storage and duplicate rows remain missing',()=>{
 const short=seq(21,2025),good=seq(200);
 const sources={'28':source('MTM/TI',short),'29':source('GMF',good),'24':source('WPSFD4',good),
 '5':source('WPU1017',[...good,good.at(-1)]),'6':{...source('WPU102502',good),sourceStoredAt:'2026-12-04T00:00:00Z'}};
 const out=normalizeInflation30Inputs({sources,now,asOf});
 assert.ok(out.result.missingFactors.includes('28'));assert.ok(out.result.missingFactors.includes('5'));assert.ok(out.result.missingFactors.includes('6'));
});
test('aligned dependency input is explicit; unrelated latest values cannot alter factor',()=>{
 const ref=Array.from({length:12},(_,i)=>i-6);
 const rows={'29':{status:'READY',yoy:2,alignedDemandYoy:3,referenceYoy:ref},'26':{status:'READY',yoy:100}};
 const a=calculateInflation30({rows}).indicators.find(x=>x.id==='29').score;
 rows['26'].yoy=-100;
 assert.equal(calculateInflation30({rows}).indicators.find(x=>x.id==='29').score,a);
 delete rows['29'].alignedDemandYoy;
 assert.equal(calculateInflation30({rows}).indicators.find(x=>x.id==='29').score,null);
});

test('PC stored-only bridge: all 30 complete inputs, current result, and honest historic gaps',async()=>{
 const monthly=seq(203);
 const daily=[],weekly=[];
 for(let dt=Date.UTC(2010,0,1),i=0;dt<Date.UTC(2026,11,1);dt+=86400000,i++){
  const d=new Date(dt),row={date:d.toISOString().slice(0,10),value:100+i/200+2*Math.sin(i/31)};
  if(d.getUTCDay()>=1&&d.getUTCDay()<=5)daily.push(row);
  if(d.getUTCDay()===1)weekly.push(row);
 }
 const byId=id=>id==='2'?weekly:['3','18'].includes(id)?daily:['13','14'].includes(id)?monthly.filter(x=>[1,4,7,10].includes(Number(x.date.slice(5,7)))):monthly;
 const series={};
 const snapshots={};
 for(const id of ['PCEPILFE','PCEPI','CPILFESL','CPIAUCSL','EXPINF5YR']){
  series[id]=monthly.map(r=>({...r,value:id==='EXPINF5YR'?2+Math.sin(r.value):r.value+(id.includes('CPI')?2:0)}));
  snapshots[id]={historyMode:'CURRENT_VINTAGE_ONLY',retrievedAt:'2026-12-03T01:00:00Z'};
 }
 const readLegacy=async()=>({series,snapshots});
 const reader=catalog=>(_base,{onStoredHistory})=>{for(const meta of catalog){
  let observations=byId(meta.id);
  if(meta.id==='31')observations=monthly.map(r=>({...r,value:3+Math.sin(r.value)}));
  if(meta.id==='21')observations=monthly.map(r=>({...r,value:Math.sin(r.value)}));
  // Non-identical paths for real consumption, production, prices and inventories
  // prevent a fabricated constant MAD in the composite comparison factors.
  if(['26','29','24','28'].includes(meta.id))observations=observations.map((r,i)=>({...r,value:r.value+Number(meta.id)/9*Math.sin(i/5+Number(meta.id))}));
  onStoredHistory({id:meta.id,...source(meta.series,observations)});
 }};
 const args={base:'fixture',db:null,now,readLegacy,read19:reader(INFLATION_CAUSAL_19),read7:reader(INFLATION_CANDIDATES_7)};
 const out=await calculateStoredInflation30(args);
 assert.equal(out.status,'READY',JSON.stringify(out.reasons));
 const d=out.domain;
 assert.equal(d.methodologyVersion,'CM_INFLATION_30_V2');
 assert.equal(d.indicators.length,30);
 assert.equal(verifiedEconomicInflationScore(d,asOf),d.score);
 const chart=verifiedEconomicInflationChart(d,asOf,d.score);
 assert.equal(chart.at(-1).date,asOf);assert.equal(chart.at(-1).score,d.score);
 assert.ok(chart.slice(0,-1).every(p=>p.score===null));
 assert.equal(chart.length,366);
 const backcast=verifiedInflationBackcast(d,asOf);
 assert.ok(backcast);
 assert.equal(backcast.lookAheadSafe,false);
 assert.equal(backcast.policy,INFLATION30_BACKCAST_POLICY);
 assert.ok(backcast.points.every(p=>p.value===null?p.coverage===null:p.coverage>=90));
 assert.equal(backcast.calculatedAt,new Date(now).toISOString());
 assert.ok(backcast.points.some(p=>typeof p.value==='number'));
 assert.ok(backcast.points.every(p=>p.label<asOf));
 const display=inflationChartDisplay(d,asOf,d.score);
 assert.equal(display.reconstructed,true);
 assert.equal(display.points.at(-1).score,d.score);
 assert.ok(display.points.filter(p=>typeof p.score==='number').length>1);
 assert.ok(verifiedEconomicInflationChart(d,asOf,d.score).slice(0,-1).every(p=>p.score===null));
 const actualDate=backcast.points.find(p=>typeof p.value==='number').label;
 const withActual={...d,trend:d.trend.map(p=>p.label===actualDate?{...p,value:0}:p)};
 assert.equal(inflationChartDisplay(withActual,asOf,d.score).points.find(p=>p.date===actualDate).score,0);
 for(const invalid of [
  {...backcast,lookAheadSafe:true},
  {...backcast,points:[{label:asOf,value:99}]},
  {...backcast,points:[{label:'2026-02-30',value:99}]},
  {...backcast,points:[{label:actualDate,value:101}]},
  {...backcast,points:[{label:actualDate,value:1},{label:actualDate,value:2}]},
 ])assert.equal(inflationChartDisplay({...d,inflationBackcast:invalid},asOf,d.score).reconstructed,false);
 const oldPolicy={...backcast,points:backcast.points.map(({label,value})=>({label,value}))};
 delete oldPolicy.policy;
 assert.ok(verifiedInflationBackcast({...d,inflationBackcast:oldPolicy},asOf));
 const upgraded=await calculateStoredInflation30({...args,previous:{...d,inflationBackcast:oldPolicy}});
 assert.equal(upgraded.domain.inflationBackcast.policy,INFLATION30_BACKCAST_POLICY);
 assert.equal(upgraded.domain.score,d.score);
 const reused=await calculateStoredInflation30({...args,previous:d});
 assert.deepEqual(reused.domain.inflationBackcast,backcast);
 assert.equal(reused.domain.score,d.score);
 const later=Date.parse('2026-12-04T12:00:00Z');
 const missing=await calculateStoredInflation30({...args,now:later,read7:()=>{},previous:d});
 assert.equal(missing.status,'PARTIAL');assert.equal(missing.domain,d);
 assert.equal(verifiedEconomicInflationChart(d,'2026-12-04',d.score).at(-1).date,asOf);
 const invalid={...d,indicators:d.indicators.map((r,i)=>i===0?{...r,weight:0.99}:r)};
 assert.equal(verifiedEconomicInflationScore(invalid,asOf),null);
 const noFallback=await calculateStoredInflation30({...args,read7:()=>{}});
 assert.equal(noFallback.domain,null);
});

test('existing Writer reconstructs only available daily V2 history, retains V1 on incomplete inputs',async()=>{
 const monthly=seq(203),daily=[],weekly=[];
 for(let dt=Date.UTC(2010,0,1),i=0;dt<Date.UTC(2026,11,3);dt+=86400000,i++){
  const d=new Date(dt),row={date:d.toISOString().slice(0,10),value:100+i/200+2*Math.sin(i/31)};
  if(d.getUTCDay()>=1&&d.getUTCDay()<=5)daily.push(row);
  if(d.getUTCDay()===1)weekly.push(row);
 }
 const sourceStoredAt='2026-11-30T20:00:00Z';
 const series={},snapshots={};
 for(const id of ['PCEPILFE','PCEPI','CPILFESL','CPIAUCSL','EXPINF5YR']){
  series[id]=monthly.filter(r=>r.date<'2026-11-01').map(r=>({...r,value:id==='EXPINF5YR'?2+Math.sin(r.value):r.value+(id.includes('CPI')?2:0)}));
  snapshots[id]={historyMode:'CURRENT_VINTAGE_ONLY',retrievedAt:sourceStoredAt};
 }
 const reader=catalog=>(_base,{onStoredHistory})=>{
  for(const meta of catalog){
   let observations=(meta.id==='2'?weekly:['3','18'].includes(meta.id)?daily:['13','14'].includes(meta.id)?monthly.filter(x=>[1,4,7,10].includes(Number(x.date.slice(5,7)))):monthly).filter(r=>r.date<'2026-12-01');
   if(meta.id==='31')observations=observations.map(r=>({...r,value:3+Math.sin(r.value)}));
   if(meta.id==='21')observations=observations.map(r=>({...r,value:Math.sin(r.value)}));
   if(['26','29','24','28'].includes(meta.id))observations=observations.map((r,i)=>({...r,value:r.value+Number(meta.id)/9*Math.sin(i/5+Number(meta.id))}));
   onStoredHistory({id:meta.id,series:meta.series,observations,sourceStoredAt});
  }
 };
 const args={base:'fixture',db:null,now,readLegacy:async()=>({series,snapshots}),read19:reader(INFLATION_CAUSAL_19),read7:reader(INFLATION_CANDIDATES_7)};
 const {domain,status,reasons}=await calculateStoredInflation30(args);
 assert.equal(status,'READY',JSON.stringify(reasons));
 const trend=new Map(domain.trend.map(x=>[x.label,x.value]));
 assert.equal(trend.get('2026-11-29'),null);
 assert.ok(Number.isFinite(trend.get('2026-11-30')));
 assert.equal(trend.get('2026-12-01'),trend.get('2026-12-02'));
 const v1={...domain,methodologyVersion:'CM_INFLATION_30_V1'};
 assert.equal((await calculateStoredInflation30({...args,previous:v1,read7:()=>{}})).domain,v1);
 const next=await calculateStoredInflation30({...args,previous:v1});
 assert.equal(next.domain.methodologyVersion,'CM_INFLATION_30_V2');
 // A December 1 vintage must supersede November 30 even when a valid
 // November snapshot is already selected. December 3 current is distinct.
 const calls=[];
 const withVintage=async(_db,{asOf:date})=>{
  calls.push(date);
  const retrievedAt=date==='2026-11-30'?sourceStoredAt:date==='2026-12-03'?'2026-12-03T01:00:00Z':'2026-12-01T01:00:00Z';
  const observed=series.PCEPILFE.map((r,i,a)=>({...r,value:r.value+(i===a.length-1&&date!=='2026-11-30'?3:0)}));
  return {series:{...series,PCEPILFE:observed},snapshots:Object.fromEntries(Object.entries(snapshots).map(([id,s])=>[id,{...s,retrievedAt}]))};
 };
 const changed=await calculateStoredInflation30({...args,readLegacy:withVintage});
 assert.equal(changed.status,'READY',JSON.stringify(changed.reasons));
 const actual=new Map(changed.domain.trend.map(p=>[p.label,p.value]));
 assert.ok(calls.includes('2026-11-30')&&calls.includes('2026-12-01')&&calls.includes('2026-12-02'));
 assert.notEqual(actual.get('2026-11-30'),actual.get('2026-12-01'));
 assert.equal(actual.get('2026-12-01'),actual.get('2026-12-02'));
});

test('backcast-only partial normalization preserves complete scores and rejects malformed results',()=>{
 const full=Object.entries(INFLATION30_WEIGHTS).map(([id,w],i)=>({id,weight:w/100,score:(i*17+11)%101}));
 const result=missing=>{
  const indicators=full.map(r=>missing.includes(r.id)?{...r,score:null}:{...r});
  return {methodologyVersion:'CM_INFLATION_30_V2',status:missing.length?'PARTIAL':'READY',missingFactors:missing,indicators,score:missing.length?null:indicators.reduce((s,r)=>s+r.score*INFLATION30_WEIGHTS[r.id],0)/100};
 };
 for(const [missing,coverage] of [[[],100],[['28'],99],[['22','23','28'],91]]){
  const r=result(missing),p=resolveInflation30BackcastScore(r);
  assert.equal(p.coverage,coverage);
  assert.deepEqual(p.missingFactors,missing);
  assert.equal(p.value,missing.length?r.indicators.filter(x=>x.score!==null).reduce((s,x)=>s+x.score*INFLATION30_WEIGHTS[x.id],0)/coverage:r.score);
  assert.equal(r.status,missing.length?'PARTIAL':'READY');
 }
 for(const missing of [['cpi'],['4'],['22','23','28','25']])assert.equal(resolveInflation30BackcastScore(result(missing)),null);
 for(const value of [NaN,101,-1,undefined,'50']){
  const r=result(['28']);r.indicators.find(p=>p.id==='28').score=value;
  assert.equal(resolveInflation30BackcastScore(r),null);
 }
 for(const change of [
  r=>{r.missingFactors=[];},r=>{r.status='READY';},r=>{r.indicators[1]=r.indicators[0];},
  r=>{r.indicators[0].weight=.99;},r=>{r.methodologyVersion='CM_INFLATION_30_V1';},
 ]){const r=result(['28']);change(r);assert.equal(resolveInflation30BackcastScore(r),null);}
 const zero=result([]);zero.indicators[0].score=0;zero.score=zero.indicators.reduce((s,r)=>s+r.score*INFLATION30_WEIGHTS[r.id],0)/100;
 assert.equal(resolveInflation30BackcastScore(zero).value,zero.score);
 const mismatch=result([]);mismatch.score+=1;assert.equal(resolveInflation30BackcastScore(mismatch),null);
});
