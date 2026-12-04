// R4 exploratory F only. D factor construction from R3 ea976ff401785aa0e9e98c5b0d5787fb54b058ee; retained A/D values are not recalculated.
import {ETF_MARKETS,requiredEtfSessions,computeEtfMarketRaw} from './etf-market-fear-greed-r2.mjs';
export const R4_F_WEIGHTS=Object.freeze([15,10,20,15,20,10,10]);
export function aggregateR4Factors(factors){
 if(!Array.isArray(factors)||factors.length!==7||factors.some(x=>!Number.isFinite(x)||x<0||x>100))throw Error('R4_FACTOR_RANGE');
 return Math.round(factors.reduce((s,x,i)=>s+x*R4_F_WEIGHTS[i],0)/10)/10;
}
export function checkR4Factors(){
 const cases=[[Array(7).fill(0),0],[Array(7).fill(50),50],[Array(7).fill(100),100],[[100,100,0,0,0,0,100],35],[[0,0,100,0,100,0,0],40]];
 if(R4_F_WEIGHTS.reduce((a,b)=>a+b,0)!==100||cases.some(([a,b])=>aggregateR4Factors(a)!==b))throw Error('R4_WEIGHT_FIXTURE');
 let rejected=false;try{aggregateR4Factors([0,0,0,0,0,0,101]);}catch{rejected=true;}if(!rejected)throw Error('R4_INVALID_RANGE_ACCEPTED');return 6;
}
export function calculateR4F({sessions,observations,market,priorPoints}){
 const cfg=ETF_MARKETS[market],required=requiredEtfSessions(250);
 if(!cfg||!Array.isArray(sessions)||sessions.length!==required||!(observations instanceof Map)||!Array.isArray(priorPoints)||priorPoints.length!==250||priorPoints.some((p,i)=>p.date!==sessions[required-250+i]||!['A','D'].every(k=>Number.isFinite(p[k])&&p[k]>=0&&p[k]<=100)))throw Error('R4_RETAINED_ALIGNMENT');
 const dates=sessions,rows=dates.map(date=>({date,etfs:observations.get(date)}));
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
 const round=x=>Math.round(x*10)/10;

 const points=priorPoints.map((p,i)=>{
  const j=252+i,now=rawHistory[j],prior=rawHistory.slice(j-252,j);
  const out={date:p.date,A:p.A,D:p.D,F:null};
  if(!now||prior.length!==252||prior.some(x=>!x))return out;
  const score=(key,x,a)=>normalize(x,a,key==='realizedVolatility'||key==='downside'?null:0,key==='realizedVolatility'||key==='downside'?-1:1,key==='volumePressure'?.05:key==='realizedVolatility'||key==='downside'?.01:.005);
  if(!now.multi||prior.some(x=>!x.multi))return out;
  const c=keys.map(k=>k==='priceStrength'?100*now.multi[k]:k==='momentum'?mix(now.multi.momentum.map((x,h)=>score(k,x,prior.map(v=>v.multi.momentum[h]))),[.3,.3,.4]):score(k,now.multi[k],prior.map(x=>x.multi[k])));
  const d=[...c];d[4]=score('downside',now.multi.downside,prior.map(x=>x.multi.downside));
  out.F=aggregateR4Factors(d);
  return out;
 });

 const benchmark=cfg.benchmark;
 const stats=(arr,k)=>{const a=arr.map(p=>p[k]);if(a.some(x=>!Number.isFinite(x)))throw Error('R4_SCORE_MISSING');const avg=mean(a),changes=a.slice(1).map((x,i)=>Math.abs(x-a[i]));return {count:a.length,mean:avg,fear:a.filter(x=>x<25).length,greed:a.filter(x=>x>=75).length,meanAbsoluteDailyChange:mean(changes),biasVsA:mean(arr.map(p=>p[k]-p.A)),maeVsA:mean(arr.map(p=>Math.abs(p[k]-p.A)))};};
 const regime=(p,i)=>{const end=required-250+i,px=dates.slice(end-20,end+1).map(d=>observations.get(d)?.[benchmark]?.close);if(px.length!==21||px.some(x=>!Number.isFinite(x)||x<=0))throw Error('R4_REGIME_PRICE');const dd=px.at(-1)/Math.max(...px)-1,ret=px.at(-1)/px[0]-1;return dd<=-.08?'stress':ret>=.05&&dd>=-.03?'riskOn':'other';};
 const regimes=points.map(regime),keys2=['A','D','F'];
 function split(start,end){const stress=points.slice(start,end).filter((p,i)=>regimes[start+i]==='stress'),riskOn=points.slice(start,end).filter((p,i)=>regimes[start+i]==='riskOn');const m=(rows,k)=>rows.length?mean(rows.map(p=>p[k])):null;return {stress:stress.length,riskOn:riskOn.length,models:Object.fromEntries(keys2.map(k=>[k,{stressMean:m(stress,k),riskOnMean:m(riskOn,k),separation:stress.length&&riskOn.length?m(riskOn,k)-m(stress,k):null,stressFearRate:stress.length?mean(stress.map(p=>+(p[k]<25))):null,riskOnGreedRate:riskOn.length?mean(riskOn.map(p=>+(p[k]>=75))):null}]))};}
 return {market,points,summary:Object.fromEntries(keys2.map(k=>[k,stats(points,k)])),development:split(0,150),previouslyViewedHoldout:split(150,250),independentAccuracyValidated:false,publicationAllowed:false};
}
