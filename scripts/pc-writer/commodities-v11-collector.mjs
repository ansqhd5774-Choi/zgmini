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
