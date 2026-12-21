import {percentile,rollingSamples,buildCore8} from './fund-flow-core8-r1.mjs';
// All supplied series must represent increasing funding pressure.
// Versioned default blend; no partial composite.
export const FUNDING_WEIGHTS=Object.freeze({sofrSpread:.25,sofrVolatility:.15,srf:.30,ofrLe30:.20,ofrG30:.10});
export function scoreCore8Funding(components,{asOf,weights=FUNDING_WEIGHTS,mode='phase1'}={}){
 const d=asOf?.slice(0,10);
 const ids=['sofrSpread','sofrVolatility','srf','ofrLe30','ofrG30'];
 const series=ids.map(id=>rollingSamples(components?.[id],d,'daily'));
 const common=series[0].filter(r=>series.every(s=>s.some(p=>p.observationDate===r.observationDate))).map(r=>r.observationDate);
 const observation_date=common.at(-1);
 if(!observation_date)return {};
 const scores=series.map(s=>percentile(s.find(r=>r.observationDate===observation_date)?.value,s.filter(r=>r.observationDate<=observation_date).map(r=>r.value),'daily',{reverse:true}));
 const w=ids.map(id=>weights?.[id]);
 if(weights&&(!w.every(v=>Number.isFinite(v)&&v>=0)||Math.abs(w.reduce((a,v)=>a+v,0)-1)>1e-12))throw Error('CORE8_FUNDING_BLEND');
 const derived_score=weights&&scores.every(Number.isFinite)?scores.reduce((a,v,i)=>a+v*w[i],0):null;
 return {derived_score,observation_date,release_date:null,frequency:'daily',tier:mode==='core'?'CORE_8':'PHASE1_FALLBACK',source_url:'https://markets.newyorkfed.org/',unit:'SCORE'};
}
export function buildFundingCore8(inputs,components,options){
 return buildCore8({...inputs,C8_SHORT_FUNDING:scoreCore8Funding(components,options)},options);
}

 // Spread against same-day IORB; trailing 20 observations of spread volatility.
export function deriveSofrPressure(sofr,iorb,{asOf}={}){
 const rates=rollingSamples(sofr,asOf,'daily');
 const reference=new Map(rollingSamples(iorb,asOf,'daily').map(r=>[r.observationDate,r.value]));
 const sofrSpread=rates.filter(r=>reference.has(r.observationDate)).map(r=>({observationDate:r.observationDate,value:(r.value-reference.get(r.observationDate))*100}));
 const sofrVolatility=sofrSpread.flatMap((r,i)=>{
  if(i<19)return [];
  const window=sofrSpread.slice(i-19,i+1).map(p=>p.value);
  const mean=window.reduce((a,v)=>a+v,0)/20;
  return [{observationDate:r.observationDate,value:Math.sqrt(window.reduce((a,v)=>a+(v-mean)**2,0)/19)}];
 });
 return {sofrSpread,sofrVolatility};
}
