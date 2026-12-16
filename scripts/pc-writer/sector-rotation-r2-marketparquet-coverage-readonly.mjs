import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {pathToFileURL} from 'node:url';

const SECTORS=Object.freeze([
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
const SOURCE='MARKETPARQUET_ETF_DAILY_SPLIT_ADJUSTED';
const DISCOVERY_END='2026-10-09';
const HISTORY_START='2026-05-01';
const sha256=b=>crypto.createHash('sha256').update(b).digest('hex');
const validDate=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&
 Number.isFinite(Date.parse(x+'T00:00:00Z'))&&new Date(x+'T00:00:00Z').toISOString().slice(0,10)===x;
const finite=x=>typeof x==='number'&&Number.isFinite(x);
function fail(code){throw Error(code);}
function safeJoin(root,relative){
 const base=fs.realpathSync(root),target=path.resolve(base,relative);
 if(!target.startsWith(base+path.sep))fail('R2362_MARKETPARQUET_PATH_ESCAPE');
 return target;
}
async function loadExistingHyparquet(root){
 try{
  const mod=await import('hyparquet');
  if(typeof mod.parquetReadObjects==='function')return mod;
 }catch{}
 const candidates=[
  path.join(root,'marketparquet-r167','node_modules','hyparquet','src','index.js'),
  path.join(root,'marketparquet-r165','..','marketparquet-r167','node_modules','hyparquet','src','index.js')
 ];
 const resolved=candidates.find(x=>fs.existsSync(x));
 if(!resolved)fail('R2362_EXISTING_HYPARQUET_NOT_FOUND');
 const mod=await import(pathToFileURL(fs.realpathSync(resolved)).href);
 if(typeof mod.parquetReadObjects!=='function')fail('R2362_EXISTING_HYPARQUET_EXPORT_INVALID');
 return mod;
}
function normalizeRows(rows,date){
 if(!Array.isArray(rows))fail('R2362_PARQUET_ROWS_INVALID');
 const out=[];
 for(const row of rows){
  const symbol=String(row?.symbol??'').toUpperCase();
  if(!SECTORS.some(x=>x.ticker===symbol))continue;
  const assetType=String(row?.asset_type??row?.assetType??'').toUpperCase();
  const close=Number(row?.close);
  const rowDate=typeof row?.date==='string'?row.date.slice(0,10):date;
  if(rowDate!==date||!['ETF','EXCHANGE TRADED FUND'].includes(assetType)||!finite(close)||close<=0)continue;
  out.push({symbol});
 }
 return out;
}
export function isValidMarketParquetAuditMetadata(date,audit){
 return validDate(date)&&audit?.date===date&&audit?.source===SOURCE&&
  typeof audit?.sha256==='string'&&/^[a-f0-9]{64}$/i.test(audit.sha256);
}
export function summarizeMarketParquetSectorRows(records){
 const byDate=new Map();
 for(const rec of records){
  const date=rec.date;
  if(!validDate(date))fail('R2362_MARKETPARQUET_DATE_INVALID');
  const item=byDate.get(date)??new Set();
  for(const symbol of rec.symbols??[])if(SECTORS.some(x=>x.ticker===symbol))item.add(symbol);
  byDate.set(date,item);
 }
 const sessions=[...byDate.entries()].sort((a,b)=>a[0].localeCompare(b[0])).map(([date,set])=>{
  const present=SECTORS.filter(x=>set.has(x.ticker)).map(x=>x.ticker);
  return {date,presentCount:present.length,missing:SECTORS.filter(x=>!set.has(x.ticker)).map(x=>x.ticker),complete:present.length===11};
 });
 const sectorCoverage=SECTORS.map(x=>{
  const present=sessions.filter(s=>s.missing.includes(x.ticker)===false);
  return {sector:x.id,ticker:x.ticker,presentSessions:present.length,missingSessions:sessions.length-present.length,
   firstPresent:present[0]?.date??null,lastPresent:present.at(-1)?.date??null};
 });
 return {
  sessionCount:sessions.length,completeSessions:sessions.filter(x=>x.complete).length,
  firstDate:sessions[0]?.date??null,lastDate:sessions.at(-1)?.date??null,
  sessionCoverage:sessions,sectorCoverage,
 };
}
export async function inspectMarketParquetSectorEtfCoverage(basePath){
 if(typeof basePath!=='string'||!basePath)fail('R2362_MARKETPARQUET_BASE_PATH_INVALID');
 const root=fs.realpathSync(basePath);
 const rawDir=safeJoin(root,'marketparquet-r165');
 const auditDir=safeJoin(root,'marketparquet-r167');
 if(!fs.statSync(rawDir).isDirectory()||!fs.statSync(auditDir).isDirectory())fail('R2362_MARKETPARQUET_DIR_MISSING');
 const rawDirectoryEntries=fs.readdirSync(rawDir).sort();
 const auditDirectoryEntries=fs.readdirSync(auditDir).sort();
 const auditFiles=auditDirectoryEntries.filter(x=>/^etf_daily_\d{4}-\d{2}-\d{2}\.audit\.json$/.test(x)).sort();
 const selected=[];
 for(const name of auditFiles){
  const date=name.slice('etf_daily_'.length,-'.audit.json'.length);
  if(!validDate(date)||date<=DISCOVERY_END)continue;
  const auditPath=path.join(auditDir,name);
  const audit=JSON.parse(fs.readFileSync(auditPath,'utf8'));
  if(!isValidMarketParquetAuditMetadata(date,audit))continue;
  const parquetName=`etf_daily_${date}.parquet`;
  const parquetPath=safeJoin(rawDir,parquetName);
  if(!fs.existsSync(parquetPath))continue;
  const stat=fs.statSync(parquetPath);
  if(!stat.isFile()||stat.size>20*1024*1024)fail('R2362_MARKETPARQUET_FILE_SIZE_INVALID');
  selected.push({date,auditPath,parquetPath,audit});
 }
 const mod=await loadExistingHyparquet(root);
 const records=[],fileChecks=[];
 for(const entry of selected){
  const bytes=fs.readFileSync(entry.parquetPath);
  const actualHash=sha256(bytes);
  const hashMatches=actualHash===entry.audit.sha256;
  if(!hashMatches){
   fileChecks.push({date:entry.date,status:'HASH_MISMATCH'});
   continue;
  }
  if(bytes.length<12||bytes.subarray(0,4).toString('ascii')!=='PAR1'||bytes.subarray(-4).toString('ascii')!=='PAR1'){
   fileChecks.push({date:entry.date,status:'PARQUET_MAGIC_INVALID'});
   continue;
  }
  const file=bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength);
  const rows=await mod.parquetReadObjects({file,columns:['date','symbol','asset_type','close']});
  const normalized=normalizeRows(rows,entry.date);
  records.push({date:entry.date,symbols:[...new Set(normalized.map(x=>x.symbol))]});
  fileChecks.push({date:entry.date,status:'HASH_AND_DECODE_PASS',rowCount:rows.length,sectorEtfRows:normalized.length,
   auditRawRows:Number.isInteger(entry.audit.rawRows)?entry.audit.rawRows:null,
   auditComplete:entry.audit.complete===true});
 }
 const summary=summarizeMarketParquetSectorRows(records);
 const ok=fileChecks.filter(x=>x.status==='HASH_AND_DECODE_PASS');
 return {
  version:'ZGMINI-SECTOR-ROTATION-R2-MARKETPARQUET-COVERAGE-R1',
  status:'READ_ONLY_COVERAGE_COMPLETE',
  source:SOURCE,
  discoveryEnd:DISCOVERY_END,
  pathInventory:{
   baseName:path.basename(root),rawDirectoryName:path.basename(rawDir),auditDirectoryName:path.basename(auditDir),
   rawEntryCount:rawDirectoryEntries.length,auditEntryCount:auditDirectoryEntries.length,
   rawParquetNames:rawDirectoryEntries.filter(x=>x.endsWith('.parquet')).slice(-30),
   auditCandidateNames:auditDirectoryEntries.filter(x=>x.toLowerCase().includes('etf')).slice(-50),
  },
  inventory:{auditFiles:auditFiles.length,eligibleFiles:selected.length,verifiedFiles:ok.length,
   failedFiles:fileChecks.length-ok.length,firstVerified:ok[0]?.date??null,lastVerified:ok.at(-1)?.date??null},
  inventorySummary:[{auditFiles:auditFiles.length,eligibleFiles:selected.length,verifiedFiles:ok.length,failedFiles:fileChecks.length-ok.length}],
  summary,
  coverageSummary:[{sessionCount:summary.sessionCount,completeSessions:summary.completeSessions}],
  sectorCoverage:summary.sectorCoverage,
  fileChecks,
  interpretation:{
   pricesPublished:false,rawPricesReturned:false,rawRowsReturned:false,
   noProviderCalls:true,noWrites:true,noInterpolation:true,
   limitation:'Coverage metadata only. This does not establish a complete 10-session R2-C window or a predictive validation sample.',
  }
 };
}


const ALL_SYMBOLS=Object.freeze(['SPY',...SECTORS.map(x=>x.ticker)]);
const meanPrivate=values=>values.length?values.reduce((a,b)=>a+b,0)/values.length:null;
const corrPrivate=(xs,ys)=>{
 const pairs=xs.map((x,i)=>[x,ys[i]]).filter(([x,y])=>finite(x)&&finite(y));
 if(pairs.length<3)return null;
 const mx=meanPrivate(pairs.map(x=>x[0])),my=meanPrivate(pairs.map(x=>x[1]));
 let cov=0,vx=0,vy=0;
 for(const [x,y] of pairs){cov+=(x-mx)*(y-my);vx+=(x-mx)**2;vy+=(y-my)**2;}
 return vx>0&&vy>0?cov/Math.sqrt(vx*vy):null;
};
function summarizeForwardSamples(samples){
 const n=samples.length;
 return {
  n,
  highChurnEventRate:n?100*samples.filter(x=>x.highChurn).length/n:null,
  meanFutureTop3Turnover:meanPrivate(samples.map(x=>x.futureTurnover)),
  meanFutureLeaderEntropy:meanPrivate(samples.map(x=>x.futureEntropy)),
  scoreFutureTurnoverCorrelation:corrPrivate(samples.map(x=>x.score),samples.map(x=>x.futureTurnover)),
  scoreFutureEntropyCorrelation:corrPrivate(samples.map(x=>x.score),samples.map(x=>x.futureEntropy)),
  delta3FutureTurnoverCorrelation:corrPrivate(samples.map(x=>x.delta3),samples.map(x=>x.futureTurnover)),
  delta3FutureEntropyCorrelation:corrPrivate(samples.map(x=>x.delta3),samples.map(x=>x.futureEntropy)),
  delta5FutureTurnoverCorrelation:corrPrivate(samples.map(x=>x.delta5),samples.map(x=>x.futureTurnover)),
  delta5FutureEntropyCorrelation:corrPrivate(samples.map(x=>x.delta5),samples.map(x=>x.futureEntropy)),
 };
}
function buildProspectiveSamples(dates,scoreRows,rankRows){
 const scores=new Map(scoreRows.map(x=>[x.date,x]));
 const ranks=new Map(rankRows.map(x=>[x.date,x]));
 const samples=[];
 for(let i=9;i<dates.length-5;i++){
  const date=dates[i];
  const current=scores.get(date);
  if(current?.status!=='READY'||!finite(current.score))continue;
  const currentWindow=dates.slice(i-9,i+1).map(d=>ranks.get(d));
  const future=dates.slice(i+1,i+6).map(d=>ranks.get(d));
  if(currentWindow.length!==10||currentWindow.some(x=>x?.valid!==true||!finite(x.top3Replacement)||!finite(x.rankMovement)))continue;
  if(future.length!==5||future.some(x=>x?.valid!==true||!finite(x.top3Replacement)||typeof x.leader!=='string'))continue;
  const prior3=scores.get(dates[i-3]),prior5=scores.get(dates[i-5]);
  const delta3=prior3?.status==='READY'&&finite(prior3.score)?current.score-prior3.score:null;
  const delta5=prior5?.status==='READY'&&finite(prior5.score)?current.score-prior5.score:null;
  const futureTurnover=meanPrivate(future.map(x=>x.top3Replacement));
  const leaderCount=new Set(future.map(x=>x.leader)).size;
  const counts=new Map();
  for(const x of future)counts.set(x.leader,(counts.get(x.leader)||0)+1);
  let entropy=0;for(const count of counts.values()){const probability=count/5;entropy-=probability*Math.log(probability);}
  samples.push({date,sessionIndex:i,score:current.score,delta3,delta5,futureTurnover,
   futureEntropy:100*entropy/Math.log(5),highChurn:futureTurnover>=66.6667&&leaderCount>=4});
 }
 return samples;
}
export function prospectiveWalkForward(samples,key){
 const phases=[];
 for(let offset=0;offset<5;offset++){
  const candidates=samples.filter(x=>x.date>DISCOVERY_END&&x.sessionIndex%5===offset);
  const eligible=[];
  for(const current of candidates){
   const history=samples.filter(x=>x.sessionIndex<current.sessionIndex&&x.sessionIndex>=current.sessionIndex-60&&finite(x[key]));
   if(history.length!==60||history.at(-1).sessionIndex!==current.sessionIndex-1||
    history.some((x,i)=>i>0&&x.sessionIndex!==history[i-1].sessionIndex+1))continue;
   const sorted=history.map(x=>x[key]).sort((a,b)=>a-b);
   const lo=sorted[Math.floor((sorted.length-1)*.2)];
   const hi=sorted[Math.floor((sorted.length-1)*.8)];
   eligible.push({...current,upper:current[key]>=hi,lower:current[key]<=lo});
  }
  const upper=eligible.filter(x=>x.upper),lower=eligible.filter(x=>x.lower);
  const group=a=>({n:a.length,highChurnEventRate:a.length?100*a.filter(x=>x.highChurn).length/a.length:null});
  phases.push({offset,base:group(eligible),upper:group(upper),lower:group(lower)});
 }
 return phases;
}
export async function calculateMarketParquetOnlyR2C(basePath){
 let stage='VALIDATE_INPUT';
 try{
 if(typeof basePath!=='string'||!basePath)fail('R2362_MARKETPARQUET_BASE_PATH_INVALID');
 stage='RESOLVE_LOCAL_PATHS';
 const root=fs.realpathSync(basePath);
 const rawDir=safeJoin(root,'marketparquet-r165');
 const auditDir=safeJoin(root,'marketparquet-r167');
 const auditEntries=fs.readdirSync(auditDir).sort();
 const auditFiles=auditEntries.filter(x=>/^etf_daily_\d{4}-\d{2}-\d{2}\.audit\.json$/.test(x)).sort();
 stage='LOAD_EXISTING_PARQUET_DECODER';
 const decoder=await loadExistingHyparquet(root);
 const maps=Object.fromEntries(ALL_SYMBOLS.map(s=>[s,new Map()]));
 const allDates=[],fileStates=[];
 stage='DECODE_AUDITED_PARQUET_FILES';
 for(const name of auditFiles){
  const date=name.slice('etf_daily_'.length,-'.audit.json'.length);
  if(!validDate(date)||date<HISTORY_START)continue;
  const audit=JSON.parse(fs.readFileSync(path.join(auditDir,name),'utf8'));
  if(!isValidMarketParquetAuditMetadata(date,audit)||audit.complete!==true)continue;
  allDates.push(date);
  const rawPath=safeJoin(rawDir,'etf_daily_'+date+'.parquet');
  if(!fs.existsSync(rawPath)){fileStates.push({date,status:'RAW_FILE_MISSING'});continue;}
  const stat=fs.statSync(rawPath);
  if(!stat.isFile()||stat.size>20*1024*1024)fail('R2362_MARKETPARQUET_FILE_SIZE_INVALID');
  const bytes=fs.readFileSync(rawPath);
  if(sha256(bytes)!==audit.sha256){fileStates.push({date,status:'HASH_MISMATCH'});continue;}
  if(bytes.length<12||bytes.subarray(0,4).toString('ascii')!=='PAR1'||bytes.subarray(-4).toString('ascii')!=='PAR1'){
   fileStates.push({date,status:'PARQUET_MAGIC_INVALID'});continue;
  }
  const file=bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength);
  const rows=await decoder.parquetReadObjects({file,columns:['date','symbol','asset_type','close']});
  const seen=new Map();
  for(const row of rows){
   const symbol=String(row?.symbol??'').toUpperCase();
   if(!ALL_SYMBOLS.includes(symbol))continue;
   const rowDate=typeof row?.date==='string'?row.date.slice(0,10):date;
   const type=String(row?.asset_type??'').toLowerCase();
   const close=Number(row?.close);
   if(rowDate!==date||!validDate(rowDate)||(type&&type!=='etf')||!finite(close)||close<=0)continue;
   const previous=seen.get(symbol);
   if(previous!==undefined&&previous!==close)fail('R2362_MARKETPARQUET_DUPLICATE_SYMBOL_CONFLICT');
   seen.set(symbol,close);
  }
  for(const [symbol,close] of seen)maps[symbol].set(date,close);
  fileStates.push({date,status:'HASH_AND_DECODE_PASS',symbols:seen.size});
 }
 stage='IMPORT_FROZEN_R2_HELPERS';
 const helpers=await import('./sector-rotation-r2-frozen-validation-readonly.mjs');
 const {buildRelativeRanks,buildR2,evaluateForwardDiagnostics}=helpers;
 if(typeof buildRelativeRanks!=='function'||typeof buildR2!=='function'||typeof evaluateForwardDiagnostics!=='function')fail('R2362_FROZEN_R2_HELPER_EXPORT_INVALID');
 stage='CALCULATE_RELATIVE_SECTOR_RANKS';
 const dates=[...new Set(allDates)].sort();
 const rankRows=buildRelativeRanks(maps,dates,1);
 stage='CALCULATE_FROZEN_R2C_SCORES';
 const scoreRows=buildR2(rankRows,{roll:10});
 const ready=scoreRows.filter(x=>x.status==='READY');
 const postScores=ready.filter(x=>x.date>DISCOVERY_END);
 const allForwardSamples=buildProspectiveSamples(dates,scoreRows,rankRows);
 const prospective=allForwardSamples.filter(x=>x.date>DISCOVERY_END);
 const evalAll=evaluateForwardDiagnostics(dates,scoreRows,rankRows);
 const fullCompleteDates=dates.filter(d=>ALL_SYMBOLS.every(s=>maps[s].has(d)));
 const postCompleteDates=fullCompleteDates.filter(d=>d>DISCOVERY_END);
 const scoreMean=values=>meanPrivate(values.map(x=>x.score));
 const period=(name,from,to)=>{
  const rows=ready.filter(x=>x.date>=from&&x.date<=to);
  return {name,from,to,n:rows.length,meanScore:scoreMean(rows),
   meanE:meanPrivate(rows.map(x=>x.E)),meanT:meanPrivate(rows.map(x=>x.T)),
   meanD:meanPrivate(rows.map(x=>x.D)),meanP:meanPrivate(rows.map(x=>x.P))};
 };
 const sectorCoverage=SECTORS.map(x=>({
  sector:x.id,ticker:x.ticker,
  completeSessionCount:fullCompleteDates.filter(d=>maps[x.ticker].has(d)).length,
  first:fullCompleteDates.find(d=>maps[x.ticker].has(d))??null,
  last:[...fullCompleteDates].reverse().find(d=>maps[x.ticker].has(d))??null,
 }));
 return {
  version:'ZGMINI-SECTOR-ROTATION-R2-MARKETPARQUET-ONLY-VALIDATION-R1',
  status:'READ_ONLY_MARKETPARQUET_R2C_COMPLETE',
  source:SOURCE,priceMode:'SPLIT_ADJUSTED_EOD_CLOSE',
  formula:{relativeReturnLookback:1,rollingWindow:10,dispersionPercentileWindow:60,
   weights:{leaderEntropy:.4,top3Turnover:.3,rankMovement:.2,relativeReturnDispersionPercentile:.1}},
  inventory:{historyStart:HISTORY_START,auditFiles:auditFiles.length,validAuditDates:dates.length,hashDecodePass:fileStates.filter(x=>x.status==='HASH_AND_DECODE_PASS').length,
   hashDecodeFailed:fileStates.filter(x=>x.status!=='HASH_AND_DECODE_PASS').length,
   allSymbolsCompleteDates:fullCompleteDates.length,first:dates[0]??null,last:dates.at(-1)??null,
   firstComplete:fullCompleteDates[0]??null,lastComplete:fullCompleteDates.at(-1)??null},
  prospectiveCoverage:{sessions:postCompleteDates.length,first:postCompleteDates[0]??null,last:postCompleteDates.at(-1)??null,
   perSector:sectorCoverage},
  scoreCoverage:{ready:ready.length,firstReady:ready[0]?.date??null,lastReady:ready.at(-1)?.date??null,
   postLockReady:postScores.length,firstPostLock:postScores[0]?.date??null,lastPostLock:postScores.at(-1)?.date??null,
   postLockMeanScore:scoreMean(postScores),
   postLockMeanE:meanPrivate(postScores.map(x=>x.E)),postLockMeanT:meanPrivate(postScores.map(x=>x.T)),
   postLockMeanD:meanPrivate(postScores.map(x=>x.D)),postLockMeanP:meanPrivate(postScores.map(x=>x.P))},
  periodComparison:[
   period('preceding','2026-09-21','2026-10-01'),
   period('target','2026-10-02','2026-10-09'),
   period('postLockFirstTwoWeeks','2026-10-12','2026-10-23'),
   period('postLockFull','2026-10-12',postCompleteDates.at(-1)??'2026-10-12'),
  ],
  forwardFullHistory:{
   sampleCount:evalAll.sampleCount,firstSampleDate:evalAll.firstSampleDate,lastSampleDate:evalAll.lastSampleDate,
   eventBaseRate:evalAll.eventBaseRates.highChurnEventRate,
   scoreFutureTurnoverCorrelation:evalAll.scoreCorrelation.futureTop3Turnover,
   scoreFutureEntropyCorrelation:evalAll.scoreCorrelation.futureLeaderEntropy,
   delta3FutureTurnoverCorrelation:evalAll.scoreChangeCorrelation.delta3FutureTop3Turnover,
   delta3FutureEntropyCorrelation:evalAll.scoreChangeCorrelation.delta3FutureLeaderEntropy,
  },
  prospectiveForward:{
   ...summarizeForwardSamples(prospective),
   firstSample:prospective[0]?.date??null,lastSample:prospective.at(-1)?.date??null,
   delta3WalkForward:prospectiveWalkForward(allForwardSamples,'delta3'),
   delta5WalkForward:prospectiveWalkForward(allForwardSamples,'delta5'),
  },
  interpretation:{
   rawPricesReturned:false,rawRowsReturned:false,providerCalls:0,networkCalls:0,
   writes:0,publicationAllowed:false,noImputation:true,
   note:'MarketParquet-only split-adjusted EOD series. Pre-lock and post-lock dates are not mixed with IEX prices. Derived summaries only; not direct fund-flow data.',
  },
  diagnostic:[{stage:'COMPLETED',code:'NONE'}],
 };
 }catch(error){
  const message=String(error?.message??'');
  const code=/^[A-Z0-9_:-]{1,100}$/.test(message)?message:
   (/^[A-Z0-9_]{1,40}$/.test(String(error?.code??''))?String(error.code):'UNEXPECTED_ERROR');
  return {version:'ZGMINI-SECTOR-ROTATION-R2-MARKETPARQUET-ONLY-VALIDATION-R1',
   status:'DIAGNOSTIC_BLOCKED',diagnostic:[{stage,code,errorName:String(error?.name??'Error')}],
   rawPricesReturned:false,rawRowsReturned:false,providerCalls:0,networkCalls:0,writes:0,publicationAllowed:false};
 }
}
