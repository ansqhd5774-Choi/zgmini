import {isMarketSession} from '../../lib/market-score/breadth-b1-r3-calendar.mjs';
import {paidDates,collectPaidDaily} from './marketparquet-paid-store.mjs';

// #6474 actual private readback: earliest required R10 warmup through
// the last verified PIT session. Existing current collection owns newer dates.
const FIRST='2023-11-27',LAST='2026-10-05';
const accepted=new Set(['STORED_READBACK_VERIFIED','RUNNING','PARTIAL']);
export async function backfillStoredR10Archive(base,{budget,prior,store={paidDates,collectPaidDaily}}={}){
 if(!Number.isSafeInteger(budget)||budget<0||budget>40||
    !prior||!accepted.has(prior.status)&&!['DATES_PRESENT_UNVERIFIED','BUDGET_EXHAUSTED'].includes(prior.status)||
    !Number.isSafeInteger(prior.downloaded)||prior.downloaded<0||prior.downloaded>budget)
  return {status:'R10_ARCHIVE_BUDGET_UNVERIFIED',downloaded:0};
 const remaining=budget-prior.downloaded;
 if(!remaining)return {status:'R10_ARCHIVE_BUDGET_EXHAUSTED',downloaded:0};
 const present=new Set(store.paidDates(base,'stock_daily')),missing=[];
 for(let d=new Date(FIRST+'T00:00:00Z');d.toISOString().slice(0,10)<=LAST;d.setUTCDate(d.getUTCDate()+1)){
  const date=d.toISOString().slice(0,10);
  if(date!=='2025-01-09'&&isMarketSession(date)&&!present.has(date))missing.push(date);
 }
 if(!missing.length)return {status:'R10_ARCHIVE_DATES_PRESENT',downloaded:0,missingCount:0};
 // Oldest missing range only. The common collector retains its lock, immutable
 // receipts, readback, and existing provider limits; no second collection path.
 const targets=missing.slice(0,remaining);
 const result=await store.collectPaidDaily(base,{start:targets[0],end:targets.at(-1),maxFiles:remaining,assetTypes:['stock_daily']});
 return {...result,missingBefore:missing.length};
}
