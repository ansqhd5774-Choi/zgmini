import {calculateRev7Markets} from './korea-rev7-market-engine.mjs';
import {calculateKonexProfile,FOUR_MARKET_PROFILE_VERSION} from './korea-konex-profile.mjs';
import {buildNationalMarket} from './korea-national-market.mjs';
export function calculateFourMarketResults(storedHistory,warmup=[]){
 const recent=storedHistory.slice(-955);
 const extended=[...new Map([...warmup,...storedHistory].map(s=>[s.series.date,s])).values()].sort((a,b)=>a.series.date.localeCompare(b.series.date)).slice(-1030);
 const markets=calculateRev7Markets(recent,{kofia:true});
 if(extended.length>recent.length){
  const older=calculateRev7Markets(extended,{kofia:true});
  for(const m of ['KOSPI','KOSDAQ']){
   const points=new Map(older[m].history.map(p=>[p.date,p]));
   // Preserve every previously calculable point, including its factor values.
   // Earlier equity inputs fill only the old warmup gap, never rewrite READY.
   for(const p of markets[m].history)if(p.status==='READY'||!points.has(p.date))points.set(p.date,p);
   markets[m]={...markets[m],history:[...points.values()].sort((a,b)=>a.date.localeCompare(b.date))};
  }
 }
 markets.KONEX=calculateKonexProfile(extended);
 return {...buildNationalMarket(markets,extended),markets,fourMarketProfile:'kr-four-markets-2535-r2'};
}
export function isAdditiveFourMarketUpgrade(prior,next){
 if(prior?.methodologyVersion!=='kr-fg-kofia-r7-1.0.0'||next?.fourMarketProfile!==FOUR_MARKET_PROFILE_VERSION||prior.fourMarketProfile===FOUR_MARKET_PROFILE_VERSION)return false;
 for(const key of ['methodologyVersion','score','status','observationDate','previousObservationDate','changePoints','weights'])if(JSON.stringify(prior[key])!==JSON.stringify(next[key]))return false;
 for(const market of ['KOSPI','KOSDAQ']){
  const a=prior.markets?.[market],b=next.markets?.[market];if(!a||!b)return false;
  for(const key of ['score','status','observationDate','changePoints','methodologyVersion'])if(a[key]!==b[key])return false;
  const points=new Map(b.history.map(p=>[p.date,p]));
  if(a.history.filter(p=>p.status==='READY').some(p=>JSON.stringify(points.get(p.date))!==JSON.stringify(p)))return false;
 }
 const k=next.publicProjection?.markets?.KONEX;
 return k?.status==='READY'&&k.productionEligible===true&&k.observationDate===next.observationDate&&k.history.filter(p=>Number.isFinite(p.score)).length>=250&&next.publicProjection?.productionEligible===true;
}
