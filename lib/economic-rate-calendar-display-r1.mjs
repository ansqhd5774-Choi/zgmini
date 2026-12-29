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
// Publication cutoffs are US/Eastern, not the KST calendar date.
// EFFR: ~09:00 ET publishes the previous banking session; H.15: 16:15 ET
// on a Board release day. Historical evaluation dates are bounded by the
// end of that KST day; a live evaluation is bounded by the current instant.
const etClock=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',hourCycle:'h23',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'});
const etDateTime=now=>{
 const parts=Object.fromEntries(etClock.formatToParts(new Date(now)).filter(x=>x.type!=='literal').map(x=>[x.type,x.value]));
 return {day:parts.year+'-'+parts.month+'-'+parts.day,minute:Number(parts.hour)*60+Number(parts.minute)};
};
function latestPublishedDay(now,cutoff,board){
 const et=etDateTime(now),first=dayMs(et.day);
 if(first===null)return null;
 for(let i=0;i<10;i++){
  const day=date(first-i*DAY),open=rateReleaseBusinessDay(day,board);
  if(open===null)return null;
  if(open&&(i>0||et.minute>=cutoff))return day;
 }
 return null;
}
function previousBankSession(releaseDay){
 const first=dayMs(releaseDay);
 if(first===null)return null;
 for(let i=1;i<=10;i++){
  const day=date(first-i*DAY),open=rateReleaseBusinessDay(day);
  if(open===null)return null;
  if(open)return day;
 }
 return null;
}
/** Publication-due observation dates only; does not assert successful source retrieval.
 * @param {string} displayDay
 * @param {number} [now]
 */
export function rateDueSourceDates(displayDay,now=Date.now()){
 const end=dayMs(displayDay);
 if(end===null||!Number.isFinite(now)||!['2026','2027'].includes(displayDay.slice(0,4)))return null;
 const bounded=Math.min(now,end+DAY-9*3600000-1); // 23:59:59.999 KST
 const effrRelease=latestPublishedDay(bounded,9*60,false);
 const boardRelease=latestPublishedDay(bounded,16*60+15,true);
 const policy=previousBankSession(effrRelease);
 if(!policy||!boardRelease)return null;
 return {policy,nominal:boardRelease,real:boardRelease,curveTen:boardRelease,curveThree:boardRelease,curve:boardRelease};
}
export function rateExpectedObservation(displayDay,now=Date.now()){
 return rateDueSourceDates(displayDay,now)?.policy??null;
}
// Every scored input needs an explicit observed date from the approved RATE_R3
// projection. A missing/latest-unpublished H.15 point disables the hold.
const sourceKeys=['policy','nominal','real','curveTen','curveThree','curve'];
/** @param {any} domain @param {string} displayDay @param {number} [now] */
export function verifiedRateSourceDates(domain,displayDay,now=Date.now()){
 const sources=domain?.sourceObservationDates,expected=rateDueSourceDates(displayDay,now);
 if(!sources||typeof sources!=='object'||Array.isArray(sources)||!expected)return null;
 const dates={};
 for(const key of sourceKeys){
  const observed=sources[key],due=expected[key];
  if(dayMs(observed)===null||observed>displayDay||!rateReleaseBusinessDay(observed)||observed!==due)return null;
  dates[key]=observed;
 }
 return dates;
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
export function economicRateCalendarDisplayWindow(domain,asOf,displayDay=asOf,failed=false,now=Date.now()){
 if(failed||dayMs(asOf)===null||dayMs(displayDay)===null||displayDay!==asOf||domain?.freshness!=='CURRENT')return null;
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
