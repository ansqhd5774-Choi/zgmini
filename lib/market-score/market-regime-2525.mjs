import {buildCompositeMarketScoreV2} from './composite-model-v2.mjs';
import {scaleCompositeDisplayScoreV2} from './composite-display-sensitivity-r1.mjs';
import {DOMAIN_WEIGHTS} from './composite-model-r1.mjs';
import {inflationChartDisplay} from '../economic-inflation-stored-display-r4.mjs';
import {readyEconomicCalendarDisplayWindow} from '../economic-ready-calendar-display-r1.mjs';
import {economicCreditCalendarDisplayWindow} from '../economic-credit-calendar-display-r1.mjs';
import {consumptionReadyDisplayWindow,consumptionAcceptedDisplayWindow} from '../consumption-accepted-display-window.mjs';
import {classifyRegime,evaluateRegimeSeries,stabilizeRegimeSignalsV2} from './market-regime-2525-candidate.mjs';
export const REGIME_POLICY=Object.freeze({lag:5,entryThreshold:1,exitThreshold:.5,confirmationDays:2,maxDisagreementDays:3});
const ids=['rates','credit','liquidity','fundFlows','breadth','dollarFx','inflation','employment','growth','consumption','earnings','commodities'];
const weights=ids.map(id=>DOMAIN_WEIGHTS.find(d=>d.id===id).weight);
export const REFERENCE_COVERAGE=Object.freeze({minDomains:4,minWeightFraction:.6});
const validScore=x=>Number.isFinite(x)&&x>=0&&x<=100;
const day=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
const quant=(a,p)=>{const k=(a.length-1)*p,i=Math.floor(k);return a[i]+(a[Math.ceil(k)]-a[i])*(k-i)};
export const regimeDisplayScore=x=>Math.max(0,Math.min(100,50+(x-50)*3.5));
export function referenceChartSeries(body){
 const date=body.asOfDate;
 return ids.map(id=>{
  const d=body.domains?.find(x=>x.id===id);
  if(!d)return [];
  const asOf=d.asOfDate??date;
  let view=null;
  if(id==='inflation'){const x=inflationChartDisplay(d,asOf,d.score);if(x.reconstructed)return x.points;}
  if(id==='growth'||id==='earnings')view=readyEconomicCalendarDisplayWindow(d,asOf,date,'1Y');
  if(id==='credit')view=economicCreditCalendarDisplayWindow(d,asOf,date,'1Y');
  if(id==='consumption')view=(d.status==='READY'?consumptionReadyDisplayWindow:consumptionAcceptedDisplayWindow)(d,asOf,date,'1Y');
  return view?.points??d.trend??[];
 });
}
export function projectMarketRegime(history,body,now){
 const cutoff=Number(now),date=body?.asOfDate;
 if(!Number.isFinite(cutoff)||!day(date)||date!==new Date(cutoff).toISOString().slice(0,10))return {status:'UNAVAILABLE',points:[],current:null};
 const rows=[...(Array.isArray(history)?history:[]).filter(r=>day(r?.date)&&r.date<date),{date,body,storedAt:cutoff}];
 const counts=new Map();for(const r of rows)counts.set(r.date,(counts.get(r.date)??0)+1);
 const points=[];
 for(const r of rows.sort((a,b)=>a.date.localeCompare(b.date))){
  const b=r.body,at=Date.parse(b?.updatedAt);
  if(counts.get(r.date)!==1||b?.status!=='SUCCESS'||b.asOfDate!==r.date||!Number.isSafeInteger(r.storedAt)||r.storedAt>cutoff||!Number.isFinite(at)||at>r.storedAt||new Date(at).toISOString().slice(0,10)!==r.date||b.overall?.status!=='READY'||!validScore(b.overall.score))continue;
  const scores=ids.map(id=>{const a=(Array.isArray(b.domains)?b.domains:[]).filter(d=>d?.id===id);return a.length===1&&a[0].status==='READY'?a[0].score:null});
  if(b.modelVersion==='CM-V2'){
   const v=buildCompositeMarketScoreV2(b.domains,{updatedAt:b.updatedAt});
   if(!validScore(v.overall.score)||Math.abs(v.overall.score-b.overall.score)>1e-6)continue;
   if(v.lead.score!==b.lead?.score||v.lag.score!==b.lag?.score)continue;
   const a=scores.filter(validScore).sort((x,y)=>x-y);
   if(!a.length)continue;
   const q1=quant(a,.25),q3=quant(a,.75);
   points.push({date:r.date,l:v.lead.score,c:v.lag.score,q1,q3,iqr:q3-q1,scores});
   continue;
  }
  if(!scores.every(validScore))continue;
  const sum=scores.reduce((s,x,i)=>s+x*weights[i],0);
  if(Math.abs(sum/100-b.overall.score)>1e-6)continue;
  const l=scores.slice(0,6).reduce((s,x,i)=>s+x*weights[i],0)/51,c=scores.slice(6).reduce((s,x,i)=>s+x*weights[i+6],0)/49,a=[...scores].sort((x,y)=>x-y),q1=quant(a,.25),q3=quant(a,.75);
  points.push({date:r.date,l,c,q1,q3,iqr:q3-q1,scores});
 }
 // Reference observations are kept separate from the authenticated actual series.
 const actualDates=new Set(points.map(p=>p.date));
 const reference=[];
 const trends=referenceChartSeries(body).map(series=>{
  const m=new Map();
  for(const p of series){
   const key=p.date??p.label,value=p.value??p.score;
   if(day(key)&&key<date&&validScore(value))m.set(key,value);
  }
  return m;
 });
 // Use existing composite observation anchors and latest-at-or-before semantics.
 const start=new Date(Date.parse(date)-364*86400000).toISOString().slice(0,10);
 const dates=[...new Set([...trends.flatMap(m=>[...m.keys()]),...(body.overall?.trend??[]).map(p=>p.label??p.date).filter(day)])].filter(d=>d<date).sort();
 const ordered=trends.map(m=>[...m.entries()].sort((a,b)=>b[0].localeCompare(a[0])));
 for(const d of dates){
  if(d<start||actualDates.has(d))continue;
  const scores=ordered.map((entries,i)=>{const p=entries.find(([key])=>key<=d);return p?p[1]:undefined;});
  const group=(offset,total)=>{const valid=scores.slice(offset,offset+6).map((x,i)=>({x,w:weights[offset+i]})).filter(p=>validScore(p.x));const w=valid.reduce((s,p)=>s+p.w,0);return valid.length>=REFERENCE_COVERAGE.minDomains&&w>=total*REFERENCE_COVERAGE.minWeightFraction?valid.reduce((s,p)=>s+p.x*p.w,0)/w:null;};
  const l=group(0,51),c=group(6,49);if(l===null||c===null)continue;
  const a=scores.filter(validScore).sort((x,y)=>x-y),q1=quant(a,.25),q3=quant(a,.75);
  reference.push({date:d,l,c,q1,q3,iqr:q3-q1,scores,sourceMode:'REFERENCE_NOT_PIT'});
 }
 const signals=[];
 for(let i=10;i<points.length;i++){const window=points.slice(i-10,i+1),e=evaluateRegimeSeries(window,{threshold:1}).points[0],r=evaluateRegimeSeries(window,{threshold:.5}).points[0];signals.push(e&&r?{date:e.date,enter:e.state,retain:r.state}:null);}
 const states=stabilizeRegimeSignalsV2(signals).points;
 const current=states.find(x=>x.date===date)??null;
 const byDate=new Map(states.map(x=>[x.date,x]));
 const combined=[...points,...reference].sort((a,b)=>a.date.localeCompare(b.date));
 // Compare only domains observed throughout the reference window, avoiding composition-driven changes.
 const referenceClassify=(window,t)=>{
  if(window.length!==11||window.some((p,i)=>i&&Date.parse(p.date)-Date.parse(window[i-1].date)!==86400000))return null;
  const common=ids.map((_,i)=>i).filter(i=>window.every(p=>validScore(p.scores[i])));
  const groups=[common.filter(i=>i<6),common.filter(i=>i>=6)];
  if(groups.some((g,i)=>g.length<REFERENCE_COVERAGE.minDomains||g.reduce((s,j)=>s+weights[j],0)<[51,49][i]*REFERENCE_COVERAGE.minWeightFraction))return null;
  const calc=p=>{const [l,c]=groups.map(g=>g.reduce((s,i)=>s+p.scores[i]*weights[i],0)/g.reduce((s,i)=>s+weights[i],0));const a=common.map(i=>p.scores[i]).sort((x,y)=>x-y);return {l,c,iqr:quant(a,.75)-quant(a,.25)};};
  const [a,b,c]=[window[10],window[5],window[0]].map(calc);
  const dl=a.l-b.l,dc=a.c-b.c,changes=common.map(i=>window[10].scores[i]-window[5].scores[i]);
  return classifyRegime({l:a.l,c:a.c,spread:a.l-a.c,dl,dc,ds:dl-dc,al:dl-(b.l-c.l),ac:dc-(b.c-c.c),di:a.iqr-b.iqr,up:changes.filter(x=>x>=t).length/common.length,down:changes.filter(x=>x<=-t).length/common.length},t);
 };
 const referenceSignals=[];
 for(let i=10;i<combined.length;i++){const window=combined.slice(i-10,i+1),e=referenceClassify(window,1),r=referenceClassify(window,.5);referenceSignals.push(e&&r?{date:window.at(-1).date,enter:e,retain:r}:null);}
 const referenceStates=new Map(stabilizeRegimeSignalsV2(referenceSignals).points.map(x=>[x.date,x]));
 return {status:current?'READY':'UNAVAILABLE',policy:'FINAL_SCORE_V2',current,points:combined.map(({date,l,c,q1,q3,sourceMode='ACTUAL'})=>({date,leading:body.modelVersion==='CM-V2'?scaleCompositeDisplayScoreV2(l):regimeDisplayScore(l),lagging:body.modelVersion==='CM-V2'?scaleCompositeDisplayScoreV2(c):regimeDisplayScore(c),q1:body.modelVersion==='CM-V2'?scaleCompositeDisplayScoreV2(q1):regimeDisplayScore(q1),q3:body.modelVersion==='CM-V2'?scaleCompositeDisplayScoreV2(q3):regimeDisplayScore(q3),displayState:(sourceMode==='ACTUAL'?byDate:referenceStates).get(date)?.displayState??null,provisional:(sourceMode==='ACTUAL'?byDate:referenceStates).get(date)?.provisional??false,sourceMode}))};
}
