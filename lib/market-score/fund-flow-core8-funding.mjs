import {percentile,rollingSamples,buildCore8} from './fund-flow-core8-r1.mjs';
// All supplied series must represent increasing funding pressure.
// No implicit component weights or partial composite.
export function scoreCore8Funding(components,{asOf,weights,mode='phase1'}={}){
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
