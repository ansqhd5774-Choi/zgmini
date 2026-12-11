// #1883 D248: explicit public directory projection, not a listing-universe census.
// Only the existing Writer's approved, successfully published identities may be
// supplied by its trusted caller. This module does not confer operating authority.
import {companyRouteIdentity} from './company-detail-route.mjs';
import {companySubmissionsNamespace,parseCompanySubmissions} from './ionq-submissions-public.mjs';
export const COMPANY_DIRECTORY_KEY='public:company:directory:v1';
const schema='ZGMINI_COMPANY_PUBLIC_DIRECTORY_V1',MAX=10000;
const day=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
const exact=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const entryFor=i=>({ticker:i.ticker,cik:i.cik,exchange:i.exchange});
function canonical(entries){
 if(!Array.isArray(entries)||entries.length>MAX)return null;
 const seen=new Set(),out=[];
 for(const entry of entries){
  if(!exact(entry,['ticker','cik','exchange']))return null;
  const i=companyRouteIdentity(entry);
  if(!i||companySubmissionsNamespace(i).legacy||seen.has(i.securityKey))return null;
  seen.add(i.securityKey);out.push(entryFor(i));
 }
 return out.sort((a,b)=>(a.exchange+'|'+a.ticker).localeCompare(b.exchange+'|'+b.ticker));
}
// The supplied publication readbacks must be actual public rows, not raw SEC input.
export function projectCompanyPublicDirectory({approvedPublication=[],readbacks=[],asOf}={}){
 if(!day(asOf)||!Array.isArray(approvedPublication)||!Array.isArray(readbacks)||approvedPublication.length>MAX||readbacks.length>MAX)return null;
 try{
  const approved=new Map(),ambiguous=new Set(),rows=new Map(),duplicateRows=new Set();
  for(const i of approvedPublication){
   const ns=companySubmissionsNamespace(i);
   if(ns.legacy)continue;
   if(approved.has(i.securityKey)&&approved.get(i.securityKey).cik!==i.cik)ambiguous.add(i.securityKey);
   approved.set(i.securityKey,i);
  }
  for(const row of readbacks){
   if(typeof row?.snapshot_key!=='string')continue;
   if(rows.has(row.snapshot_key))duplicateRows.add(row.snapshot_key);
   rows.set(row.snapshot_key,row);
  }
  const entries=[];
  for(const i of approved.values()){
   if(ambiguous.has(i.securityKey))continue;
   const key=companySubmissionsNamespace(i).key,row=rows.get(key);
   if(!row||duplicateRows.has(key))continue;
   const stamp=Number(row.stored_at);
   if(!Number.isSafeInteger(stamp)||stamp<1||stamp>Date.parse(asOf+'T23:59:59.999Z'))continue;
   let body;try{body=parseCompanySubmissions(JSON.parse(row.body),asOf,i);}catch{continue;}
   if(body&&body.asOf<=new Date(stamp).toISOString().slice(0,10))entries.push(entryFor(i));
  }
  const ordered=canonical(entries);
  return ordered?{schema,asOf,entries:ordered}:null;
 }catch{return null;}
}
export function parseCompanyPublicDirectory(body,asOf){
 try{
  if(!day(asOf)||!exact(body,['schema','asOf','entries'])||body.schema!==schema||!day(body.asOf)||body.asOf>asOf)return null;
  const entries=canonical(body.entries);
  return entries&&JSON.stringify(entries)===JSON.stringify(body.entries)?{schema,asOf:body.asOf,entries}:null;
 }catch{return null;}
}
export async function readCompanyPublicDirectory(db,now=Date.now()){
 if(!db?.prepare||!Number.isSafeInteger(now)||now<1)return null;
 try{
  const row=await db.prepare('SELECT body,stored_at FROM market_public_snapshots_v1 WHERE snapshot_key=?').bind(COMPANY_DIRECTORY_KEY).first();
  const stamp=Number(row?.stored_at);
  if(!Number.isSafeInteger(stamp)||stamp<1||stamp>now)return null;
  const body=parseCompanyPublicDirectory(JSON.parse(row.body),new Date(now).toISOString().slice(0,10));
  return body&&body.asOf<=new Date(stamp).toISOString().slice(0,10)?body:null;
 }catch{return null;}
}
// No fabricated names, scores, logos or listing status. IONQ remains the pilot.
export function mergeCompanyPublicDirectory(pilot,directory){
 const entries=directory?.entries??[];
 return [...pilot,...entries.map(e=>({id:e.exchange+'|'+e.ticker,nameKo:e.ticker,ticker:e.ticker,cik:e.cik,exchange:e.exchange,logoPath:null,score:null}))];
}
