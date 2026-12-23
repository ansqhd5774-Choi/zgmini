import {readSavedCore8Score} from './fund-flow-core8-funding-storage.mjs';
export const STRESS_WINDOWS=Object.freeze([
 ['COVID','2020-03-01','2020-04-30'],
 ['TIGHTENING','2022-01-01','2022-12-31'],
 ['SVB','2023-03-01','2023-04-30'],
 ['QT_END','2025-12-01','2026-12-22']
].map(Object.freeze));
export async function evaluateCore8Stress(store,{mode='phase1',holidays=[],metrics=null}={}){
 const cache=new Map();
 let readMs=0,reads=0;
 const started=performance.now();
 const reader={readInput(key){
  if(!cache.has(key))cache.set(key,Promise.resolve().then(async()=>{const t=performance.now();reads++;try{return await store.readInput(key);}finally{readMs+=performance.now()-t;}}));
  return cache.get(key);
 }};
 const windows=[];
 for(const [id,start,end] of STRESS_WINDOWS){
  const evaluations=[];
  for(let t=Date.parse(start);t<=Date.parse(end);t+=86400000){
   if(new Date(t).getUTCDay()!==3)continue;
   const asOf=new Date(t).toISOString().slice(0,10);
   const result=await readSavedCore8Score(reader,{asOf,mode,holidays});
   const rows=Object.values(result.rows);
   const sum=rows.reduce((n,r)=>n+r.weight_effective,0);
   if(Math.abs(sum-(result.score===null?0:1))>1e-9||rows.some(r=>r.observation_date>asOf||r.release_date>asOf||r.data_status==='MISSING'&&r.weight_effective!==0))throw Error('CORE8_BACKTEST_CONTRACT');
   if(asOf<'2021-07-29'&&result.rows.C8_SHORT_FUNDING.weight_effective!==0)throw Error('CORE8_PREINTRODUCTION_WEIGHT');
   evaluations.push({asOf,...result});
  }
  windows.push({id,start,end,evaluations});
 }
 if(metrics)Object.assign(metrics,{reads,readMs,calculationMs:Math.max(0,performance.now()-started-readMs)});
 return {vintage:'CURRENT_VINTAGE_NOT_PIT',publicationAllowed:false,releaseDatesVerified:false,fullCore8BacktestComplete:false,windows};
}
