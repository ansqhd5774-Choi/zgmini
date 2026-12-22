import {CREDIT_MACRO_SCHEMA,CREDIT_MACRO_METHOD,CREDIT_MACRO_GROUPS,CREDIT_MACRO_SERIES,creditMacroDate as day} from './credit-macro-registry.mjs';
const finite=n=>typeof n==='number'&&Number.isFinite(n);
const shift=(date,days)=>new Date(Date.parse(date+'T00:00:00Z')+days*86400000).toISOString().slice(0,10);
const monthEnd=date=>new Date(Date.UTC(Number(date.slice(0,4)),Number(date.slice(5,7)),0)).toISOString().slice(0,10);
const addMonths=(date,n)=>new Date(Date.UTC(Number(date.slice(0,4)),Number(date.slice(5,7))-1+n,1)).toISOString().slice(0,10);
function latest(rows){return rows.findLast(r=>finite(r.value))??null;}
function lastAt(rows,date){const p=rows.findLast(r=>r.date<=date&&finite(r.value));return p&&(Date.parse(date)-Date.parse(p.date))/86400000<=7?p:null;}
function publicTrend(rows,frequency){
 const limit=frequency==='MONTHLY'?120:frequency==='QUARTERLY'?80:frequency==='WEEKLY'?156:370;
 return rows.slice(-limit).map(p=>({date:p.date,value:finite(p.value)?p.value:null}));
}
function monthlyLastObservations(rows){
 const months=new Map();for(const p of rows)months.set(p.date.slice(0,7),{date:p.date,value:p.value});return [...months.values()].slice(-600);
}
function metric(id,name,unit,frequency,trend,family,method){return {id,name,unit,frequency,family,method,trend,observationDate:latest(trend)?.date??null,value:latest(trend)?.value??null};}
export function deriveCreditMacro(input){
 const get=id=>input[id]??[],out=[];
 const difference=(id,name,a,b,family)=>{
  const left=new Map(get(a).map(p=>[p.date,p.value])),right=new Map(get(b).map(p=>[p.date,p.value]));
  const dates=[...new Set([...left.keys(),...right.keys()])].sort();
  out.push(metric(id,name,'bp','DAILY',dates.map(date=>({date,value:finite(left.get(date))&&finite(right.get(date))?(left.get(date)-right.get(date))*100:null})),family,a+' − '+b+' (같은 관측일, %p × 100)'));
 };
 difference('CP_SPREAD_30D','30일 CP A2/P2−AA','RIFSPPNA2P2D30NB','RIFSPPNAAD30NB','CP_CREDIT');
 difference('CP_SPREAD_90D','90일 CP A2/P2−AA','RIFSPPNA2P2D90NB','DCPN3M','CP_CREDIT');
 difference('CMT_10Y_2Y','국채 10년−2년','CMT_10Y','CMT_2Y','YIELD_CURVE');
 difference('CMT_10Y_3M','국채 10년−3개월','CMT_10Y','CMT_3M','YIELD_CURVE');
 for(const [id,name]of[['RIFSPPNAAD30NB','30일 AA CP'],['RIFSPPNA2P2D30NB','30일 A2/P2 CP'],['DCPN3M','90일 AA CP'],['RIFSPPNA2P2D90NB','90일 A2/P2 CP']])difference(id+'_IORB',name+'−IORB',id,'IORB','POLICY_SPREAD');
 for(const maturity of[2,5,10,30]){
  const buckets=new Map();for(const p of get('CMT_'+maturity+'Y'))if(finite(p.value)){const key=monthEnd(p.date);const b=buckets.get(key)??[];b.push(p);buckets.set(key,b);}
  for(const kind of['AVG','EOM']){
   const trend=get('HQM_'+kind+'_'+maturity+'Y').map(p=>{const b=buckets.get(p.date);return {date:p.date,value:finite(p.value)&&b?.length?(p.value-(kind==='AVG'?b.reduce((n,x)=>n+x.value,0)/b.length:b.at(-1).value))*100:null};});
   out.push(metric('HQM_SPREAD_'+kind+'_'+maturity+'Y','HQM '+maturity+'년 '+(kind==='AVG'?'월평균':'월말')+'−국채','bp','MONTHLY',trend,'HQM_CREDIT',kind==='AVG'?'동월 HQM Par − 동월 CMT 영업일 평균':'월말 HQM Par − 동월 마지막 유효 CMT'));
  }
 }
 for(const id of['TOTCI','TOTCINSA']){
  const rows=get(id),values=new Map(rows.map(p=>[p.date,p.value]));
  for(const [suffix,lag,name]of[['WOW',7,'전주'],['YOY',364,'52주']]){
   const trend=rows.map(p=>{const before=values.get(shift(p.date,-lag));return {date:p.date,value:finite(p.value)&&finite(before)&&before!==0?(p.value/before-1)*100:null};});
   out.push(metric(id+'_'+suffix,(id==='TOTCI'?'계절조정':'비계절조정')+' C&I 대출 '+name+' 증감률','%','WEEKLY',trend,'BANK_CREDIT','같은 계열의 '+lag+'일 전 수요일 대비. 결측·0 분모는 계산하지 않음'));
  }
 }
 return out;
}
export function buildCreditMacroSnapshot({rows,groups,now,history}){
 if(!Number.isSafeInteger(now)||now<1||!Array.isArray(rows)||rows.length>300000)throw Error('CREDIT_MACRO_INPUT_INVALID');
 const asOfDate=new Date(now).toISOString().slice(0,10),input={};
 for(const r of rows){if(!Object.hasOwn(CREDIT_MACRO_SERIES,r.seriesId)||!day(r.observationDate)||(r.value!==null&&!finite(r.value)))throw Error('CREDIT_MACRO_INPUT_INVALID');if(r.observationDate<=asOfDate)(input[r.seriesId]??=[]).push({date:r.observationDate,value:r.value});}
 for(const points of Object.values(input))points.sort((a,b)=>a.date.localeCompare(b.date));
 const datasets=Object.entries(CREDIT_MACRO_GROUPS).map(([id,s])=>{
  const meta=groups[id]??{},series=Object.values(CREDIT_MACRO_SERIES).filter(r=>r.group===id),available=series.map(r=>latest(input[r.id]??[])).filter(Boolean),observationDate=available.map(r=>r.date).sort().at(-1)??null;
  const age=observationDate?Math.floor((Date.parse(asOfDate)-Date.parse(observationDate))/86400000):null;
  const status=!available.length?'UNAVAILABLE':meta.status==='SOURCE_FAILED'?'SOURCE_FAILED':available.length<series.length?'PARTIAL':age>s.maxAgeDays?'STALE':'READY';
  return {id,name:s.name,authority:s.authority,sourceUrl:s.url,frequency:s.frequency,lag:s.lag,status,observationDate,retrievedAt:meta.lastSuccessAt??null,lastAttemptAt:meta.lastAttemptAt??null,sourceAsOfDate:meta.sourceAsOfDate??null,revisions:Number.isSafeInteger(meta.revisions)?meta.revisions:0,seriesCount:available.length,expectedSeriesCount:series.length};
 });
 const series=Object.values(CREDIT_MACRO_SERIES).map(s=>{
  const points=input[s.id]??[],last=latest(points),age=last?(Date.parse(asOfDate)-Date.parse(last.date))/86400000:null;
  return {id:s.id,group:s.group,name:s.name,unit:s.unit,frequency:s.frequency,sourceUrl:s.sourceUrl,observationDate:last?.date??null,value:last?.value??null,status:!last?'UNAVAILABLE':age>s.maxAgeDays?'STALE':'READY',trend:publicTrend(points,s.frequency)};
 });
 const familySources={CP_CREDIT:['cp'],YIELD_CURVE:['cmt'],HQM_CREDIT:['hqm','cmt'],POLICY_SPREAD:['cp','iorb'],BANK_CREDIT:['h8']};
 const allDerived=deriveCreditMacro(input),derived=allDerived.map(m=>{
  const sourceGroups=familySources[m.family],states=datasets.filter(d=>sourceGroups.includes(d.id)).map(d=>d.status);
  const status=!finite(m.value)?'UNAVAILABLE':states.includes('SOURCE_FAILED')?'SOURCE_FAILED':states.includes('STALE')?'STALE':states.some(s=>s!=='READY')?'PARTIAL':'READY';
  return {...m,sourceGroups,trend:publicTrend(m.trend,m.frequency),status,...(m.family==='YIELD_CURVE'?{longTrend:monthlyLastObservations(m.trend),longTrendSampling:'LAST_OBSERVED_PER_MONTH'}:{})};
 });
 const loan=allDerived.find(m=>m.id==='TOTCI_YOY')?.trend??[];
 const creditSupply=(input.DRTSCILM??[]).slice(-40).map(p=>({quarter:p.date,standardsPercent:p.value,loanGrowthAtQuarterStart:lastAt(loan,p.date)?.value??null,loanGrowthAfterOneQuarter:addMonths(p.date,3)<=asOfDate?lastAt(loan,addMonths(p.date,3))?.value??null:null,loanGrowthAfterTwoQuarters:addMonths(p.date,6)<=asOfDate?lastAt(loan,addMonths(p.date,6))?.value??null:null}));
 const weekly=allDerived.find(m=>m.id==='TOTCI_WOW'),flags=[];
 if(finite(weekly?.value)&&Math.abs(weekly.value)>0.5)flags.push({code:'H8_FOOTNOTE_REVIEW',date:weekly.observationDate,value:weekly.value,sourceUrl:'https://www.federalreserve.gov/releases/h8/h8notes.htm'});
 const ready=datasets.filter(d=>d.status==='READY').length;
 return {schema:CREDIT_MACRO_SCHEMA,methodologyVersion:CREDIT_MACRO_METHOD,status:ready===8?'READY':ready?'PARTIAL':'UNAVAILABLE',asOfDate,calculatedAt:new Date(now).toISOString(),historyMode:'CURRENT_VINTAGE_ONLY',releaseDateVerified:false,scoreIncluded:false,datasets,series,derived,creditSupply,flags,backfill:{status:history?.status??'BACKLOG',nextTreasuryYear:history?.nextYear??1990},methodologyBreaks:[{date:'2021-12-06',code:'TREASURY_MONOTONE_CONVEX_SPLINE'}]};
}
export function validCreditMacroSnapshot(v){
 const validLong=s=>!Object.hasOwn(s,'longTrend')||(['CMT_10Y_2Y','CMT_10Y_3M'].includes(s.id)&&s.longTrendSampling==='LAST_OBSERVED_PER_MONTH'&&Array.isArray(s.longTrend)&&s.longTrend.length<=600&&s.longTrend.every((p,i)=>day(p.date)&&p.date<=v.asOfDate&&(i===0||s.longTrend[i-1].date<p.date)&&(p.value===null||finite(p.value))));
 return v?.schema===CREDIT_MACRO_SCHEMA&&v.methodologyVersion===CREDIT_MACRO_METHOD&&['READY','PARTIAL','UNAVAILABLE'].includes(v.status)&&day(v.asOfDate)&&typeof v.calculatedAt==='string'&&Number.isFinite(Date.parse(v.calculatedAt))&&v.scoreIncluded===false&&v.historyMode==='CURRENT_VINTAGE_ONLY'&&Array.isArray(v.datasets)&&v.datasets.length===8&&Array.isArray(v.series)&&v.series.length===Object.keys(CREDIT_MACRO_SERIES).length&&new Set(v.series.map(s=>s.id)).size===v.series.length&&v.series.every(s=>Object.hasOwn(CREDIT_MACRO_SERIES,s.id)&&s.sourceUrl===CREDIT_MACRO_SERIES[s.id].sourceUrl&&Array.isArray(s.trend)&&s.trend.length<=370&&s.trend.every((p,i)=>day(p.date)&&p.date<=v.asOfDate&&(i===0||s.trend[i-1].date<p.date)&&(p.value===null||finite(p.value))))&&Array.isArray(v.derived)&&v.derived.length===20&&v.derived.every(s=>Array.isArray(s.trend)&&s.trend.length<=370&&validLong(s)&&s.trend.every((p,i)=>day(p.date)&&p.date<=v.asOfDate&&(i===0||s.trend[i-1].date<p.date)&&(p.value===null||finite(p.value))))&&JSON.stringify(v).length<=850000;
}
