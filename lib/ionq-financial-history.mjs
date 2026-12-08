// #1883: bounded, read-only IONQ history from previously verified SEC facts.
// No pricing, scoring, network, storage or publication.
import {normalizeCompanyCik,normalizeCompanyTicker,normalizeCompanyExchange} from './company-security-identity.mjs';
import {fiscalCalendar,matchReportedWeekAnchor} from './company-fiscal-calendar.mjs';
const CIK='0001824920';
const IONQ={status:'RESOLVED',ticker:'IONQ',exchange:'NYSE',cik:CIK,securityKey:'NYSE|IONQ',issuerKey:'SEC:'+CIK};
export function validateHistoryIdentity(identity){
 const cik=normalizeCompanyCik(identity?.cik),ticker=normalizeCompanyTicker(identity?.ticker),exchange=normalizeCompanyExchange(identity?.exchange);
 if(identity?.status!=='RESOLVED'||!cik||!exchange||!/^[A-Z0-9][A-Z0-9-]{0,19}$/.test(ticker)||identity.securityKey!==exchange+'|'+ticker||identity.issuerKey!=='SEC:'+cik)throw Error('COMPANY_HISTORY_IDENTITY_INVALID');
 return {ticker,cik};
}
const defs=[
 ['revenue','revenue','us-gaap','RevenueFromContractWithCustomerExcludingAssessedTax','USD','flow'],
 ['operatingIncome','operatingIncome','us-gaap','OperatingIncomeLoss','USD','flow'],
 ['parentIncome','netIncome','us-gaap','NetIncomeLoss','USD','flow'],
 ['consolidatedIncome','netIncome','us-gaap','ProfitLoss','USD','flow'],
 ['basicEps','eps','us-gaap','EarningsPerShareBasic','USD/shares','eps'],
 ['assets','assets','us-gaap','Assets','USD','balance'],
 ['liabilities','liabilities','us-gaap','Liabilities','USD','balance'],
 ['parentEquity','equity','us-gaap','StockholdersEquity','USD','balance'],
 ['cash','cash','us-gaap','CashAndCashEquivalentsAtCarryingValue','USD','balance'],
 ['operatingCashFlow','operatingCashFlow','us-gaap','NetCashProvidedByUsedInOperatingActivities','USD','cashflow'],
 ['coverShares','shares','dei','EntityCommonStockSharesOutstanding','shares','cover'],
 ['balanceShares','shares','us-gaap','CommonStockSharesOutstanding','shares','balance']
];
const day=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(Date.parse(s)).toISOString().slice(0,10)===s;
const monthEnd=(y,m)=>new Date(Date.UTC(y,m,0)).toISOString().slice(0,10);
const nextDay=s=>new Date(Date.parse(s)+86400000).toISOString().slice(0,10);
// Use reported current-period revenue as evidence for week-based fiscal years.
// Do not fabricate missing quarter boundaries in such a year.
function historyPeriods(input,calendar,firstYear,asOf){
 const revenue=input.financials.find(g=>g.field==='revenue'&&g.unit==='USD')?.observations??[];
 const rows=revenue.filter(r=>r.namespace==='us-gaap'&&r.tag==='RevenueFromContractWithCustomerExcludingAssessedTax'&&r.unit==='USD'&&Number.isFinite(r.value)&&day(r.start)&&day(r.end)&&day(r.filed)&&r.start<=r.end&&r.end<=r.filed&&r.filed<=asOf&&/^\d{10}-\d{2}-\d{6}$/.test(r.accession??'')&&forms.includes(r.form)).map(r=>({...r,accn:r.accession}));
 const week=new Map();
 for(const r of rows){const p=matchReportedWeekAnchor(r,rows,calendar);if(!p)continue;const a=week.get(p.fiscalYear)??new Map(),key=p.quarter,prior=a.get(key);if(!prior)a.set(key,p);else if(prior.end!==p.end||prior.fyStart!==p.fyStart||prior.quarterStart!==p.quarterStart)a.set(key,{conflict:true});week.set(p.fiscalYear,a);}
 const m=Number(calendar.fiscalYearEnd.slice(0,2)),years=[];
 // A December issuer's legacy fixed grid stays unchanged unless a genuinely
 // non-calendar boundary is evidenced; a 91-day calendar quarter alone is not enough.
 const weekMode=[...week.values()].some(a=>[...a.values()].some(p=>!p.conflict&&(!calendar.period(p.end)||calendar.period(p.end).fyStart!==p.fyStart||(p.quarterStart&&calendar.period(p.end).quarterStart!==p.quarterStart))));
 const last=Number(asOf.slice(0,4))+(m<12?1:0);
 for(let y=Number(firstYear);y<=last;y++){
  if(weekMode){
   const a=week.get(y);if(!a)continue;
   const candidates=[...a.values()].filter(p=>!p.conflict),starts=[...new Set(candidates.map(p=>p.fyStart))];if(starts.length!==1)continue;
   const fyStart=starts[0],annual=a.get(4),q3=a.get(3);
   const quarters=[1,2,3].map(q=>{const p=a.get(q);return p&&!p.conflict?{q:q-1,start:p.quarterStart,end:p.end}:null;});
   if(annual&&!annual.conflict&&q3&&!q3.conflict&&q3.end<annual.end&&[91,98].includes((Date.parse(annual.end)-Date.parse(q3.end))/86400000))quarters.push({q:3,start:nextDay(q3.end),end:annual.end});
   years.push({y,fyStart,annualEnd:annual&&!annual.conflict?annual.end:null,quarters:quarters.filter(Boolean)});
  }else{
   const annualEnd=monthEnd(y,m),fyStart=nextDay(monthEnd(y-1,m));
   const quarters=[0,1,2,3].map(q=>({q,end:monthEnd(y,m-(3-q)*3),start:nextDay(monthEnd(y,m-(4-q)*3))}));
   years.push({y,fyStart,annualEnd,quarters});
  }
 }
 return {years,weekMode};
}
const forms=['10-K','10-Q','10-K/A','10-Q/A'];
const source=r=>({accession:r.accession,filed:r.filed,form:r.form,start:r.start,end:r.end,value:r.value});
const direct=r=>({start:r.start,end:r.end,value:r.value,method:'REPORTED',sources:[source(r)]});
const gap=(start,end,reason)=>({start,end,value:null,method:'MISSING',reason,sources:[]});
const derived=(start,end,a,b)=>({start,end,value:a.value-b.value,method:'DERIVED_DIFFERENCE',sources:[source(a),source(b)]});
const safeDifference=(a,b)=>a&&b&&a.start===b.start&&a.end>b.end&&a.filed>=b.filed&&!a.form.endsWith('/A')&&!b.form.endsWith('/A')&&Number.isSafeInteger(a.value)&&Number.isSafeInteger(b.value)&&Number.isSafeInteger(a.value-b.value);
function indexRows(rows,ns,tag,unit,asOf,firstYear){
 const map=new Map();
 for(const r of rows){
  if(r?.namespace!==ns||r.tag!==tag||r.unit!==unit||!Number.isFinite(r.value)||!day(r.end)||!day(r.filed)||r.end>r.filed||r.filed>asOf||r.end.slice(0,4)<firstYear||!forms.includes(r.form)||!/^\d{10}-\d{2}-\d{6}$/.test(r.accession??'')||!(r.start===null||day(r.start)&&r.start<=r.end))continue;
  if(unit!=='USD/shares'&&!Number.isSafeInteger(r.value)||unit==='shares'&&r.value<0)continue;
  const key=JSON.stringify([r.start,r.end]),prior=map.get(key);
  if(!prior||prior.filed<r.filed)map.set(key,{filed:r.filed,row:r,conflict:false});
  else if(prior.filed===r.filed){
   if(prior.row.value!==r.value)prior.conflict=true;
   else if(r.accession<prior.row.accession)prior.row=r;
  }
 }
 return {get:(start,end)=>{const x=map.get(JSON.stringify([start,end]));return x&&!x.conflict?x.row:null;},conflict:(start,end)=>map.get(JSON.stringify([start,end]))?.conflict===true,points:()=>[...map.values()].filter(x=>!x.conflict&&x.row.start===null).map(x=>x.row).sort((a,b)=>a.end.localeCompare(b.end))};
}
export function buildCompanyFinancialHistory(input,asOf,identity,vintage=null,{fiscalYearEnd,includePeriodContext=false}={}){
 const {ticker,cik}=validateHistoryIdentity(identity);
 const calendar=fiscalCalendar(fiscalYearEnd);if(!calendar)throw Error('COMPANY_HISTORY_FISCAL_CALENDAR_REQUIRED');
 if(!day(asOf)||input?.ticker!==ticker||input.cik!==cik||!day(input.asOf)||input.asOf!==asOf||!Array.isArray(input.financials))throw Error('IONQ_HISTORY_INPUT_INVALID');
 if(vintage!==null&&(vintage.ticker!==ticker||vintage.cik!==cik||vintage.asOf!==asOf||!Array.isArray(vintage.series)))throw Error('IONQ_HISTORY_VINTAGE_INVALID');
 const firstYear=String(Number(asOf.slice(0,4))-3),series=[];
 const {years,weekMode}=historyPeriods(input,calendar,firstYear,asOf);
 const balanceEnds=new Set(years.flatMap(y=>[y.annualEnd,...y.quarters.map(q=>q.end)]));
 for(const [id,field,ns,tag,unit,kind] of defs){
  const groups=input.financials.filter(x=>x?.field===field&&x.unit===unit&&Array.isArray(x.observations));
  if(groups.length!==1)throw Error('IONQ_HISTORY_FIELD_INVALID');
  const retained=groups[0].observations;
  const matching=vintage?.series.filter(s=>s.id===id&&s.tag===tag&&s.unit===unit)??[];
  if(matching.length>1||matching.some(s=>!Array.isArray(s.rows)))throw Error('IONQ_HISTORY_VINTAGE_INVALID');
  const history=[...retained,...(matching[0]?.rows??[]).map(r=>({...r,namespace:ns,tag,unit}))];
  const idx=indexRows(history,ns,tag,unit,asOf,firstYear);
  // Select the latest observation available at the anchor filing date only if it
  // agrees with the latest known value. A subsequent restatement is not ignored.
  const sameVintage=(start,end,cutoff)=>{
   const latest=idx.get(start,end),earlier=indexRows(history,ns,tag,unit,cutoff,firstYear).get(start,end);
   return latest&&earlier&&latest.value===earlier.value&&!latest.form.endsWith('/A')&&!earlier.form.endsWith('/A')?earlier:null;
  };
  const quarterly=[],annual=[],cumulative=[],points=[];
  if(kind==='cover'||kind==='balance'){
   for(const r of idx.points())if(kind==='cover'||balanceEnds.has(r.end))points.push(direct(r));
  }else for(const {y,fyStart:jan,annualEnd:dec,quarters} of years){
   const yr=dec?idx.get(jan,dec):null;
   if(dec&&dec<=asOf)annual.push(yr?direct(yr):gap(jan,dec,idx.conflict(jan,dec)?'CONFLICT':'NOT_REPORTED'));
   // The retained evidence begins at FY2023, not at Q1 2023.
   if(y===Number(firstYear))continue;
   for(const {q,start,end} of quarters){
    if(end>asOf)continue;
    const r=idx.get(start,end),ytd=idx.get(jan,end);
    if(kind==='cashflow')cumulative.push(ytd?direct(ytd):gap(jan,end,idx.conflict(jan,end)?'CONFLICT':'NOT_REPORTED'));
    if(idx.conflict(start,end)){quarterly.push(gap(start,end,'CONFLICT'));continue;}
    if(r){quarterly.push(direct(r));continue;}
    if(kind==='eps'){quarterly.push(gap(start,end,'EPS_NOT_ADDITIVE'));continue;}
    const previous=quarters.find(p=>p.q===q-1);
    const previousEnd=previous&&nextDay(previous.end)===start?previous.end:null;
    const anchor=kind==='cashflow'?ytd:yr;
    const before=previousEnd&&anchor?sameVintage(jan,previousEnd,anchor.filed):null;
    if(kind==='cashflow'&&q>0&&safeDifference(ytd,before)){
     quarterly.push(derived(start,end,ytd,before));continue;
    }
    if(kind==='flow'&&q===3&&safeDifference(yr,before)){
     const firstThree=[0,1,2].map(i=>{const p=quarters.find(x=>x.q===i);return p?sameVintage(p.start,p.end,before.filed):null;});
     const sameYtd=firstThree.every(p=>p&&Number.isSafeInteger(p.value))&&firstThree.reduce((n,p)=>n+p.value,0)===before.value;
     if(sameYtd){quarterly.push(derived(start,end,yr,before));continue;}
    }
    quarterly.push(gap(start,end,q===3||kind==='cashflow'?'DERIVATION_UNVERIFIED':'NOT_REPORTED'));
   }
  }
  series.push({id,tag,unit,kind,quarterly,annual,cumulative,points});
 }
 const all=series.flatMap(s=>[...s.quarterly,...s.annual,...s.cumulative,...s.points]);
 return {status:'CANDIDATE',ticker,cik,asOf,series,counts:{reported:all.filter(x=>x.method==='REPORTED').length,derived:all.filter(x=>x.method==='DERIVED_DIFFERENCE').length,missing:all.filter(x=>x.method==='MISSING').length},providerCalls:0,operationalWrites:0,publicationAllowed:false,...(includePeriodContext?{periodContext:{fiscalYearEnd,reportedPeriods:weekMode?years.flatMap(y=>{const periods=y.quarters.map(q=>({fiscalYear:y.y,quarter:q.q+1,fyStart:y.fyStart,quarterStart:q.start,end:q.end}));if(y.annualEnd&&!periods.some(p=>p.quarter===4))periods.push({fiscalYear:y.y,quarter:4,fyStart:y.fyStart,quarterStart:null,end:y.annualEnd});return periods.filter(p=>p.end<=asOf);}):null}}:{})};
}

export function buildIonqFinancialHistory(input,asOf,vintage=null){return buildCompanyFinancialHistory(input,asOf,IONQ,vintage,{fiscalYearEnd:'1231'});}
