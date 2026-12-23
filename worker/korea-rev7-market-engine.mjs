import {calculateRev7} from './korea-rev7-engine.mjs';

// Market-specific price, breadth, strength and derivatives; only bond inputs are shared.
// Missing market-specific derivatives remain null until a verified source is available.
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
  const calculated=calculateRev7({marketRows,dailySeries});
  const latest=calculated.history.at(-1);
  const ready=latest?.status==='READY';
  result[market]={...calculated,id:'ZGMINI_KR_FG_'+market+'_R7',market,status:ready?'READY':'WARMUP',score:ready?calculated.score:null,observationDate:ready?calculated.observationDate:null,changePoints:ready?calculated.changePoints:null};
 }
 return result;
}
