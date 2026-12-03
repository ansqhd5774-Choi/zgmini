// Private read-only adapter: existing paid file receipts and projections enforce provenance.
import {readPaidProjection,paidDates} from './marketparquet-paid-store.mjs';
import {buildNasdaqRawCandidate} from '../../lib/nasdaq-fear-greed-raw-candidate-r1.mjs';

// No network collection, publishing, schedules, or provider substitutions.
// The caller supplies the verified calendar, dated universe and benchmark observations.
export function buildStoredNasdaqCandidate(base,input){
 const dates=new Set(paidDates(base,'stock_daily'));
 return buildNasdaqRawCandidate({...input,readStocks:date=>{
  if(!dates.has(date))throw Error('MP_PAID_STOCK_DATE_MISSING');
  return readPaidProjection(base,'stock_daily',date);
 }});
}
