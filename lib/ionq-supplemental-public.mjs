// #1883: bounded SEC supplemental public contract. No operational writes.
export const IONQ_SUPPLEMENTAL_KEY='public:company:ionq:supplemental:v1';
export function projectSupplemental(candidate,anchor,asOf){
 const defs=[['researchDevelopment','ResearchAndDevelopmentExpense','expense'],['capitalExpenditure','PaymentsToAcquirePropertyPlantAndEquipment','ytd'],['currentAssets','AssetsCurrent','balance'],['currentLiabilities','LiabilitiesCurrent','balance'],['stockCompensation','ShareBasedCompensation','ytd']];
 const day=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(Date.parse(s)).toISOString().slice(0,10)===s;
 const acc=s=>/^\d{10}-\d{2}-\d{6}$/.test(s??'');
 const forms=['10-Q','10-K','10-Q/A','10-K/A'],ends=['03-31','06-30','09-30','12-31'],starts=['01-01','04-01','07-01','10-01'];
 if(!day(asOf)||candidate?.ticker!=='IONQ'||candidate.status!=='CANDIDATE'||!day(candidate.asOf)||candidate.asOf>asOf||!anchor||!day(anchor.periodEnd)||!day(anchor.filed)||anchor.periodEnd>anchor.filed||anchor.filed>candidate.asOf||!acc(anchor.accession)||!forms.includes(anchor.form)||!Array.isArray(candidate.series)||candidate.series.length!==5)return null;
 const first=String(Number(candidate.asOf.slice(0,4))-3),series=[];
 for(const [id,tag,kind] of defs){
  const matches=candidate.series.filter(s=>s.id===id&&s.tag===tag&&s.kind===kind&&s.unit==='USD');
  if(matches.length!==1||!Array.isArray(matches[0].points)||matches[0].points.length>40)return null;
  const points=[],seen=new Set();
  for(const p of matches[0].points){
   if(!day(p?.end)||p.end>anchor.periodEnd||p.end.slice(0,4)<first||!(p.start===null||day(p.start)&&p.start<=p.end)||!Array.isArray(p.sources))return null;
   const q=ends.indexOf(p.end.slice(5)),year=p.end.slice(0,4),standard=q>=0&&(kind==='balance'?p.start===null:kind==='ytd'?p.start===year+'-01-01':p.start===year+'-01-01'||p.start===year+'-'+starts[q]);
   const key=JSON.stringify([p.start,p.end]);if(seen.has(key))return null;seen.add(key);
   if(!standard){if(p.value!==null||p.method!=='MISSING'||p.reason!=='NONSTANDARD_PERIOD'||p.sources.length)return null;continue;}
   if(p.value===null){if(p.method!=='MISSING'||p.reason!=='CONFLICT'||p.sources.length)return null;points.push({start:p.start,end:p.end,value:null,method:'MISSING',reason:'CONFLICT',sources:[]});continue;}
   if(!Number.isSafeInteger(p.value)||p.value<0||p.method!=='REPORTED'||p.reason!==null||p.sources.length!==1)return null;
   const s=p.sources[0];if(!acc(s?.accession)||!day(s.filed)||s.filed<p.end||s.filed>candidate.asOf||!forms.includes(s.form)||s.start!==p.start||s.end!==p.end||s.value!==p.value)return null;
   points.push({start:p.start,end:p.end,value:p.value,method:'REPORTED',sources:[{accession:s.accession,filed:s.filed,form:s.form,start:s.start,end:s.end,value:s.value}]});
  }
  points.sort((a,b)=>a.end.localeCompare(b.end)||(a.start??'').localeCompare(b.start??''));
  const start=kind==='balance'?null:anchor.periodEnd.slice(0,4)+'-'+(kind==='ytd'||anchor.form.startsWith('10-K')?'01-01':starts[ends.indexOf(anchor.periodEnd.slice(5))]);
  const latest=points.filter(p=>p.start===start&&p.end===anchor.periodEnd&&p.value!==null&&p.sources[0].accession===anchor.accession&&p.sources[0].filed===anchor.filed&&p.sources[0].form===anchor.form);
  if(latest.length!==1)return null;
  series.push({id,tag,kind,unit:'USD',points});
 }
 return {schema:'ZGMINI_IONQ_SUPPLEMENTAL_V1',ticker:'IONQ',asOf:candidate.asOf,anchor:{periodEnd:anchor.periodEnd,filed:anchor.filed,accession:anchor.accession,form:anchor.form},series};
}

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
export function canonicalSupplementalInputs(body){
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

export function parseIonqSupplemental(body,asOf){
 try{
  if(body?.schema!=='ZGMINI_IONQ_SUPPLEMENTAL_V1')return null;
  const series=body.series.map(s=>({...s,points:s.points.map(p=>({...p,reason:p.method==='REPORTED'?null:p.reason}))}));
  const direct=projectSupplemental({status:'CANDIDATE',ticker:body.ticker,asOf:body.asOf,series},body.anchor,asOf);
  if(!direct)return null;
  const inputs=canonicalSupplementalInputs({...direct,inputs:body.inputs});
  if(!inputs)return null;
  const next={...direct,inputs};
  // Exact canonical allowlist, including absence of research metadata.
  if(JSON.stringify(next)!==JSON.stringify(body))return null;
  const metrics=buildSupplementalMetrics(next);
  if(!metrics||metrics.some(s=>!s.points.some(p=>p.end===next.anchor.periodEnd&&p.value!==null)))return null;
  return next;
 }catch{return null;}
}
export async function readIonqSupplemental(db,now=Date.now()){
 if(!db?.prepare||!Number.isSafeInteger(now)||now<1)return null;
 try{
  const r=await db.prepare('SELECT body,stored_at FROM market_public_snapshots_v1 WHERE snapshot_key=?').bind(IONQ_SUPPLEMENTAL_KEY).first();
  if(!r||!Number.isSafeInteger(Number(r.stored_at))||Number(r.stored_at)<1||Number(r.stored_at)>now)return null;
  return parseIonqSupplemental(JSON.parse(r.body),new Date(now).toISOString().slice(0,10));
 }catch{return null;}
}
