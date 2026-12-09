import {fiscalCalendar} from './company-fiscal-calendar.mjs';
// Legacy histories and legacy fixtures are December-calendar histories.
// Nonlegacy histories have already passed the public Reader canonical check.
export function historyFiscalPeriod(history,end){
 if(history?.schema==='ZGMINI_COMPANY_PUBLIC_HISTORY_V1'){
  if(Array.isArray(history.reportedPeriods))return history.reportedPeriods.find(p=>p.end===end)??null;
  if(history.reportedPeriods!==null)return null;
  return fiscalCalendar(history.fiscalYearEnd)?.period(end)??null;
 }
 return fiscalCalendar('1231').period(end);
}
export function companyHistoryPeriodLabel(history,point,mode){
 if(mode==='points')return point.end;
 const p=historyFiscalPeriod(history,point.end);
 if(!p)return point.end;
 return mode==='annual'?String(p.fiscalYear):p.fiscalYear+' Q'+p.quarter;
}
export function companySecFilingUrl(cik,accession){
 if(!/^\d{10}$/.test(cik??'')||!Number(cik)||!/^\d{10}-\d{2}-\d{6}$/.test(accession??''))return null;
 return 'https://www.sec.gov/Archives/edgar/data/'+Number(cik)+'/'+accession.replace(/-/g,'')+'/'+accession+'-index.htm';
}
