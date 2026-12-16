import fs from 'node:fs';
import path from 'node:path';
import {loadSectorFearGreedR3RollingInputs} from './sector-fear-greed-r3-rolling-local.mjs';
import {paidDates,readPaidProjection} from './marketparquet-paid-store.mjs';
import {SECTOR_FEAR_GREED_R3_BENCHMARKS,SECTOR_FEAR_GREED_R3_ETFS} from '../../lib/market-score/sector-fear-greed-r3-rolling.mjs';
import {buildRelativeRanks,buildR2,evaluateForwardDiagnostics} from './sector-rotation-r2-frozen-validation-readonly.mjs';

const DISCOVERY_END='2026-10-09';
const DEFAULT_THROUGH='2026-12-16';
const finite=x=>typeof x==='number'&&Number.isFinite(x);
const mean=xs=>xs.length?xs.reduce((a,b)=>a+b,0)/xs.length:null;
const round=x=>finite(x)?Math.round(x*10000)/10000:null;
const readJson=file=>JSON.parse(fs.readFileSync(file,'utf8'));
const average=rows=>({
 n:rows.length,
 meanScore:round(mean(rows.map(x=>x.score))),
 meanE10:round(mean(rows.map(x=>x.E))),
 meanT10:round(mean(rows.map(x=>x.T))),
 meanD10:round(mean(rows.map(x=>x.D))),
 meanP60:round(mean(rows.map(x=>x.P))),
});

export function inspectR2MarketParquetProspective(base,{throughDate=DEFAULT_THROUGH}={}){
 const connection=readJson(path.join(base,'marketparquet-paid','connection.json'));
 if(connection?.plan!=='full'||typeof connection.sectorContinuationAfter!=='string')throw Error('R2362_MARKETPARQUET_FULL_CONNECTION_REQUIRED');
 const loaded=loadSectorFearGreedR3RollingInputs(base,{cutoffDate:throughDate});
 const etfDates=paidDates(base,'etf_daily');
 const stockDates=paidDates(base,'stock_daily');
 const stockSet=new Set(stockDates),etfSet=new Set(etfDates);
 const eligibilityStart=connection.sectorContinuationAfter>DISCOVERY_END?connection.sectorContinuationAfter:DISCOVERY_END;\n const paidPostLockDates=etfDates.filter(d=>d>eligibilityStart&&d<=throughDate);
 const completePaidPostLockDates=[];
 const paidCoverage=[];
 for(const date of paidPostLockDates){
  if(!stockSet.has(date)){paidCoverage.push({date,hasStockFile:false,benchmarkCount:0});continue;}
  const rows=readPaidProjection(base,'etf_daily',date);
  const present=new Set(rows.map(x=>x.symbol));
  const benchmarkCount=SECTOR_FEAR_GREED_R3_BENCHMARKS.filter(t=>present.has(t)).length;
  paidCoverage.push({date,hasStockFile:true,benchmarkCount});
  if(benchmarkCount===SECTOR_FEAR_GREED_R3_BENCHMARKS.length)completePaidPostLockDates.push(date);
 }
 const series=loaded.series;
 const maps=Object.fromEntries(SECTOR_FEAR_GREED_R3_BENCHMARKS.map(t=>[t,new Map((series[t]??[]).map(x=>[x.date,x.close]))]));
 const calendar=[...new Set(SECTOR_FEAR_GREED_R3_BENCHMARKS.flatMap(t=>(series[t]??[]).map(x=>x.date)))].sort();
 const common=calendar.filter(d=>SECTOR_FEAR_GREED_R3_BENCHMARKS.every(t=>maps[t].has(d)));
 const incomplete=calendar.filter(d=>!SECTOR_FEAR_GREED_R3_BENCHMARKS.every(t=>maps[t].has(d)));
 const ranked=buildRelativeRanks(maps,calendar,1);
 const firstPaid=completePaidPostLockDates[0]??null;
 if(firstPaid){
  const boundary=ranked.find(x=>x.date===firstPaid);
  if(boundary){boundary.valid=false;boundary.reason='UNVERIFIED_IEX_TO_MARKETPARQUET_PRICE_BASIS_BOUNDARY';delete boundary.top3Replacement;delete boundary.rankMovement;}
  const nextIndex=ranked.findIndex(x=>x.date===firstPaid)+1;
  if(nextIndex>0&&ranked[nextIndex]){
   delete ranked[nextIndex].top3Replacement;
   delete ranked[nextIndex].rankMovement;
  }
 }
 const scores=buildR2(ranked,{roll:10});
 const scoreMap=new Map(scores.map(x=>[x.date,x]));
 const postLockCalendar=firstPaid?calendar.filter(d=>d>=firstPaid&&d<=throughDate):[];
 const paidPostLockSet=new Set(completePaidPostLockDates);\n const postLockScores=postLockCalendar.filter(date=>paidPostLockSet.has(date)).map(date=>scoreMap.get(date)).filter(x=>x?.status==='READY');
 const pre=postLockScores.filter(x=>x.date<='2026-10-01');
 const target=postLockScores.filter(x=>x.date>='2026-10-02'&&x.date<='2026-10-09');
 const post=postLockScores.filter(x=>x.date>='2026-10-12');
 const forward=evaluateForwardDiagnostics(postLockCalendar,scores,ranked);
 const sampleByDate=new Map(forward?[]:[]);
 const purePaidScoreRows=postLockScores.filter(x=>x.date>=firstPaid&&x.date<=throughDate);
 const sourceBoundarySkipped=firstPaid?2:0;
 const dailyLatest=purePaidScoreRows.slice(-10).map(x=>({date:x.date,score:round(x.score)}));
 const iexFile=readJson(path.join(base,'local-sector-fear-greed-r1-iex-price-history.json'));
 const iex=iexFile.series??{};
 const overlapDate='2026-10-09';
 let seamCheck={date:overlapDate,available:false,matchingTickers:0,maxRelativeCloseDifference:null};
 if(etfSet.has(overlapDate)){
  const paidRows=readPaidProjection(base,'etf_daily',overlapDate),paidMap=new Map(paidRows.map(x=>[x.symbol,Number(x.close)]));
  const diffs=SECTOR_FEAR_GREED_R3_BENCHMARKS.filter(t=>finite(Number(iex[t]?.find(x=>x.date===overlapDate)?.close))&&finite(paidMap.get(t)))
   .map(t=>Math.abs(Number(iex[t].find(x=>x.date===overlapDate).close)/paidMap.get(t)-1));
  seamCheck={date:overlapDate,available:diffs.length===SECTOR_FEAR_GREED_R3_BENCHMARKS.length,matchingTickers:diffs.length,maxRelativeCloseDifference:round(diffs.length?Math.max(...diffs):null)};
 }
 return {
  version:'ZGMINI-R2362-MARKETPARQUET-PROSPECTIVE-R1',
  status:completePaidPostLockDates.length?'POST_LOCK_ETF_DATA_FOUND':'NO_COMPLETE_POST_LOCK_ETF_SESSIONS',
  mode:'LOCAL_STORED_ONLY_READ_ONLY',
  providerCalls:0,networkCalls:0,operationalWrites:0,dbWrites:0,d1Writes:0,publicationAllowed:false,
  methodology:{
   discoveryEnd:DISCOVERY_END,eligibilityStart,throughDate,
   source:'R3 existing loader: IEX historical ETF prices + identified local corrections/incremental + paid MarketParquet stock/ETF daily projections',
   paidPriceMode:'SPLIT_ADJUSTED_DAILY_CLOSE',
   r2:'same R2-C formula: 1D relative returns, E10/T10/D10/P60, 10-session score window',
   noInterpolation:true,
   sourceBoundaryPolicy:'First complete paid ETF session and its first following daily turnover row are excluded from scoring until source basis continuity is established. Existing price rows are never altered.',
   note:'This is a later stored-source cross-check, not a prospectively locked signal. R2-C was defined after the discovery window.',
  },
  sourceCoverage:{
   marketParquetPlan:connection.plan,
   sectorContinuationAfter:connection.sectorContinuationAfter,
   paidEtfFiles:etfDates.length,paidStockFiles:stockDates.length,
   paidEtfFirst:etfDates[0]??null,paidEtfLast:etfDates.at(-1)??null,
   paidPostLockDates:paidPostLockDates.length,
   completePaidPostLockDates:completePaidPostLockDates.length,
   firstCompletePaidPostLock:completePaidPostLockDates[0]??null,
   lastCompletePaidPostLock:completePaidPostLockDates.at(-1)??null,
   paidCoverageSummary:{
    missingStockFile:paidCoverage.filter(x=>!x.hasStockFile).length,
    incompleteBenchmarks:paidCoverage.filter(x=>x.benchmarkCount!==SECTOR_FEAR_GREED_R3_BENCHMARKS.length).length,
   },
   mergedCommonDates:common.length,mergedFirstDate:common[0]??null,mergedLastDate:common.at(-1)??null,
   mergedIncompleteDates:incomplete.length,mergedIncompleteSample:incomplete.slice(0,10),
   loaderDiagnostics:loaded.diagnostics,
   sourceBoundary:seamCheck,
   sourceBoundaryScoringRowsSkipped:sourceBoundarySkipped,
  },
  postLockR2:{
   readySessions:postLockScores.length,
   firstReadyDate:postLockScores[0]?.date??null,
   lastReadyDate:postLockScores.at(-1)?.date??null,
   meanScore:round(mean(postLockScores.map(x=>x.score))),
   meanComponents:{
    E10:round(mean(postLockScores.map(x=>x.E))),
    T10:round(mean(postLockScores.map(x=>x.T))),
    D10:round(mean(postLockScores.map(x=>x.D))),
    P60:round(mean(postLockScores.map(x=>x.P))),
   },
   scoreBands:{
    below40:postLockScores.filter(x=>x.score<40).length,
    from40To60:postLockScores.filter(x=>x.score>=40&&x.score<60).length,
    from60To80:postLockScores.filter(x=>x.score>=60&&x.score<80).length,
    atLeast80:postLockScores.filter(x=>x.score>=80).length,
   },
   latestDaily:purePaidScoreRows.slice(-10).map(x=>({date:x.date,score:round(x.score)})),
  },
  postLockForwardDiagnostics:{
   sampleCount:forward.sampleCount,
   firstSampleDate:forward.firstSampleDate,
   lastSampleDate:forward.lastSampleDate,
   eventBaseRates:forward.eventBaseRates,
   currentActivityCorrelation:forward.currentActivityCorrelation,
   scoreCorrelation:forward.scoreCorrelation,
   scoreChangeCorrelation:forward.scoreChangeCorrelation,
   momentumBands:forward.momentumBands,
   momentumWalkForward:forward.momentumWalkForward,
  },
  comparisonWindows:{
   preceding:average(pre),target:average(target),post:average(post),
  },
 };
}
