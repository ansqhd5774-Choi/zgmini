// #2914: display-only RATE_R3 calendar projection. No stored observations are created.
// Official calendars: https://www.newyorkfed.org/aboutthefed/holiday_schedule.html
// https://www.federalreserve.gov/aboutthefed/k8.htm
// https://www.federalreserve.gov/newsevents/2026-December.htm
import {verifiedEconomicRateScore,verifiedEconomicRateChart} from './economic-rate-stored-display-r4.mjs';
import {dayMs} from './chart-time-window-r1.mjs';
import {calendarScoreDisplayWindow} from './calendar-score-display-window-r1.mjs';
import {verifiedRateSourceDates} from './economic-rate-publication-calendar-r1.mjs';
export {rateReleaseBusinessDay,rateDueSourceDates,rateExpectedObservation,verifiedRateSourceDates} from './economic-rate-publication-calendar-r1.mjs';
const DAY=86400000,date=t=>new Date(t).toISOString().slice(0,10);
/** @param {any} domain @param {string|null|undefined} asOf @param {string|null|undefined} [displayDay] @param {boolean} [failed] */
export function economicRateCalendarDisplayWindow(domain,asOf,displayDay=asOf,failed=false,now=Date.now()){
 if(failed||dayMs(asOf)===null||dayMs(displayDay)===null||displayDay<asOf||domain?.freshness!=='CURRENT')return null;
 const score=verifiedEconomicRateScore(domain,asOf);
 const verifiedSources=verifiedRateSourceDates(domain,displayDay,now);
 if(score===null||!verifiedSources)return null;
 const points=verifiedEconomicRateChart(domain,asOf,score),last=points.at(-1);
 if(!last||Math.abs(last.score-score)>1e-6||last.date>=displayDay||last.date!==Object.values(verifiedSources).sort().at(-1))return null;
 const view=calendarScoreDisplayWindow({key:'RATE_R3:DISPLAY_ONLY',rows:points,displayDay,period:'1Y',state:'NO_NEW_RELEASE'});
 if(!view)return null;
 const tail=view.retentionSegments.find(s=>s.kind==='VERIFIED_HOLD'&&s.from.date===last.date&&s.to.date===displayDay);
 if(!tail)return null;
 const displayPoints=[...view.points];
 for(let t=dayMs(last.date)+DAY;t<=dayMs(displayDay);t+=DAY)displayPoints.push({date:date(t),score:last.score});
 return {...view,displayPoints,displayRetentionSegments:view.retentionSegments.filter(s=>s!==tail)};
}
