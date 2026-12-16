import fs from 'node:fs';
import path from 'node:path';
import {paidDates,readPaidProjection} from './marketparquet-paid-store.mjs';
import {SECTOR_FEAR_GREED_R3_BENCHMARKS} from '../../lib/market-score/sector-fear-greed-r3-rolling.mjs';
import {buildRelativeRanks,buildR2,evaluateForwardDiagnostics} from './sector-rotation-r2-frozen-validation-readonly.mjs';

const DISCOVERY_END='2026-10-09';
const DEFAULT_THROUGH='2026-12-16';
const mean=xs=>xs.length?xs.reduce((a,b)=>a+b,0)/xs.length:null;
const round=x=>typeof x==='number'&&Number.isFinite(x)?Math.round(x*10000)/10000:null;
const readJson=file=>JSON.parse(fs.readFileSync(file,'utf8'));
const WINDOWS=[
 {id:'preceding',start:'2026-09-21',end:'2026-10-01'},
 {id:'target',start:'2026-10-02',end:'2026-10-09'},
 {id:'following',start:'2026-10-12',end:'2026-10-23'},
 {id:'late_post_discovery',start:'2026-11-12',end:'2026-12-15'},
];

function summarizeScores(rows){
 return {
  n:rows.length,
  meanScore:round(mean(rows.map(x=>x.score))),
  meanE10:round(mean(rows.map(x=>x.E))),
  meanT10:round(mean(rows.map(x=>x.T))),
  meanD10:round(mean(rows.map(x=>x.D))),
  meanP60:round(mean(rows.map(x=>x.P))),
  daily:rows.map(x=>({date:x.date,score:round(x.score)})),
 };
}

export function inspectR2MarketParquetFullHistory(base,{throughDate=DEFAULT_THROUGH}={}){
 const connection=readJson(path.join(base,'marketparquet-paid','connection.json'));
 if(connection?.plan!=='full')throw Error('R2362_MARKETPARQUET_FULL_CONNECTION_REQUIRED');
 const dates=paidDates(base,'etf_daily').filter(d=>d<=throughDate);
 const maps=Object.fromEntries(SECTOR_FEAR_GREED_R3_BENCHMARKS.map(t=>[t,new Map()]));
 const dayCoverage=[];
 for(const date of dates){
  const rows=readPaidProjection(base,'etf_daily',date);
  const present=new Set(rows.map(x=>x.symbol));
  const benchmarkCount=SECTOR_FEAR_GREED_R3_BENCHMARKS.filter(t=>present.has(t)).length;
  dayCoverage.push({date,benchmarkCount});
  for(const row of rows){
   if(maps[row.symbol])maps[row.symbol].set(date,Number(row.close));
  }
 }
 const calendar=dates.slice();
 const common=calendar.filter(date=>SECTOR_FEAR_GREED_R3_BENCHMARKS.every(t=>maps[t].has(date)));
 const incomplete=dayCoverage.filter(x=>x.benchmarkCount!==SECTOR_FEAR_GREED_R3_BENCHMARKS.length);
 const ranked=buildRelativeRanks(maps,calendar,1);
 const scores=buildR2(ranked,{roll:10});
 const scoreMap=new Map(scores.map(x=>[x.date,x]));
 const ready=scores.filter(x=>x.status==='READY');
 const periodSummaries=WINDOWS.map(w=>({
  id:w.id,start:w.start,end:w.end,
  ...summarizeScores(ready.filter(x=>x.date>=w.start&&x.date<=w.end)),
 }));
 const targetDaily=ready.filter(x=>x.date>='2026-10-02'&&x.date<='2026-10-09')
  .map(x=>({date:x.date,score:round(x.score),E:round(x.E),T:round(x.T),D:round(x.D),P:round(x.P)}));
 const forwardAll=evaluateForwardDiagnostics(calendar,scores,ranked);
 const postDiscoveryDates=calendar.filter(d=>d>DISCOVERY_END);
 const forwardPostDiscovery=evaluateForwardDiagnostics(postDiscoveryDates,scores,ranked);
 const postDiscoveryScores=ready.filter(x=>x.date>DISCOVERY_END);
 const summary={
  fileCount:dates.length,
  completeCommonDates:common.length,
  incompleteDates:incomplete.length,
  firstDate:dates[0]??null,
  lastDate:dates.at(-1)??null,
  firstCompleteDate:common[0]??null,
  lastCompleteDate:common.at(-1)??null,
  readyScores:ready.length,
  postDiscoveryPriceDates:postDiscoveryDates.length,
  postDiscoveryReadyScores:postDiscoveryScores.length,
  postDiscoveryFirstScore:postDiscoveryScores[0]?.date??null,
  postDiscoveryLastScore:postDiscoveryScores.at(-1)?.date??null,
 };
 return {
  version:'ZGMINI-R2362-MARKETPARQUET-FULL-HISTORY-R1',
  status:'FULL_MARKETPARQUET_HISTORY_VALIDATED',
  mode:'LOCAL_STORED_ONLY_READ_ONLY',
  providerCalls:0,networkCalls:0,operationalWrites:0,dbWrites:0,d1Writes:0,publicationAllowed:false,
  methodology:{
   source:'MarketParquet paid etf_daily split-adjusted daily close only; SPY + 11 sector ETFs; IEX is not mixed into this calculation.',
   priceMode:'SPLIT_ADJUSTED_DAILY_CLOSE',
   discoveryEnd:DISCOVERY_END,throughDate,
   formula:'R2-C unchanged: 1D relative return = sector ETF return minus SPY return; E10/T10/D10/P60; 10-session roll.',
   missingPolicy:'No interpolation, forward fill, or conversion of multi-session gaps to daily returns. All paid dates remain in the calendar; any incomplete 12-ticker day invalidates that row and affected rolling windows.',
   interpretation:'The full-history metrics are a separate-source robustness check, not a prospectively frozen forecast test. The post-discovery subset is later-dated but small.',
  },
  coverageSummary:[summary],
  periodSummary:periodSummaries,
  targetDaily,
  forwardFullSummary:[{
   sampleCount:forwardAll.sampleCount,
   highChurnBaseRate:round(forwardAll.eventBaseRates.highChurnEventRate),
   scoreFutureTurnoverCorrelation:round(forwardAll.scoreCorrelation.futureTop3Turnover),
   scoreFutureLeaderEntropyCorrelation:round(forwardAll.scoreCorrelation.futureLeaderEntropy),
   delta3FutureTurnoverCorrelation:round(forwardAll.scoreChangeCorrelation.delta3FutureTop3Turnover),
   delta3FutureEntropyCorrelation:round(forwardAll.scoreChangeCorrelation.delta3FutureLeaderEntropy),
   delta5FutureTurnoverCorrelation:round(forwardAll.scoreChangeCorrelation.delta5FutureTop3Turnover),
   delta5FutureEntropyCorrelation:round(forwardAll.scoreChangeCorrelation.delta5FutureLeaderEntropy),
  }],
  forwardFull:forwardAll,
  postDiscoverySummary:[{
   sampleCount:forwardPostDiscovery.sampleCount,
   highChurnBaseRate:round(forwardPostDiscovery.eventBaseRates.highChurnEventRate),
   scoreFutureTurnoverCorrelation:round(forwardPostDiscovery.scoreCorrelation.futureTop3Turnover),
   scoreFutureLeaderEntropyCorrelation:round(forwardPostDiscovery.scoreCorrelation.futureLeaderEntropy),
   delta3FutureTurnoverCorrelation:round(forwardPostDiscovery.scoreChangeCorrelation.delta3FutureTop3Turnover),
   delta3FutureEntropyCorrelation:round(forwardPostDiscovery.scoreChangeCorrelation.delta3FutureLeaderEntropy),
  }],
  postDiscoveryForward:forwardPostDiscovery,
 };
}
