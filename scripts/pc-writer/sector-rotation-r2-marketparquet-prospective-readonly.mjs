import fs from 'node:fs';
import path from 'node:path';
import {paidDates,readPaidProjection} from './marketparquet-paid-store.mjs';
import {SECTOR_FEAR_GREED_R3_BENCHMARKS,mergeSectorFearGreedR3PriceRows} from '../../lib/market-score/sector-fear-greed-r3-rolling.mjs';
import {buildRelativeRanks,buildR2,evaluateForwardDiagnostics} from './sector-rotation-r2-frozen-validation-readonly.mjs';

const DISCOVERY_END='2026-10-09';
const DEFAULT_THROUGH='2026-12-16';
const finite=x=>typeof x==='number'&&Number.isFinite(x);
const mean=xs=>xs.length?xs.reduce((a,b)=>a+b,0)/xs.length:null;
const round=x=>finite(x)?Math.round(x*10000)/10000:null;
const readJson=file=>JSON.parse(fs.readFileSync(file,'utf8'));
const ids=Object.freeze({
 technology:'XLK',communication:'XLC',discretionary:'XLY',industrials:'XLI',
 financials:'XLF',utilities:'XLU',healthcare:'XLV',materials:'XLB',energy:'XLE',
 staples:'XLP',realEstate:'XLRE',
});

export function inspectR2MarketParquetProspective(base,{throughDate=DEFAULT_THROUGH}={}){
 const connection=readJson(path.join(base,'marketparquet-paid','connection.json'));
 if(connection?.plan!=='full'||typeof connection.sectorContinuationAfter!=='string')throw Error('R2362_MARKETPARQUET_FULL_CONNECTION_REQUIRED');
 const iexFile=readJson(path.join(base,'local-sector-fear-greed-r1-iex-price-history.json'));
 const backfill=readJson(path.join(base,'local-sector-fear-greed-r21331-alpaca-sector-etf-backfill.json'));
 const spyGap=readJson(path.join(base,'local-sector-fear-greed-r21322-spy-gap-backfill.json'));
 const inventory=readJson(path.join(base,'local-sector-fear-greed-r2133-local-benchmark-inventory.json'));
 const selected=inventory?.selection?.selected??{};
 const iex=iexFile.series??{};
 const paidDatesAll=paidDates(base,'etf_daily');
 const eligibleStart=connection.sectorContinuationAfter>DISCOVERY_END?connection.sectorContinuationAfter:DISCOVERY_END;
 const paidPostLockDates=paidDatesAll.filter(d=>d>eligibleStart&&d<=throughDate);
 const paidRowsByTicker=Object.fromEntries(SECTOR_FEAR_GREED_R3_BENCHMARKS.map(t=>[t,[]]));
 const paidCoverage=[];
 for(const date of paidPostLockDates){
  const rows=readPaidProjection(base,'etf_daily',date);
  const present=new Set(rows.map(x=>x.symbol));
  const benchmarkCount=SECTOR_FEAR_GREED_R3_BENCHMARKS.filter(t=>present.has(t)).length;
  paidCoverage.push({date,benchmarkCount});
  for(const row of rows){
   if(paidRowsByTicker[row.symbol])paidRowsByTicker[row.symbol].push({date,close:Number(row.close),volume:Number(row.volume)});
  }
 }
 const series={};
 for(const ticker of SECTOR_FEAR_GREED_R3_BENCHMARKS){
  const baseRows=ticker==='SPY'?(spyGap.rows??spyGap.series?.SPY??[]):(backfill.series?.[ticker]??[]);
  const repaired=selected[ticker];
  const repairedDate=String(repaired?.date??'');
  const repairedClose=Number(repaired?.close);
  const repairRows=repairedDate==='2026-08-27'&&finite(repairedClose)&&repairedClose>0&&repaired.marketParquetEvidence===true
   ?[{date:repairedDate,close:repairedClose,volume:0}]:[];
  const iexRows=iex[ticker]??[];
  series[ticker]=mergeSectorFearGreedR3PriceRows(baseRows,iexRows,repairRows,paidRowsByTicker[ticker]);
 }
 const maps=Object.fromEntries(SECTOR_FEAR_GREED_R3_BENCHMARKS.map(t=>[t,new Map(series[t].map(x=>[x.date,x.close]))]));
 const calendar=[...new Set([...SECTOR_FEAR_GREED_R3_BENCHMARKS.flatMap(t=>series[t].map(x=>x.date)),...paidPostLockDates])].sort();
 const common=calendar.filter(d=>SECTOR_FEAR_GREED_R3_BENCHMARKS.every(t=>maps[t].has(d)));
 const incomplete=calendar.filter(d=>!SECTOR_FEAR_GREED_R3_BENCHMARKS.every(t=>maps[t].has(d)));
 const ranked=buildRelativeRanks(maps,calendar,1);
 const completePaidDates=paidCoverage.filter(x=>x.benchmarkCount===SECTOR_FEAR_GREED_R3_BENCHMARKS.length).map(x=>x.date);
 const firstPaid=completePaidDates[0]??null;
 if(firstPaid){
  const boundary=ranked.find(x=>x.date===firstPaid);
  if(boundary){boundary.valid=false;boundary.reason='UNVERIFIED_IEX_TO_MARKETPARQUET_PRICE_BASIS_BOUNDARY';delete boundary.top3Replacement;delete boundary.rankMovement;}
  const nextIndex=ranked.findIndex(x=>x.date===firstPaid)+1;
  if(nextIndex>0&&ranked[nextIndex]){delete ranked[nextIndex].top3Replacement;delete ranked[nextIndex].rankMovement;}
 }
 const scores=buildR2(ranked,{roll:10});
 const scoreMap=new Map(scores.map(x=>[x.date,x]));
 const postLockCalendar=firstPaid?calendar.filter(d=>d>=firstPaid&&d<=throughDate):[];
 const completeSet=new Set(completePaidDates);
 const postLockScores=postLockCalendar.filter(d=>completeSet.has(d)).map(d=>scoreMap.get(d)).filter(x=>x?.status==='READY');
 const forward=evaluateForwardDiagnostics(postLockCalendar,scores,ranked);
 const seamDate='2026-10-09';
 let seamCheck={date:seamDate,available:false,matchingTickers:0,maxRelativeCloseDifference:null};
 if(paidDatesAll.includes(seamDate)){
  const paidRows=readPaidProjection(base,'etf_daily',seamDate),paidMap=new Map(paidRows.map(x=>[x.symbol,Number(x.close)]));
  const diffs=SECTOR_FEAR_GREED_R3_BENCHMARKS.filter(t=>{
   const old=Number(iex[t]?.find(x=>x.date===seamDate)?.close),fresh=paidMap.get(t);
   return finite(old)&&finite(fresh);
  }).map(t=>Math.abs(Number(iex[t].find(x=>x.date===seamDate).close)/paidMap.get(t)-1));
  seamCheck={date:seamDate,available:diffs.length===SECTOR_FEAR_GREED_R3_BENCHMARKS.length,matchingTickers:diffs.length,maxRelativeCloseDifference:round(diffs.length?Math.max(...diffs):null)};
 }
 const values=postLockScores.map(x=>x.score);
 return {
  version:'ZGMINI-R2362-MARKETPARQUET-PROSPECTIVE-R2',
  status:completePaidDates.length?'POST_LOCK_ETF_DATA_FOUND':'NO_COMPLETE_POST_LOCK_ETF_SESSIONS',
  mode:'LOCAL_STORED_ONLY_READ_ONLY',
  providerCalls:0,networkCalls:0,operationalWrites:0,dbWrites:0,d1Writes:0,publicationAllowed:false,
  methodology:{
   discoveryEnd:DISCOVERY_END,eligibilityStart:eligibleStart,throughDate,
   source:'IEX historical sector ETF/SPY prices plus local 2026-08-27 MarketParquet evidence repair and paid MarketParquet ETF daily projections after continuation date.',
   paidPriceMode:'SPLIT_ADJUSTED_DAILY_CLOSE',
   r2:'R2-C unchanged: 1D relative returns, E10/T10/D10/P60, 10-session score window.',
   noInterpolation:true,
   sourceBoundaryPolicy:'The first complete paid ETF session and its following daily turnover observation are excluded because no overlapping IEX/MarketParquet close is assumed. No stored price rows are changed.',
   note:'Later stored-source cross-check only; R2-C was formulated after the 2026-10-09 discovery window and is not a prospectively frozen prediction test.',
  },
  sourceCoverageSummary:[{
   paidEtfFiles:paidDatesAll.length,
   paidPostLockDates:paidPostLockDates.length,
   completePaidPostLockDates:completePaidDates.length,
   mergedCommonDates:common.length,
   mergedIncompleteDates:incomplete.length,
   sourceBoundaryInvalidRankRows:firstPaid?2:0,
  }],
  postLockR2Summary:[{
   readySessions:postLockScores.length,
   meanScore:round(mean(values)),
   below40:postLockScores.filter(x=>x.score<40).length,
   from40To60:postLockScores.filter(x=>x.score>=40&&x.score<60).length,
   from60To80:postLockScores.filter(x=>x.score>=60&&x.score<80).length,
   atLeast80:postLockScores.filter(x=>x.score>=80).length,
  }],
  postLockForwardSummary:[{
   sampleCount:forward.sampleCount,
   highChurnBaseRate:round(forward.eventBaseRates.highChurnEventRate),
   futureTurnoverCorrelation:round(forward.scoreCorrelation.futureTop3Turnover),
   futureLeaderEntropyCorrelation:round(forward.scoreCorrelation.futureLeaderEntropy),
   delta3FutureTurnoverCorrelation:round(forward.scoreChangeCorrelation.delta3FutureTop3Turnover),
   delta3FutureEntropyCorrelation:round(forward.scoreChangeCorrelation.delta3FutureLeaderEntropy),
  }],
  sourceBoundarySummary:[{
   matchingTickers:seamCheck.matchingTickers,
   maxRelativeCloseDifference:seamCheck.maxRelativeCloseDifference,
  }],
  sourceCoverage:{
   marketParquetPlan:connection.plan,sectorContinuationAfter:connection.sectorContinuationAfter,
   paidEtfFiles:paidDatesAll.length,paidEtfFirst:paidDatesAll[0]??null,paidEtfLast:paidDatesAll.at(-1)??null,
   paidPostLockDates:paidPostLockDates.length,completePaidPostLockDates:completePaidDates.length,
   firstCompletePaidPostLock:firstPaid,lastCompletePaidPostLock:completePaidDates.at(-1)??null,
   incompletePaidDays:paidCoverage.filter(x=>x.benchmarkCount!==SECTOR_FEAR_GREED_R3_BENCHMARKS.length).length,
   minBenchmarksPerPaidDay:paidCoverage.length?Math.min(...paidCoverage.map(x=>x.benchmarkCount)):0,
   maxBenchmarksPerPaidDay:paidCoverage.length?Math.max(...paidCoverage.map(x=>x.benchmarkCount)):0,
   mergedCommonDates:common.length,mergedFirstDate:common[0]??null,mergedLastDate:common.at(-1)??null,
   mergedIncompleteDates:incomplete.length,mergedIncompleteSample:incomplete.slice(0,10),
   historicalRepairApplied:SECTOR_FEAR_GREED_R3_BENCHMARKS.every(t=>selected[t]?.marketParquetEvidence===true&&String(selected[t]?.date)==='2026-08-27'),
   sourceBoundary:seamCheck,sourceBoundaryInvalidRankRows:firstPaid?2:0,
  },
  postLockR2:{
   readySessions:postLockScores.length,firstReadyDate:postLockScores[0]?.date??null,lastReadyDate:postLockScores.at(-1)?.date??null,
   meanScore:round(mean(values)),
   meanComponents:{E10:round(mean(postLockScores.map(x=>x.E))),T10:round(mean(postLockScores.map(x=>x.T))),D10:round(mean(postLockScores.map(x=>x.D))),P60:round(mean(postLockScores.map(x=>x.P)))},
   scoreBands:{
    below40:postLockScores.filter(x=>x.score<40).length,
    from40To60:postLockScores.filter(x=>x.score>=40&&x.score<60).length,
    from60To80:postLockScores.filter(x=>x.score>=60&&x.score<80).length,
    atLeast80:postLockScores.filter(x=>x.score>=80).length,
   },
   latestDaily:postLockScores.slice(-10).map(x=>({date:x.date,score:round(x.score)})),
  },
  postLockForwardDiagnostics:{
   sampleCount:forward.sampleCount,firstSampleDate:forward.firstSampleDate,lastSampleDate:forward.lastSampleDate,
   eventBaseRates:forward.eventBaseRates,currentActivityCorrelation:forward.currentActivityCorrelation,
   scoreCorrelation:forward.scoreCorrelation,scoreChangeCorrelation:forward.scoreChangeCorrelation,
   momentumBands:forward.momentumBands,momentumWalkForward:forward.momentumWalkForward,
  },
 };
}
