// Research only: no provider, write, publication or runtime integration.
import * as deps from './etf-market-fear-greed-r2.mjs';
function compareMarketCandidates({sessions,observations,market,outputDays=250},deps){
 const {ETF_MARKETS,marketEtfSymbols,requiredEtfSessions,calculateEtfMarketHistory,computeEtfMarketRaw}=deps;
 const cfg=ETF_MARKETS[market],required=requiredEtfSessions(outputDays);
 if(!cfg||!Array.isArray(sessions)||!(observations instanceof Map)||sessions.some((d,i)=>typeof d!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(d)||(i>0&&d<=sessions[i-1])))throw Error('R3_INPUT_INVALID');
 if(sessions.length<required)return {status:'UNAVAILABLE',required,publicationAllowed:false,points:[]};
 const dates=sessions.slice(-required),rows=dates.map(date=>({date,etfs:observations.get(date)}));
 const baseline=calculateEtfMarketHistory({sessions:dates,observations,market,outputDays});
 const keys=['momentum','priceStrength','volumePressure','participationProxy','realizedVolatility','riskAppetite','safeHaven'];
 const base=[20,15,15,15,15,10,10],weights={nasdaq:[15,10,15,15,20,15,10],dow:[20,10,15,20,15,10,10],russell:[15,10,20,15,20,10,10]};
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
 const factorRows=[];
 const points=baseline.points.map((p,i)=>{
  const j=252+i,now=rawHistory[j],prior=rawHistory.slice(j-252,j);
  const out={date:p.date,A:p.score,B:null,C:null,D:null,E:null};
  if(!now||prior.length!==252||prior.some(x=>!x))return out;
  const score=(key,x,a)=>normalize(x,a,key==='realizedVolatility'||key==='downside'?null:0,key==='realizedVolatility'||key==='downside'?-1:1,key==='volumePressure'?.05:key==='realizedVolatility'||key==='downside'?.01:.005);
  const b=keys.map(k=>k==='priceStrength'?100*now.old[k]:score(k,now.old[k],prior.map(x=>x.old[k])));
  out.B=round(mix(b,base)/100);
  if(!now.multi||prior.some(x=>!x.multi))return out;
  const c=keys.map(k=>k==='priceStrength'?100*now.multi[k]:k==='momentum'?mix(now.multi.momentum.map((x,h)=>score(k,x,prior.map(v=>v.multi.momentum[h]))),[.3,.3,.4]):score(k,now.multi[k],prior.map(x=>x.multi[k])));
  const d=[...c];d[4]=score('downside',now.multi.downside,prior.map(x=>x.multi.downside));
  factorRows.push(d);
  out.C=round(mix(c,base)/100);out.D=round(mix(d,base)/100);out.E=round(mix(d,weights[market])/100);
  return out;
 });
 const models=['A','B','C','D','E'];
 const ready=Object.fromEntries(models.map(k=>[k,points.filter(p=>Number.isFinite(p[k])).length]));
 const summary=Object.fromEntries(models.map(k=>{const a=points.map(p=>p[k]).filter(Number.isFinite);return [k,{count:a.length,mean:a.length?round(mean(a)):null,min:a.length?Math.min(...a):null,max:a.length?Math.max(...a):null,fear:a.filter(v=>v<25).length,greed:a.filter(v=>v>=75).length}];}));
 const corr=(a,b)=>{
  if(a.length<2)return null;
  const ma=mean(a),mb=mean(b);
  const va=a.reduce((s,x)=>s+(x-ma)**2,0),vb=b.reduce((s,x)=>s+(x-mb)**2,0);
  if(va<=1e-12||vb<=1e-12)return null;
  return Math.max(-1,Math.min(1,a.reduce((s,x,i)=>s+(x-ma)*(b[i]-mb),0)/Math.sqrt(va*vb)));
 };
 const diagnostics=Object.fromEntries(models.map(k=>{
  const paired=points.filter(p=>Number.isFinite(p.A)&&Number.isFinite(p[k]));
  const a=paired.map(p=>p.A),b=paired.map(p=>p[k]),delta=b.map((v,i)=>v-a[i]);
  const daily=points.slice(1).flatMap((p,i)=>Number.isFinite(p[k])&&Number.isFinite(points[i][k])?[Math.abs(p[k]-points[i][k])]:[]);
  const sorted=[...b].sort((x,y)=>x-y),q=p=>sorted.length?sorted[Math.floor((sorted.length-1)*p)]:null;
  return [k,{pairedCount:paired.length,biasVsA:delta.length?mean(delta):null,maeVsA:delta.length?mean(delta.map(Math.abs)):null,correlationVsA:corr(a,b),meanAbsoluteDailyChange:daily.length?mean(daily):null,p05:q(.05),median:q(.5),p95:q(.95)}];
 }));
 const factorKeys=keys.map(k=>k==='realizedVolatility'?'downside':k);
 const factorCorrelations=factorKeys.flatMap((a,i)=>factorKeys.slice(i+1).map((b,j)=>({a,b,count:factorRows.length,correlation:corr(factorRows.map(r=>r[i]),factorRows.map(r=>r[i+j+1]))})));
 return {market,required,diagnostics,factorCorrelations,regimeEvaluation:evaluateCandidateRegimes(points,dates,observations,cfg.benchmark),status:models.every(k=>ready[k]===outputDays)?'CANDIDATE':models.some(k=>ready[k]>0)?'PARTIAL':'UNAVAILABLE',ready,summary,points,publicationAllowed:false};
}
export function compareEtfMarketCandidates(input){return compareMarketCandidates(input,deps);}

// Chronological research diagnostics: fixed 60/40 split, common valid dates.
// Regimes use trailing benchmark prices only; no CNN target or future prices.
// These are descriptive proxy checks, not an independent accuracy label.
export function evaluateCandidateRegimes(points,sessions,observations,benchmark){
 const models=['A','B','C','D','E'];
 const index=new Map(sessions.map((d,i)=>[d,i]));
 const close=d=>observations.get(d)?.[benchmark]?.close;
 const finitePrice=x=>Number.isFinite(x)&&x>0;
 const rows=points.map(p=>{
  const i=index.get(p.date);
  if(i===undefined||i<20||!models.every(k=>Number.isFinite(p[k])))return null;
  const prices=sessions.slice(i-20,i+1).map(close);
  if(!prices.every(finitePrice))return null;
  const last=prices.at(-1),drawdown=last/Math.max(...prices)-1,ret=last/prices[0]-1;
  const regime=drawdown<=-.08?'stress':ret>=.05&&drawdown>=-.03?'riskOn':'other';
  return {p,regime};
 });
 const mean=a=>a.length?a.reduce((s,v)=>s+v,0)/a.length:null;
 const split=Math.floor(points.length*.6);
 const evaluate=(from,to)=>{
  const valid=rows.slice(from,to).filter(Boolean);
  const stress=valid.filter(x=>x.regime==='stress'),riskOn=valid.filter(x=>x.regime==='riskOn'),other=valid.filter(x=>x.regime==='other');
  const stats=Object.fromEntries(models.map(k=>{
   const s=mean(stress.map(x=>x.p[k])),g=mean(riskOn.map(x=>x.p[k]));
   return [k,{stressMean:s,riskOnMean:g,otherMean:mean(other.map(x=>x.p[k])),
    stressFearRate:mean(stress.map(x=>Number(x.p[k]<25))),
    riskOnGreedRate:mean(riskOn.map(x=>Number(x.p[k]>=75))),
    regimeSeparation:s===null||g===null?null:g-s}];
  }));
  return {expected:to-from,pairedCount:valid.length,firstDate:points[from]?.date??null,lastDate:points[to-1]?.date??null,
   counts:{stress:stress.length,riskOn:riskOn.length,other:other.length},
   sufficientRegimeDays:stress.length>=10&&riskOn.length>=10,models:stats};
 };
 return {method:'FIXED_CHRONOLOGICAL_60_40_V1',thresholds:{stressDrawdown:-.08,riskOnReturn:.05,riskOnDrawdown:-.03,minimumRegimeDays:10},
  development:evaluate(0,split),holdout:evaluate(split,points.length),automaticSelection:false};
}
