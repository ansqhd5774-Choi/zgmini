// #1883 D119: single IONQ stored archive, no new provider or publication.
import {withCompanyFactsArchive} from '../../lib/company-facts-archive-readonly.mjs';
import {buildIonqFilingCandidate} from '../../lib/ionq-filing-candidate.mjs';
export function inspectFundamentalFields(doc,anchor,asOf){
 const defs=[['researchDevelopment','ResearchAndDevelopmentExpense','quarter'],['capitalExpenditure','PaymentsToAcquirePropertyPlantAndEquipment','ytd'],['currentAssets','AssetsCurrent','balance'],['currentLiabilities','LiabilitiesCurrent','balance'],['stockCompensation','ShareBasedCompensation','ytd']];
 const day=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(Date.parse(s)).toISOString().slice(0,10)===s;
 if(!day(asOf)||String(doc?.cik).padStart(10,'0')!=='0001824920'||anchor?.ticker!=='IONQ'||!day(anchor.periodEnd)||!day(anchor.filed)||anchor.periodEnd>anchor.filed||anchor.filed>asOf||!/^\d{10}-\d{2}-\d{6}$/.test(anchor.accession??'')||!['10-K','10-Q','10-K/A','10-Q/A'].includes(anchor.form))throw Error('IONQ_FUNDAMENTAL_IDENTITY_INVALID');
 const end=anchor.periodEnd,y=end.slice(0,4),qstarts={'03-31':'01-01','06-30':'04-01','09-30':'07-01','12-31':'10-01'};
 const annual=anchor.form.startsWith('10-K'),qstart=qstarts[end.slice(5)];
 if(!qstart||annual!==end.endsWith('-12-31'))throw Error('IONQ_FUNDAMENTAL_PERIOD_INVALID');
 const cutoff=String(Number(y)-3)+'-01-01';
 const fields=defs.map(([id,tag,kind])=>{
  const rows=doc.facts?.['us-gaap']?.[tag]?.units?.USD;
  const all=(Array.isArray(rows)?rows:[]).filter(r=>Number.isSafeInteger(r?.val)&&r.val>=0&&day(r.end)&&day(r.filed)&&r.end<=r.filed&&r.filed<=asOf&&r.end>=cutoff&&/^\d{10}-\d{2}-\d{6}$/.test(r.accn??'')&&['10-Q','10-K','10-Q/A','10-K/A'].includes(r.form)&&(kind==='balance'?r.start===undefined:day(r.start)&&r.start<=r.end));
  const start=kind==='balance'?null:y+'-'+(kind==='ytd'||annual?'01-01':qstart);
  const exact=all.filter(r=>r.accn===anchor.accession&&r.filed===anchor.filed&&r.form===anchor.form&&r.end===end&&(r.start??null)===start);
  const values=new Set(exact.map(r=>r.val)),available=Number(values.size===1);
  return {id,tag,unit:'USD',kind,available,value:available?exact[0].val:null,start,end,reason:available?null:values.size>1?'CONFLICT':'NOT_REPORTED',source:available?{accession:anchor.accession,filed:anchor.filed,form:anchor.form}:null,historicalPeriods:new Set(all.map(r=>(r.start??'')+'|'+r.end)).size};
 });
 return {status:fields.every(f=>f.available===1)?'CANDIDATE':'PARTIAL',ticker:'IONQ',asOf,anchor:{periodEnd:end,filed:anchor.filed,accession:anchor.accession,form:anchor.form},fields,providerCalls:0,operationalWrites:0,publicationAllowed:false};
}
export function inspectStoredIonqFundamentals(file,asOf){return withCompanyFactsArchive(file,read=>{const doc=read('0001824920');return inspectFundamentalFields(doc,buildIonqFilingCandidate(doc,asOf),asOf);});}
