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
