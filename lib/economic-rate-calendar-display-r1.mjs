// #2914: display-only RATE_R3 calendar projection. No stored observations are created.
// Official calendars: https://www.newyorkfed.org/aboutthefed/holiday_schedule.html
// https://www.federalreserve.gov/aboutthefed/k8.htm
// https://www.federalreserve.gov/newsevents/2026-December.htm
import {verifiedEconomicRateScore,verifiedEconomicRateChart} from './economic-rate-stored-display-r4.mjs';
import {dayMs} from './chart-time-window-r1.mjs';
import {calendarScoreDisplayWindow} from './calendar-score-display-window-r1.mjs';
const DAY=86400000,date=t=>new Date(t).toISOString().slice(0,10);
const bankHolidays=new Set(['2026-01-01','2026-01-19','2026-02-16','2026-05-25','2026-06-19','2026-09-07','2026-10-12','2026-11-11','2026-11-26','2026-12-25','2027-01-01','2027-01-18','2027-02-15','2027-05-31','2027-07-05','2027-09-06','2027-10-11','2027-11-11','2027-11-25']);
const boardExtra=new Set(['2026-07-03','2026-12-24','2027-06-18','2027-12-24','2027-12-31']);
export function rateReleaseBusinessDay(d,board=false){
 if(dayMs(d)===null||!['2026','2027'].includes(d.slice(0,4)))return null;
 const weekday=new Date(dayMs(d)).getUTCDay();
 return weekday!==0&&weekday!==6&&!bankHolidays.has(d)&&!(board&&boardExtra.has(d));
}
// Conservative KST evaluation-day bound: EFFR prior banking day is due by
// the end of the KST day; H.15 16:15 ET is after that boundary.
// Do not extend beyond the published evaluation day or an unverified year.
export function rateExpectedObservation(displayDay){
 if(rateReleaseBusinessDay(displayDay)===null)return null;
 let t=dayMs(displayDay)-DAY;
 for(let i=0;i<8;i++,t-=DAY){
  const d=date(t),open=rateReleaseBusinessDay(d);
  if(open===null)return null;
  if(open)return d;
 }
 return null;
}
/** @param {any} domain @param {string|null|undefined} asOf @param {string|null|undefined} [displayDay] @param {boolean} [failed] */
// A rate observation is only eligible when every scored source has a verified
// effective observation date. Publication-day exceptions are stricter than
// the R3 numerical freshness rule (which deliberately tolerates 2 weekdays).
const sourceKeys=['policy','nominal','real','curveTen','curveThree','curve'];
export function verifiedRateSourceDates(domain,displayDay){
 const sources=domain?.sourceObservationDates;
 if(!sources||typeof sources!=='object'||Array.isArray(sources))return null;
 const expected=rateExpectedObservation(displayDay);
 if(!expected)return null;
 const dates={};
 for(const key of sourceKeys){
  const observed=sources[key];
  if(dayMs(observed)===null||observed>displayDay||rateReleaseBusinessDay(observed)===null)return null;
  if(!rateReleaseBusinessDay(observed))return null;
  dates[key]=observed;
 }
 // An EFFR source must have reached the most recent confirmed bank session.
 if(dates.policy!==expected)return null;
 // Board H.15 can miss the banking day when Board offices are closed.
 // Its latest actually available release is the most recent Board day
 // strictly before the evaluation day, under the KST end-of-day policy.
 let cursor=dayMs(displayDay)-DAY,boardDay=null;
 for(let i=0;i<8;i++,cursor-=DAY){
  const d=date(cursor),open=rateReleaseBusinessDay(d,true);
  if(open===null)return null;
  if(open){boardDay=d;break;}
 }
 if(!boardDay)return null;
 for(const key of ['nominal','real','curveTen','curveThree']){
  // H.15 Treasury yields may be absent on individual dates even though
  // H.15 publishes: never infer a rate from a calendar slot.
  if(dates[key]!==boardDay)return null;
 }
 if(dates.curve!==boardDay)return null;
 return dates;
}
/** @param {any} domain @param {string|null|undefined} asOf @param {string|null|undefined} [displayDay] @param {boolean} [failed] */
export function economicRateCalendarDisplayWindow(domain,asOf,displayDay=asOf,failed=false){
 if(failed||dayMs(asOf)===null||dayMs(displayDay)===null||displayDay!==asOf||domain?.freshness!=='CURRENT')return null;
 const score=verifiedEconomicRateScore(domain,asOf);
 if(score===null||!verifiedRateSourceDates(domain,displayDay))return null;
 const points=verifiedEconomicRateChart(domain,asOf,score),last=points.at(-1);
 if(!last||Math.abs(last.score-score)>1e-6||last.date>=displayDay||last.date!==rateExpectedObservation(displayDay))return null;
 const view=calendarScoreDisplayWindow({key:'RATE_R3:DISPLAY_ONLY',rows:points,displayDay,period:'1Y',state:'NO_NEW_RELEASE'});
 if(!view)return null;
 const tail=view.retentionSegments.find(s=>s.kind==='VERIFIED_HOLD'&&s.from.date===last.date&&s.to.date===displayDay);
 if(!tail)return null;
 const displayPoints=[...view.points];
 for(let t=dayMs(last.date)+DAY;t<=dayMs(displayDay);t+=DAY)displayPoints.push({date:date(t),score:last.score});
 return {...view,displayPoints,displayRetentionSegments:view.retentionSegments.filter(s=>s!==tail)};
}
