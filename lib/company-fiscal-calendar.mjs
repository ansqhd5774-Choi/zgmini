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
