import fs from 'node:fs';
import {createHash} from 'node:crypto';
import path from 'node:path';
import {paidDates,readPaidProjection} from './marketparquet-paid-store.mjs';
import {SECTOR_FEAR_GREED_R3_BENCHMARKS} from '../../lib/market-score/sector-fear-greed-r3-rolling.mjs';
import {buildRelativeRanks,buildR2,evaluateForwardDiagnostics} from './sector-rotation-r2-frozen-validation-readonly.mjs';

const DISCOVERY_END='2026-10-09';
const DEFAULT_THROUGH='2026-12-16';
const finite=x=>typeof x==='number'&&Number.isFinite(x);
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

const R2_PROSPECTIVE_LOCK_CONTRACT=Object.freeze({
 schema:'ZGMINI_R2362_R2C_PROSPECTIVE_LOCK_V1',
 formula:{
  version:'R2-C-MARKETPARQUET-1D-RELATIVE-LEADERSHIP',
  rankLookbackSessions:1,
  rollingWindowSessions:10,
  components:{E10:0.4,T10:0.3,D10:0.2,P60:0.1},
  p60ReferenceSessions:60,
  delta3Sessions:3,
  delta5Sessions:5,
  thresholdQuantiles:{lower:0.2,upper:0.8},
  quantileMethod:'sorted[Math.floor((n-1)*q)]',
 },
 futureEvent:{
  horizonSessions:5,
  id:'HIGH_CHURN',
  meanDailyTop3ReplacementAtLeast:66.6667,
  distinctDailyTopRankLeadersAtLeast:4,
 },
 outcomePolicy:{
  priceSource:'MarketParquet paid etf_daily, split-adjusted daily close',
  requiredTickers:['SPY','XLK','XLC','XLY','XLI','XLF','XLU','XLV','XLB','XLE','XLP','XLRE'],
  noInterpolation:true,
  incompleteSessionInvalidatesDailyReturn:true,
  noRetuningAfterLock:true,
 },
});
const sha256=value=>createHash('sha256').update(typeof value==='string'?value:JSON.stringify(value)).digest('hex');
const quantileThreshold=values=>{
 const ordered=values.slice().sort((a,b)=>a-b);
 if(ordered.length!==60)return null;
 return {
  n:ordered.length,
  lower20:ordered[Math.floor((ordered.length-1)*0.2)],
  upper80:ordered[Math.floor((ordered.length-1)*0.8)],
  min:ordered[0],max:ordered.at(-1),
 };
};
export function buildR2ProspectiveLock(readyScores,{calendar=[],throughDate=null}={}){
 if(!Array.isArray(readyScores)||readyScores.length<66)throw Error('R2362_PROSPECTIVE_LOCK_HISTORY_SHORT');
 const dates=calendar.length?calendar:readyScores.map(x=>x.date);
 const dateIndex=new Map(dates.map((d,i)=>[d,i]));
 const scoreIndex=new Map(readyScores.map((x,i)=>[x.date,i]));
 const signal=readyScores.at(-1);
 if(throughDate&&signal.date>throughDate)throw Error('R2362_PROSPECTIVE_LOCK_SIGNAL_AFTER_CUTOFF');
 const signalCalendarIndex=dateIndex.get(signal.date);
 if(!Number.isInteger(signalCalendarIndex))throw Error('R2362_PROSPECTIVE_LOCK_SIGNAL_DATE_MISSING');
 const deltaAt=(row,window)=>{
  const idx=scoreIndex.get(row.date);
  if(!Number.isInteger(idx)||idx<window)return null;
  const rowCalendarIndex=dateIndex.get(row.date);
  const expectedRowCalendarIndex=signalCalendarIndex-(readyScores.length-1-idx);
  if(rowCalendarIndex!==expectedRowCalendarIndex)return null;
  const prior=readyScores[idx-window];
  const previousCalendarIndex=dateIndex.get(prior.date);
  if(previousCalendarIndex!==rowCalendarIndex-window)return null;
  return row.score-prior.score;
 };
 const historyRows=readyScores.slice(-61,-1);
 if(historyRows.length!==60)throw Error('R2362_PROSPECTIVE_LOCK_HISTORY_60_REQUIRED');
 const priorDelta3=historyRows.map(row=>deltaAt(row,3));
 const priorDelta5=historyRows.map(row=>deltaAt(row,5));
 if(priorDelta3.some(x=>!finite(x))||priorDelta5.some(x=>!finite(x)))throw Error('R2362_PROSPECTIVE_LOCK_HISTORY_GAP');
 const threshold3=quantileThreshold(priorDelta3),threshold5=quantileThreshold(priorDelta5);
 const delta3=deltaAt(signal,3),delta5=deltaAt(signal,5);
 if(!threshold3||!threshold5||!finite(signal.score)||!finite(delta3)||!finite(delta5))throw Error('R2362_PROSPECTIVE_LOCK_SIGNAL_INVALID');
 const futureDates=dates.slice(signalCalendarIndex+1,signalCalendarIndex+6);
 const formulaHash=sha256(R2_PROSPECTIVE_LOCK_CONTRACT);
 const lockedSnapshot={
  signalDate:signal.date,
  signalScore:round(signal.score),
  components:{E10:round(signal.E),T10:round(signal.T),D10:round(signal.D),P60:round(signal.P)},
  delta3:round(delta3),delta5:round(delta5),
  historical60:{
   firstDate:historyRows[0].date,lastDate:historyRows.at(-1).date,
   delta3Thresholds:threshold3,delta5Thresholds:threshold5,
  },
  signals:{
   delta3Upper20:delta3>=threshold3.upper80,
   delta3Lower20:delta3<=threshold3.lower20,
   delta5Upper20:delta5>=threshold5.upper80,
   delta5Lower20:delta5<=threshold5.lower20,
  },
  nextFiveExpectedCalendarDates:futureDates,
  futureOutcomeObservationsAvailable:dates.slice(signalCalendarIndex+1,signalCalendarIndex+6).length,
  outcomeStatus:'WAITING_FOR_FIVE_POST_LOCK_SESSIONS',
 };
 const snapshotHash=sha256({contractHash:formulaHash,lockedSnapshot});
 return {
  status:'FROZEN_WAITING_FUTURE_5D',
  contract:R2_PROSPECTIVE_LOCK_CONTRACT,
  contractHash:formulaHash,
  snapshotHash,
  lockedSnapshot,
  noRetuning:true,
  probabilityCalibrated:false,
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
 const ready=scores.filter(x=>x.status==='READY');
 const periodSummaries=WINDOWS.map(w=>({
  id:w.id,start:w.start,end:w.end,
  ...summarizeScores(ready.filter(x=>x.date>=w.start&&x.date<=w.end)),
 }));
 const targetDaily=ready.filter(x=>x.date>='2026-10-02'&&x.date<='2026-10-09')
  .map(x=>({date:x.date,score:round(x.score),E:round(x.E),T:round(x.T),D:round(x.D),P:round(x.P)}));
 const forwardAll=evaluateForwardDiagnostics(calendar,scores,ranked);
 const prospectiveLock=buildR2ProspectiveLock(ready,{calendar,throughDate});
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
  prospectiveLock,
  prospectiveLockSummary:[{
   signalScore:prospectiveLock.lockedSnapshot.signalScore,
   delta3:prospectiveLock.lockedSnapshot.delta3,
   delta5:prospectiveLock.lockedSnapshot.delta5,
   delta3LowerThreshold:round(prospectiveLock.lockedSnapshot.historical60.delta3Thresholds.lower20),
   delta3UpperThreshold:round(prospectiveLock.lockedSnapshot.historical60.delta3Thresholds.upper80),
   delta5LowerThreshold:round(prospectiveLock.lockedSnapshot.historical60.delta5Thresholds.lower20),
   delta5UpperThreshold:round(prospectiveLock.lockedSnapshot.historical60.delta5Thresholds.upper80),
   historicalSessionCount:prospectiveLock.lockedSnapshot.historical60.delta3Thresholds.n,
   futureOutcomeObservationsAvailable:prospectiveLock.lockedSnapshot.futureOutcomeObservationsAvailable,
  }],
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
