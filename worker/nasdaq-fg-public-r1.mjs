// Stored derived score only. This reader cannot promote private candidate calculations.
import {PUBLIC_DISPLAY_MAX_AGE_MS} from './public-display-freshness.mjs';
import {countCompletedSessionsSince,latestCompletedSession} from '../lib/market-score/breadth-b1-r3-calendar.mjs';

export const NASDAQ_FG_PUBLIC_KEY='fear-greed:nasdaq:etf-r2';
const day=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+'T00:00:00Z'))&&new Date(v+'T00:00:00Z').toISOString().slice(0,10)===v;
const score=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=100;
export function projectNasdaqStoredScore(row,{now=Date.now()}={}){
 const b=row?.body;
 if(!b||b.schema!=='ZGMINI_NASDAQ_ETF_FG_PUBLIC_V2'||b.revision!=='NASDAQ_ETF_FG_R2'||b.market!=='nasdaq'||b.status!=='READY'||b.publicationAllowed!==true||b.source!=='MARKETPARQUET_PAID'||b.priceMode!=='SPLIT_ADJUSTED_DAILY_CLOSE')
  return {status:'UNAVAILABLE',reason:'STORED_DATA_MISSING'};
 if(!day(b.observationDate)||!score(b.score)||!Array.isArray(b.history)||b.history.length<1||b.history.length>250||
   b.history.some((p,i)=>!day(p?.date)||(p.score!==null&&!score(p.score))||(i>0&&p.date<=b.history[i-1].date))||
   b.history.at(-1).date!==b.observationDate||b.history.at(-1).score!==b.score)
  return {status:'UNAVAILABLE',reason:'STORED_DATA_INVALID'};
 const stamps=[Number(row.storedAt),Date.parse(b.sourceStoredAt),Date.parse(b.updatedAt)];
 if(stamps.some(t=>!Number.isSafeInteger(t)||t<=0||t>now||now-t>=PUBLIC_DISPLAY_MAX_AGE_MS)||
    b.observationDate>latestCompletedSession(new Date(now))||countCompletedSessionsSince(b.observationDate,new Date(now))>2)
  return {status:'UNAVAILABLE',reason:'STORED_DATA_STALE'};
 // No raw input prices, membership, credentials or unreviewed metadata leave the store.
 return {status:'READY',market:'nasdaq',revision:b.revision,source:b.source,observationDate:b.observationDate,
  score:b.score,updatedAt:b.updatedAt,history:b.history.map(p=>({date:p.date,score:p.score}))};
}
