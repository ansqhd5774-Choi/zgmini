// #1883: same-period comparisons from already validated public SEC history only.
// No score, external provider, price, database write or new schedule.
const ids=new Set(['revenue','operatingIncome','parentIncome','consolidatedIncome','basicEps','operatingCashFlow']);
const periods=new Set(['quarterly','annual']);
const shift=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)?String(Number(d.slice(0,4))-1).padStart(4,'0')+d.slice(4):null;
const valid=p=>p&&Number.isFinite(p.value)&&['REPORTED','DERIVED_DIFFERENCE'].includes(p.method);
export function compareIonqHistoryPoint(series,mode,current){
 if(!ids.has(series?.id)||!periods.has(mode)||!current||!Array.isArray(series[mode]))return null;
 const end=shift(current.end),start=shift(current.start);
 if(!end||!start)return null;
 const matches=series[mode].filter(p=>p.end===end&&p.start===start);
 if(matches.length!==1)return null;
 const previous=matches[0];
 if(!valid(current)||!valid(previous))return {previous,current,delta:null,percent:null,status:'MISSING'};
 const raw=current.value-previous.value;
 const delta=series.unit==='USD/shares'?Number(raw.toFixed(8)):raw;
 const a=previous.value,b=current.value;
 let status='ZERO_OR_SIGN_BOUNDARY',percent=null;
 if(a>0&&b>=0){status='PERCENT_COMPARABLE';percent=(b/a-1)*100;}
 else if(a<0&&b>0)status='POSITIVE_TURNAROUND';
 else if(a>=0&&b<0)status='NEGATIVE_TURNAROUND';
 else if(a<0&&b<0)status=delta>0?'NEGATIVE_NARROWED':delta<0?'NEGATIVE_WIDENED':'UNCHANGED_NEGATIVE';
 else if(a===0&&b===0)status='UNCHANGED_ZERO';
 return {previous,current,delta,percent,status};
}
export function summarizeIonqComparisons(history){
 if(!Array.isArray(history?.series))throw Error('IONQ_COMPARISON_INVALID');
 const rows=[];
 for(const s of history.series){
  if(!ids.has(s.id))continue;
  for(const mode of periods){
   const pairs=s[mode].map(p=>compareIonqHistoryPoint(s,mode,p)).filter(Boolean);
   rows.push({id:s.id,mode,total:pairs.length,valid:pairs.filter(p=>p.delta!==null).length,percent:pairs.filter(p=>p.percent!==null).length,missing:pairs.filter(p=>p.delta===null).length});
  }
 }
 const totals=rows.reduce((a,r)=>({total:a.total+r.total,valid:a.valid+r.valid,percent:a.percent+r.percent,missing:a.missing+r.missing}),{total:0,valid:0,percent:0,missing:0});
 return {status:'CANDIDATE',rows,totals,providerCalls:0,operationalWrites:0,publicationAllowed:false};
}
