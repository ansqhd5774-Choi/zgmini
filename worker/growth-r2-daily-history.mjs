// #2237: only genuine same-day saved evaluations, never reconstructed history.
import {verifiedEconomicGrowthScore,growthHistoryStart} from '../lib/economic-growth-stored-display-r4.mjs';
export function attachGrowthDailyHistory(body,history){
 const day=body?.asOfDate,start=growthHistoryStart(day),d=body?.domains?.find(x=>x.id==='growth');
 if(body?.status!=='SUCCESS'||!start||verifiedEconomicGrowthScore(d,day)===null||!Array.isArray(history))return body;
 const points=new Map(),bad=new Set();
 for(const s of history){
  const date=s?.date,p=s?.body?.domains?.find(x=>x.id==='growth');
  if(typeof date!=='string'||date<start||date>=day||s.body?.status!=='SUCCESS'||s.body.asOfDate!==date||
   !Number.isSafeInteger(s.storedAt)||Math.abs(s.storedAt)>8640000000000000||new Date(s.storedAt).toISOString().slice(0,10)!==date||
   p?.methodologyVersion!==d.methodologyVersion||verifiedEconomicGrowthScore(p,date)===null)continue;
  if(points.has(date)&&points.get(date)!==p.score)bad.add(date);
  points.set(date,p.score);
 }
 for(const date of bad)points.delete(date);
 points.set(day,d.score);
 d.growthActualHistory={historyMode:'STORED_DAILY_GROWTH_R2',methodologyVersion:d.methodologyVersion,asOfDate:day,points:[...points].sort(([a],[b])=>a.localeCompare(b)).map(([date,value])=>({date,value}))};
 return body;
}
