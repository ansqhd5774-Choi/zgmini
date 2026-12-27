import {buildKonexIndex} from './korea-rev7-konex-index.mjs';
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
export function calculateRev7Markets(snapshots=[],{kofia=false}={}){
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
    ktbTotalReturn:common.ktbTotalReturn,junkSpread:kofia?null:common.junkSpread,creditBalance:snapshot.kofia?.[market==='KOSPI'?'crdTrFingScrs':'crdTrFingKosdaq'],investorDeposits:snapshot.kofia?.invrDpsgAmt,forcedSaleRatio:snapshot.kofia?.ucolMnyVsOppsTrdRlImpt});
  }
  dailySeries.sort((a,b)=>a.date.localeCompare(b.date));
  if(market==='KOSDAQ'){
   const rv=realizedVolatility20(dailySeries);
   dailySeries.forEach((p,i)=>{p.vkospi200Close=rv[i];});
  }
  const calculated=calculateRev7({marketRows,dailySeries,kofia});
  const latest=calculated.history.at(-1);
  const ready=latest?.status==='READY';
  result[market]={...calculated,id:'ZGMINI_KR_FG_'+market+'_R7',market,volatilityMethod:market==='KOSDAQ'?'RV20':'VKOSPI',status:ready?'READY':'WARMUP',score:ready?calculated.score:null,observationDate:ready?calculated.observationDate:null,changePoints:ready?calculated.changePoints:null};
 }
 return result;
}


 // Read-only operational replay; return counts only, never provider rows.
export async function replayStoredRev7Markets(store){
 const dates=await store.dates(),data=[];
 const receipt={status:'HISTORY_NOT_READY',storedTradingDates:0,firstDate:null,lastDate:null,duplicateDates:0,invalidDates:0,markets:{},prefixChecks:0};
 if(new Set(dates).size!==dates.length){receipt.duplicateDates=dates.length-new Set(dates).size;return {...receipt,status:'FAIL'};}
 for(const date of [...dates].sort().reverse()){
  const row=await store.getDate(date);
  if(!row||!/^\d{8}$/.test(date)||!['SUCCESS','NO_TRADING_OBSERVATION'].includes(row.status)){receipt.invalidDates++;continue;}
  if(row.status!=='SUCCESS')continue;
  if(row.series?.date!==date){receipt.invalidDates++;continue;}
  data.push({...row,kofia:await store.getKofiaDate(date)});if(data.length===955)break;
 }
 data.reverse();receipt.storedTradingDates=data.length;receipt.firstDate=data[0]?.series.date??null;receipt.lastDate=data.at(-1)?.series.date??null;
 if(receipt.invalidDates)return {...receipt,status:'FAIL'};
 if(data.length<755)return receipt;
 try{
  const full=calculateRev7Markets(data,{kofia:true});
  let valid=true;
  for(const market of ['KOSPI','KOSDAQ']){
   const history=full[market].history,ready=history.filter(p=>p.status==='READY');
   const invalid=ready.filter(p=>!Number.isFinite(p.composite)||p.composite<0||p.composite>100).length;
   receipt.markets[market]={ready:ready.length,missing:history.length-ready.length,invalid,latestStatus:full[market].status};
   if(invalid||ready.length<1||full[market].status!=='READY')valid=false;
  }
  for(const end of [755,850,900].filter(n=>n<data.length)){
   const prefix=calculateRev7Markets(data.slice(0,end),{kofia:true});
   for(const market of ['KOSPI','KOSDAQ']){
    receipt.prefixChecks++;
    if(JSON.stringify(prefix[market].history)!==JSON.stringify(full[market].history.slice(0,end)))valid=false;
   }
  }
  receipt.status=valid?'PASS':'FAIL';
 }catch{receipt.status='FAIL';receipt.calculationError=true;}
 return receipt;
}

// Separate research output; do not alter existing public market contracts.
export function calculateRev7Konex(snapshots=[],{kofia=false}={}){
 const valid=snapshots.filter(s=>s.status==='SUCCESS'&&s.series);
 const index=buildKonexIndex(valid),prices=new Map(index.map(p=>[p.date,p.close]));
 const dailySeries=valid.map(s=>({date:s.series.date,kospiClose:prices.get(s.series.date)??null,putCallRatio:null,ktbTotalReturn:s.series.ktbTotalReturn,junkSpread:kofia?null:s.series.junkSpread,creditBalance:s.kofia?.crdTrFingKonex,investorDeposits:s.kofia?.invrDpsgAmt,forcedSaleRatio:s.kofia?.ucolMnyVsOppsTrdRlImpt})).sort((a,b)=>a.date.localeCompare(b.date));
 const rv=realizedVolatility20(dailySeries);dailySeries.forEach((p,i)=>{p.vkospi200Close=rv[i];});
 const marketRows=valid.flatMap(s=>s.marketInputs?.KONEX?.rows??[]);
 return {...calculateRev7({marketRows,dailySeries,kofia}),market:'KONEX',status:'WARMUP',score:null,observationDate:null,changePoints:null,researchOnly:true,productionEligible:false,missingFactor:'putCall',volatilityMethod:'RV20',indexMethod:'PRIOR_CAP_CHAIN'};
}
