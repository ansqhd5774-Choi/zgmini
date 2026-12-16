import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const BASE=process.env.ZGMINI_PC_HOME??path.join(os.homedir(),'.zgmini','pc-writer');
const FIXED_FILE='local-sector-fear-greed-r21332-full-252-historical-validation.json';
const IEX_FILE='local-sector-fear-greed-r1-iex-price-history.json';
const IDS=Object.freeze([
 {id:'technology',ticker:'XLK'},
 {id:'communication',ticker:'XLC'},
 {id:'discretionary',ticker:'XLY'},
 {id:'industrials',ticker:'XLI'},
 {id:'financials',ticker:'XLF'},
 {id:'utilities',ticker:'XLU'},
 {id:'healthcare',ticker:'XLV'},
 {id:'materials',ticker:'XLB'},
 {id:'energy',ticker:'XLE'},
 {id:'staples',ticker:'XLP'},
 {id:'realEstate',ticker:'XLRE'},
]);
const BENCHMARKS=['SPY',...IDS.map(x=>x.ticker)];
const PERIODS=[
 {name:'preceding',from:'2026-09-21',to:'2026-10-01'},
 {name:'target',from:'2026-10-02',to:'2026-10-09'},
 {name:'following',from:'2026-10-12',to:'2026-10-23'},
];
const finite=x=>typeof x==='number'&&Number.isFinite(x);
const validDate=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&
 Number.isFinite(Date.parse(x+'T00:00:00Z'))&&new Date(x+'T00:00:00Z').toISOString().slice(0,10)===x;
const mean=xs=>xs.length?xs.reduce((a,b)=>a+b,0)/xs.length:null;
const round=x=>finite(x)?Math.round(x*10000)/10000:null;
const jsonFile=(file,name)=>{
 if(typeof file!=='string'||!file)throw Error('R2362_INPUT_PATH_INVALID:'+name);
 if(!fs.existsSync(file))throw Error('R2362_INPUT_MISSING:'+name);
 let value;try{value=JSON.parse(fs.readFileSync(file,'utf8'));}catch{throw Error('R2362_INPUT_JSON_INVALID:'+name);}
 return value;
};
function validateFixed(fixed){
 if(fixed?.status!=='SHADOW_R21332_FULL_252_HISTORICAL_VALIDATION_COMPLETE')
  throw Error('R2362_FIXED_SOURCE_STATUS_INVALID');
 const dates=[];
 for(const item of IDS){
  const rows=fixed?.sectors?.[item.id]?.fiveRaw;
  if(!Array.isArray(rows)||rows.length!==252)throw Error('R2362_FIXED_HISTORY_COUNT:'+item.id);
  const d=rows.map(x=>x?.date);
  if(d.some(x=>!validDate(x))||new Set(d).size!==252)throw Error('R2362_FIXED_HISTORY_INVALID:'+item.id);
  for(const row of rows){
   const score=Number(row?.score);
   if(!finite(score)||score<0||score>85+Number.EPSILON*85)throw Error('R2362_FIXED_SCORE_INVALID:'+item.id);
  }
  if(!dates.length)dates.push(...d);
  else if(d.some((x,i)=>x!==dates[i]))throw Error('R2362_FIXED_DATE_ALIGNMENT:'+item.id);
 }
 return dates;
}
function loadPrices(iex){
 if(!iex?.series||(iex.methodologyVersion&&iex.methodologyVersion!=='SECTOR-FEAR-GREED-R1-IEX-ETF-SHADOW-V1'))
  throw Error('R2362_IEX_SOURCE_INVALID');
 const maps={};
 for(const ticker of BENCHMARKS){
  const rows=iex.series[ticker];
  if(!Array.isArray(rows)||rows.length<100)throw Error('R2362_IEX_SERIES_MISSING:'+ticker);
  const map=new Map();
  for(const row of rows){
   const date=String(row?.date??row?.t??'').slice(0,10),close=Number(row?.close??row?.c);
   if(!validDate(date)||!finite(close)||close<=0)continue;
   if(map.has(date)&&map.get(date)!==close)throw Error('R2362_IEX_DUPLICATE_CONFLICT:'+ticker+':'+date);
   map.set(date,close);
  }
  maps[ticker]=map;
 }
 const common=[...maps.SPY.keys()].filter(d=>BENCHMARKS.every(t=>maps[t].has(d))).sort();
 if(common.length<100)throw Error('R2362_IEX_COMMON_HISTORY_SHORT:'+common.length);
 return {maps,common};
}
function leaderEntropy(leaders){
 if(!leaders.length)return null;
 const counts=new Map();
 for(const x of leaders)counts.set(x,(counts.get(x)??0)+1);
 let h=0;
 for(const n of counts.values()){const p=n/leaders.length;h-=p*Math.log(p);}
 return 100*h/Math.log(11);
}
export export function buildRelativeRanks(maps,dates,lookback){
 const rows=[];
 for(let i=0;i<dates.length;i++){
  const date=dates[i],previous=i>=lookback?dates[i-lookback]:null;
  const currentAvailable=previous!==null&&BENCHMARKS.every(t=>maps[t]?.has(date));
  const previousAvailable=previous!==null&&BENCHMARKS.every(t=>maps[t]?.has(previous));
  if(!currentAvailable||!previousAvailable){
   rows.push({date,valid:false,reason:previous===null?'INSUFFICIENT_LOOKBACK':!currentAvailable?'CURRENT_PRICE_DATE_MISSING':'LOOKBACK_PRICE_DATE_MISSING'});
   continue;
  }
  const spy=maps.SPY.get(date)/maps.SPY.get(previous)-1;
  const values=IDS.map((item,index)=>({
   id:item.id,ticker:item.ticker,index,
   relativeReturn:maps[item.ticker].get(date)/maps[item.ticker].get(previous)-1-spy,
  })).sort((a,b)=>b.relativeReturn-a.relativeReturn||a.index-b.index);
  const mu=mean(values.map(x=>x.relativeReturn));
  const dispersion=Math.sqrt(mean(values.map(x=>(x.relativeReturn-mu)**2)));
  rows.push({
   date,valid:true,leader:values[0].id,top3:new Set(values.slice(0,3).map(x=>x.id)),
   rank:new Map(values.map((x,i)=>[x.id,i+1])),
   relativeReturns:Object.fromEntries(values.map(x=>[x.id,x.relativeReturn])),dispersion,
   priceWindowStart:previous,priceWindowEnd:date,
  });
 }
 for(let i=1;i<rows.length;i++){
  const a=rows[i-1],b=rows[i];
  if(!a.valid||!b.valid)continue;
  b.top3Replacement=100*(1-[...b.top3].filter(id=>a.top3.has(id)).length/3);
  b.rankMovement=100*IDS.reduce((sum,x)=>sum+Math.abs(b.rank.get(x.id)-a.rank.get(x.id)),0)/110;
 }
 return rows;
}
export export function buildR2(rows,{roll=10}={}){
 const out=[];
 for(let i=0;i<rows.length;i++){
  if(i<roll-1)continue;
  const win=rows.slice(i-roll+1,i+1),current=win.at(-1);
  const validWindow=win.every(x=>x.valid===true&&finite(x.dispersion)&&typeof x.leader==='string'&&x.top3 instanceof Set&&x.rank instanceof Map)&&
   win.slice(1).every(x=>finite(x.top3Replacement)&&finite(x.rankMovement));
  if(!validWindow){
   out.push({date:current.date,status:'N/A',reason:'INCOMPLETE_PRICE_WINDOW'});
   continue;
  }
  const E=leaderEntropy(win.map(x=>x.leader));
  const T=mean(win.slice(1).map(x=>x.top3Replacement));
  const D=mean(win.slice(1).map(x=>x.rankMovement));
  const history=rows.slice(Math.max(0,i-59),i+1).filter(x=>x.valid===true&&finite(x.dispersion)).map(x=>x.dispersion).sort((a,b)=>a-b);
  if(history.length<50){
   out.push({date:current.date,status:'N/A',reason:'INSUFFICIENT_DISPERSION_HISTORY'});
   continue;
  }
  const P=100*history.filter(x=>x<=current.dispersion).length/history.length;
  out.push({date:current.date,status:'READY',E,T,D,P,score:.4*E+.3*T+.2*D+.1*P,p60SampleSize:history.length});
 }
 return out;
}
function pearson(xs,ys){
 const pairs=xs.map((x,i)=>[x,ys[i]]).filter(([x,y])=>finite(x)&&finite(y));
 if(pairs.length<3)return null;
 const mx=mean(pairs.map(x=>x[0])),my=mean(pairs.map(x=>x[1]));
 let cov=0,vx=0,vy=0;
 for(const [x,y] of pairs){cov+=(x-mx)*(y-my);vx+=(x-mx)**2;vy+=(y-my)**2;}
 return vx>0&&vy>0?cov/Math.sqrt(vx*vy):null;
}
function entropyNormalized(values,maximum){
 if(!values.length||maximum<2)return null;
 const counts=new Map();
 for(const value of values)counts.set(value,(counts.get(value)??0)+1);
 let h=0;
 for(const n of counts.values()){const p=n/values.length;h-=p*Math.log(p);}
 return 100*h/Math.log(maximum);
}
export function evaluateForwardDiagnostics(fixedDates,scoreRows,rankRows){
 const scores=new Map(scoreRows.map(x=>[x.date,x]));
 const ranks=new Map(rankRows.map(x=>[x.date,x]));
 const samples=[];
 for(let i=0;i<fixedDates.length-5;i++){
  const date=fixedDates[i],score=scores.get(date);
  if(score?.status!=='READY'||!finite(score.score))continue;
  const prior3=scores.get(fixedDates[i-3]);
  const prior5=scores.get(fixedDates[i-5]);
  const scoreChange3=prior3?.status==='READY'&&finite(prior3.score)?score.score-prior3.score:null;
  const scoreChange5=prior5?.status==='READY'&&finite(prior5.score)?score.score-prior5.score:null;
  const future=fixedDates.slice(i+1,i+6).map(d=>ranks.get(d));
  if(future.length!==5||future.some(x=>x?.valid!==true||!finite(x.top3Replacement)||typeof x.leader!=='string'))continue;
  const currentWindow=fixedDates.slice(Math.max(0,i-9),i+1).map(d=>ranks.get(d));
  if(currentWindow.length!==10||currentWindow.some(x=>x?.valid!==true||!finite(x.top3Replacement)||!finite(x.rankMovement)))continue;
  const currentTurnover=mean(currentWindow.slice(1).map(x=>x.top3Replacement));
  const currentLeaderEntropy=entropyNormalized(currentWindow.map(x=>x.leader),11);
  const currentRankMovement=mean(currentWindow.slice(1).map(x=>x.rankMovement));
  const futureTurnover=mean(future.map(x=>x.top3Replacement));
  const uniqueLeaders=new Set(future.map(x=>x.leader)).size;
  const futureLeaderEntropy=entropyNormalized(future.map(x=>x.leader),5);
  const moderateEvent=futureTurnover>=33.3333&&uniqueLeaders>=3;
  const highChurnEvent=futureTurnover>=66.6667&&uniqueLeaders>=4;
  samples.push({date,sessionIndex:i,score:score.score,scoreChange3,scoreChange5,currentTurnover,currentLeaderEntropy,currentRankMovement,futureTurnover,futureLeaderEntropy,uniqueLeaders,moderateEvent,highChurnEvent});
 }
 const group=items=>({
  n:items.length,
  moderateEventRate:items.length?100*mean(items.map(x=>x.moderateEvent?1:0)):null,
  highChurnEventRate:items.length?100*mean(items.map(x=>x.highChurnEvent?1:0)):null,
  meanFutureTurnover:mean(items.map(x=>x.futureTurnover)),
  meanFutureLeaderEntropy:mean(items.map(x=>x.futureLeaderEntropy)),
 });
 const momentumWalkForward={};
 for(const key of ['scoreChange3','scoreChange5']){
  const phases=[];
  for(let offset=0;offset<5;offset++){
   const selected=[];
   for(let i=60+offset;i<samples.length;i+=5){
    const current=samples[i];
    const history=samples.slice(i-60,i);
    if(history.length!==60||history.some((x,j)=>!finite(x[key])||(j>0&&x.sessionIndex!==history[j-1].sessionIndex+1))||current.sessionIndex!==history.at(-1).sessionIndex+1)continue;
    const ordered=history.map(x=>x[key]).sort((a,b)=>a-b);
    const lo=ordered[Math.floor((ordered.length-1)*.2)];
    const hi=ordered[Math.floor((ordered.length-1)*.8)];
    selected.push({ ...current,highSignal:current[key]>=hi,lowSignal:current[key]<=lo,lowThreshold:lo,highThreshold:hi });
   }
   const highSignal=selected.filter(x=>x.highSignal),lowSignal=selected.filter(x=>x.lowSignal);
   phases.push({offset,thresholdMethod:'prior 60 consecutive valid sessions; no future observations in threshold',sampleCount:selected.length,base:group(selected),upperSignal:{thresholdSampleCount:highSignal.length,...group(highSignal)},lowerSignal:{thresholdSampleCount:lowSignal.length,...group(lowSignal)}});
  }
  momentumWalkForward[key]=phases;
 }
 const scoresOnly=samples.map(x=>x.score).sort((a,b)=>a-b);
 const q20=scoresOnly.length?scoresOnly[Math.floor((scoresOnly.length-1)*.2)]:null;
 const q80=scoresOnly.length?scoresOnly[Math.floor((scoresOnly.length-1)*.8)]:null;
 const high=samples.filter(x=>x.score>=70),low=samples.filter(x=>x.score<40);
 const top=samples.filter(x=>q80!==null&&x.score>=q80);
 const bottom=samples.filter(x=>q20!==null&&x.score<=q20);
 const momentumBand=key=>{
  const valid=samples.filter(x=>finite(x[key])).sort((a,b)=>a[key]-b[key]);
  if(valid.length<5)return {n:valid.length,topQuintile:group([]),bottomQuintile:group([])};
  const lowCut=valid[Math.floor((valid.length-1)*.2)][key];
  const highCut=valid[Math.floor((valid.length-1)*.8)][key];
  return {
   n:valid.length,lowThreshold:lowCut,highThreshold:highCut,
   topQuintile:group(valid.filter(x=>x[key]>=highCut)),
   bottomQuintile:group(valid.filter(x=>x[key]<=lowCut)),
  };
 };
 return {
  sampleCount:samples.length,
  firstSampleDate:samples[0]?.date??null,
  lastSampleDate:samples.at(-1)?.date??null,
  futureHorizonSessions:5,
  definitions:{
   moderate:'next five sessions mean daily Top3 replacement >=33.3333 and at least 3 distinct #1 leaders',
   highChurn:'next five sessions mean daily Top3 replacement >=66.6667 and at least 4 distinct #1 leaders',
   note:'Overlapping rolling windows; descriptive only, not independent trials or probability calibration.',
  },
  eventBaseRates:group(samples),
  currentActivityCorrelation:{
   currentTop3Turnover10:pearson(samples.map(x=>x.score),samples.map(x=>x.currentTurnover)),
   currentLeaderEntropy10:pearson(samples.map(x=>x.score),samples.map(x=>x.currentLeaderEntropy)),
   currentRankMovement10:pearson(samples.map(x=>x.score),samples.map(x=>x.currentRankMovement)),
  },
  scoreCorrelation:{
   futureTop3Turnover:pearson(samples.map(x=>x.score),samples.map(x=>x.futureTurnover)),
   futureLeaderEntropy:pearson(samples.map(x=>x.score),samples.map(x=>x.futureLeaderEntropy)),
  },
  scoreChangeCorrelation:{
   delta3FutureTop3Turnover:pearson(samples.map(x=>x.scoreChange3),samples.map(x=>x.futureTurnover)),
   delta3FutureLeaderEntropy:pearson(samples.map(x=>x.scoreChange3),samples.map(x=>x.futureLeaderEntropy)),
   delta5FutureTop3Turnover:pearson(samples.map(x=>x.scoreChange5),samples.map(x=>x.futureTurnover)),
   delta5FutureLeaderEntropy:pearson(samples.map(x=>x.scoreChange5),samples.map(x=>x.futureLeaderEntropy)),
  },
  momentumBands:{delta3:momentumBand('scoreChange3'),delta5:momentumBand('scoreChange5')},
  momentumWalkForward,
  scoreBands:{ge70:group(high),lt40:group(low),topQuintile:{threshold:q80,...group(top)},bottomQuintile:{threshold:q20,...group(bottom)}},
 };
}

function r3Daily(fixed,dates){
 const byDate=new Map();
 for(const date of dates){
  const scores={};
  for(const item of IDS){
   const row=fixed.sectors[item.id].fiveRaw.find(x=>x.date===date);
   scores[item.id]=Number(row.score)*20/17;
  }
  const ordered=IDS.map((x,i)=>({id:x.id,i,score:scores[x.id]})).sort((a,b)=>b.score-a.score||a.i-b.i);
  byDate.set(date,{scores,mean:mean(Object.values(scores)),dispersion:Math.sqrt(mean(Object.values(scores).map(x=>(x-mean(Object.values(scores)))**2))),top3:new Set(ordered.slice(0,3).map(x=>x.id))});
 }
 const rows=dates.map(d=>({date:d,...byDate.get(d)}));
 for(let i=1;i<rows.length;i++)rows[i].top3Replacement=100*(1-[...rows[i].top3].filter(x=>rows[i-1].top3.has(x)).length/3);
 return rows;
}
function rankValues(values){
 return new Map(Object.entries(values).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).map(([id],i)=>[id,i+1]));
}
export function compareEtfRelativeLeadershipToR3Change(fixedDates,priceRankRows,r3Rows){
 const prices=new Map(priceRankRows.map(x=>[x.date,x]));
 const r3=new Map(r3Rows.map(x=>[x.date,x]));
 const records=[];
 for(let i=1;i<fixedDates.length;i++){
  const date=fixedDates[i],prevDate=fixedDates[i-1];
  const price=prices.get(date),r3Now=r3.get(date),r3Prev=r3.get(prevDate);
  if(price?.valid!==true||!r3Now||!r3Prev)continue;
  const etf=price.relativeReturns;
  const r3Delta=Object.fromEntries(IDS.map(x=>[x.id,r3Now.scores[x.id]-r3Prev.scores[x.id]]));
  const etfRank=rankValues(etf),r3Rank=rankValues(r3Delta);
  const commonTop3=[...new Set([...etfRank.entries()].filter(([,r])=>r<=3).map(([id])=>id))].filter(id=>r3Rank.get(id)<=3).length;
  const a=IDS.map(x=>etf[x.id]),b=IDS.map(x=>r3Delta[x.id]);
  records.push({date,pearson:pearson(a,b),spearman:pearson(IDS.map(x=>etfRank.get(x.id)),IDS.map(x=>r3Rank.get(x.id))),top3Overlap:commonTop3/3*100});
 }
 const summarize=rows=>({
  n:rows.length,
  meanPearson:mean(rows.map(x=>x.pearson)),
  meanSpearman:mean(rows.map(x=>x.spearman)),
  top3OverlapPct:mean(rows.map(x=>x.top3Overlap)),
 });
 return {
  definition:'Daily ETF sector adjusted-return minus SPY return ranked against daily change in completed R3 composite score (fiveRaw * 20/17). Not direct fund-flow measurement.',
  all:summarize(records),
  preceding:summarize(records.filter(x=>x.date>='2026-09-21'&&x.date<='2026-10-01')),
  target:summarize(records.filter(x=>x.date>='2026-10-02'&&x.date<='2026-10-09')),
  following:summarize(records.filter(x=>x.date>='2026-10-12'&&x.date<='2026-10-21')),
 };
}

function periodStats(rows,scoreKey){
 return PERIODS.map(period=>{
  const selected=rows.filter(x=>x.date>=period.from&&x.date<=period.to);
  const out={name:period.name,from:period.from,to:period.to,n:selected.length};
  for(const key of ['score','E','T','D','P','mean','dispersion','top3Replacement']){
   const values=selected.map(x=>x[key]).filter(finite);
   if(values.length)out[key]=round(mean(values));
  }
  return out;
 });
}
export function validateSectorRotationR2FrozenSources(fixedPath,iexPath){
 const fixed=jsonFile(fixedPath,FIXED_FILE),iex=jsonFile(iexPath,IEX_FILE);
 const fixedDates=validateFixed(fixed);
 const {maps,common}=loadPrices(iex);
 const commonSet=new Set(common);
 const absent=fixedDates.filter(d=>!commonSet.has(d));
 const calculationDates=[...new Set([...BENCHMARKS.flatMap(t=>[...maps[t].keys()]),...fixedDates])].sort();
 const firstIndex=calculationDates.indexOf(fixedDates[0]);
 if(firstIndex<10)throw Error('R2362_PRIOR_PRICE_HISTORY_MISSING');
 const lookbacks=[1,2,3,5,10],sensitivity=[];
 let canonicalRows=null,canonicalR2=null;
 for(const lookback of lookbacks){
  const ranked=buildRelativeRanks(maps,calculationDates,lookback);
  for(const roll of [5,10,15]){
   const scoreRows=buildR2(ranked,{roll});
   const filtered=scoreRows.filter(x=>fixedDates.includes(x.date));
   sensitivity.push({lookback,rollingWindow:roll,periods:periodStats(filtered,'score')});
   if(lookback===1&&roll===10){canonicalRows=ranked;canonicalR2=scoreRows;}
  }
 }
 if(!canonicalRows||!canonicalR2)throw Error('R2362_CANONICAL_CANDIDATE_MISSING');
 const scoreMap=new Map(canonicalR2.map(x=>[x.date,x]));
 const targetDaily=fixedDates.filter(d=>d>='2026-10-02'&&d<='2026-10-09').map(date=>{
  const row=scoreMap.get(date);
  return row?.status==='READY'?{date,score:round(row.score),E:round(row.E),T:round(row.T),D:round(row.D),P:round(row.P)}:{date,status:'N/A',reason:row?.reason??'NO_SCORE_ROW'};
 });
 const r3=r3Daily(fixed,fixedDates);
 const leadershipParity=compareEtfRelativeLeadershipToR3Change(fixedDates,canonicalRows,r3);
 const forwardDiagnostics=evaluateForwardDiagnostics(calculationDates,canonicalR2,canonicalRows);
 const combined=fixedDates.map(date=>({date,...(scoreMap.get(date)??{}),...(r3.find(x=>x.date===date)??{})}));
 const seriesCoverage=Object.fromEntries(BENCHMARKS.map(ticker=>{
  const dates=[...maps[ticker].keys()].sort();
  const post=dates.filter(d=>d>'2026-10-09');
  return [ticker,{count:dates.length,first:dates[0]??null,last:dates.at(-1)??null,postLockCount:post.length,firstPostLock:post[0]??null,lastPostLock:post.at(-1)??null}];
 }));
 const postLockCommonDates=common.filter(d=>d>'2026-10-09');
 const iexFileStat=fs.statSync(iexPath);
 const priceSourceMetadata={
  fileName:IEX_FILE,fileMtime:iexFileStat.mtime.toISOString(),
  version:iex.version??null,methodologyVersion:iex.methodologyVersion??null,
  generatedAt:iex.generatedAt??null,source:iex.source??null,feed:iex.feed??null,
  series:seriesCoverage,postLockCommonDates,
  postLockCommonSessionCount:postLockCommonDates.length,
 };
 const result={
  version:'ZGMINI-SECTOR-ROTATION-R2-FROZEN-VALIDATION-R3',
  status:'READ_ONLY_VALIDATION_COMPLETE',
  generatedAt:new Date().toISOString(),
  mode:'LOCAL_STORED_FILES_ONLY',
  providerCalls:0,networkCalls:0,dbWrites:0,d1Writes:0,sourceWrites:0,
  productionFormulaChanged:false,productionUiChanged:false,productionApiChanged:false,
  inputs:{
   fixedFile:FIXED_FILE,iexFile:IEX_FILE,
   fixedStatus:fixed.status,
   fixedDates:{count:fixedDates.length,first:fixedDates[0],last:fixedDates.at(-1)},
   commonPriceDates:{count:common.length,first:common[0],last:common.at(-1)},
   fixedDateGaps:absent.length,
   fixedDateGapDates:absent,
   gapPolicy:'NO_INTERPOLATION_OR_FORWARD_FILL; a missing current price date invalidates that session, the next one-day return is also invalid because its prior fixed session is missing, and each rolling R2 window is N/A until it contains consecutive complete daily observations.',
   r3ReferenceObservations:fixed.referenceObservations??756,
  },
  methodology:{
   r2Candidate:'R2-C activity-state, not a forward probability',
   canonical:{relativeReturnLookback:1,rollingWindow:10,weights:{leaderEntropy:0.4,top3Turnover:0.3,rankMovement:0.2,relativeReturnDispersionPercentile:0.1}},
   r3:'fiveRaw multiplied by 20/17, preserving the approved five-axis proportional completion',
   priceDefinition:'sector ETF close return minus SPY close return',
   note:'No ETF net fund-flow data are used.',
  },
  canonicalPeriods:periodStats(combined,'score'),
  targetDaily,
  r3TargetDaily:r3.filter(x=>x.date>='2026-10-02'&&x.date<='2026-10-09').map(x=>({date:x.date,mean:round(x.mean),dispersion:round(x.dispersion),top3Replacement:round(x.top3Replacement)})),
  leadershipParity,
  leadershipParitySummary:['all','preceding','target'].map(period=>({period,...leadershipParity[period]})),
  leadershipParityCoverage:['all','preceding','target','following'].map(period=>({period,n:leadershipParity[period].n,available:leadershipParity[period].n>0})),
  forwardDiagnostics,
  forwardSummary:[{
   sampleCount:forwardDiagnostics.sampleCount,
   moderateEventRate:round(forwardDiagnostics.eventBaseRates.moderateEventRate),
   highChurnEventRate:round(forwardDiagnostics.eventBaseRates.highChurnEventRate),
   ge70SampleCount:forwardDiagnostics.scoreBands.ge70.n,
   lt40SampleCount:forwardDiagnostics.scoreBands.lt40.n,
  }],
  lookbackSensitivity:sensitivity,
  priceSourceMetadata,
  sectorPriceCoverageSummary:Object.entries(seriesCoverage).map(([ticker,value])=>({ticker,...value})),
  prospectiveCoverageSummary:[{
   fileMtime:iexFileStat.mtime.toISOString(),
   latestCommonDate:common.at(-1)??null,
   postLockCommonSessionCount:postLockCommonDates.length,
   firstPostLockCommonDate:postLockCommonDates[0]??null,
   lastPostLockCommonDate:postLockCommonDates.at(-1)??null,
  }],
  priceHistoryCoverage:{
   calendarDates:calculationDates.length,firstDate:calculationDates[0],lastDate:calculationDates.at(-1),
   completeCommonDates:common.length,firstCommonDate:common[0],lastCommonDate:common.at(-1),
   incompleteDates:calculationDates.filter(d=>!BENCHMARKS.every(t=>maps[t]?.has(d))),
   readyR2Scores:canonicalR2.filter(x=>x.status==='READY').length,
   forwardDiagnosticsScope:'full available ETF/SPY price history; R3 parity and target snapshot comparison remain limited to frozen R3 dates.',
  },
  priceHistorySummary:[{
   calendarDates:calculationDates.length,completeCommonDates:common.length,
   readyR2Scores:canonicalR2.filter(x=>x.status==='READY').length,
   incompletePriceDates:calculationDates.filter(d=>!BENCHMARKS.every(t=>maps[t]?.has(d))).length,
   forwardSampleCount:forwardDiagnostics.sampleCount,
  }],
  priceDataQuality:{missingFixedDates:absent,calendarDates:calculationDates.length,invalidLookbackRows:Object.fromEntries(lookbacks.map(k=>[k,buildRelativeRanks(maps,calculationDates,k).filter(x=>x.valid!==true).length]))},
  postTargetCoverage:{
   requested:'2026-10-12 to 2026-10-23',
   available:fixedDates.filter(d=>d>='2026-10-12'&&d<='2026-10-23').length,
   limitation:'R21332 fixed artifact ends on 2026-10-09; following-window parity cannot be computed from this snapshot.',
  },
 };
 return result;
}
function main(){
 return validateSectorRotationR2FrozenSources(path.join(BASE,FIXED_FILE),path.join(BASE,IEX_FILE));
}
if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url){
 try{console.log(JSON.stringify(main(),null,2));}catch(error){
  const code=String(error?.message??'R2362_VALIDATION_FAILED');
  console.log(JSON.stringify({
   version:'ZGMINI-SECTOR-ROTATION-R2-FROZEN-VALIDATION-R1',
   status:'BLOCKED',mode:'LOCAL_STORED_FILES_ONLY',
   providerCalls:0,networkCalls:0,dbWrites:0,d1Writes:0,sourceWrites:0,
   code:/^[A-Z0-9_:.,-]+$/.test(code)?code:'R2362_VALIDATION_FAILED',
  },null,2));
  process.exitCode=1;
 }
}
