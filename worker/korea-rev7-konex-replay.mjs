import {calculateRev7Konex} from './korea-rev7-market-engine.mjs';
import {inspectKonexIndex} from './korea-rev7-konex-index.mjs';
function ranks(xs){
 const order=xs.map((v,i)=>({v,i})).sort((a,b)=>a.v-b.v),out=[];
 for(let i=0;i<order.length;){let j=i+1;while(j<order.length&&order[j].v===order[i].v)j++;for(let k=i;k<j;k++)out[order[k].i]=(i+j+1)/2;i=j;}return out;
}
function pearson(x,y){
 const n=x.length;if(n<3)return null;
 const mx=x.reduce((a,b)=>a+b,0)/n,my=y.reduce((a,b)=>a+b,0)/n;
 let xx=0,yy=0,xy=0;for(let i=0;i<n;i++){const a=x[i]-mx,b=y[i]-my;xx+=a*a;yy+=b*b;xy+=a*b;}
 return xx>0&&yy>0?xy/Math.sqrt(xx*yy):null;
}
export function candidateCorrelation(pairs){
 const valid=pairs.filter(p=>p.every(Number.isFinite)),x=valid.map(p=>p[0]),y=valid.map(p=>p[1]);
 return {n:x.length,pearson:pearson(x,y),spearman:pearson(ranks(x),ranks(y))};
}
export function downsideValueShare(rows){
 if(!rows?.length||rows.some(r=>!Number.isFinite(r.tradeValue)||r.tradeValue<0||!Number.isFinite(r.changeAmount)))return null;
 let up=0,down=0;for(const r of rows){if(r.changeAmount>0)up+=r.tradeValue;else if(r.changeAmount<0)down+=r.tradeValue;}
 return up+down>0?down/(up+down):null;
}
export async function replayStoredKonex(store){
 const dates=await store.dates(),data=[],ids=new Set(),fields=['close','high','low','changeAmount','shareVolume','tradeValue','marketCap','listedShares'];
 const missing=Object.fromEntries(fields.map(f=>[f,0]));
 let rows=0,missingDates=0,firstDate=null,lastDate=null;
 if(new Set(dates).size!==dates.length)return {status:'FAIL',reason:'DUPLICATE_DATE',productionEligible:false};
 for(const date of [...dates].sort()){
  const s=await store.getDate(date);if(s?.status!=='SUCCESS')continue;
  if(s.series?.date!==date)return {status:'FAIL',reason:'DATE_MISMATCH',productionEligible:false};
  const rs=s.marketInputs?.KONEX?.rows;
  if(!rs?.length)missingDates++;else{firstDate??=date;lastDate=date;for(const r of rs){rows++;ids.add(r.securityId);for(const f of fields)if(!Number.isFinite(r[f]))missing[f]++;}}
  data.push({...s,kofia:await store.getKofiaDate(date)});
 }
 const full=calculateRev7Konex(data,{kofia:true}),candidate=data.map(s=>downsideValueShare(s.marketInputs?.KONEX?.rows));
 const correlations={};for(const id of ['momentum','strength','breadth','volatility','safeHaven','junkBond'])correlations[id]=candidateCorrelation(full.history.map((p,i)=>[candidate[i],p.factors[id].score]));
 let prefixChecks=0,prefixPass=true;
 for(const end of [125,251,504,755].filter(n=>n<data.length)){prefixChecks++;const p=calculateRev7Konex(data.slice(0,end),{kofia:true});if(JSON.stringify(p.history)!==JSON.stringify(full.history.slice(0,end)))prefixPass=false;}
 const index=inspectKonexIndex(data),factorCoverage={};
 for(const id of ['momentum','strength','breadth','putCall','volatility','safeHaven','junkBond'])factorCoverage[id]={scoredDates:full.history.filter(p=>Number.isFinite(p.factors[id].score)).length,latestScoreAvailable:Number.isFinite(full.history.at(-1)?.factors[id].score)};
 const inputCoverage={putCallRatioDates:data.filter(s=>Number.isFinite(s.marketInputs?.KONEX?.putCallRatio)).length,creditBalanceDates:data.filter(s=>Number.isFinite(s.kofia?.crdTrFingKonex)).length};
 const reasons=[];
 if(index.firstFailure)reasons.push(index.firstFailure.code);
 if(inputCoverage.putCallRatioDates===0)reasons.push('KONEX_PUT_CALL_INPUT_NOT_CONNECTED');
 if(inputCoverage.creditBalanceDates===0)reasons.push('KONEX_CREDIT_INPUT_NOT_CONNECTED');
 if(!prefixPass)reasons.push('KONEX_PREFIX_REPLAY_MISMATCH');
 return {status:prefixPass?'RESEARCH_INCOMPLETE':'FAIL',acceptance:{status:'NOT_ACCEPTED',scope:'KONEX_PUBLICATION_ONLY',reasons},index:{validDates:index.validDates,unverifiedDates:index.unverifiedDates,firstFailure:index.firstFailure},inputCoverage,factorCoverage,firstDate,lastDate,tradingDates:data.length,missingDates,missingDateRate:data.length?missingDates/data.length:null,uniqueSecurities:ids.size,rows,missingFieldRates:Object.fromEntries(fields.map(f=>[f,rows?missing[f]/rows:null])),candidate:'DOWNSIDE_TRADED_VALUE_SHARE',correlations,prefixChecks,prefixPass,pointInTimeVerified:false,productionEligible:false};
}
