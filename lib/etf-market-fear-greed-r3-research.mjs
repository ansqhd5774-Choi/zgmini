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
  out.C=round(mix(c,base)/100);out.D=round(mix(d,base)/100);out.E=round(mix(d,weights[market])/100);
  return out;
 });
 const models=['A','B','C','D','E'];
 const ready=Object.fromEntries(models.map(k=>[k,points.filter(p=>Number.isFinite(p[k])).length]));
 const summary=Object.fromEntries(models.map(k=>{const a=points.map(p=>p[k]).filter(Number.isFinite);return [k,{count:a.length,mean:a.length?round(mean(a)):null,min:a.length?Math.min(...a):null,max:a.length?Math.max(...a):null,fear:a.filter(v=>v<25).length,greed:a.filter(v=>v>=75).length}];}));
 return {market,required,status:models.every(k=>ready[k]===outputDays)?'CANDIDATE':models.some(k=>ready[k]>0)?'PARTIAL':'UNAVAILABLE',ready,summary,points,publicationAllowed:false};
}
export function compareEtfMarketCandidates(input){return compareMarketCandidates(input,deps);}
