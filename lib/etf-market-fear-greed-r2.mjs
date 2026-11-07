// Daily ETF-only market sentiment. No network, database, or scheduler effects.
// Price basis: split-adjusted close, not dividend-adjusted total return.
export const ETF_FG_REVISION='NASDAQ_ETF_FG_R2';
export const DOW_ETF_FG_REVISION='DOW_ETF_FG_R1';
export const RUSSELL_ETF_FG_REVISION='RUSSELL_ETF_FG_R1';
export const RAW_WINDOW=252,LOOKBACK=252;
export const ETF_MARKETS=Object.freeze({
 nasdaq:Object.freeze({id:'nasdaq',benchmark:'ONEQ',large:'QQQ',equal:'QQQE',growth:'QQQJ',treasury:'IEF'}),
 // Dow candidate: price-weighted vs dividend-weighted is a risk proxy, not growth breadth.
 dow:Object.freeze({id:'dow',benchmark:'DIA',large:'DIA',equal:'EDOW',riskNumerator:'DIA',riskDenominator:'DJD',treasury:'IEF'}),
 // IWC/IWM measures relative micro-cap strength, not actual Russell 2000 breadth.
 russell:Object.freeze({id:'russell',benchmark:'IWM',large:'IWM',equal:'IWC',riskNumerator:'IWO',riskDenominator:'IWN',treasury:'IEF'}),
});
export const METRICS=Object.freeze([
 ['momentum',20,1],['priceStrength',15,1],['volumePressure',15,1],
 ['participationProxy',15,1],['realizedVolatility',15,-1],
 ['riskAppetite',10,1],['safeHaven',10,1],
].map(Object.freeze));
const day=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+'T00:00:00Z'))&&new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d;
const mean=a=>a.reduce((s,x)=>s+x,0)/a.length;
function marketConfig(market){
 if(!Object.hasOwn(ETF_MARKETS,market))throw Error('ETF_MARKET_UNREGISTERED');
 return ETF_MARKETS[market];
}
export function marketEtfRevision(market='nasdaq'){
 marketConfig(market);
 return market==='russell'?RUSSELL_ETF_FG_REVISION:market==='dow'?DOW_ETF_FG_REVISION:ETF_FG_REVISION;
}
export function marketEtfSymbols(market='nasdaq'){
 const m=marketConfig(market);
 return [...new Set([m.benchmark,m.large,m.equal,m.riskNumerator??m.growth,m.riskDenominator??m.large,m.treasury])];
}
export function requiredEtfSessions(outputDays=250){
 if(!Number.isSafeInteger(outputDays)||outputDays<1||outputDays>250)throw Error('ETF_FG_OUTPUT_DAYS_INVALID');
 return RAW_WINDOW+LOOKBACK+outputDays-1;
}
export function computeEtfMarketRaw(window,market='nasdaq'){
 const cfg=marketConfig(market);
 if(!Array.isArray(window)||window.length!==RAW_WINDOW)return null;
 const symbols=marketEtfSymbols(market);
 if(window.some((r,i)=>!day(r?.date)||(i>0&&r.date<=window[i-1].date)||symbols.some(s=>{
  const x=r.etfs?.[s];return !Number.isFinite(x?.close)||x.close<=0||!Number.isFinite(x.volume)||x.volume<0;
 })))return null;
 const prices=window.map(r=>r.etfs[cfg.benchmark].close),last=prices.at(-1);
 const recent=window.slice(-21),returns=[];
 let up=0,down=0,turnover=0;
 for(let i=1;i<recent.length;i++){
  const a=recent[i-1].etfs[cfg.benchmark],b=recent[i].etfs[cfg.benchmark];
  const ret=Math.log(b.close/a.close);returns.push(ret);turnover+=b.volume;
  if(ret>0)up+=b.volume;else if(ret<0)down+=b.volume;
 }
 if(!Number.isFinite(turnover)||turnover<=0)return null;
 const lo=Math.min(...prices),hi=Math.max(...prices),avg=mean(returns);
 const relative=(a,b)=>(recent.at(-1).etfs[a].close/recent[0].etfs[a].close)/(recent.at(-1).etfs[b].close/recent[0].etfs[b].close)-1;
 // Relative ETF returns are participation and risk appetite proxies;
 // volume is ETF turnover, not market-wide breadth.
 const raw={momentum:last/mean(prices.slice(-125))-1,
  priceStrength:hi===lo?0.5:(last-lo)/(hi-lo),
  volumePressure:up+down===0?0:(up-down)/(up+down),
  participationProxy:relative(cfg.equal,cfg.large),
  realizedVolatility:Math.sqrt(mean(returns.map(x=>(x-avg)**2))*252),
  riskAppetite:relative(cfg.riskNumerator??cfg.growth,cfg.riskDenominator??cfg.large),
  safeHaven:relative(cfg.benchmark,cfg.treasury)};
 return Object.values(raw).every(Number.isFinite)?raw:null;
}
export function normalizeEtfMarketScore(raw,prior){
 const valid=x=>x&&METRICS.every(([k])=>Number.isFinite(x[k]));
 if(!valid(raw)||!Array.isArray(prior)||prior.length!==LOOKBACK||!prior.every(valid))return null;
 let total=0;const factors={};
 for(const [key,weight,direction] of METRICS){
  const value=raw[key]*direction;let below=0,tied=0;
  for(const p of prior){const x=p[key]*direction;if(x<value)below++;else if(x===value)tied++;}
  const score=100*(below+tied/2)/LOOKBACK;
  factors[key]={score,weight};total+=score*weight/100;
 }
 return {score:Math.round(total*10)/10,factors};
}
export function calculateEtfMarketHistory({sessions,observations,market='nasdaq',outputDays=250}={}){
 const required=requiredEtfSessions(outputDays);
 if(!Array.isArray(sessions)||sessions.some((d,i)=>!day(d)||(i>0&&d<=sessions[i-1]))||!(observations instanceof Map))throw Error('ETF_FG_HISTORY_INPUT_INVALID');
 if(sessions.length<required)return {status:'UNAVAILABLE',reason:'INSUFFICIENT_SESSIONS',required,points:[],publicationAllowed:false};
 const dates=sessions.slice(-required),window=dates.map(date=>({date,etfs:observations.get(date)}));
 const prior=[],points=[];let latestFactors=null;
 for(let i=RAW_WINDOW-1;i<window.length;i++){
  const raw=computeEtfMarketRaw(window.slice(i-RAW_WINDOW+1,i+1),market);
  if(i>=RAW_WINDOW+LOOKBACK-1){
   const out=normalizeEtfMarketScore(raw,prior);
   points.push({date:dates[i],score:out?.score??null});
   latestFactors=out?.factors??null;
  }
  prior.push(raw);if(prior.length>LOOKBACK)prior.shift();
 }
 const ready=points.filter(p=>p.score!==null).length;
 return {status:ready===points.length?'CANDIDATE':ready?'PARTIAL':'UNAVAILABLE',
  market,revision:marketEtfRevision(market),required,ready,points,latestFactors,publicationAllowed:false};
}
