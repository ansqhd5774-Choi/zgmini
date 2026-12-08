// #1883 D121: additional SEC history and aligned derived candidates, read-only research.
import {withCompanyFactsArchive} from '../../lib/company-facts-archive-readonly.mjs';
import {parseIonqHistory} from '../../lib/ionq-financial-history-public.mjs';
export function buildFundamentalHistory(doc,prior,history,asOf){
 const defs=[['researchDevelopment','ResearchAndDevelopmentExpense','expense'],['capitalExpenditure','PaymentsToAcquirePropertyPlantAndEquipment','ytd'],['currentAssets','AssetsCurrent','balance'],['currentLiabilities','LiabilitiesCurrent','balance'],['stockCompensation','ShareBasedCompensation','ytd']];
 const day=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(Date.parse(s)).toISOString().slice(0,10)===s;
 const invalid=()=>{throw Error('IONQ_FUNDAMENTAL_HISTORY_INPUT_INVALID')};
 if(!day(asOf)||String(doc?.cik).padStart(10,'0')!=='0001824920'||prior?.ticker!=='IONQ'||prior.status!=='CANDIDATE'||prior.asOf!==asOf||history?.ticker!=='IONQ'||history.cik!=='0001824920'||!Array.isArray(history.series)||!Array.isArray(prior.fields)||prior.fields.length!==5||!prior.anchor||!history.anchor||prior.anchor.accession!==history.anchor.accession||prior.anchor.periodEnd!==history.anchor.periodEnd||prior.anchor.filed!==history.anchor.filed)invalid();
 const cutoff=String(Number(asOf.slice(0,4))-3)+'-01-01',ends=['03-31','06-30','09-30','12-31'],starts=['01-01','04-01','07-01','10-01'],forms=['10-Q','10-K','10-Q/A','10-K/A'];
 const series=defs.map(([id,tag,kind])=>{
  const rows=doc.facts?.['us-gaap']?.[tag]?.units?.USD??[];
  if(!Array.isArray(rows)||rows.length>20000)invalid();
  const periods=new Map();
  for(const r of rows){
   if(!Number.isSafeInteger(r?.val)||r.val<0||!day(r.end)||!day(r.filed)||r.end>r.filed||r.filed>asOf||r.end<cutoff||!/^\d{10}-\d{2}-\d{6}$/.test(r.accn??'')||!forms.includes(r.form)||(kind==='balance'?r.start!==undefined:!day(r.start)||r.start>r.end))continue;
   const start=r.start??null,key=JSON.stringify([start,r.end]);
   const row={start,end:r.end,value:r.val,accession:r.accn,filed:r.filed,form:r.form};
   const existing=periods.get(key);
   if(!existing||existing.row.filed<row.filed)periods.set(key,{row,conflict:false});
   else if(existing.row.filed===row.filed){if(existing.row.value!==row.value)existing.conflict=true;else if(row.accession<existing.row.accession)existing.row=row;}
  }
  const points=[...periods.values()].map(({row,conflict})=>{
   const year=row.end.slice(0,4),q=ends.indexOf(row.end.slice(5));
   const standard=q>=0&&(kind==='balance'?row.start===null:kind==='ytd'?row.start===year+'-01-01':row.start===year+'-01-01'||row.start===year+'-'+starts[q]);
   const reason=conflict?'CONFLICT':!standard?'NONSTANDARD_PERIOD':null;
   return {start:row.start,end:row.end,value:reason?null:row.value,method:reason?'MISSING':'REPORTED',reason,sources:reason?[]:[row]};
  }).sort((a,b)=>a.end.localeCompare(b.end)||(a.start??'').localeCompare(b.start??''));
  const old=prior.fields.filter(f=>f.id===id&&f.tag===tag&&f.unit==='USD'&&f.available===1);
  const latest=points.filter(p=>p.start===old[0]?.start&&p.end===old[0]?.end);
  if(old.length!==1||latest.length!==1||latest[0].value!==old[0].value||latest[0].sources[0]?.accession!==prior.anchor.accession||latest[0].sources[0]?.filed!==prior.anchor.filed)invalid();
  return {id,tag,kind,unit:'USD',points,priorPeriods:old[0].historicalPeriods,observedPeriods:points.length,validPeriods:points.filter(p=>p.value!==null).length};
 });
 const get=id=>series.find(s=>s.id===id).points;
 const existing=(id,groups)=>{const s=history.series.filter(s=>s.id===id&&s.unit==='USD');if(s.length!==1)invalid();return [...new Map(groups.flatMap(k=>s[0][k]??[]).map(p=>[JSON.stringify([p.start,p.end]),p])).values()];};
 const good=p=>p?.method==='REPORTED'&&Number.isSafeInteger(p.value)&&p.sources?.length===1;
 const same=(a,b)=>good(a)&&good(b)&&a.sources[0].accession===b.sources[0].accession&&a.sources[0].filed===b.sources[0].filed&&a.sources[0].form===b.sources[0].form;
 const combine=(id,left,right,unit,calc,denom=false)=>({id,unit,points:left.map(a=>{
  const matches=right.filter(b=>b.start===a.start&&b.end===a.end),b=matches[0];
  let reason=matches.length!==1||!good(a)||!good(b)?'MISSING_INPUT':!same(a,b)?'FILING_MISMATCH':denom&&b.value<=0?'NONPOSITIVE_DENOMINATOR':null;
  let value=reason?null:calc(a.value,b.value);
  if(!reason&&(!Number.isFinite(value)||unit==='USD'&&!Number.isSafeInteger(value))){reason='INVALID_RESULT';value=null;}
  return {start:a.start,end:a.end,value,reason,sources:reason?[]:[a.sources[0],b.sources[0]]};
 })});
 const derived=[
  combine('researchIntensity',get('researchDevelopment').filter(p=>p.start?.endsWith('-01-01')&&p.end.endsWith('-12-31')||p.start?.slice(5)===starts[ends.indexOf(p.end.slice(5))]),existing('revenue',['quarterly','annual']),'percent',(a,b)=>a/b*100,true),
  combine('freeCashFlow',get('capitalExpenditure'),existing('operatingCashFlow',['cumulative','annual']),'USD',(a,b)=>b-a),
  combine('currentRatio',get('currentAssets'),get('currentLiabilities'),'multiple',(a,b)=>a/b,true),
  combine('netWorkingCapital',get('currentAssets'),get('currentLiabilities'),'USD',(a,b)=>a-b)
 ];
 const all=series.flatMap(s=>s.points),d=derived.flatMap(s=>s.points);
 return {status:'CANDIDATE',ticker:'IONQ',asOf,series,derived,counts:{priorPeriods:series.reduce((n,s)=>n+s.priorPeriods,0),observed:all.length,valid:all.filter(p=>p.value!==null).length,missing:all.filter(p=>p.value===null).length,derivedTotal:d.length,derivedValid:d.filter(p=>p.value!==null).length,derivedMissing:d.filter(p=>p.value===null).length},providerCalls:0,operationalWrites:0,publicationAllowed:false};
}
export function inspectStoredFundamentalHistory(file,prior,history,asOf){const canonical=parseIonqHistory(history,asOf);if(!canonical)throw Error('IONQ_FUNDAMENTAL_RETAINED_HISTORY_INVALID');return withCompanyFactsArchive(file,read=>buildFundamentalHistory(read('0001824920'),prior,canonical,asOf));}
