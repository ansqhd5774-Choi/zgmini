// #2028 multi-market display composition; each input is a domain-approved projection.
import {dayMs} from './chart-time-window-r1.mjs';
import {isMarketSession} from './market-score/breadth-b1-r3-calendar.mjs';
import {validChartRetention} from './chart-time-axis-retention-r1.mjs';
/** @param {Array<{id:string,window:any}>} inputs */
export function composeMarketCalendarWindows(inputs){
 if(!Array.isArray(inputs)||inputs.length<2||inputs.length>4)return null;
 const ids=new Set(), rows=new Map(), retentionBySeries=Object.create(null);
 const axis=inputs[0]?.window?.timeAxis,domain=axis?.domain;
 if(!Array.isArray(domain)||domain.length!==2||!domain.every(Number.isFinite)||domain[0]>=domain[1])return null;
 for(const {id,window} of inputs){
  if(!['usa','nasdaq','dow','russell'].includes(id)||ids.has(id)||!window||!Array.isArray(window.points)||!Array.isArray(window.timeAxis?.domain)||window.timeAxis.domain[0]!==domain[0]||window.timeAxis.domain[1]!==domain[1])return null;
  ids.add(id);
  const seen=new Set();
  for(const p of window.points){
   const at=dayMs(p?.date);
   if(at===null||!isMarketSession(p.date)||at<domain[0]||at>domain[1]||seen.has(at)||(p.score!==null&&(!Number.isFinite(p.score)||p.score<0||p.score>100)))return null;
   seen.add(at);
   rows.set(p.date,{...rows.get(p.date),date:p.date,[id]:p.score});
  }
  const segments=window.retentionSegments??[];
  const accepted=validChartRetention(domain,segments);
  if(accepted.length!==segments.length)return null;
  retentionBySeries[id]=accepted;
 }
 return {timeAxis:axis,rows:[...rows.values()].sort((a,b)=>a.date.localeCompare(b.date)),retentionBySeries};
}

// Independent line segments preserve missing-market slots without bridging an explicit null.
/** @param {Array<Record<string,any>>} rows @param {string} id */
export function marketObservedSegments(rows,id){
 const segments=[];let previous=null;
 for(const row of rows){
  if(!Object.hasOwn(row,id)){previous=null;continue;}
  const score=row[id];
  if(!Number.isFinite(score)||score<0||score>100){previous=null;continue;}
  const point={date:row.date,score};
  if(previous)segments.push({from:previous,to:point});
  previous=point;
 }
 return segments;
}
