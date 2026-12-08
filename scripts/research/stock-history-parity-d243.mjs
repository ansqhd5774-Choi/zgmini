// Frozen pre-D243 baseline, source c3d885922be276050eb1ff03b69c7e943b47d57e; research only.
import {isDeepStrictEqual} from 'node:util';
import {withCompanyFactsArchive} from '../../lib/company-facts-archive-readonly.mjs';
import {buildCompanyHistoryFromFacts} from '../../lib/ionq-financial-history-source.mjs';
import {readStoredSubmissionIndex} from '../../lib/company-stored-filing-source.mjs';
function baseline(doc,asOf){
// #1883: bounded, read-only IONQ history from previously verified SEC facts.
// No pricing, scoring, network, storage or publication.
const CIK='0001824920';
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
const ends=['03-31','06-30','09-30','12-31'],starts=['01-01','04-01','07-01','10-01'];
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
function buildIonqFinancialHistory(input,asOf,vintage=null){
 if(!day(asOf)||input?.ticker!=='IONQ'||input.cik!==CIK||!day(input.asOf)||input.asOf!==asOf||!Array.isArray(input.financials))throw Error('IONQ_HISTORY_INPUT_INVALID');
 if(vintage!==null&&(vintage.ticker!=='IONQ'||vintage.cik!==CIK||vintage.asOf!==asOf||!Array.isArray(vintage.series)))throw Error('IONQ_HISTORY_VINTAGE_INVALID');
 const firstYear=String(Number(asOf.slice(0,4))-3),series=[];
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
   for(const r of idx.points())if(kind==='cover'||ends.includes(r.end.slice(5)))points.push(direct(r));
  }else for(let y=Number(firstYear);y<=Number(asOf.slice(0,4));y++){
   const year=String(y),jan=year+'-01-01',dec=year+'-12-31';
   const yr=idx.get(jan,dec);
   if(dec<=asOf)annual.push(yr?direct(yr):gap(jan,dec,idx.conflict(jan,dec)?'CONFLICT':'NOT_REPORTED'));
   // The retained evidence begins at FY2023, not at Q1 2023.
   if(y===Number(firstYear))continue;
   for(let q=0;q<4;q++){
    const end=year+'-'+ends[q],start=year+'-'+starts[q];
    if(end>asOf)continue;
    const r=idx.get(start,end),ytd=idx.get(jan,end);
    if(kind==='cashflow')cumulative.push(ytd?direct(ytd):gap(jan,end,idx.conflict(jan,end)?'CONFLICT':'NOT_REPORTED'));
    if(idx.conflict(start,end)){quarterly.push(gap(start,end,'CONFLICT'));continue;}
    if(r){quarterly.push(direct(r));continue;}
    if(kind==='eps'){quarterly.push(gap(start,end,'EPS_NOT_ADDITIVE'));continue;}
    const previousEnd=q>0?year+'-'+ends[q-1]:null;
    const anchor=kind==='cashflow'?ytd:yr;
    const before=previousEnd&&anchor?sameVintage(jan,previousEnd,anchor.filed):null;
    if(kind==='cashflow'&&q>0&&safeDifference(ytd,before)){
     quarterly.push(derived(start,end,ytd,before));continue;
    }
    if(kind==='flow'&&q===3&&safeDifference(yr,before)){
     const firstThree=starts.slice(0,3).map((s,i)=>sameVintage(year+'-'+s,year+'-'+ends[i],before.filed));
     const sameYtd=firstThree.every(p=>p&&Number.isSafeInteger(p.value))&&firstThree.reduce((n,p)=>n+p.value,0)===before.value;
     if(sameYtd){quarterly.push(derived(start,end,yr,before));continue;}
    }
    quarterly.push(gap(start,end,q===3||kind==='cashflow'?'DERIVATION_UNVERIFIED':'NOT_REPORTED'));
   }
  }
  series.push({id,tag,unit,kind,quarterly,annual,cumulative,points});
 }
 const all=series.flatMap(s=>[...s.quarterly,...s.annual,...s.cumulative,...s.points]);
 return {status:'CANDIDATE',ticker:'IONQ',cik:CIK,asOf,series,counts:{reported:all.filter(x=>x.method==='REPORTED').length,derived:all.filter(x=>x.method==='DERIVED_DIFFERENCE').length,missing:all.filter(x=>x.method==='MISSING').length},providerCalls:0,operationalWrites:0,publicationAllowed:false};
}

// #1883: operational history input from one IONQ CompanyFacts entry.
// Keep all filing vintages needed by the tested pure history calculator.

const definitions=[
 ['revenue','USD','us-gaap',['RevenueFromContractWithCustomerExcludingAssessedTax']],
 ['netIncome','USD','us-gaap',['NetIncomeLoss','ProfitLoss']],
 ['operatingIncome','USD','us-gaap',['OperatingIncomeLoss']],
 ['assets','USD','us-gaap',['Assets']],
 ['liabilities','USD','us-gaap',['Liabilities']],
 ['equity','USD','us-gaap',['StockholdersEquity']],
 ['cash','USD','us-gaap',['CashAndCashEquivalentsAtCarryingValue']],
 ['operatingCashFlow','USD','us-gaap',['NetCashProvidedByUsedInOperatingActivities']],
 ['eps','USD/shares','us-gaap',['EarningsPerShareBasic']],
 ['shares','shares',null,['EntityCommonStockSharesOutstanding','CommonStockSharesOutstanding']]
];
const sourceDay=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(Date.parse(s)).toISOString().slice(0,10)===s;
function buildIonqHistoryFromFacts(doc,asOf){
 if(!sourceDay(asOf)||!doc?.facts||String(doc.cik).padStart(10,'0')!==CIK)throw Error('IONQ_HISTORY_SOURCE_INVALID');
 // The annual baseline is the oldest complete FY; quarterly history begins the next year.
 // Preserve the prior baseline's year-end, even after a calendar-year transition.
 const cutoff=String(Number(asOf.slice(0,4))-3)+'-12-31';
 const financials=definitions.map(([field,unit,ns,tags])=>{
  const observations=[];
  for(const tag of tags){
   const namespace=ns??(tag==='EntityCommonStockSharesOutstanding'?'dei':'us-gaap');
   const rows=doc.facts?.[namespace]?.[tag]?.units?.[unit]??[];
   if(!Array.isArray(rows)||rows.length>20000)throw Error('IONQ_HISTORY_SOURCE_LIMIT');
   for(const r of rows){
    if(!sourceDay(r?.end)||r.end<cutoff||!sourceDay(r.filed)||r.end>r.filed||r.filed>asOf||!Number.isFinite(r.val)||!['10-Q','10-K','10-Q/A','10-K/A'].includes(r.form)||!/^\d{10}-\d{2}-\d{6}$/.test(r.accn??'')||r.start!==undefined&&(!sourceDay(r.start)||r.start>r.end))continue;
    observations.push({namespace,tag,unit,start:r.start??null,end:r.end,filed:r.filed,form:r.form,accession:r.accn,value:r.val});
   }
  }
  return {field,unit,observations};
 });
 return buildIonqFinancialHistory({ticker:'IONQ',cik:CIK,asOf,financials},asOf);
}

return buildIonqHistoryFromFacts(doc,asOf);
}
export function inspectCommonHistory(zip,dir,supplemental,asOf){
 const observedDate=new Date().toISOString().slice(0,10),idx=readStoredSubmissionIndex(dir,{observedDate,asOf,supplementalFiles:[supplemental]});
 return withCompanyFactsArchive(zip,read=>({asOf,observedDate,results:[['IONQ','NYSE'],['ADI','NASDAQ'],['ADP','NASDAQ']].map(([ticker,exchange])=>{const {identity,calendar}=idx.resolve({ticker,exchange});if(identity.status!=='RESOLVED'||calendar?.status!=='FIXED_MONTH_END_CANDIDATE')return {ticker,status:'NOT_READY'};const doc=read(identity.cik),h=buildCompanyHistoryFromFacts(doc,asOf,identity,calendar);return {ticker,status:h.status,counts:h.counts,legacyParity:ticker==='IONQ'?isDeepStrictEqual(h,baseline(doc,asOf)):null,series:h.series.map(s=>({id:s.id,annual:s.annual.map(({start,end,method})=>({start,end,method})),quarterly:s.quarterly.map(({start,end,method})=>({start,end,method})),points:s.points.length,cumulative:s.cumulative.length}))};}),providerCalls:0,operationalWrites:0,publicationAllowed:false}));
}
