// D249: pure public RPO projection/reader; no publication authority or writes.
import {companySubmissionsNamespace} from './ionq-submissions-public.mjs';
const SCHEMA='ZGMINI_COMPANY_PUBLIC_RPO_V1',TAG='RevenueRemainingPerformanceObligation';
const day=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const forms=new Set(['10-K','10-Q','10-K/A','10-Q/A']);
const maxPoints=512;
export function companyRpoNamespace(i){
 companySubmissionsNamespace(i);
 const suffix=i.exchange.toLowerCase().replace(/ /g,'-')+'-'+i.ticker.toLowerCase()+'-'+i.cik;
 return {key:'public:company:'+suffix+':rpo:v1',ledgerName:'company-rpo-'+suffix+'-publication-ledger.json'};
}
function canonicalPoint(p,asOf,i){
 if(!exact(p,['end','filed','value','status','reason','source'])||!day(p.end)||!day(p.filed)||p.end>p.filed||p.filed>asOf)return null;
 if(p.status==='MISSING'){
  if(p.value!==null||p.reason!=='CONFLICT'||p.source!==null)return null;
  return {end:p.end,filed:p.filed,value:null,status:'MISSING',reason:'CONFLICT',source:null};
 }
 const s=p.source;
 if(p.status!=='REPORTED'||p.reason!==null||!Number.isSafeInteger(p.value)||p.value<0||!exact(s,['accession','filed','form','end','value'])||typeof s.accession!=='string'||!/^\d{10}-\d{2}-\d{6}$/.test(s.accession)||!forms.has(s.form)||s.filed!==p.filed||s.end!==p.end||s.value!==p.value)return null;
 return {end:p.end,filed:p.filed,value:p.value,status:'REPORTED',reason:null,source:{accession:s.accession,filed:s.filed,form:s.form,end:s.end,value:s.value}};
}
export function parseCompanyRpo(b,asOf,i){
 try{
  companyRpoNamespace(i);
  if(!day(asOf)||!exact(b,['schema','ticker','cik','securityKey','asOf','namespace','tag','unit','points'])||b.schema!==SCHEMA||b.ticker!==i.ticker||b.cik!==i.cik||b.securityKey!==i.securityKey||!day(b.asOf)||b.asOf>asOf||b.namespace!=='us-gaap'||b.tag!==TAG||b.unit!=='USD'||!Array.isArray(b.points)||!b.points.length||b.points.length>maxPoints)return null;
  const points=[];
  for(const p of b.points){const row=canonicalPoint(p,b.asOf,i);if(!row||points.length&&row.end<=points.at(-1).end)return null;points.push(row);}
  if(points.at(-1).status!=='REPORTED')return null;
  return {schema:SCHEMA,ticker:i.ticker,cik:i.cik,securityKey:i.securityKey,asOf:b.asOf,namespace:'us-gaap',tag:TAG,unit:'USD',points};
 }catch{return null;}
}
// Projection alone never authorizes publication; Writer must use existing approved effects.
export function projectCompanyRpo(c,asOf,i){
 try{
  companyRpoNamespace(i);
  if(c?.schema!=='ZGMINI_COMPANY_RPO_CANDIDATE_V1'||!['CANDIDATE','PARTIAL'].includes(c.status)||c.publicationAllowed!==false||c.providerCalls!==0||c.operationalWrites!==0||c.ticker!==i.ticker||c.cik!==i.cik||c.securityKey!==i.securityKey||c.issuerKey!==i.issuerKey||c.exchange!==i.exchange||!Array.isArray(c.points)||!c.points.length||c.points.length>maxPoints)return null;
  if(JSON.stringify(c.latest)!==JSON.stringify(c.points.at(-1))||c.reason!==null||c.status!==(c.points.some(p=>p.status==='MISSING')?'PARTIAL':'CANDIDATE'))return null;
  return parseCompanyRpo({schema:SCHEMA,ticker:c.ticker,cik:c.cik,securityKey:c.securityKey,asOf:c.asOf,namespace:c.namespace,tag:c.tag,unit:c.unit,points:c.points},asOf,i);
 }catch{return null;}
}
export async function readCompanyRpo(db,i,now=Date.now()){
 if(!db?.prepare||!Number.isSafeInteger(now)||now<1||now>8640000000000000)return null;
 try{
  const r=await db.prepare('SELECT body,stored_at FROM market_public_snapshots_v1 WHERE snapshot_key=?').bind(companyRpoNamespace(i).key).first();
  const stored=Number(r?.stored_at);
  if(!r||!Number.isSafeInteger(stored)||stored<1||stored>now||typeof r.body!=='string'||r.body.length>524288)return null;
  const b=parseCompanyRpo(JSON.parse(r.body),new Date(now).toISOString().slice(0,10),i);
  return b&&b.asOf<=new Date(stored).toISOString().slice(0,10)?b:null;
 }catch{return null;}
}
// Compare only validated public bodies. Preserve all earlier periods; a correction
// requires a strictly later filing date. Missing/conflicting incoming data cannot erase a value.
export function compareCompanyRpo(next,prior,i,asOf){
 const n=parseCompanyRpo(next,asOf,i),p=parseCompanyRpo(prior,asOf,i);
 if(!n||!p)return 'CONFLICT';
 if(n.asOf<p.asOf||n.points.at(-1).end<p.points.at(-1).end)return 'OLDER';
 const lookup=new Map(n.points.map(x=>[x.end,x]));
 for(const old of p.points){
  const cur=lookup.get(old.end);
  if(!cur)return 'CONFLICT';
  if(cur.filed<old.filed)return 'OLDER';
  if(old.status==='REPORTED'&&cur.status!=='REPORTED')return 'CONFLICT';
  if(cur.filed===old.filed&&JSON.stringify(cur)!==JSON.stringify(old))return 'CONFLICT';
 }
 return JSON.stringify(n.points)===JSON.stringify(p.points)?'UNCHANGED':'NEWER';
}
