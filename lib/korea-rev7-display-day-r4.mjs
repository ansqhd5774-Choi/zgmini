// W06 Korea Rev7 display-only calendar guard.
// The stored Rev7 trading-day contract uses compact UTC YYYYMMDD keys.
// Never normalize an impossible date into a different displayed trading day.
export function koreaRev7DisplayDayMs(value){
 if(typeof value!=='string'||!/^\d{8}$/.test(value))return NaN;
 const iso=value.slice(0,4)+'-'+value.slice(4,6)+'-'+value.slice(6,8);
 const ms=Date.parse(iso+'T00:00:00.000Z');
 return Number.isFinite(ms)&&new Date(ms).toISOString().slice(0,10)===iso?ms:NaN;
}

/**
 * @template {{date:string}} T
 * @param {Array<T> | null | undefined} points
 * @param {string | null | undefined} observationDate
 * @param {number} periodDays
 * @returns {Array<T & {time:number}>}
 */
export function koreaRev7VisibleHistoryDays(points,observationDate,periodDays){
 const anchor=koreaRev7DisplayDayMs(observationDate);
 if(!Number.isFinite(anchor))return [];
 const days=Math.max(1,Math.trunc(periodDays)||1);
 return (Array.isArray(points)?points:[]).flatMap(point=>{
  const ms=koreaRev7DisplayDayMs(point?.date);
  return Number.isFinite(ms)&&ms<=anchor&&ms>=anchor-days*86400000
   ?[{...point,time:ms}]:[];
 }).sort((a,b)=>a.time-b.time);
}

import {calendarScoreDisplayWindow} from './calendar-score-display-window-r1.mjs';

// Display-only projection to the current KST day. Rev7's reconstructed
// trading-day history remains unchanged; until a Korean session is explicitly
// confirmed, the last actual score is a separate dashed UNKNOWN retention tail.
export function koreaRev7CalendarDisplayWindow(composite,displayDay,period){
 const observationTime=koreaRev7DisplayDayMs(composite?.observationDate);
 if(!Number.isFinite(observationTime)||typeof displayDay!=='string'
  ||!/^\\d{4}-\\d{2}-\\d{2}$/.test(displayDay)
  ||!Number.isFinite(Date.parse(displayDay+'T00:00:00.000Z'))
  ||new Date(Date.parse(displayDay+'T00:00:00.000Z')).toISOString().slice(0,10)!==displayDay
  ||displayDay<new Date(observationTime).toISOString().slice(0,10)
  ||!['1W','1M','3M','6M','1Y'].includes(period)
  ||!['READY','STALE'].includes(composite?.status)
  ||composite?.historyMode!=='RECONSTRUCTED_CURRENT_VINTAGE'
  ||!Number.isFinite(composite?.displayScore)||composite.displayScore<0||composite.displayScore>100
  ||typeof composite?.methodologyVersion!=='string'||!composite.methodologyVersion)return null;
 const asOf=new Date(observationTime).toISOString().slice(0,10);
 const rows=(Array.isArray(composite.history)?composite.history:[]).flatMap(point=>{
  const at=koreaRev7DisplayDayMs(point?.date);
  if(!Number.isFinite(at)||at>observationTime)return [];
  return [{date:new Date(at).toISOString().slice(0,10),score:koreaRev7ChartScore(point)}];
 }).sort((a,b)=>a.date.localeCompare(b.date));
 const last=rows.at(-1);
 if(!last||last.date!==asOf||last.score!==composite.displayScore)return null;
 const key='KR_REV7:'+composite.methodologyVersion+':'+composite.historyMode;
 return calendarScoreDisplayWindow({key,rows,displayDay,period,state:'UNKNOWN'});
}

// W06 #37: chart values must agree with the Rev7 public display contract.
// An explicitly null/invalid displayScore is a missing public point, even if
// the underlying raw score remains numeric. Legacy rows with no displayScore
// may still use their valid score without rewriting stored history.
export function koreaRev7ChartScore(point){
 const score=point?.displayScore!==undefined?point.displayScore:point?.score;
 return typeof score==='number'&&Number.isFinite(score)&&score>=0&&score<=100?score:null;
}
