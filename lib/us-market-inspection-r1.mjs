import {cnnUsMultiDayTooltipDate} from './cnn-tooltip-calendar-date-r1.mjs';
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
/**
 * Exact US calendar day only. The inspected single series retains its actual
 * tooltip value, including intraday; a plotted comparison row takes precedence.
 * @param {Record<string,Map<string,number|null>>} indexes
 * @param {{date:string,score?:number|null}} point
 * @param {string|null} [singleMarket]
 * @param {Record<string,unknown>} [comparisonRow]
 * @returns {{usa:number|null,nasdaq:number|null,dow:number|null,russell:number|null}}
 */
export function inspectedMarketScores(indexes,point,singleMarket=null,comparisonRow={}){
 const day=cnnUsMultiDayTooltipDate(point.date);
 const value=id=>day==='—'?null:id===singleMarket&&point.score!==undefined?validScore(point.score):
  Object.hasOwn(comparisonRow,id)?validScore(comparisonRow[id]):indexes[id]?.get(day)??null;
 return {usa:value('usa'),nasdaq:value('nasdaq'),dow:value('dow'),russell:value('russell')};
}
