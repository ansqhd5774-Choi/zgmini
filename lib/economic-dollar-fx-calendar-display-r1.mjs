// #2935 H.10 weekly release, display only. No new stored observations.
// https://www.federalreserve.gov/releases/h10/current/
// Calendar explicitly bounded; unknown holiday release rescheduling fails closed.
import {dayMs} from './chart-time-window-r1.mjs';
import {calendarScoreDisplayWindow} from './calendar-score-display-window-r1.mjs';
import {verifiedEconomicDollarFxScore,verifiedEconomicDollarFxChart,economicDollarFxSourceDate} from './economic-dollar-fx-stored-display-r4.mjs';
const DAY=86400000,date=t=>new Date(t).toISOString().slice(0,10);
const holidays=new Set(['2026-01-01','2026-01-19','2026-02-16','2026-05-25','2026-06-19','2026-07-03','2026-09-07','2026-10-12','2026-11-11','2026-11-26','2026-12-25','2027-01-01','2027-01-18','2027-02-15','2027-05-31','2027-06-18','2027-07-05','2027-09-06','2027-10-11','2027-11-11','2027-11-25','2027-12-24','2027-12-31']);
const known=d=>dayMs(d)!==null&&['2026','2027'].includes(d.slice(0,4));
const et=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',hourCycle:'h23',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'});
/** @param {string|null|undefined} displayDay @param {number} [now] */
export function dollarFxExpectedObservation(displayDay,now=Date.now()){
 const end=dayMs(displayDay);
 if(end===null||!known(displayDay)||!Number.isFinite(now)||now<end-9*3600000)return null;
 const parts=Object.fromEntries(et.formatToParts(new Date(Math.min(now,end+DAY-9*3600000-1))).map(p=>[p.type,p.value]));
 const today=parts.year+'-'+parts.month+'-'+parts.day;
 if(!known(today))return null;
 const t=dayMs(today),weekday=new Date(t).getUTCDay();
 let monday=t-((weekday+6)%7)*DAY;
 if(weekday===1&&Number(parts.hour)*60+Number(parts.minute)<975)monday-=7*DAY;
 const release=date(monday);
 if(!known(release)||holidays.has(release))return null;
 for(let i=1;i<=5;i++){
  const d=date(monday-i*DAY);
  if(!known(d))return null;
  if(![0,6].includes(new Date(monday-i*DAY).getUTCDay())&&!holidays.has(d))return d;
 }
 return null;
}
/** @param {any} domain @param {string|null|undefined} asOf @param {string|null|undefined} [displayDay] @param {boolean} [failed] @param {number} [now] */
export function economicDollarFxCalendarDisplayWindow(domain,asOf,displayDay=asOf,failed=false,now=Date.now()){
 if(failed||dayMs(asOf)===null||dayMs(displayDay)===null||displayDay!==asOf||domain?.status!=='READY'||['HARD_STALE','SOURCE_FAILED'].includes(domain.freshness))return null;
 const score=verifiedEconomicDollarFxScore(domain,asOf),observed=economicDollarFxSourceDate(domain,asOf);
 if(score===null||!observed||observed!==dollarFxExpectedObservation(displayDay,now)||observed>=displayDay)return null;
 const rows=verifiedEconomicDollarFxChart(domain,asOf,score),last=rows.at(-1);
 if(!last||last.date!==observed||Math.abs(last.score-score)>1e-6)return null;
 const view=calendarScoreDisplayWindow({key:'DOLLAR_FX_R54_1:DISPLAY_ONLY',rows,displayDay,state:'NO_NEW_RELEASE'});
 const tail=view?.retentionSegments.find(s=>s.kind==='VERIFIED_HOLD'&&s.from.date===observed&&s.to.date===displayDay);
 if(!tail)return null;
 const displayPoints=[...view.points];
 for(let t=dayMs(observed)+DAY;t<=dayMs(displayDay);t+=DAY)displayPoints.push({date:date(t),score});
 return {...view,displayPoints,displayRetentionSegments:view.retentionSegments.filter(s=>s!==tail)};
}
