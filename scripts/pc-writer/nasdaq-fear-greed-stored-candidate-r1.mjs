// Private read-only adapter: existing paid file receipts and projections enforce provenance.
import {readPaidProjection,paidDates} from './marketparquet-paid-store.mjs';
import {buildNasdaqRawCandidate} from '../../lib/nasdaq-fear-greed-raw-candidate-r1.mjs';

// Research candidate only: QQQ versus IEF (7-10 year Treasury ETF).
// The comparison uses the stored split-adjusted close, not total return.
export const NASDAQ_CANDIDATE_ETFS=Object.freeze({qqq:'QQQ',treasury:'IEF'});

export function readNasdaqCandidateEtfs(sessions,readEtfs){
 if(!Array.isArray(sessions)||sessions.length<21||typeof readEtfs!=='function')
  throw Error('NASDAQ_ETF_SESSION_INPUT_MISSING');
 const dates=[sessions.at(-21),sessions.at(-1)];
 const result={qqq:[],treasury:[]};
 for(const date of dates){
  const rows=readEtfs(date);
  for(const [field,symbol] of Object.entries(NASDAQ_CANDIDATE_ETFS)){
   const matches=rows.filter(row=>row.symbol===symbol&&row.date===date);
   if(matches.length!==1||!Number.isFinite(matches[0].close)||matches[0].close<=0)
    throw Error('NASDAQ_ETF_OBSERVATION_MISSING');
   result[field].push({date,value:matches[0].close});
  }
 }
 return result;
}

// No network collection, publishing, schedules, or provider substitutions.
// The caller supplies the verified calendar, dated universe and index/option observations.
export function buildStoredNasdaqCandidate(base,input){
 const dates=new Set(paidDates(base,'stock_daily'));
 let etfs;
 try{
  etfs=readNasdaqCandidateEtfs(input?.sessions,date=>readPaidProjection(base,'etf_daily',date));
 }catch{
  return {status:'UNAVAILABLE',date:input?.sessions?.at?.(-1)??null,values:null,reason:'PAID_ETF_INPUT_UNAVAILABLE'};
 }
 return buildNasdaqRawCandidate({...input,marketSeries:{...input.marketSeries,...etfs},readStocks:date=>{
  if(!dates.has(date))throw Error('MP_PAID_STOCK_DATE_MISSING');
  return readPaidProjection(base,'stock_daily',date);
 }});
}
