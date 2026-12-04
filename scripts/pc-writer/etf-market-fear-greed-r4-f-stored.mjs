// R4 read-only research; existing paid archive reader and retained R3 data only.
import {paidDates,readPaidEtfSeries} from './marketparquet-paid-store.mjs';
import {planPaidEtfMarketHistory} from './etf-market-fear-greed-stored-r2.mjs';
import {calculateR4F,checkR4Factors,R4_F_WEIGHTS} from '../../lib/etf-market-fear-greed-r4-f.mjs';
export async function compareR4FStored(base,retained,{throughDate}={}){
 const fixtures=checkR4Factors(),markets=['nasdaq','dow','russell'];
 if(retained?.status!=='CANDIDATE'||retained.publicationAllowed!==false||retained.providerCalls!==0||retained.d1Writes!==0||retained.lastInputDate!==throughDate)throw Error('R4_RETAINED_INPUT');
 const plans=markets.map(market=>planPaidEtfMarketHistory(base,{market,throughDate,outputDays:250,store:{paidDates}})),first=plans[0];
 if(plans.some(p=>p.missingDates.length))return {status:'INPUTS_MISSING',publicationAllowed:false,providerCalls:0,d1Writes:0};
 const symbols=[...new Set(plans.flatMap(p=>p.symbols))],saved=await readPaidEtfSeries(base,{symbols,dates:first.sessions});
 if(saved.source!=='MARKETPARQUET_PAID'||saved.priceMode!=='SPLIT_ADJUSTED_DAILY_CLOSE'||saved.proofs?.length!==first.sessions.length||saved.proofs.some((p,i)=>p.date!==first.sessions[i]||!/^[a-f0-9]{64}$/.test(p.sha256)))throw Error('R4_PROOFS');
 const reports={};
 for(const plan of plans){const observations=new Map(plan.sessions.map(d=>[d,{}]));for(const symbol of plan.symbols){if(!Array.isArray(saved.series?.[symbol]))throw Error('R4_SERIES');for(const row of saved.series[symbol]){const o=observations.get(row.date);if(!o||Object.hasOwn(o,symbol))throw Error('R4_DATE');o[symbol]={close:row.close,volume:row.volume};}}reports[plan.market]=calculateR4F({sessions:plan.sessions,observations,market:plan.market,priorPoints:retained.reports[plan.market].points});}
 return {status:'CANDIDATE',fixtures,weights:R4_F_WEIGHTS,scope:'EXPLORATORY_SAME_SAMPLE_NOT_FRESH_HOLDOUT',reports,existingScoreRecalculationCount:0,newScoreCount:750,publicationAllowed:false,providerCalls:0,d1Writes:0};
}
