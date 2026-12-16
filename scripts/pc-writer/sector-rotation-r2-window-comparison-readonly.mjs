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
export async function compareRotationActivityWindows(basePath,{activityOnly=false,historyStart=HISTORY_START}={}){
 let stage='VALIDATE_INPUT', diagnosticDate=null, operation=null;
 try{
 if(typeof basePath!=='string'||!basePath)fail('R2362_MARKETPARQUET_BASE_PATH_INVALID');
 if(!validDate(historyStart))fail('R2362_HISTORY_START_INVALID');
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
  if(!validDate(date)||date<historyStart)continue;
  diagnosticDate=date;operation='READ_AUDIT';
  const audit=JSON.parse(fs.readFileSync(path.join(auditDir,name),'utf8'));
  if(!isValidMarketParquetAuditMetadata(date,audit)||audit.complete!==true)continue;
  allDates.push(date);
  const rawPath=safeJoin(rawDir,'etf_daily_'+date+'.parquet');
  if(!fs.existsSync(rawPath)){fileStates.push({date,status:'RAW_FILE_MISSING'});continue;}
  operation='STAT_RAW';
  const stat=fs.statSync(rawPath);
  if(!stat.isFile()||stat.size>20*1024*1024)fail('R2362_MARKETPARQUET_FILE_SIZE_INVALID');
  operation='READ_RAW';
  const bytes=fs.readFileSync(rawPath);
  if(sha256(bytes)!==audit.sha256){fileStates.push({date,status:'HASH_MISMATCH'});continue;}
  if(bytes.length<12||bytes.subarray(0,4).toString('ascii')!=='PAR1'||bytes.subarray(-4).toString('ascii')!=='PAR1'){
   fileStates.push({date,status:'PARQUET_MAGIC_INVALID'});continue;
  }
  const file=bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength);
  operation='DECODE_PARQUET';
  const rows=await decoder.parquetReadObjects({file,columns:['date','symbol','asset_type','close']});
  operation='NORMALIZE_ROWS';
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
 diagnosticDate=null;operation=null;
 stage='IMPORT_FROZEN_R2_HELPERS';
 const helpers=await import('./sector-rotation-r2-frozen-validation-readonly.mjs');
 const {buildRelativeRanks,buildR2,evaluateForwardDiagnostics}=helpers;
 if(typeof buildRelativeRanks!=='function'||typeof buildR2!=='function'||typeof evaluateForwardDiagnostics!=='function')fail('R2362_FROZEN_R2_HELPER_EXPORT_INVALID');
 stage='CALCULATE_RELATIVE_SECTOR_RANKS';
 const dates=[...new Set(allDates)].sort();
 const rankRows=buildRelativeRanks(maps,dates,1);
 stage='COMPARE_ACTIVITY_WINDOWS';
 const weights=[[.4,.3,.2,.1],[.5,.25,.15,.1],[.6,.2,.15,.05],[.45,.35,.15,.05]];
 const windows=activityOnly?[7]:[5,7,10,15,20];
 const candidates=[];
 for(const roll of windows){
  const rows=buildR2(rankRows,{roll}).filter(x=>x.status==='READY');
  for(const normalization of (activityOnly?['attainable']:['fixed11','attainable'])){
  const counts=Array.from({length:Math.min(roll,11)},(_,i)=>Math.floor(roll/Math.min(roll,11))+(i<roll%Math.min(roll,11)?1:0));
  const maxEntropy=-counts.reduce((sum,n)=>sum+(n/roll)*Math.log(n/roll),0);
  for(const [index,w] of weights.entries()){
   if(activityOnly&&index!==2)continue;
   const scored=rows.map(x=>({...x,score:w[0]*(normalization==='attainable'?Math.min(100,x.E*Math.log(11)/maxEntropy):x.E)+w[1]*x.T+w[2]*x.D+w[3]*x.P}));
   const period=(from,to)=>{const a=scored.filter(x=>x.date>=from&&x.date<=to);return {n:a.length,mean:meanPrivate(a.map(x=>x.score))};};
   const before=period('2026-09-21','2026-10-01'),target=period('2026-10-02','2026-10-09'),after=period('2026-10-12','2026-10-23');
   candidates.push({roll,normalization,weightIndex:index,weights:w,before,target,after,full:period(historyStart,'9999-12-31'),daily:scored.map(x=>({date:x.date,score:x.score,E:x.E,T:x.T,D:x.D,P:x.P}))});
  }
 }
 }
 return {status:'COMPLETE',candidates,diagnostic:[{stage:'COMPLETED',code:'NONE'}],operationalWrites:0,publicationAllowed:false};
 }catch(error){return {status:'DIAGNOSTIC_BLOCKED',diagnostic:[{stage,code:/^R2362_[A-Z0-9_]+$/.test(String(error?.message))?String(error.message):'UNEXPECTED_ERROR',errorName:String(error?.name??'Error'),date:diagnosticDate,operation,systemCode:/^[A-Z][A-Z0-9_]{1,40}$/.test(String(error?.code))?String(error.code):null}],operationalWrites:0,publicationAllowed:false};}
}
