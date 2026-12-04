// Research-only historical coverage planning. No provider calls, writes or recomputation.
import {isMarketSession} from '../../lib/market-score/breadth-b1-r3-calendar.mjs';
import {marketEtfSymbols} from '../../lib/etf-market-fear-greed-r2.mjs';
const day=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s+'T00:00:00Z'))&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s;
const step=(d,n)=>new Date(Date.parse(d+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
// Local extension only for 2014–2026 research. Do not change production calendar.
export function historicalSession(d){
 if(!day(d)||d<'2014-01-01'||d>'2026-12-31')throw Error('R4_CALENDAR_RANGE');
 if(['2018-12-05','2025-01-09'].includes(d))return false;
 const t=new Date(d+'T00:00:00Z'),y=t.getUTCFullYear(),wd=t.getUTCDay();
 if(wd===0||wd===6)return false;
 // Juneteenth first exchange holiday in 2022; when New Year falls on Saturday there is no Friday closure.
 if(d==='2021-12-31')return true;
 if(y<2022&&['06-18','06-19','06-20'].includes(d.slice(5))&&((d.slice(5)==='06-18'&&new Date(y+'-06-19T00:00:00Z').getUTCDay()===6)||(d.slice(5)==='06-20'&&new Date(y+'-06-19T00:00:00Z').getUTCDay()===0)||d.slice(5)==='06-19'))return true;
 return isMarketSession(d);
}
function calendar(start,end){const a=[];for(let d=start;d<=end;d=step(d,1))if(historicalSession(d))a.push(d);return a;}
function chunks(dates){const groups=[];for(let i=0;i<dates.length;i+=753){const a=dates.slice(i,i+753);groups.push({start:a[0],end:a.at(-1),count:a.length,dates:a});}return groups;}
export function planGfHistory(retained,{throughDate='2026-12-02',target=3000}={}){
 if(!Array.isArray(retained)||retained.some((d,i)=>!day(d)||(i>0&&d<=retained[i-1]))||target!==3000||throughDate!=='2026-12-02')throw Error('R4_PLAN_INPUT');
 if(!historicalSession('2021-06-18')||!historicalSession('2021-12-31')||historicalSession('2022-06-20')||historicalSession('2018-12-05')||historicalSession('2025-01-09'))throw Error('R4_CALENDAR_FIXTURES');
 const all=calendar('2014-01-01',throughDate).slice(-target),start={nasdaq:'2020-10-13',dow:'2017-08-08',russell:all[0]},have=new Set(retained),union=new Set(),markets=[];
 for(const market of ['nasdaq','dow','russell']){
  const dates=all.filter(d=>d>=start[market]),missing=dates.filter(d=>!have.has(d));for(const d of missing)union.add(d);
  const evaluation=dates.slice(503);
  markets.push({market,symbols:[...new Set([...marketEtfSymbols(market),'HYG','SHY','IEI'])],firstInput:dates[0],lastInput:dates.at(-1),required:dates.length,present:dates.length-missing.length,missing:missing.length,maximumEvaluation:evaluation.length,earliestEvaluation:evaluation[0],unseenEarlierEvaluation:evaluation.filter(d=>d<'2025-12-04').length,firstMissing:missing[0]??null,lastMissing:missing.at(-1)??null});
 }
 const needed=[...union].sort();return {status:'CANDIDATE',scope:'RETAINED_5705_DATE_INDEX_NOT_CURRENT_SYMBOL_COVERAGE',throughDate,target,storedIndexCount:retained.length,storedFirst:retained[0],storedLast:retained.at(-1),calendarFixtureCount:5,markets,uniqueMissingDates:needed.length,minimum40FileBatches:Math.ceil(needed.length/40),targetChunks:chunks(needed),providerCalls:0,d1Writes:0,publicationAllowed:false};
}
