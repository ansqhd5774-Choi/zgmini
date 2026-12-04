// Fixed G-F 1-year formula, extracted from verified #5751 and #5757.
// No provider, storage, or publication side effects. Preserve F intermediate rounding.
import {ETF_MARKETS,marketEtfSymbols,requiredEtfSessions,computeEtfMarketRaw} from './etf-market-fear-greed-r2.mjs';
export const GF_WEIGHTS=Object.freeze([15,10,20,15,20,10,10]);
export const GF_CREDIT_SYMBOLS=Object.freeze(['HYG','SHY','IEI']);
export const GF_REVISIONS=Object.freeze({nasdaq:'NASDAQ_ETF_FG_GF_R1',dow:'DOW_ETF_FG_GF_R1',russell:'RUSSELL_ETF_FG_GF_R1'});
const day=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+'T00:00:00Z'))&&new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d;
const finite=x=>typeof x==='number'&&Number.isFinite(x);
const scoreOk=x=>finite(x)&&x>=0&&x<=100;
export function gfSymbols(market){return [...new Set([...marketEtfSymbols(market),...GF_CREDIT_SYMBOLS])];}
export function aggregateGF(factors,credit){
 if(!Array.isArray(factors)||factors.length!==7||!factors.every(scoreOk)||!scoreOk(credit))throw Error('ETF_GF_FACTOR_RANGE');
 const f=Math.round(factors.reduce((s,x,i)=>s+x*GF_WEIGHTS[i],0)/10)/10;
 return {f,score:Math.round((.9*f+.1*credit)*10)/10};
}
export function calculateEtfGFHistory({sessions,observations,market='nasdaq',outputDays=250}={}){
 const required=requiredEtfSessions(outputDays),cfg=ETF_MARKETS[market];
 if(!cfg||!Array.isArray(sessions)||sessions.some((d,i)=>!day(d)||(i>0&&d<=sessions[i-1]))||!(observations instanceof Map))throw Error('ETF_GF_HISTORY_INPUT_INVALID');
 const revision=GF_REVISIONS[market];
 if(sessions.length<required)return {status:'UNAVAILABLE',reason:'INSUFFICIENT_SESSIONS',market,revision,required,ready:0,points:[],latestFactors:null,publicationAllowed:false};
 const dates=sessions.slice(-required),rows=dates.map(date=>({date,etfs:observations.get(date)}));
 const keys=['momentum','priceStrength','volumePressure','participationProxy','realizedVolatility','riskAppetite','safeHaven'];
 const mean=a=>a.reduce((s,x)=>s+x,0)/a.length;
 const mix=(a,w)=>a.reduce((s,x,i)=>s+x*w[i],0);
 const median=a=>{const b=[...a].sort((x,y)=>x-y),i=Math.floor(b.length/2);return b.length%2?b[i]:(b[i-1]+b[i])/2;};
 const rank=(x,a)=>100*mean(a.map(v=>v<x?1:v===x?.5:0));
 const normalize=(x,a,center,direction,floor)=>{
  const c=center===null?median(a):center;
  const m=median(a),scale=Math.max(floor,1.4826*median(a.map(v=>Math.abs(v-m))));
  const z=direction*(x-c)/scale;
  return .4*rank(x*direction,a.slice(-63).map(v=>v*direction))+.4*rank(x*direction,a.map(v=>v*direction))+.2*100/(1+Math.exp(-z));
 };
 const rawHistory=[];
 for(let i=251;i<rows.length;i++){
  const w=rows.slice(i-251,i+1),old=computeEtfMarketRaw(w,market);
  if(!old){rawHistory.push(null);continue;}
  const p=w.map(r=>r.etfs[cfg.benchmark].close),last=p.at(-1);
  const rel=(a,b,n)=>Math.log(w.at(-1).etfs[a].close/w.at(-n-1).etfs[a].close)-Math.log(w.at(-1).etfs[b].close/w.at(-n-1).etfs[b].close);
  const position=n=>{const a=p.slice(-n),lo=Math.min(...a),hi=Math.max(...a);return hi===lo?.5:(last-lo)/(hi-lo);};
  const pressure=n=>{let sum=0,vol=0;for(let j=252-n;j<252;j++){const v=w[j].etfs[cfg.benchmark].volume;sum+=v*Math.sign(p[j]-p[j-1]);vol+=v;}return vol>0?sum/vol:null;};
  const down=n=>Math.sqrt(252/n*p.slice(-n).reduce((s,x,j)=>s+Math.min(0,Math.log(x/p[252-n+j-1]))**2,0));
  const pp=[pressure(5),pressure(20)];
  if(pp.some(x=>x===null)){rawHistory.push({old,multi:null});continue;}
  const multi={momentum:[20,60,125].map(n=>last/mean(p.slice(-n))-1),priceStrength:mix([position(63),position(252)],[.4,.6]),volumePressure:mix(pp,[.4,.6]),participationProxy:mix([5,20].map(n=>rel(cfg.equal,cfg.large,n)),[.4,.6]),realizedVolatility:old.realizedVolatility,downside:mix([down(5),down(20)],[.4,.6]),riskAppetite:mix([5,20,60].map(n=>rel(cfg.riskNumerator??cfg.growth,cfg.riskDenominator??cfg.large,n)),[.3,.4,.3]),safeHaven:mix([5,20].map(n=>rel(cfg.benchmark,cfg.treasury,n)),[.4,.6])};
  rawHistory.push({old,multi});
 }

 const creditPrices=Object.fromEntries(GF_CREDIT_SYMBOLS.map(s=>[s,rows.map(r=>r.etfs?.[s]?.close)]));
 const creditRaw=dates.map((_,i)=>{
  if(i<20||GF_CREDIT_SYMBOLS.some(s=>creditPrices[s].slice(i-20,i+1).some(x=>!finite(x)||x<=0)))return null;
  const relative=n=>{const ret=s=>Math.log(creditPrices[s][i]/creditPrices[s][i-n]);return ret('HYG')-.5*ret('SHY')-.5*ret('IEI');};
  return .4*relative(5)+.6*relative(20);
 });
 let latestFactors=null;
 const points=dates.slice(-outputDays).map((date,i)=>{
  const j=252+i,now=rawHistory[j],prior=rawHistory.slice(j-252,j),t=required-outputDays+i;
  const creditPrior=creditRaw.slice(t-252,t);
  latestFactors=null;
  if(!now?.multi||prior.length!==252||prior.some(x=>!x?.multi)||!finite(creditRaw[t])||creditPrior.length!==252||creditPrior.some(x=>!finite(x)))return {date,score:null};
  const score=(key,x,a)=>normalize(x,a,key==='realizedVolatility'||key==='downside'?null:0,key==='realizedVolatility'||key==='downside'?-1:1,key==='volumePressure'?.05:key==='realizedVolatility'||key==='downside'?.01:.005);
  const c=keys.map(k=>k==='priceStrength'?100*now.multi[k]:k==='momentum'?mix(now.multi.momentum.map((x,h)=>score(k,x,prior.map(v=>v.multi.momentum[h]))),[.3,.3,.4]):score(k,now.multi[k],prior.map(x=>x.multi[k])));
  const d=[...c];d[4]=score('downside',now.multi.downside,prior.map(x=>x.multi.downside));

  const credit=rank(creditRaw[t],creditPrior),out=aggregateGF(d,credit);
  const names=['momentum','priceStrength','volumePressure','participationProxy','downside','riskAppetite','safeHaven'];
  latestFactors=Object.fromEntries(names.map((name,k)=>[name,{score:d[k],weight:.9*GF_WEIGHTS[k]}]));latestFactors.credit={score:credit,weight:10};latestFactors.intermediateF=out.f;
  return {date,score:out.score};
 });
 const ready=points.filter(p=>scoreOk(p.score)).length;
 return {status:ready===points.length?'CANDIDATE':ready?'PARTIAL':'UNAVAILABLE',market,revision,required,ready,points,latestFactors,publicationAllowed:false};
}
