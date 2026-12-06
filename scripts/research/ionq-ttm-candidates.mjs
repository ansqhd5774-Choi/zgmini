// #1883: TTM candidates from existing public SEC history; no new provider, D1 or UI.
import {parseIonqHistory} from '../../lib/ionq-financial-history-public.mjs';
function buildTtmFromCanonical(history){
 const ids=['revenue','operatingIncome','parentIncome','consolidatedIncome','operatingCashFlow'];
 const qends=['03-31','06-30','09-30','12-31'],qstarts=['01-01','04-01','07-01','10-01'];
 const quarterIndex=p=>{const q=qends.indexOf(p?.end?.slice(5));const y=Number(p?.end?.slice(0,4));return q>=0&&Number.isInteger(y)&&y>=1900&&p.start===String(y)+'-'+qstarts[q]?y*4+q:null;};
 const good=p=>p&&Number.isSafeInteger(p.value)&&['REPORTED','DERIVED_DIFFERENCE'].includes(p.method)&&Array.isArray(p.sources)&&p.sources.length>0;
 const series=ids.map(id=>{
  const s=history.series.find(x=>x.id===id),q=s?.quarterly??[],byIndex=new Map(q.map(p=>[quarterIndex(p),p])),annual=s?.annual??[];
  const points=[];
  for(let i=3;i<q.length;i++){
   const end=q[i],idx=quarterIndex(end),group=Array.from({length:4},(_,j)=>byIndex.get(idx-3+j));
   let reason=null,value=null;
   if(idx===null||group.some(p=>!p))reason='MISSING_QUARTER';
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
   points.push({start:group[0]?.start??null,end:end.end,value,reason,method:value===null?'MISSING':'TTM_QUARTER_SUM'});
  }
  return {id,unit:'USD',points};
 });
 const all=series.flatMap(s=>s.points);
 return {status:'CANDIDATE',ticker:history.ticker,asOf:history.asOf,series,count:{total:all.length,valid:all.filter(p=>p.value!==null).length,missing:all.filter(p=>p.value===null).length},providerCalls:0,operationalWrites:0,publicationAllowed:false};
}
export function buildIonqTtmCandidates(history){
 const canonical=parseIonqHistory(history,history?.asOf);
 if(!canonical)throw Error('IONQ_TTM_HISTORY_INVALID');
 return buildTtmFromCanonical(canonical);
}
