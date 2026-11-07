// Existing paid archive only; no new provider, downloader, or scheduler.
import {paidDates,readPaidEtfSeries,collectPaidDaily} from './marketparquet-paid-store.mjs';
import {latestCompletedSession,isMarketSession} from '../../lib/market-score/breadth-b1-r3-calendar.mjs';
import {marketEtfSymbols,requiredEtfSessions,calculateEtfMarketHistory,marketEtfRevision} from '../../lib/etf-market-fear-greed-r2.mjs';
import {gfSymbols,GF_REVISIONS,calculateEtfGFHistory} from '../../lib/etf-market-fear-greed-gf-r1.mjs';
const day=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+'T00:00:00Z'))&&new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d;
// Official special closure already recorded in ASSET_R10_B_OPERATIONAL_CONTRACT.
// Keep this correction local to the new market model; do not alter other feeds.
const session=d=>d!=='2025-01-09'&&isMarketSession(d);
export function planPaidEtfMarketHistory(base,{market='nasdaq',outputDays=250,formula='A',now=Date.now(),throughDate=latestCompletedSession(new Date(now)),store={paidDates}}={}){
 if(!['A','GF'].includes(formula))throw Error('ETF_FG_FORMULA_INVALID');
 const symbols=formula==='GF'?gfSymbols(market):marketEtfSymbols(market),required=requiredEtfSessions(outputDays);
 if(!day(throughDate)||throughDate>latestCompletedSession(new Date(now))||!session(throughDate))throw Error('ETF_FG_DATE_INVALID');
 const sessions=[];
 for(let t=Date.parse(throughDate+'T00:00:00Z');sessions.length<required;t-=86400000){
  const d=new Date(t).toISOString().slice(0,10);if(session(d))sessions.unshift(d);
 }
 const listed=store.paidDates(base,'etf_daily');
 if(!Array.isArray(listed)||listed.some(d=>!day(d)))throw Error('ETF_FG_ARCHIVE_INDEX_INVALID');
 const present=new Set(listed),missingDates=sessions.filter(d=>!present.has(d));
 return {status:missingDates.length?'INPUTS_MISSING':'DATES_PRESENT_UNVERIFIED',market,revision:formula==='GF'?GF_REVISIONS[market]:marketEtfRevision(market),
  symbols,sessions,required,firstDate:sessions[0],lastDate:sessions.at(-1),missingDates,
  present:required-missingDates.length,publicationAllowed:false,providerCalls:0,d1Writes:0};
}
export async function calculateStoredEtfMarketHistory(base,options={}){
 const {store={paidDates,readPaidEtfSeries},market='nasdaq',outputDays=250}=options;
 const plan=planPaidEtfMarketHistory(base,{...options,store});
 if(plan.missingDates.length)return plan;
 // Common reader verifies paid raw receipts and decodes each source date once.
 const saved=await store.readPaidEtfSeries(base,{symbols:plan.symbols,dates:plan.sessions});
 if(saved.source!=='MARKETPARQUET_PAID'||saved.priceMode!=='SPLIT_ADJUSTED_DAILY_CLOSE'||!Array.isArray(saved.proofs)||
    saved.proofs.length!==plan.sessions.length||saved.proofs.some((p,i)=>p.date!==plan.sessions[i]||!/^[a-f0-9]{64}$/.test(p.sha256)))throw Error('ETF_FG_PAID_PROOFS_INVALID');
 const observations=new Map(plan.sessions.map(date=>[date,{}]));
 for(const symbol of plan.symbols){
  const rows=saved.series?.[symbol];
  if(!Array.isArray(rows))throw Error('ETF_FG_SERIES_INVALID');
  for(const row of rows){
   const entry=observations.get(row.date);
   if(!entry||Object.hasOwn(entry,symbol))throw Error('ETF_FG_SERIES_DATE_INVALID');
   entry[symbol]={close:row.close,volume:row.volume};
  }
 }
 const missingSymbols=Object.fromEntries(plan.symbols.map(symbol=>[symbol,plan.sessions.filter(d=>!observations.get(d)[symbol]).length]));
 const calculate=options.formula==='GF'?calculateEtfGFHistory:calculateEtfMarketHistory;
 const calculated=calculate({sessions:plan.sessions,observations,market,outputDays});
 return {...calculated,source:saved.source,priceMode:saved.priceMode,symbols:plan.symbols,
  firstInputDate:plan.firstDate,lastInputDate:plan.lastDate,missingSymbols,sourceReceipts:saved.proofs,
  providerCalls:0,d1Writes:0,publicationAllowed:false};
}

// The existing Core supplies only the unused portion of its 40-file budget.
// Ask the existing collector to match all missing dates against its bounded
// manifests, skipping already stored dates without consuming their file budget.
export async function backfillPaidEtfMarketHistory(base,{budget=0,now=Date.now(),store={paidDates,collectPaidDaily}}={}){
 if(!Number.isSafeInteger(budget)||budget<0||budget>40)throw Error('ETF_FG_BUDGET_INVALID');
 const dates=store.paidDates(base,'etf_daily');
 const throughDate=dates.filter(d=>d<=latestCompletedSession(new Date(now))&&session(d)).at(-1);
 if(!throughDate)return {status:'ETF_ARCHIVE_NOT_CONNECTED',downloaded:0};
 const plan=planPaidEtfMarketHistory(base,{now,throughDate,store});
 if(!budget||!plan.missingDates.length)return {status:plan.missingDates.length?'BUDGET_EXHAUSTED':'DATES_PRESENT_UNVERIFIED',downloaded:0,missing:plan.missingDates.length,throughDate};
 const target=plan.missingDates;
 const result=await store.collectPaidDaily(base,{start:target[0],end:target.at(-1),maxFiles:budget,assetTypes:['etf_daily'],targetDates:target});
 const after=planPaidEtfMarketHistory(base,{now,throughDate,store});
 // A provider manifest may omit dates. Zero remaining offered files is not
 // evidence of a complete exchange-session window.
 const status=result.status==='STORED_READBACK_VERIFIED'&&after.missingDates.length?'PARTIAL':result.status;
 return {status,downloaded:result.downloaded,remaining:result.remaining,
  requestedDates:Math.min(budget,target.length),targetDatesConsidered:target.length,
  missing:after.missingDates.length,throughDate};
}
