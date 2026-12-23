import {calculateRev7} from './korea-rev7-engine.mjs';

// Market-specific price, breadth, strength and derivatives; only bond inputs are shared.
// Missing market-specific derivatives remain null until a verified source is available.
export function realizedVolatility20(series){
 return series.map((_,i)=>{
  if(i<20)return null;
  const prices=series.slice(i-20,i+1).map(p=>p.kospiClose);
  if(prices.some(p=>!Number.isFinite(p)||p<=0))return null;
  const returns=prices.slice(1).map((p,j)=>Math.log(p/prices[j]));
  const mean=returns.reduce((a,b)=>a+b,0)/20;
  return Math.sqrt(returns.reduce((a,b)=>a+(b-mean)**2,0)/19*252);
 });
}
export function calculateRev7Markets(snapshots=[]){
 const result={};
 for(const market of ['KOSPI','KOSDAQ']){
  const marketRows=[],dailySeries=[];
  for(const snapshot of snapshots){
   if(snapshot.status!=='SUCCESS')continue;
   const input=snapshot.marketInputs?.[market];
   const common=snapshot.series;
   if(!common)continue;
   marketRows.push(...(input?.rows??[]));
   dailySeries.push({date:common.date,kospiClose:input?.close??null,
    vkospi200Close:market==='KOSPI'?common.vkospi200Close:input?.volatilityClose??null,
    putCallRatio:market==='KOSPI'?common.putCallRatio:input?.putCallRatio??null,
    ktbTotalReturn:common.ktbTotalReturn,junkSpread:common.junkSpread});
  }
  dailySeries.sort((a,b)=>a.date.localeCompare(b.date));
  if(market==='KOSDAQ'){
   const rv=realizedVolatility20(dailySeries);
   dailySeries.forEach((p,i)=>{p.vkospi200Close=rv[i];});
  }
  const calculated=calculateRev7({marketRows,dailySeries});
  const latest=calculated.history.at(-1);
  const ready=latest?.status==='READY';
  result[market]={...calculated,id:'ZGMINI_KR_FG_'+market+'_R7',market,volatilityMethod:market==='KOSDAQ'?'RV20':'VKOSPI',status:ready?'READY':'WARMUP',score:ready?calculated.score:null,observationDate:ready?calculated.observationDate:null,changePoints:ready?calculated.changePoints:null};
 }
 return result;
}
