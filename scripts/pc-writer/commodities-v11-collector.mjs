// Private input adapter only. Never send returned price rows to public API/D1.
import {paidDates,readPaidEtfSeries} from './marketparquet-paid-store.mjs';

export const COMMODITIES_HISTORY_START='2022-01-01';
const SYMBOLS=Object.freeze(['GLD','SLV','SPY']);
const validDay=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d;

// SPY dates are a stored-session reference, not proof of full exchange coverage.
// No provider calls, writes, scheduler changes or synthetic observations.
export async function readCommoditiesPreciousInputs(base,{
 start=COMMODITIES_HISTORY_START,end=null,
 listDates=paidDates,readSeries=readPaidEtfSeries
}={}){
 if(!validDay(start)||(end!==null&&(!validDay(end)||end<start)))throw Error('COMMODITIES_DATE_RANGE');
 const dates=listDates(base,'etf_daily').filter(d=>d>=start&&(end===null||d<=end));
 if(dates.some((d,i)=>!validDay(d)||(i>0&&d<=dates[i-1])))throw Error('COMMODITIES_STORE_DATES_INVALID');
 const result=dates.length?await readSeries(base,{symbols:[...SYMBOLS],dates}):{series:{GLD:[],SLV:[],SPY:[]},proofs:[],source:'MARKETPARQUET_PAID',priceMode:'SPLIT_ADJUSTED_DAILY_CLOSE'};
 if(result.source!=='MARKETPARQUET_PAID'||result.priceMode!=='SPLIT_ADJUSTED_DAILY_CLOSE'||result.proofs?.length!==dates.length||result.proofs.some((p,i)=>p.date!==dates[i]||! /^[a-f0-9]{64}$/.test(p.sha256)))throw Error('COMMODITIES_PAID_PROOF_INVALID');
 const allowed=new Set(dates);
 const rowsFor=s=>{
  const rows=result.series?.[s];
  if(!Array.isArray(rows)||rows.some((r,i)=>!allowed.has(r.date)||!Number.isFinite(r.close)||r.close<=0||(i>0&&r.date<=rows[i-1].date)))throw Error('COMMODITIES_PAID_ROWS_INVALID');
  return rows.map(({date,close})=>({date,value:close}));
 };
 const reference=rowsFor('SPY').map(r=>r.date);
 const referenceSet=new Set(reference);
 const series={P1:rowsFor('GLD'),P2:rowsFor('SLV')};
 const coverage=Object.fromEntries(Object.entries(series).map(([id,rows])=>{
  const observed=new Set(rows.map(r=>r.date));
  const missing=reference.filter(d=>!observed.has(d)).length;
  return [id,{validCount:rows.length,firstDate:rows[0]?.date??null,lastDate:rows.at(-1)?.date??null,missingStoredSpySessions:missing,missingRate:reference.length?missing/reference.length:null,outsideStoredSpySessions:rows.filter(r=>!referenceSet.has(r.date)).length,window756Ready:rows.length>=756}];
 }));
 return {source:result.source,priceMode:result.priceMode,series,coverage,storedFileCount:dates.length,referenceSessionCount:reference.length,referenceCoverage:'STORED_SPY_ONLY',rawPublished:false};
}


const FRED_ENDPOINT='https://api.stlouisfed.org/fred/series/observations';
export const COMMODITIES_FRED_IDS=Object.freeze(['DCOILWTICO','DCOILBRENTEU','DHHNGSP','PCOALAUUSDM','PCOPPUSDM','PALUMUSDM','PIORECRUSDM','PZINCUSDM','PNICKUSDM','PTINUSDM','PLEADUSDM','PWHEAMTUSDM','PMAIZMTUSDM','PSOYBUSDM','PRICENPQUSDM','PBEEFUSDM','PPORKUSDM','PPOULTUSDM','PSUGAISAUSDM','PCOFFOTMUSDM','WPU081','PCOTTINDUSDM','PRUBBUSDM']);
const dailyIds=new Set(COMMODITIES_FRED_IDS.slice(0,3));
const dayMs=86400000;
const dayShift=(date,n)=>new Date(Date.parse(date+'T00:00:00Z')+n*dayMs).toISOString().slice(0,10);
function validRows(rows,end){
 if(!Array.isArray(rows))throw Error('COMMODITIES_FRED_ROWS');
 const map=new Map();
 for(const r of rows){
  if(!validDay(r.date)||r.date<COMMODITIES_HISTORY_START||r.date>end||map.has(r.date)||typeof r.value!=='number'||!Number.isFinite(r.value))throw Error('COMMODITIES_FRED_ROWS');
  map.set(r.date,r.value);
 }
 return map;
}
function freshness(id,rows,asOf){
 const lastDate=rows.at(-1)?.date??null;
 const ageDays=lastDate===null?null:(Date.parse(asOf)-Date.parse(lastDate))/dayMs;
 let businessDays=0;
 if(lastDate&&dailyIds.has(id))for(let d=dayShift(lastDate,1);d<=asOf&&businessDays<=5;d=dayShift(d,1)){const weekday=new Date(d+'T00:00:00Z').getUTCDay();if(weekday!==0&&weekday!==6)businessDays++;}
 return {validCount:rows.length,firstDate:rows[0]?.date??null,lastDate,ageDays,recentWithin90Days:ageDays!==null&&ageDays<=90,stale_flag:ageDays===null||(dailyIds.has(id)?businessDays>5:ageDays>70),windowReady:rows.length>=(dailyIds.has(id)?756:36)};
}
// Private candidate input. The caller supplies the existing quota-aware fetch
// and stored observations; persistence is handled by the separate storage adapter.
export async function collectCommoditiesFred({quotaFetch,fredApiKey,previous={},seriesIds=COMMODITIES_FRED_IDS,asOf=new Date().toISOString().slice(0,10)}={}){
 if(typeof quotaFetch!=='function'||typeof fredApiKey!=='string'||!fredApiKey.trim()||!validDay(asOf)||asOf<COMMODITIES_HISTORY_START)throw Error('COMMODITIES_FRED_CONTEXT');
 if(!Array.isArray(seriesIds)||!seriesIds.length||new Set(seriesIds).size!==seriesIds.length||seriesIds.some(id=>!COMMODITIES_FRED_IDS.includes(id)))throw Error('COMMODITIES_FRED_SELECTION');
 const series={},coverage={};
 for(const id of seriesIds){
  const old=validRows(previous[id]??[],asOf);
  const last=[...old.keys()].sort().at(-1);
  const start=last? [COMMODITIES_HISTORY_START,dayShift(last,-90)].sort().at(-1):COMMODITIES_HISTORY_START;
  let status='COLLECTED',httpStatus=null,observedLatest=null;
  try{
   const url=FRED_ENDPOINT+'?'+new URLSearchParams({series_id:id,api_key:fredApiKey,file_type:'json',observation_start:start,observation_end:asOf,sort_order:'asc',limit:'100000'});
   const response=await quotaFetch(url,{redirect:'error',signal:AbortSignal.timeout(20000)});
   httpStatus=response.status;
   if(!response.ok)throw Error('COMMODITIES_FRED_HTTP');
   const body=await response.json();
   if(!Array.isArray(body.observations)||!Number.isSafeInteger(body.count)||body.count!==body.observations.length)throw Error('COMMODITIES_FRED_RESPONSE');
   const incoming=new Map(),seen=new Set();
   for(const row of body.observations){
    if(!validDay(row.date)||row.date<start||row.date>asOf||seen.has(row.date))throw Error('COMMODITIES_FRED_OBSERVATION');
    seen.add(row.date);
    if(row.value==='.'||row.value===null)continue;
    if(typeof row.value!=='string'||!row.value.trim()||!Number.isFinite(Number(row.value)))throw Error('COMMODITIES_FRED_VALUE');
    incoming.set(row.date,Number(row.value));
   }
   observedLatest=[...incoming.keys()].sort().at(-1)??null;
   if(!observedLatest||(Date.parse(asOf)-Date.parse(observedLatest))/dayMs>90)status='STALE_SOURCE_PRESERVE';
   else for(const [date,value] of incoming)old.set(date,value);
  }catch{status='FAILED_PRESERVE_EXISTING';}
  const rows=[...old].sort(([a],[b])=>a.localeCompare(b)).map(([date,value])=>({date,value}));
  series[id]=rows;
  coverage[id]={...freshness(id,rows,asOf),status,httpStatus,requestedStart:start,observedLatest};
  if(status!=='COLLECTED')coverage[id].stale_flag=true;
 }
 return {source:'FRED',asOf,series,coverage,verifiedFreshCount:Object.values(coverage).filter(c=>c.status==='COLLECTED'&&c.recentWithin90Days).length};
}
