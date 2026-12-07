// D123: supplemental SEC projection and dry-run plan only. Not a Writer or a public route.
// Caller must authenticate the candidate and anchor and validate canonical remote preimage before any future integration.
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
export function planSupplementalSnapshot(next,current,now){
 const key='public:company:ionq:supplemental:v1',out=status=>({status,key,operationalWrites:0,publicationAllowed:false});
 if(!next||next.schema!=='ZGMINI_IONQ_SUPPLEMENTAL_V1'||next.ticker!=='IONQ'||!Number.isSafeInteger(now)||now<1)return out('INVALID');
 if(current===null)return {...out('DRY_RUN_INSERT'),expected:null};
 if(current?.key!==key||!Number.isSafeInteger(current.storedAt)||current.storedAt<1||current.storedAt>now||!current.body)return out('REMOTE_INVALID_PRESERVED');
 const old=current.body;
 if(old.schema!==next.schema||old.ticker!==next.ticker||!old.anchor||!Array.isArray(old.series))return out('REMOTE_INVALID_PRESERVED');
 if(next.anchor.periodEnd<old.anchor.periodEnd||next.anchor.filed<old.anchor.filed||next.asOf<old.asOf)return out('REMOTE_NEWER_PRESERVED');
 if(JSON.stringify(next.series)===JSON.stringify(old.series))return out('UNCHANGED');
 if(next.anchor.periodEnd===old.anchor.periodEnd&&next.anchor.filed===old.anchor.filed)return out('CONFLICT_PRESERVED');
 const map=new Map(next.series.flatMap(s=>s.points.map(p=>[JSON.stringify([s.id,p.start,p.end]),p]))),first=String(Number(next.asOf.slice(0,4))-3);
 for(const s of old.series)for(const p of s.points){
  if(p.value===null||p.end.slice(0,4)<first)continue;
  const n=map.get(JSON.stringify([s.id,p.start,p.end]));
  if(!n||n.value===null||n.value!==p.value&&n.sources[0].filed<=p.sources[0].filed)return out('HISTORY_REGRESSION_PRESERVED');
 }
 return {...out('DRY_RUN_UPDATE'),expected:{body:old,storedAt:current.storedAt}};
}
