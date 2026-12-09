// #1883: same-period comparisons from already validated public SEC history only.
// No score, external provider, price, database write or new schedule.
const ids=new Set(['revenue','operatingIncome','parentIncome','consolidatedIncome','basicEps','operatingCashFlow']);
const periods=new Set(['quarterly','annual']);
const balanceIds=new Set(['assets','liabilities','parentEquity','cash','balanceShares']);
const shift=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)?String(Number(d.slice(0,4))-1).padStart(4,'0')+d.slice(4):null;
const valid=p=>p&&Number.isFinite(p.value)&&['REPORTED','DERIVED_DIFFERENCE'].includes(p.method);
import {historyFiscalPeriod} from './company-history-display.mjs';
/** @param {any} series @param {string} mode @param {any} current
 * @param {{schema?:string,fiscalYearEnd?:string,reportedPeriods?:{fiscalYear:number,quarter:number,fyStart:string,quarterStart:string|null,end:string}[]|null}|null} [history]
 */
export function compareIonqHistoryPoint(series,mode,current,history=null){
 const balance=mode==='points'&&balanceIds.has(series?.id)&&series.kind==='balance';
 if(!(balance||ids.has(series?.id)&&periods.has(mode))||!current||!Array.isArray(series[mode]))return null;
 const actual=history?.schema==='ZGMINI_COMPANY_PUBLIC_HISTORY_V1';
 let matches;
 if(actual){
  const q=historyFiscalPeriod(history,current.end);
  const aligned=(p,f)=>f&&(balance?p.start===null:mode==='annual'?f.quarter===4&&p.start===f.fyStart:p.start===f.quarterStart);
  if(!aligned(current,q))return null;
  matches=series[mode].filter(p=>{const f=historyFiscalPeriod(history,p.end);return aligned(p,f)&&f.fiscalYear===q.fiscalYear-1&&f.quarter===q.quarter;});
 }else{
  const end=shift(current.end),start=balance?null:shift(current.start);
  if(!end||(balance?current.start!==null||!['03-31','06-30','09-30','12-31'].includes(current.end.slice(5)):!start))return null;
  matches=series[mode].filter(p=>p.end===end&&p.start===start);
 }
 if(matches.length!==1)return null;
 const previous=matches[0];
 if(!valid(current)||!valid(previous)||balance&&(current.method!=='REPORTED'||previous.method!=='REPORTED'))return {previous,current,delta:null,percent:null,status:'MISSING'};
 const raw=current.value-previous.value;
 const delta=series.unit==='USD/shares'?Number(raw.toFixed(8)):raw;
 const a=previous.value,b=current.value;
 let status='ZERO_OR_SIGN_BOUNDARY',percent=null;
 if(a>0&&b>=0){status='PERCENT_COMPARABLE';percent=(b/a-1)*100;}
 else if(a<0&&b>0)status='POSITIVE_TURNAROUND';
 else if(a>=0&&b<0)status='NEGATIVE_TURNAROUND';
 else if(a<0&&b<0)status=delta>0?'NEGATIVE_NARROWED':delta<0?'NEGATIVE_WIDENED':'UNCHANGED_NEGATIVE';
 else if(a===0&&b===0)status='UNCHANGED_ZERO';
 return {previous,current,delta,percent,status};
}
export function summarizeIonqComparisons(history){
 if(!Array.isArray(history?.series))throw Error('IONQ_COMPARISON_INVALID');
 const rows=[];
 for(const s of history.series){
  const modes=ids.has(s.id)?periods:balanceIds.has(s.id)&&s.kind==='balance'?['points']:[];
  for(const mode of modes){
   const pairs=s[mode].map(p=>compareIonqHistoryPoint(s,mode,p,history)).filter(Boolean);
   rows.push({id:s.id,mode,total:pairs.length,valid:pairs.filter(p=>p.delta!==null).length,percent:pairs.filter(p=>p.percent!==null).length,missing:pairs.filter(p=>p.delta===null).length});
  }
 }
 const totals=rows.reduce((a,r)=>({total:a.total+r.total,valid:a.valid+r.valid,percent:a.percent+r.percent,missing:a.missing+r.missing}),{total:0,valid:0,percent:0,missing:0});
 return {status:'CANDIDATE',rows,totals,providerCalls:0,operationalWrites:0,publicationAllowed:false};
}
