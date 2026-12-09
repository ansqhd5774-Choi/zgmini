// Shared fixed month-end fiscal calendar; no network or persistence.
import {normalizeCompanyCik} from './company-security-identity.mjs';
const day=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(Date.parse(s)).toISOString().slice(0,10)===s;
const monthEnd=(y,m)=>new Date(Date.UTC(y,m,0)).toISOString().slice(0,10);
const nextDay=s=>new Date(Date.parse(s)+86400000).toISOString().slice(0,10);
export function fiscalCalendar(fiscalYearEnd){
 if(typeof fiscalYearEnd!=='string'||!/^\d{4}$/.test(fiscalYearEnd))return null;
 const m=Number(fiscalYearEnd.slice(0,2)),d=Number(fiscalYearEnd.slice(2));
 if(m<1||m>12||d!==Number(monthEnd(2001,m).slice(8)))return null;
 return Object.freeze({fiscalYearEnd,period(end){
  if(!day(end))return null;
  const y=Number(end.slice(0,4)),e=Number(end.slice(5,7));
  if(end!==monthEnd(y,e))return null;
  const offset=(e-m+12)%12;if(offset%3)return null;
  const quarter=offset===0?4:offset/3;
  const fyEndYear=y+(e>m?1:0);
  const fyStart=nextDay(monthEnd(fyEndYear-1,m));
  const quarterStart=nextDay(monthEnd(y,e-3));
  return {quarter,fyStart,quarterStart,end,fiscalYear:fyEndYear};
 }});
}
export function identifySubmissionFiscalCalendar(submission,identity,{observedDate,asOf}={}){
 if(identity?.status!=='RESOLVED'||!normalizeCompanyCik(identity.cik))throw Error('COMPANY_IDENTITY_INVALID');
 if(!day(observedDate)||!day(asOf)||observedDate>asOf)throw Error('FISCAL_METADATA_DATE_INVALID');
 if(submission==null)return {status:'MISSING_FISCAL_METADATA'};
 if(normalizeCompanyCik(submission.cik)!==normalizeCompanyCik(identity.cik))throw Error('SUBMISSION_CIK_MISMATCH');
 const calendar=fiscalCalendar(submission.fiscalYearEnd);
 return calendar?{status:'FIXED_MONTH_END_CANDIDATE',fiscalYearEnd:calendar.fiscalYearEnd,observedDate,asOf}:{status:'UNSUPPORTED_FISCAL_CALENDAR',observedDate,asOf};
}
export function matchFiscalAnchor(row,calendar){
 const p=calendar?.period(row?.end);if(!p||!day(row.start))return null;
 if(typeof row.form!=='string')return null;
 return (p.quarter===4?row.form.startsWith('10-K')&&row.start===p.fyStart:row.form.startsWith('10-Q')&&row.start===p.quarterStart)?p:null;
}

// A week-based period is supported only by same-filing current-period revenue
// observations; comparative FY/FP labels alone never establish a period.
const duration=(a,b)=>day(a)&&day(b)?(Date.parse(b)-Date.parse(a))/86400000+1:NaN;
export function matchReportedWeekAnchor(row,revenue,calendar){
 if(!calendar||!day(row?.start)||!day(row.end)||!Number.isInteger(row.fy))return null;
 const q=({Q1:1,Q2:2,Q3:3,FY:4})[row.fp];
 if(!q||!(q===4?['10-K','10-K/A']:['10-Q','10-Q/A']).includes(row.form))return null;
 const annualMonth=Number(calendar.fiscalYearEnd.slice(0,2)),endMonth=annualMonth-(4-q)*3;
 const nominal=monthEnd(row.fy,endMonth);
 if(Math.abs(Date.parse(row.end)-Date.parse(nominal))>7*86400000)return null;
 const same=revenue.filter(r=>r.accn===row.accn&&r.filed===row.filed&&r.form===row.form&&r.fy===row.fy&&r.fp===row.fp&&day(r.start)&&day(r.end));
 if(!same.length||same.some(r=>r.end>row.end))return null;
 const len=duration(row.start,row.end);
 if(q===4){if(![364,371].includes(len))return null;return {quarter:q,fyStart:row.start,quarterStart:null,end:row.end,fiscalYear:row.fy};}
 if(![91,98].includes(len))return null;
 const starts=[...new Set(same.filter(r=>r.end===row.end&&[q*91,q*91+7].includes(duration(r.start,r.end))&&r.start<=row.start).map(r=>r.start))];
 if(starts.length!==1)return null;
 return {quarter:q,fyStart:starts[0],quarterStart:row.start,end:row.end,fiscalYear:row.fy};
}
