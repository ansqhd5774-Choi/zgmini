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

// Each immutable stock file is read once for a chronological batch, while
// keeping only the active 253-session window. ETF observations are tiny and
// cached independently. Failed reads are retained only inside this batch.
import {buildNasdaqCandidateHistory} from '../../lib/nasdaq-fear-greed-history-candidate-r1.mjs';

export function buildStoredNasdaqHistory(base,{sessions,universes,marketSeries,outputDays=250}={}){
 const dates=new Set(paidDates(base,'stock_daily'));
 const stockCache=new Map(),etfCache=new Map();
 const read=(cache,type,date)=>{
  if(!cache.has(date)){
   try{
    if(type==='stock_daily'&&!dates.has(date))throw Error('MP_PAID_STOCK_DATE_MISSING');
    cache.set(date,{rows:readPaidProjection(base,type,date)});
   }catch(error){cache.set(date,{error});}
  }
  const entry=cache.get(date);
  if(entry.error)throw entry.error;
  return entry.rows;
 };
 const result=buildNasdaqCandidateHistory({sessions,outputDays,buildRaw:({date,sessions:window})=>{
  for(const key of stockCache.keys())if(key<window[0])stockCache.delete(key);
  for(const key of etfCache.keys())if(key<window.at(-21))etfCache.delete(key);
  const universe=universes instanceof Map?universes.get(date):null;
  if(!universe)return {status:'UNAVAILABLE',date,reason:'MISSING_DATED_UNIVERSE'};
  let etfs;
  try{
   etfs=readNasdaqCandidateEtfs(window,d=>read(etfCache,'etf_daily',d));
  }catch{return {status:'UNAVAILABLE',date,reason:'PAID_ETF_INPUT_UNAVAILABLE'};}
  return buildNasdaqRawCandidate({sessions:window,universe,marketSeries:{...marketSeries,...etfs},readStocks:d=>read(stockCache,'stock_daily',d)});
 }});
 return result;
}

// Plan only the inputs used by the existing history calculation. No downloads,
// raw file reads, new timers, DB writes, or changes to other market consumers.
export function planStoredNasdaqHistory(base,{sessions,universes,marketSeries,outputDays=250,store={paidDates}}={}){
 const day=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+'T00:00:00Z'))&&new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d;
 if(!Array.isArray(sessions)||sessions.some((d,i)=>!day(d)||(i>0&&d<=sessions[i-1]))||
    !Number.isSafeInteger(outputDays)||outputDays<1||outputDays>250)
  throw Error('NASDAQ_HISTORY_PLAN_INPUT_INVALID');
 const minimumSessions=504+outputDays;
 if(sessions.length<minimumSessions)return {status:'INSUFFICIENT_SESSION_HISTORY',minimumSessions,availableSessions:sessions.length,providerCalls:0};
 const days=sessions.slice(-minimumSessions),rawDays=days.slice(252);
 // The 125-session momentum and 20-session relative returns require an
 // earlier start than the first raw score day, but not the full stock window.
 const required={
  stockDaily:days,
  etfDaily:[...new Set([...days.slice(232,-20),...rawDays])].sort(),
  nasdaqIndex:days.slice(128),
  nasdaqSmallCap:[...new Set([...days.slice(232,-20),...rawDays])].sort(),
  putCall:rawDays,vxn:rawDays,universe:rawDays,
 };
 const stocked=new Set(store.paidDates(base,'stock_daily'));
 const etfs=new Set(store.paidDates(base,'etf_daily'));
 const datedSeries=name=>new Set((Array.isArray(marketSeries?.[name])?marketSeries[name]:[]).filter(p=>day(p?.date)&&Number.isFinite(p.value)&&(name==='putCall'?p.value>=0:p.value>0)).map(p=>p.date));
 const available={stockDaily:stocked,etfDaily:etfs,nasdaqIndex:datedSeries('nasdaqIndex'),
  nasdaqSmallCap:datedSeries('nasdaqSmallCap'),putCall:datedSeries('putCall'),vxn:datedSeries('vxn'),
  universe:new Set(universes instanceof Map?[...universes].filter(([date,u])=>u?.date===date&&Array.isArray(u.members)&&u.members.length>0&&Array.isArray(u.strengthMembers)&&u.strengthMembers.length>0).map(([date])=>date):[])};
 const coverage=Object.fromEntries(Object.entries(required).map(([name,expected])=>{
  const missing=expected.filter(d=>!available[name].has(d));
  return [name,{required:expected.length,present:expected.length-missing.length,missing:missing.length,
   firstMissing:missing[0]??null,lastMissing:missing.at(-1)??null}];
 }));
 return {status:Object.values(coverage).some(x=>x.missing)?'INPUTS_MISSING':'DATES_PRESENT_UNVERIFIED',
  minimumSessions,firstDate:days[0],lastDate:days.at(-1),firstScoreDate:days[504],
  coverage,publicationAllowed:false,providerCalls:0,d1Writes:0,operationalWrites:0};
}
