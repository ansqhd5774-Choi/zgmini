// D124: exact retained SEC sources -> unified candidate; no IO or publication.
import {projectSupplemental} from './ionq-supplemental-contract.mjs';
export function buildSupplementalMetrics(body){
 const get=id=>body.series.find(s=>s.id===id)?.points??[];
 const base=id=>body.inputs.find(s=>s.id===id)?.points??[];
 const starts=['01-01','04-01','07-01','10-01'],ends=['03-31','06-30','09-30','12-31'];
 const defs=[['researchIntensity','percent',get('researchDevelopment').filter(p=>p.start?.slice(5)===starts[ends.indexOf(p.end.slice(5))]||p.start?.endsWith('-01-01')&&p.end.endsWith('-12-31')),base('revenue'),(a,b)=>a/b*100,true],['freeCashFlow','USD',get('capitalExpenditure'),base('operatingCashFlow'),(a,b)=>b-a,false],['currentRatio','multiple',get('currentAssets'),get('currentLiabilities'),(a,b)=>a/b,true],['netWorkingCapital','USD',get('currentAssets'),get('currentLiabilities'),(a,b)=>a-b,false]];
 return defs.map(([id,unit,left,right,calc,denom])=>({id,unit,points:left.map(a=>{
  const matches=right.filter(b=>a.start===b.start&&a.end===b.end),b=matches[0],s=a.sources?.[0],t=b?.sources?.[0];
  let reason=matches.length!==1||a.method!=='REPORTED'||b?.method!=='REPORTED'||!Number.isSafeInteger(a.value)||!Number.isSafeInteger(b?.value)||!s||!t?'MISSING_INPUT':s.accession!==t.accession||s.filed!==t.filed||s.form!==t.form?'FILING_MISMATCH':denom&&b.value<=0?'NONPOSITIVE_DENOMINATOR':null;
  let value=reason?null:calc(a.value,b.value);
  if(!reason&&(!Number.isFinite(value)||unit==='USD'&&!Number.isSafeInteger(value))){value=null;reason='INVALID_RESULT';}
  return {start:a.start,end:a.end,value,reason,sources:reason?[]:[s,t]};
 })}));
}
function canonicalSupplementalInputs(body){
 const defs=[['revenue','RevenueFromContractWithCustomerExcludingAssessedTax'],['operatingCashFlow','NetCashProvidedByUsedInOperatingActivities']];
 const first=String(Number(body.asOf.slice(0,4))-3),ends=['03-31','06-30','09-30','12-31'],starts=['01-01','04-01','07-01','10-01'];
 const day=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(Date.parse(s)).toISOString().slice(0,10)===s;
 if(!Array.isArray(body.inputs)||body.inputs.length!==2)return null;
 const result=[];
 for(const [id,tag] of defs){
  const found=body.inputs.filter(s=>s.id===id&&s.tag===tag&&s.unit==='USD');
  if(found.length!==1||!Array.isArray(found[0].points)||found[0].points.length>40)return null;
  const points=[],seen=new Set();
  for(const p of found[0].points){
   if(!day(p?.start)||!day(p.end)||p.start>p.end||p.end>body.anchor.periodEnd||p.end.slice(0,4)<first||!Number.isSafeInteger(p.value)||id==='revenue'&&p.value<0||p.method!=='REPORTED'||p.sources?.length!==1)return null;
   const y=p.end.slice(0,4),q=ends.indexOf(p.end.slice(5)),key=JSON.stringify([p.start,p.end]);if(q<0||seen.has(key)||!(p.start===y+'-01-01'&&(id==='operatingCashFlow'||q===3)||id==='revenue'&&p.start===y+'-'+starts[q]))return null;seen.add(key);
   const s=p.sources[0];if(!/^\d{10}-\d{2}-\d{6}$/.test(s?.accession??'')||!day(s.filed)||s.filed<p.end||s.filed>body.asOf||!['10-Q','10-K','10-Q/A','10-K/A'].includes(s.form)||s.start!==p.start||s.end!==p.end||s.value!==p.value)return null;
   points.push({start:p.start,end:p.end,value:p.value,method:'REPORTED',sources:[{accession:s.accession,filed:s.filed,form:s.form,start:s.start,end:s.end,value:s.value}]});
  }
  points.sort((a,b)=>a.end.localeCompare(b.end)||a.start.localeCompare(b.start));
  result.push({id,tag,unit:'USD',points});
 }
 return result;
}
export function combineRetainedSupplemental(candidate,missing,history,asOf){
 if(candidate?.status!=='CANDIDATE'||missing?.status!=='CANDIDATE'||candidate.ticker!=='IONQ'||missing.ticker!=='IONQ'||missing.asOf!==candidate.asOf||history?.ticker!=='IONQ'||history.cik!=='0001824920'||!Array.isArray(missing.results)||!Array.isArray(candidate.derived))return null;
 const anchor={...history.anchor,form:candidate.series.find(s=>s.id==='currentAssets')?.points.find(p=>p.end===history.anchor.periodEnd)?.sources[0]?.form};
 const direct=projectSupplemental(candidate,anchor,asOf);if(!direct)return null;
 const defs=[['revenue','RevenueFromContractWithCustomerExcludingAssessedTax','researchIntensity',['quarterly','annual']],['operatingCashFlow','NetCashProvidedByUsedInOperatingActivities','freeCashFlow',['cumulative','annual']]];
 const inputs=[];
 for(const [id,tag,metric,groups] of defs){
  const source=history.series.find(s=>s.id===id&&s.tag===tag&&s.unit==='USD'),old=candidate.derived.find(s=>s.id===metric);if(!source||!old)return null;
  const wanted=old.points.map(p=>JSON.stringify([p.start,p.end]));
  const map=new Map();
  const signature=p=>JSON.stringify([p.start,p.end,p.value,p.method,p.sources.map(s=>[s.accession,s.filed,s.form,s.start,s.end,s.value])]);
  for(const p of groups.flatMap(k=>source[k]??[])){
   const key=JSON.stringify([p.start,p.end]);if(!wanted.includes(key)||p.method!=='REPORTED')continue;
   if(map.has(key)&&signature(map.get(key))!==signature(p))return null;map.set(key,p);
  }
  for(const x of missing.results.filter(r=>r.id===metric)){
   const key=JSON.stringify([x.start,x.end]),prior=old.points.filter(p=>p.start===x.start&&p.end===x.end);
   if(prior.length!==1||prior[0].value!==null||prior[0].reason!=='MISSING_INPUT'||map.has(key)||x.available!==1||x.reason!==null||x.sources?.length!==2)return null;
   const s=x.sources[1];map.set(key,{start:x.start,end:x.end,value:s.value,method:'REPORTED',sources:[s]});
  }
  inputs.push({id,tag,unit:'USD',points:[...map.values()]});
 }
 if(missing.results.length!==candidate.derived.flatMap(s=>s.points).filter(p=>p.value===null&&p.reason==='MISSING_INPUT').length)return null;
 const canonical=canonicalSupplementalInputs({...direct,inputs});if(!canonical)return null;
 const body={...direct,inputs:canonical},metrics=buildSupplementalMetrics(body);
 for(const s of metrics)for(const p of s.points){
  const old=candidate.derived.find(x=>x.id===s.id)?.points.find(x=>x.start===p.start&&x.end===p.end);
  const expected=old?.value===null?missing.results.find(x=>x.id===s.id&&x.start===p.start&&x.end===p.end):old;
  if(!expected||p.value!==expected.value||p.reason!==expected.reason||p.value!==null&&JSON.stringify(p.sources.map(x=>[x.accession,x.filed,x.form,x.start,x.end,x.value]))!==JSON.stringify(expected.sources.map(x=>[x.accession,x.filed,x.form,x.start,x.end,x.value])))return null;
 }
 return {body,metrics};
}
export function verifySupplementalIntegration(candidate,missing,history){const v=combineRetainedSupplemental(candidate,missing,history,candidate.asOf);if(!v)throw Error('IONQ_SUPPLEMENTAL_INTEGRATION_INVALID');return {status:'CANDIDATE',...v,providerCalls:0,operationalWrites:0,publicationAllowed:false};}
