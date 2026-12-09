// #1883: display-only TTM from validated SEC history. No IO or market data.
import {historyFiscalPeriod} from './company-history-display.mjs';
export function buildTtmFromCanonical(history){
 const ids=['revenue','operatingIncome','parentIncome','consolidatedIncome','operatingCashFlow'];
 const quarterIndex=p=>{const q=historyFiscalPeriod(history,p?.end);return q&&q.quarterStart===p.start?q.fiscalYear*4+q.quarter-1:null;};
 const good=p=>p&&Number.isSafeInteger(p.value)&&['REPORTED','DERIVED_DIFFERENCE'].includes(p.method)&&Array.isArray(p.sources)&&p.sources.length>0;
 const series=ids.map(id=>{
  const s=history.series.find(x=>x.id===id),q=s?.unit==='USD'?(s.quarterly??[]):[],byIndex=new Map(q.map(p=>[quarterIndex(p),p])),annual=s?.annual??[];
  const points=[];
  for(let i=3;i<q.length;i++){
   const end=q[i],idx=quarterIndex(end),group=Array.from({length:4},(_,j)=>byIndex.get(idx-3+j));
   let reason=null,value=null;
   if(idx===null||group.some(p=>!p))reason='MISSING_QUARTER';
   else if(group.some((p,j)=>j>0&&Date.parse(p.start)-Date.parse(group[j-1].end)!==86400000))reason='MISSING_QUARTER';
   else if(group.some(p=>!good(p)))reason='MISSING_INPUT';
   else{
    const sum=group.reduce((a,p)=>a+p.value,0);
    if(!Number.isSafeInteger(sum))reason='NONFINITE_OR_UNSAFE';
    else if(idx%4===3){
     const a=annual.filter(p=>p.end===end.end);
     if(a.length!==1||!good(a[0]))reason='ANNUAL_UNAVAILABLE';
     else if(a[0].value!==sum)reason='ANNUAL_MISMATCH';
     else value=sum;
    }else value=sum;
   }
   const sources=value===null?[]:[...new Map(group.flatMap(p=>p.sources).map(s=>[s.accession,s])).values()];
   points.push({start:group[0]?.start??null,end:end.end,value,reason,method:value===null?'MISSING':'TTM_QUARTER_SUM',sources});
  }
  return {id,unit:'USD',points};
 });
 const all=series.flatMap(s=>s.points);
 return {status:'CANDIDATE',ticker:history.ticker,asOf:history.asOf,series,count:{total:all.length,valid:all.filter(p=>p.value!==null).length,missing:all.filter(p=>p.value===null).length},providerCalls:0,operationalWrites:0,publicationAllowed:false};
}
