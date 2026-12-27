// A separate country methodology: never alias KOSPI or change market models.
export const NATIONAL_VERSION='kr-fg-national-cap-r1.0.0';
export const NATIONAL_PROFILE='PREVIOUS_TRADING_DAY_LISTED_MARKET_CAP';
export const NATIONAL_MARKETS=Object.freeze(['KOSPI','KOSDAQ','KONEX']);
const valid=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=100;
const day=d=>{if(!/^\d{8}$/.test(d??''))return false;const ms=Date.parse(`${d.slice(0,4)}-${d.slice(4,6)}-${d.slice(6)}T00:00:00Z`);return Number.isFinite(ms)&&new Date(ms).toISOString().slice(0,10).replaceAll('-','')===d;};
export function validNationalCaps(caps){return !!caps&&day(caps.date)&&NATIONAL_MARKETS.every(m=>Number.isSafeInteger(caps[m])&&caps[m]>0)&&Number.isSafeInteger(NATIONAL_MARKETS.reduce((s,m)=>s+caps[m],0));}
export function nationalCapsFromSnapshot(s){
 if(s.nationalCapitalization)return validNationalCaps(s.nationalCapitalization)&&s.nationalCapitalization.date===s.series?.date?s.nationalCapitalization:null;
 const caps={date:s.series?.date};
 for(const m of NATIONAL_MARKETS){const input=s.marketInputs?.[m];if(Number.isSafeInteger(input?.listedMarketCap)&&input.listedMarketCap>0)caps[m]=input.listedMarketCap;else if(input?.rows?.length&&input.rows.every(r=>Number.isSafeInteger(r.marketCap)&&r.marketCap>=0)&&new Set(input.rows.map(r=>r.securityId)).size===input.rows.length)caps[m]=input.rows.reduce((n,r)=>n+r.marketCap,0);}
 return validNationalCaps(caps)?caps:null;
}
export function buildNationalMarket(markets,observations){
 const byDate=new Map();
 for(const row of observations){const date=row.series?.date;if(!day(date))throw Error('NATIONAL_DATE_INVALID');if(byDate.has(date))throw Error('NATIONAL_DUPLICATE_DATE');byDate.set(date,row);}
 const dates=[...byDate.keys()].sort(),points=Object.fromEntries(NATIONAL_MARKETS.map(m=>[m,new Map((markets[m]?.history??[]).map(p=>[p.date,p]))]));
 const history=dates.map((date,i)=>{
  const weightDate=dates[i-1]??null,caps=i>0?nationalCapsFromSnapshot(byDate.get(weightDate)):null;
  const ready=i>0&&validNationalCaps(caps)&&caps.date===weightDate&&NATIONAL_MARKETS.every(m=>points[m].get(date)?.status==='READY'&&valid(points[m].get(date)?.composite));
  const total=ready?NATIONAL_MARKETS.reduce((s,m)=>s+caps[m],0):null;
  const weights=ready?Object.fromEntries(NATIONAL_MARKETS.map(m=>[m,caps[m]/total])):null;
  const components=ready?NATIONAL_MARKETS.map(m=>({id:m,score:points[m].get(date).composite,weight:weights[m],weightedContribution:points[m].get(date).composite*weights[m]})):[];
  const composite=ready?components.reduce((s,c)=>s+c.weightedContribution,0):null;
  const failureCode=ready?null:!weightDate?'NATIONAL_WEIGHT_DATE_MISSING':!validNationalCaps(caps)?'NATIONAL_CAPITALIZATION_REQUIRED':'NATIONAL_MARKET_SCORES_REQUIRED';
  return {date,status:ready?'READY':'WARMUP',composite,weightDate,weights,components,failureCode};
 });
 const latest=history.at(-1),previous=history.slice(0,-1).findLast(p=>p.status==='READY'),ready=latest?.status==='READY'&&history.filter(p=>p.status==='READY').length>=250;
 return {id:'ZGMINI_KR_FG_NATIONAL_CAP_R1',methodologyVersion:NATIONAL_VERSION,nationalProfile:NATIONAL_PROFILE,market:'KOREA',status:ready?'READY':'WARMUP',failureCode:ready?null:latest?.failureCode??'NATIONAL_HISTORY_WARMUP',score:ready?latest.composite:null,observationDate:ready?latest.date:null,previousObservationDate:ready?previous?.date??null:null,changePoints:ready&&previous?latest.composite-previous.composite:null,weights:latest?.weights??null,components:latest?.components??[],weightDate:latest?.weightDate??null,history,historyMode:'RECONSTRUCTED_CURRENT_VINTAGE',pointInTimeVerified:false,researchOnly:!ready,productionEligible:ready};
}
export function isNationalMarketUpgrade(prior,next){
 if(!prior||prior.methodologyVersion!=='kr-fg-kofia-r7-1.0.0'||next?.methodologyVersion!==NATIONAL_VERSION||next.nationalProfile!==NATIONAL_PROFILE||next.status!=='READY'||!valid(next.score))return false;
 for(const m of NATIONAL_MARKETS){const a=prior.markets?.[m],b=next.markets?.[m];if(!a||!b)return false;for(const k of ['methodologyVersion','status','score','observationDate','changePoints'])if(a[k]!==b[k])return false;const rows=new Map(b.history.map(p=>[p.date,p]));if(a.history.filter(p=>p.status==='READY').some(p=>JSON.stringify(rows.get(p.date))!==JSON.stringify(p)))return false;}
 const p=next.publicProjection,last=next.history.at(-1);
 return p?.methodologyVersion===NATIONAL_VERSION&&p.productionEligible===true&&p.composite?.score===next.score&&p.composite.observationDate===next.observationDate&&last?.date===next.observationDate&&last.composite===next.score&&last.components.length===3&&Math.abs(last.components.reduce((s,c)=>s+c.weightedContribution,0)-next.score)<1e-10;
}
