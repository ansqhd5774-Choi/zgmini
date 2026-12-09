// #1883: isolated public SEC history. Never expose a research wrapper or paid inputs.
export const IONQ_HISTORY_KEY='public:company:ionq:history:v1';
import {validateHistoryIdentity} from './ionq-financial-history.mjs';
import {fiscalCalendar} from './company-fiscal-calendar.mjs';
const schema='ZGMINI_IONQ_PUBLIC_HISTORY_V1',cik='0001824920';
const defs=[
 ['revenue','RevenueFromContractWithCustomerExcludingAssessedTax','USD','flow'],
 ['operatingIncome','OperatingIncomeLoss','USD','flow'],
 ['parentIncome','NetIncomeLoss','USD','flow'],
 ['consolidatedIncome','ProfitLoss','USD','flow'],
 ['basicEps','EarningsPerShareBasic','USD/shares','eps'],
 ['assets','Assets','USD','balance'],['liabilities','Liabilities','USD','balance'],
 ['parentEquity','StockholdersEquity','USD','balance'],
 ['cash','CashAndCashEquivalentsAtCarryingValue','USD','balance'],
 ['operatingCashFlow','NetCashProvidedByUsedInOperatingActivities','USD','cashflow'],
 ['coverShares','EntityCommonStockSharesOutstanding','shares','cover'],
 ['balanceShares','CommonStockSharesOutstanding','shares','balance']
];
const day=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(Date.parse(s)).toISOString().slice(0,10)===s;
const ends=['03-31','06-30','09-30','12-31'],starts=['01-01','04-01','07-01','10-01'];
const keys=['quarterly','annual','cumulative','points'];
const validValue=(v,unit)=>Number.isFinite(v)&&(unit==='USD/shares'||Number.isSafeInteger(v))&&(unit!=='shares'||v>=0);
function source(r,unit,asOf){
 if(!r||!/^\d{10}-\d{2}-\d{6}$/.test(r.accession??'')||!['10-K','10-Q','10-K/A','10-Q/A'].includes(r.form)||!day(r.filed)||!day(r.end)||r.end>r.filed||r.filed>asOf||!(r.start===null||day(r.start)&&r.start<=r.end)||!validValue(r.value,unit))return null;
 return {accession:r.accession,filed:r.filed,form:r.form,start:r.start,end:r.end,value:r.value};
}
function point(p,kind,key,unit,asOf,firstYear,periods=null){
 if(!p||!day(p.end)||p.end>asOf||p.end.slice(0,4)<firstYear||!Array.isArray(p.sources))return null;
 const period=periods?.get(p.end),y=p.end.slice(0,4),q=periods?(period?.quarter??0)-1:ends.indexOf(p.end.slice(5)),jan=periods?period?.fyStart:y+'-01-01';
 const quarterStart=periods?period?.quarterStart:y+'-'+starts[q];
 const previousEnd=periods?period?.previousEnd:y+'-'+ends[q-1];
 if(key==='points'){
  if(!['balance','cover'].includes(kind)||p.start!==null||kind==='balance'&&q<0)return null;
 }else{
  if(['balance','cover'].includes(kind)||q<0||key==='quarterly'&&periods&&!day(quarterStart)||p.start!==(key==='quarterly'?quarterStart:jan)||key==='annual'&&q!==3||key==='cumulative'&&kind!=='cashflow'||key!=='annual'&&(periods?period.fiscalYear===Number(firstYear):y===firstYear))return null;
 }
 if(p.method==='MISSING'){
  if(key==='points'||p.value!==null||p.sources.length||!['CONFLICT','NOT_REPORTED','EPS_NOT_ADDITIVE','DERIVATION_UNVERIFIED'].includes(p.reason))return null;
  return {start:p.start,end:p.end,value:null,method:'MISSING',reason:p.reason,sources:[]};
 }
 if(!validValue(p.value,unit))return null;
 const src=p.sources.map(r=>source(r,unit,asOf));
 if(src.some(r=>!r))return null;
 if(p.method==='REPORTED'){
  if(src.length!==1||src[0].start!==p.start||src[0].end!==p.end||src[0].value!==p.value)return null;
 }else if(p.method==='DERIVED_DIFFERENCE'){
  if(key!=='quarterly'||q<1||!(kind==='cashflow'||kind==='flow'&&q===3)||src.length!==2)return null;
  const [a,b]=src;
  if(a.start!==jan||b.start!==jan||a.end!==p.end||b.end!==previousEnd||a.filed<b.filed||a.form.endsWith('/A')||b.form.endsWith('/A')||a.value-b.value!==p.value)return null;
 }else return null;
 return {start:p.start,end:p.end,value:p.value,method:p.method,sources:src};
}
function projectHistory(input,asOf,{ticker,cik,periods=null,legacy=false,anchorFloor=null}){
 if(!day(asOf)||input?.ticker!==ticker||input.cik!==cik||!day(input.asOf)||input.asOf>asOf||!Array.isArray(input.series)||input.series.length!==defs.length)return null;
 const firstYear=String(Number(input.asOf.slice(0,4))-3),series=[];
 for(const [id,tag,unit,kind] of defs){
  const found=input.series.filter(s=>s?.id===id);
  if(found.length!==1)return null;
  const s=found[0];
  if(s.tag!==tag||s.unit!==unit||s.kind!==kind)return null;
  const out={id,tag,unit,kind};
  for(const key of keys){
   if(!Array.isArray(s[key])||s[key].length>40)return null;
   const ps=s[key].map(p=>point(p,kind,key,unit,input.asOf,firstYear,periods));
   if(ps.some(p=>!p)||ps.some((p,i)=>i>0&&p.end<=ps[i-1].end))return null;
   out[key]=ps;
  }
  const required=['balance','cover'].includes(kind)?'points':'quarterly';
  if(legacy&&(!out[required].some(p=>p.value!==null)||!['balance','cover'].includes(kind)&&!out.annual.some(p=>p.value!==null)))return null;
  series.push(out);
 }
 // A single latest reporting-period anchor, not a clock-driven expiry.
 const revenue=series[0],latest=[...revenue.quarterly,...revenue.annual].filter(p=>p.method==='REPORTED').sort((a,b)=>b.end.localeCompare(a.end)||b.sources[0].filed.localeCompare(a.sources[0].filed))[0];
 if(!latest)return null;
 const anchor={periodEnd:latest.end,filed:latest.sources[0].filed,accession:latest.sources[0].accession};
 if(anchorFloor&&anchor.periodEnd<anchorFloor)return null;
 const points=series.flatMap(s=>keys.flatMap(k=>s[k]));
 const counts={reported:points.filter(p=>p.method==='REPORTED').length,derived:points.filter(p=>p.method==='DERIVED_DIFFERENCE').length,missing:points.filter(p=>p.method==='MISSING').length};
 return {schema:legacy?schema:'ZGMINI_COMPANY_PUBLIC_HISTORY_V1',ticker,cik,asOf:input.asOf,anchor,series,counts};
}
export function projectIonqHistory(input,asOf){
 return projectHistory(input,asOf,{ticker:'IONQ',cik,legacy:true,anchorFloor:'2026-09-30'});
}
// Periods must come from the verified extraction context, not the public payload.
// Reuse the calendar for ordinary month ends; reported weekly boundaries are
// provided by the same read-only extractor that selected the SEC observations.
export function projectCompanyHistory(input,asOf,identity,{fiscalYearEnd,reportedPeriods=null,anchorFloor=null}={}){
 let id;try{id=validateHistoryIdentity(identity);}catch{return null;}
 if(!day(asOf)||!day(input?.asOf)||input.asOf>asOf||anchorFloor!==null&&!day(anchorFloor))return null;
 const calendar=fiscalCalendar(fiscalYearEnd);if(!calendar)return null;
 if(id.ticker==='IONQ'&&id.cik===cik&&identity.securityKey==='NYSE|IONQ'){
  if(fiscalYearEnd!=='1231'||reportedPeriods!==null)return null;
  return projectHistory(input,asOf,{...id,legacy:true,anchorFloor:anchorFloor&&anchorFloor>'2026-09-30'?anchorFloor:'2026-09-30'});
 }
 const periods=new Map(),prev=s=>new Date(Date.parse(s)-86400000).toISOString().slice(0,10);
 if(reportedPeriods!==null){
  if(!Array.isArray(reportedPeriods)||reportedPeriods.length>24)return null;
  const years=new Map();
  for(const p of reportedPeriods){
   if(!p||!day(p.end)||!day(p.fyStart)||!Number.isInteger(p.fiscalYear)||![1,2,3,4].includes(p.quarter)||p.end>input.asOf||p.fyStart>p.end||periods.has(p.end))return null;
   const nominal=new Date(Date.UTC(p.fiscalYear,Number(fiscalYearEnd.slice(0,2))-(4-p.quarter)*3,0)).toISOString().slice(0,10);
   const duration=(Date.parse(p.end)-Date.parse(p.fyStart))/86400000+1;
   if(Math.abs(Date.parse(p.end)-Date.parse(nominal))>7*86400000||![91*p.quarter,91*p.quarter+7].includes(duration))return null;
   if(p.quarterStart!==null&&(!day(p.quarterStart)||p.quarterStart<p.fyStart||![91,98].includes((Date.parse(p.end)-Date.parse(p.quarterStart))/86400000+1)))return null;
   if(p.quarter!==4&&p.quarterStart===null||p.quarter===1&&p.quarterStart!==p.fyStart)return null;
   const group=years.get(p.fiscalYear)??new Map();
   if(group.has(p.quarter)||[...group.values()].some(x=>x.fyStart!==p.fyStart))return null;
   group.set(p.quarter,p);years.set(p.fiscalYear,group);
   periods.set(p.end,{...p,previousEnd:p.quarterStart?prev(p.quarterStart):null});
  }
  for(const group of years.values())for(const p of group.values()){
   const before=group.get(p.quarter-1);
   if(before&&p.quarterStart!==null&&prev(p.quarterStart)!==before.end)return null;
   if(p.quarter===4&&p.quarterStart!==null&&!before)return null;
  }
 }else{
  if(!Array.isArray(input.series))return null;
  for(const series of input.series)for(const key of keys){
   if(!Array.isArray(series?.[key])||series[key].length>40)return null;
   for(const p of series[key]){
    const period=calendar.period(p?.end);
    if(period)periods.set(p.end,{...period,previousEnd:prev(period.quarterStart)});
   }
  }
 }
 return projectHistory(input,asOf,{...id,periods,anchorFloor});
}
export function parseCompanyHistory(body,asOf,identity,options){
 const canonical=projectCompanyHistory(body,asOf,identity,options);
 return canonical&&JSON.stringify(canonical)===JSON.stringify(body)?canonical:null;
}
export function parseIonqHistory(body,asOf){
 if(body?.schema!==schema)return null;
 const canonical=projectIonqHistory(body,asOf);
 return canonical&&JSON.stringify(canonical)===JSON.stringify(body)?canonical:null;
}
export async function readCompanyHistory(db,identity,now=Date.now()){
 if(!db?.prepare||!Number.isSafeInteger(now)||now<1)return null;
 try{
  const ns=companyHistoryNamespace(identity);
  const r=await db.prepare('SELECT body,stored_at FROM market_public_snapshots_v1 WHERE snapshot_key=?').bind(ns.key).first();
  if(!r||!Number.isSafeInteger(Number(r.stored_at))||Number(r.stored_at)<1||Number(r.stored_at)>now)return null;
  return parsePublishedCompanyHistory(JSON.parse(r.body),new Date(now).toISOString().slice(0,10),identity);
 }catch{return null;}
}

// Canonical security/issuer namespace; preserve the already deployed IONQ key.
export function companyHistoryNamespace(identity){
 const {ticker,cik}=validateHistoryIdentity(identity);
 const legacy=identity.securityKey==='NYSE|IONQ'&&cik==='0001824920';
 const exchange=identity.securityKey.split('|')[0].toLowerCase().replace(/ /g,'-');
 const suffix=exchange+'-'+ticker.toLowerCase()+'-'+cik;
 return Object.freeze({legacy,key:legacy?IONQ_HISTORY_KEY:'public:company:'+suffix+':history:v1',ledgerName:legacy?'ionq-financial-history-publication-ledger.json':'company-history-'+suffix+'-publication-ledger.json'});
}

// Publish only the bounded fiscal dates necessary for independent SSR validation.
// IONQ retains its exact historical body. No raw SEC data or local ledger fields.
export const IONQ_HISTORY_IDENTITY=Object.freeze({status:'RESOLVED',ticker:'IONQ',exchange:'NYSE',cik:'0001824920',securityKey:'NYSE|IONQ',issuerKey:'SEC:0001824920'});
export function projectPublishedCompanyHistory(input,asOf,identity,options){
 try{
  const ns=companyHistoryNamespace(identity),body=projectCompanyHistory(input,asOf,identity,options);
  if(!body)return null;
  if(ns.legacy)return body;
  const {fiscalYearEnd,reportedPeriods=null}=options;
  const periods=reportedPeriods===null?null:reportedPeriods.map(p=>({fiscalYear:p.fiscalYear,quarter:p.quarter,fyStart:p.fyStart,quarterStart:p.quarterStart,end:p.end})).sort((a,b)=>a.end.localeCompare(b.end));
  return {...body,securityKey:identity.securityKey,fiscalYearEnd,reportedPeriods:periods};
 }catch{return null;}
}
export function parsePublishedCompanyHistory(body,asOf,identity){
 try{
  const ns=companyHistoryNamespace(identity);
  if(ns.legacy)return parseIonqHistory(body,asOf);
  if(body?.securityKey!==identity.securityKey||!Object.hasOwn(body,'reportedPeriods'))return null;
  const canonical=projectPublishedCompanyHistory(body,asOf,identity,{fiscalYearEnd:body.fiscalYearEnd,reportedPeriods:body.reportedPeriods});
  return canonical&&JSON.stringify(canonical)===JSON.stringify(body)?canonical:null;
 }catch{return null;}
}
export async function readIonqHistory(db,now=Date.now()){
 return readCompanyHistory(db,IONQ_HISTORY_IDENTITY,now);
}
