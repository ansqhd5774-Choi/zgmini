import {cnnUsMultiDayTooltipDate} from './cnn-tooltip-calendar-date-r1.mjs';
import {isMarketSession} from './market-score/breadth-b1-r3-calendar.mjs';
/** @param {unknown} score */
function validScore(score){return typeof score==='number'&&Number.isFinite(score)&&score>=0&&score<=100?score:null;}
/** @param {Array<{date:string,score:number|null}>} history */
export function marketInspectionDateIndex(history){
 const result=new Map();
 for(const row of history){
  const day=cnnUsMultiDayTooltipDate(row.date);
  if(day!=='—')result.set(day,validScore(row.score));
 }
 return result;
}
/** @param {string} day */
function previousClosedDaySession(day){
 if(day==='—'||isMarketSession(day))return null;
 let time=Date.parse(day+'T00:00:00Z');
 if(!Number.isFinite(time))return null;
 // Only the immediately preceding scheduled session is eligible. Never skip
 // a missing trading day or use a later session.
 for(let i=0;i<7;i++){
  time-=86400000;
  const candidate=new Date(time).toISOString().slice(0,10);
  if(isMarketSession(candidate))return candidate;
 }
 return null;
}
/**
 * Exact US calendar day first; ETF markets on closures may reference the
 * immediately preceding scheduled trading day's stored score. This is a
 * selector-only reference, not a new observation. The inspected single series retains its actual
 * tooltip value, including intraday; a plotted comparison row takes precedence.
 * @param {Record<string,Map<string,number|null>>} indexes
 * @param {{date:string,score?:number|null}} point
 * @param {string|null} [singleMarket]
 * @param {Record<string,unknown>} [comparisonRow]
 * @returns {{usa:number|null,nasdaq:number|null,dow:number|null,russell:number|null}}
 */
export function inspectedMarketScores(indexes,point,singleMarket=null,comparisonRow={}){
 const day=cnnUsMultiDayTooltipDate(point.date);
 const prior=previousClosedDaySession(day);
 /** @param {string} id */
 const value=id=>{
  if(day==='—')return null;
  const exact=id===singleMarket&&point.score!==undefined?validScore(point.score):
   Object.hasOwn(comparisonRow,id)?validScore(comparisonRow[id]):indexes[id]?.get(day)??null;
  if(exact!==null||id==='usa'||prior===null)return exact;
  return indexes[id]?.get(prior)??null;
 };
 return {usa:value('usa'),nasdaq:value('nasdaq'),dow:value('dow'),russell:value('russell')};
}
