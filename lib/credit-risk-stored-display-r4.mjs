import {dayMs} from './chart-time-window-r1.mjs';
import {calendarScoreDisplayWindow} from './calendar-score-display-window-r1.mjs';
// W06 R4 #44: display-only safety gate for the existing four-input credit R1 projection.
// Reuse published current and observed history; never recalculate scores or infer missing points.
export const CREDIT_DISPLAY_METHOD='CREDIT_RISK_DIAGNOSTIC_R1';
export const CREDIT_DISPLAY_HISTORY='CURRENT_VINTAGE_DERIVED_1Y';
const validScore=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0&&x<=100;
const validDate=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&
  Number.isFinite(Date.parse(x+'T00:00:00Z'))&&new Date(x+'T00:00:00Z').toISOString().slice(0,10)===x;

export function creditVerifiedDisplayScore(payload){
  return payload?.status==='READY'&&payload?.methodologyVersion===CREDIT_DISPLAY_METHOD&&
    payload?.historyMode===CREDIT_DISPLAY_HISTORY&&payload?.lookAheadSafe===false&&
    payload?.scoreMatch===true&&validDate(payload?.asOfDate)&&validScore(payload?.score)
    ?payload.score:null;
}
export function creditVerifiedDisplayTrend(payload,score){
  if(!validScore(score)||creditVerifiedDisplayScore(payload)!==score)return [];
  const day=new Map(),conflicts=new Set(),asOf=payload.asOfDate;
  for(const row of Array.isArray(payload?.trend)?payload.trend:[]){
    const date=row?.label,value=row?.value;
    if(!validDate(date)||date>asOf||!validScore(value))continue;
    if(date===asOf&&value!==score){conflicts.add(date);continue;}
    if(day.has(date)&&day.get(date)!==value){conflicts.add(date);continue;}
    day.set(date,value);
  }
  // The existing credit display shows one latest *actual* observation per month.
  // Exclude conflicting day records before selecting the monthly endpoint.
  const byMonth=new Map();
  for(const [label,value] of [...day].filter(([label])=>!conflicts.has(label)).sort(([a],[b])=>a.localeCompare(b)))
    byMonth.set(label.slice(0,7),{label,value});
  return [...byMonth.values()];
}


// Calendar-only projection of an independently matched, persisted R1 as-of score.
// The saved trend point is required; a same-day fetch time or current snapshot
// alone cannot create a historical point. UNKNOWN tail never certifies deltas.
export function creditRiskCalendarDisplayWindow(payload,displayDay,period='1Y',failed=false){
 const score=creditVerifiedDisplayScore(payload);
 if(score===null||!validDate(displayDay)||displayDay<payload.asOfDate||dayMs(displayDay)===null)return null;
 const points=creditVerifiedDisplayTrend(payload,score);
 const last=points.at(-1);
 if(!last||last.label!==payload.asOfDate||Math.abs(last.value-score)>1e-6)return null;
 const window=calendarScoreDisplayWindow({
  key:'CREDIT_RISK_DIAGNOSTIC_R1',
  rows:points.map(point=>({date:point.label,score:point.value})),
  displayDay,
  period,
  state:failed?'SOURCE_FAILED':'UNKNOWN',
 });
 return window?{...window,tailState:failed?'SOURCE_FAILED':'UNKNOWN'}:null;
}
