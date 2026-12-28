// #2028 B1-R5 verified READY adapter. No extra data source, provider fetch or score calculation.
import {verifiedEconomicBreadthScore,verifiedEconomicBreadthChart,economicBreadthSourceDate} from './economic-breadth-stored-display-r4.mjs';
import {isMarketSession,latestCompletedSession} from './market-score/breadth-b1-r3-calendar.mjs';
import {B1_R5_METHOD} from './market-score/breadth-b1-r5-contract.mjs';
import {dayMs} from './chart-time-window-r1.mjs';
import {calendarScoreDisplayWindow} from './calendar-score-display-window-r1.mjs';
const DAY=86400000,date=t=>new Date(t).toISOString().slice(0,10);
/** @param {any} domain @param {string|null|undefined} asOf @param {string|null|undefined} [displayDay] @param {string} [period] @param {boolean} [failed] */
export function breadthCalendarDisplayWindow(domain,asOf,displayDay=asOf,period='1Y',failed=false){
 if(dayMs(displayDay)===null||dayMs(asOf)===null||displayDay<asOf)return null;
 const score=verifiedEconomicBreadthScore(domain,asOf);
 if(score===null)return null;
 const observation=economicBreadthSourceDate(domain,asOf),points=verifiedEconomicBreadthChart(domain,asOf,score);
 if(!observation||points.at(-1)?.date!==observation)return null;
 // Use the latest possible settled NY session on this KST display day.
 // This conservative bound never certifies a missing completed session.
 // Before settlement on a new KST day a stale snapshot may be UNKNOWN.
 const latest=latestCompletedSession(new Date(dayMs(displayDay)+15*3600000-1));
 const state=failed?'SOURCE_FAILED':domain.freshness==='CURRENT'&&observation===latest?'MARKET_CLOSED':'UNKNOWN';
 const rows=[];
 for(let i=0;i<points.length;i++){
  const p=points[i],at=dayMs(p.date),next=points[i+1];
  let cursor=at+DAY;
  while(!isMarketSession(date(cursor)))cursor+=DAY;
  const holdUntil=date(cursor-DAY);
  rows.push(p.score===null?p:{...p,holdUntil});
  // Missing expected session is a display-only null break, not a numeric observation.
  if(next&&cursor<dayMs(next.date))rows.push({date:date(cursor),score:null});
 }
 const view=calendarScoreDisplayWindow({key:B1_R5_METHOD,rows,displayDay,period,state});
 if(!view)return null;
 // Render-only calendar points: never enter observed rows, storage or period calculations.
 const tail=view.retentionSegments.find(s=>s.kind==='VERIFIED_HOLD'&&s.from.date===observation&&s.to.date===displayDay);
 const displayPoints=[...view.points];
 if(tail)for(let t=dayMs(tail.from.date)+DAY;t<=dayMs(tail.to.date);t+=DAY)displayPoints.push({date:date(t),score:tail.from.score});
 return {...view,displayPoints,displayRetentionSegments:view.retentionSegments.filter(s=>s!==tail)};
}
