// Exploratory credit overlay: use retained A/D/F scores, never recompute their formulas.
// Price-only high-yield relative strength is not OAS or a duration-neutral credit return.
import {paidDates,readPaidEtfSeries} from './marketparquet-paid-store.mjs';
import {planPaidEtfMarketHistory} from './etf-market-fear-greed-stored-r2.mjs';
const markets=['nasdaq','dow','russell'],symbols=['HYG','SHY','IEI','ONEQ','DIA','IWM'];
const benchmarks={nasdaq:'ONEQ',dow:'DIA',russell:'IWM'};
const mean=a=>a.length?a.reduce((s,x)=>s+x,0)/a.length:null;
const finite=x=>typeof x==='number'&&Number.isFinite(x);
const round=x=>Math.round(x*10)/10;
export function creditRelative(hyg,shy,iei,i,n){
 const ret=p=>Math.log(p[i]/p[i-n]);
 return ret(hyg)-.5*ret(shy)-.5*ret(iei);
}
export function priorRank(x,a){if(!finite(x)||a.length!==252||a.some(v=>!finite(v)))throw Error('R4_CREDIT_RANK_INPUT');return 100*mean(a.map(v=>v<x?1:v===x?.5:0));}
export function creditOverlay(base,credit){if(![base,credit].every(x=>finite(x)&&x>=0&&x<=100))throw Error('R4_CREDIT_SCORE_INPUT');return round(.9*base+.1*credit);}
function fixtures(){
 const a=Array(252).fill(0);
 if(priorRank(0,a)!==50||priorRank(1,a)!==100||priorRank(-1,a)!==0||creditOverlay(50,100)!==55||creditOverlay(0,0)!==0||creditOverlay(100,100)!==100||Math.abs(creditRelative([100,110],[100,100],[100,100],1,1)-Math.log(1.1))>1e-12)throw Error('R4_CREDIT_FIXTURE');
 let rejected=false;try{creditOverlay(101,20);}catch{rejected=true;}if(!rejected)throw Error('R4_CREDIT_BAD_SCORE');return 8;
}
function correlation(a,b){const ma=mean(a),mb=mean(b),aa=a.map(x=>x-ma),bb=b.map(x=>x-mb),den=Math.sqrt(aa.reduce((s,x)=>s+x*x,0)*bb.reduce((s,x)=>s+x*x,0));return den>0?aa.reduce((s,x,i)=>s+x*bb[i],0)/den:null;}
function summarize(points,k){const a=points.map(x=>x[k]);return {count:a.length,mean:mean(a),fear:a.filter(x=>x<25).length,greed:a.filter(x=>x>=75).length,meanAbsoluteDailyChange:mean(a.slice(1).map((x,i)=>Math.abs(x-a[i]))),biasVsA:mean(points.map(x=>x[k]-x.A)),creditCorrelation:correlation(a,points.map(x=>x.credit))};}
function split(points,start,end){const z=points.slice(start,end),stress=z.filter(x=>x.regime==='stress'),riskOn=z.filter(x=>x.regime==='riskOn');return {stress:stress.length,riskOn:riskOn.length,models:Object.fromEntries(['A','D','F','G_D','G_F'].map(k=>{const a=mean(stress.map(x=>x[k])),b=mean(riskOn.map(x=>x[k]));return [k,{stressMean:a,riskOnMean:b,separation:a!==null&&b!==null?b-a:null,stressFearRate:mean(stress.map(x=>+(x[k]<25))),riskOnGreedRate:mean(riskOn.map(x=>+(x[k]>=75)))}];}))};}
export async function compareStoredCreditOverlay(base,retained,{throughDate}={}){
 const checked=fixtures();
 if(retained?.status!=='CANDIDATE'||retained.publicationAllowed!==false||retained.providerCalls!==0||retained.d1Writes!==0||retained.scope!=='EXPLORATORY_SAME_SAMPLE_NOT_FRESH_HOLDOUT')throw Error('R4_CREDIT_RETAINED');
 const plan=planPaidEtfMarketHistory(base,{market:'nasdaq',throughDate,outputDays:250,store:{paidDates}});
 // 20-day return + 252 prior observations + 250 evaluation days = 522 closes.
 const dates=plan.sessions.slice(-522),available=new Set(paidDates(base,'etf_daily')),missingDates=dates.filter(x=>!available.has(x));
 if(dates.length!==522||missingDates.length)return {status:'INPUTS_MISSING',missingDates:missingDates.length,publicationAllowed:false,providerCalls:0,d1Writes:0};
 const saved=await readPaidEtfSeries(base,{symbols,dates});
 if(saved.source!=='MARKETPARQUET_PAID'||saved.priceMode!=='SPLIT_ADJUSTED_DAILY_CLOSE'||saved.proofs?.length!==dates.length||saved.proofs.some((p,i)=>p.date!==dates[i]||!/^[a-f0-9]{64}$/.test(p.sha256)))throw Error('R4_CREDIT_PROOFS');
 const prices={},coverage=[];
 for(const symbol of symbols){const rows=saved.series?.[symbol]??[],map=new Map(rows.map(x=>[x.date,x.close]));if(map.size!==rows.length)throw Error('R4_CREDIT_DUPLICATE');prices[symbol]=dates.map(d=>map.get(d));coverage.push({symbol,valid:prices[symbol].filter(x=>finite(x)&&x>0).length,required:dates.length});}
 if(coverage.some(x=>x.valid!==x.required))return {status:'INPUTS_MISSING',coverage,publicationAllowed:false,providerCalls:0,d1Writes:0};
 const raw=dates.map((_,i)=>i<20?null:.4*creditRelative(prices.HYG,prices.SHY,prices.IEI,i,5)+.6*creditRelative(prices.HYG,prices.SHY,prices.IEI,i,20));
 const reports={};
 for(const market of markets){
  const prior=retained.reports?.[market]?.points;
  if(!Array.isArray(prior)||prior.length!==250||prior.some((x,i)=>x.date!==dates[272+i]||!['A','D','F'].every(k=>finite(x[k])&&x[k]>=0&&x[k]<=100)))throw Error('R4_CREDIT_ALIGNMENT');
  const points=prior.map((x,j)=>{const i=272+j,credit=priorRank(raw[i],raw.slice(i-252,i)),p=prices[benchmarks[market]].slice(i-20,i+1),dd=p.at(-1)/Math.max(...p)-1,ret=p.at(-1)/p[0]-1;return {date:x.date,A:x.A,D:x.D,F:x.F,credit,G_D:creditOverlay(x.D,credit),G_F:creditOverlay(x.F,credit),regime:dd<=-.08?'stress':ret>=.05&&dd>=-.03?'riskOn':'other'};});
  reports[market]={points,summary:Object.fromEntries(['A','D','F','G_D','G_F'].map(k=>[k,summarize(points,k)])),development:split(points,0,150),previouslyViewedHoldout:split(points,150,250)};
 }
 return {status:'CANDIDATE',fixtures:checked,coverage,scope:'EXPLORATORY_SAME_SAMPLE_NOT_FRESH_HOLDOUT',creditType:'HYG_RELATIVE_SHY_IEI_PRICE_PROXY_NOT_OAS',fixedCreditWeight:.1,existingScoreRecalculationCount:0,newScoreCount:1500,publicationAllowed:false,providerCalls:0,d1Writes:0,reports};
}
