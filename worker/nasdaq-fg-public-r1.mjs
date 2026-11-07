// Stored derived score only. This reader cannot promote private candidate calculations.
import {PUBLIC_DISPLAY_MAX_AGE_MS} from './public-display-freshness.mjs';
import {countCompletedSessionsSince,latestCompletedSession} from '../lib/market-score/breadth-b1-r3-calendar.mjs';

export const NASDAQ_FG_PUBLIC_KEY='fear-greed:nasdaq:etf-r2';
export const DOW_FG_PUBLIC_KEY='fear-greed:dow:etf-r1';
export const RUSSELL_FG_PUBLIC_KEY='fear-greed:russell:etf-r1';
const NASDAQ_CONTRACT=Object.freeze({market:'nasdaq',schema:'ZGMINI_NASDAQ_ETF_FG_PUBLIC_V2',revision:'NASDAQ_ETF_FG_R2'});
const DOW_CONTRACT=Object.freeze({market:'dow',schema:'ZGMINI_DOW_ETF_FG_PUBLIC_V1',revision:'DOW_ETF_FG_R1'});
const RUSSELL_CONTRACT=Object.freeze({market:'russell',schema:'ZGMINI_RUSSELL_ETF_FG_PUBLIC_V1',revision:'RUSSELL_ETF_FG_R1'});

 // Revision-specific keys: the previous A snapshots remain untouched.
export const ETF_GF_PUBLIC_CONTRACTS=Object.freeze(Object.fromEntries(['nasdaq','dow','russell'].map(market=>[market,Object.freeze({
 market,key:'fear-greed:'+market+':etf-gf-r1',schema:'ZGMINI_'+market.toUpperCase()+'_ETF_FG_GF_PUBLIC_V1',
 revision:market.toUpperCase()+'_ETF_FG_GF_R1',completeHistory:true
})])));
export function projectEtfGFStoredScore(row,market,options={}){
 const contract=ETF_GF_PUBLIC_CONTRACTS[market];
 if(!contract||!Object.hasOwn(ETF_GF_PUBLIC_CONTRACTS,market))return {status:'UNAVAILABLE',reason:'STORED_DATA_MISSING'};
 return projectStoredEtfScore(row,contract,options);
}
// Only a complete, fresh, approved GF record replaces the legacy response.
// Never splice histories across revisions; legacy remains available on rollout.
export async function readPreferredEtfScore(store,market,legacyKey,legacyProject,options={}){
 const contract=ETF_GF_PUBLIC_CONTRACTS[market];
 let row=null;
 try{row=await store.readOutput(contract.key);}catch{}
 const gf=projectEtfGFStoredScore(row,market,options);
 if(gf.status==='READY')return gf;
 row=null;
 try{row=await store.readOutput(legacyKey);}catch{}
 return legacyProject(row,options);
}

const day=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+'T00:00:00Z'))&&new Date(v+'T00:00:00Z').toISOString().slice(0,10)===v;
const score=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=100;
export function projectNasdaqStoredScore(row,options={}){
 return projectStoredEtfScore(row,NASDAQ_CONTRACT,options);
}
export function projectDowStoredScore(row,options={}){
 return projectStoredEtfScore(row,DOW_CONTRACT,options);
}
export function projectRussellStoredScore(row,options={}){
 return projectStoredEtfScore(row,RUSSELL_CONTRACT,options);
}
function projectStoredEtfScore(row,contract,{now=Date.now()}={}){
 const b=row?.body;
 if(!b||b.schema!==contract.schema||b.revision!==contract.revision||b.market!==contract.market||b.status!=='READY'||b.publicationAllowed!==true||b.source!=='MARKETPARQUET_PAID'||b.priceMode!=='SPLIT_ADJUSTED_DAILY_CLOSE')
  return {status:'UNAVAILABLE',reason:'STORED_DATA_MISSING'};
 if((contract.completeHistory&&!/^[a-f0-9]{64}$/.test(b.sourceFileSha256??''))||!day(b.observationDate)||!score(b.score)||!Array.isArray(b.history)||b.history.length<1||b.history.length>250||
   ((contract.completeHistory||contract.market!=='nasdaq')&&(b.history.length!==250||b.history.some(p=>!score(p?.score))))||
   b.history.some((p,i)=>!day(p?.date)||(p.score!==null&&!score(p.score))||(i>0&&p.date<=b.history[i-1].date))||
   b.history.at(-1).date!==b.observationDate||b.history.at(-1).score!==b.score)
  return {status:'UNAVAILABLE',reason:'STORED_DATA_INVALID'};
 const stamps=[Number(row.storedAt),Date.parse(b.sourceStoredAt),Date.parse(b.updatedAt)];
 if(stamps.some(t=>!Number.isSafeInteger(t)||t<=0||t>now||now-t>=PUBLIC_DISPLAY_MAX_AGE_MS)||
    b.observationDate>latestCompletedSession(new Date(now))||countCompletedSessionsSince(b.observationDate,new Date(now))>2)
  return {status:'UNAVAILABLE',reason:'STORED_DATA_STALE'};
 // No raw input prices, membership, credentials or unreviewed metadata leave the store.
 return {status:'READY',market:contract.market,revision:b.revision,source:b.source,observationDate:b.observationDate,
  score:b.score,updatedAt:b.updatedAt,history:b.history.map(p=>({date:p.date,score:p.score}))};
}
