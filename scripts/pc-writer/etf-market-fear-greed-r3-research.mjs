// Read-only research on the existing paid archive. No provider calls or D1 writes.
// Invoke from the approved local research checkout with an explicit existing base.
import {paidDates,readPaidEtfSeries} from './marketparquet-paid-store.mjs';
import {planPaidEtfMarketHistory,calculateStoredEtfMarketHistory} from './etf-market-fear-greed-stored-r2.mjs';
import {compareEtfMarketCandidates} from '../../lib/etf-market-fear-greed-r3-research.mjs';
export async function compareStoredEtfMarketCandidates(base,{throughDate,now=Date.now(),store={paidDates,readPaidEtfSeries}}={}){
 if(typeof base!=='string'||!base.trim())throw Error('R3_EXISTING_BASE_REQUIRED');
 const markets=['nasdaq','dow','russell'],options={throughDate,now,outputDays:250,store};
 const plans=markets.map(market=>planPaidEtfMarketHistory(base,{...options,market}));
 const first=plans[0],reports={};
 if(plans.some(p=>p.missingDates.length))return {status:'INPUTS_MISSING',missingDates:first.missingDates,publicationAllowed:false,providerCalls:0,d1Writes:0};
 const symbols=[...new Set(plans.flatMap(p=>p.symbols))];
 const saved=await store.readPaidEtfSeries(base,{symbols,dates:first.sessions});
 // Reuse the existing proof and series validation for each market; no raw output.
 const cached={paidDates:store.paidDates,readPaidEtfSeries:async()=>saved};
 for(const plan of plans){
  const checked=await calculateStoredEtfMarketHistory(base,{...options,market:plan.market,store:cached});
  if(checked.status!=='CANDIDATE'){reports[plan.market]={status:checked.status,missingSymbols:checked.missingSymbols};continue;}
  const observations=new Map(plan.sessions.map(d=>[d,{}]));
  for(const symbol of plan.symbols)for(const r of saved.series[symbol])observations.get(r.date)[symbol]={close:r.close,volume:r.volume};
  const result=compareEtfMarketCandidates({sessions:plan.sessions,observations,market:plan.market});
  if(result.points.some((p,i)=>p.A!==checked.points[i].score||p.date!==checked.points[i].date))throw Error('R3_BASELINE_MISMATCH');
  reports[plan.market]=result;
 }
 return {status:markets.every(m=>reports[m]?.status==='CANDIDATE')?'CANDIDATE':'PARTIAL',firstInputDate:first.firstDate,lastInputDate:first.lastDate,reports,publicationAllowed:false,providerCalls:0,d1Writes:0};
}
