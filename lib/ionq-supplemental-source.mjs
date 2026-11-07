// #1883: prepare supplemental snapshot from one local CompanyFacts entry.
// Seven bounded USD tags, same filing per derived input; no network or writes.
import {withCompanyFactsArchive} from './company-facts-archive-readonly.mjs';
import {buildIonqFilingCandidate} from './ionq-filing-candidate.mjs';
import {projectSupplemental,canonicalSupplementalInputs,parseIonqSupplemental} from './ionq-supplemental-public.mjs';
const defs=[['researchDevelopment','ResearchAndDevelopmentExpense','expense'],['capitalExpenditure','PaymentsToAcquirePropertyPlantAndEquipment','ytd'],['currentAssets','AssetsCurrent','balance'],['currentLiabilities','LiabilitiesCurrent','balance'],['stockCompensation','ShareBasedCompensation','ytd']];
const day=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(Date.parse(s)).toISOString().slice(0,10)===s;
const ends=['03-31','06-30','09-30','12-31'],starts=['01-01','04-01','07-01','10-01'];
const key=(start,end)=>JSON.stringify([start,end]);
const tuple=r=>({accession:r.accn,filed:r.filed,form:r.form,start:r.start??null,end:r.end,value:r.val});
const point=r=>({start:r.start,end:r.end,value:r.value,method:'REPORTED',sources:[r]});
function indexTag(doc,tag,kind,asOf,anchor){
 const rows=doc.facts?.['us-gaap']?.[tag]?.units?.USD??[];
 if(!Array.isArray(rows)||rows.length>20000)throw Error('IONQ_SUPPLEMENTAL_SOURCE_LIMIT');
 const first=String(Number(asOf.slice(0,4))-3),map=new Map();
 for(const r of rows){
  if(!Number.isSafeInteger(r?.val)||(kind!=='cfo'&&r.val<0)||!day(r.end)||!day(r.filed)||r.end>r.filed||r.filed>asOf||r.end>anchor.periodEnd||r.end.slice(0,4)<first||!/^\d{10}-\d{2}-\d{6}$/.test(r.accn??'')||!['10-Q','10-K','10-Q/A','10-K/A'].includes(r.form))continue;
  const year=r.end.slice(0,4),q=ends.indexOf(r.end.slice(5));
  if(q<0||!(kind==='balance'?r.start===undefined:(kind==='ytd'||kind==='cfo')?r.start===year+'-01-01':kind==='revenue'?(r.start===year+'-'+starts[q]||q===3&&r.start===year+'-01-01'):(r.start===year+'-01-01'||r.start===year+'-'+starts[q])))continue;
  const k=key(r.start??null,r.end),list=map.get(k)??[];
  list.push(tuple(r));map.set(k,list);
 }
 return map;
}
function latest(rows){
 const filed=rows.map(r=>r.filed).sort().at(-1),same=rows.filter(r=>r.filed===filed);
 if(!same.length||new Set(same.map(r=>r.value)).size!==1)return null;
 return same.sort((a,b)=>a.accession.localeCompare(b.accession)||a.form.localeCompare(b.form))[0];
}
export function buildIonqSupplementalFromFacts(doc,asOf){
 if(!day(asOf)||String(doc?.cik).padStart(10,'0')!=='0001824920'||!doc.facts)throw Error('IONQ_SUPPLEMENTAL_SOURCE_INVALID');
 const filing=buildIonqFilingCandidate(doc,asOf);
 if(!filing.periodEnd)return null;
 const anchor={periodEnd:filing.periodEnd,filed:filing.filed,accession:filing.accession,form:filing.form};
 const series=defs.map(([id,tag,kind])=>{
  const points=[...indexTag(doc,tag,kind,asOf,anchor).values()].map(rows=>{
   const r=latest(rows);
   return r?{...point(r),reason:null}:{start:rows[0].start,end:rows[0].end,value:null,method:'MISSING',reason:'CONFLICT',sources:[]};
  });
  return {id,tag,kind,unit:'USD',points};
 });
 const direct=projectSupplemental({status:'CANDIDATE',ticker:'IONQ',asOf,series},anchor,asOf);
 if(!direct)return null;
 const inputs=[['revenue','RevenueFromContractWithCustomerExcludingAssessedTax','revenue','researchDevelopment'],['operatingCashFlow','NetCashProvidedByUsedInOperatingActivities','cfo','capitalExpenditure']].map(([id,tag,kind,left])=>{
  const idx=indexTag(doc,tag,kind,asOf,anchor),points=[];
  for(const p of direct.series.find(s=>s.id===left).points){
   if(p.method!=='REPORTED')continue;
   if(kind==='revenue'&&!(p.start.slice(5)===starts[ends.indexOf(p.end.slice(5))]||p.start.endsWith('-01-01')&&p.end.endsWith('-12-31')))continue;
   const rows=idx.get(key(p.start,p.end))??[],recent=latest(rows),s=p.sources[0];
   const exact=rows.filter(r=>r.accession===s.accession&&r.filed===s.filed&&r.form===s.form);
   if(!recent||!exact.length||new Set(exact.map(r=>r.value)).size!==1||exact[0].value!==recent.value)continue;
   points.push(point(exact[0]));
  }
  return {id,tag,unit:'USD',points};
 });
 const canonical=canonicalSupplementalInputs({...direct,inputs});
 return canonical?parseIonqSupplemental({...direct,inputs:canonical},asOf):null;
}
export function readIonqSupplementalSource(file,asOf){
 return withCompanyFactsArchive(file,read=>buildIonqSupplementalFromFacts(read('0001824920'),asOf));
}
