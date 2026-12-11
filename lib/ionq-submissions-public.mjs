// #1883 D246-4: bounded SEC filing-list contract; preserve deployed IONQ key and body.
import {normalizeCompanyCik,normalizeCompanyTicker,normalizeCompanyExchange} from './company-security-identity.mjs';
export const IONQ_SUBMISSIONS_KEY='public:company:ionq:submissions:v1';
export const IONQ_SUBMISSIONS_IDENTITY=Object.freeze({status:'RESOLVED',ticker:'IONQ',exchange:'NYSE',cik:'0001824920',securityKey:'NYSE|IONQ',issuerKey:'SEC:0001824920'});
const legacySchema='ZGMINI_IONQ_PUBLIC_SUBMISSIONS_V1',sharedSchema='ZGMINI_COMPANY_PUBLIC_SUBMISSIONS_V1';
const day=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
const exact=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const validDoc=d=>typeof d==='string'&&d.length<=512&&d.split('/').length<=4&&d.split('/').every(s=>/^[A-Za-z0-9][A-Za-z0-9._-]{0,255}$/.test(s)&&s!=='.'&&s!=='..');
const validForm=f=>typeof f==='string'&&/^[A-Z0-9][A-Z0-9 /.-]{0,39}$/.test(f)&&f===f.trim();
const accn=a=>typeof a==='string'&&/^\d{10}-\d{2}-\d{6}$/.test(a);
const sourceFor=(cik,a,d)=>'https://www.sec.gov/Archives/edgar/data/'+cik.replace(/^0+/,'')+'/'+a.replace(/-/g,'')+'/'+d;
const order=(a,b)=>b.filed.localeCompare(a.filed)||b.accession.localeCompare(a.accession);
export function companySubmissionsNamespace(i){
 if(i?.status!=='RESOLVED'||normalizeCompanyCik(i.cik)!==i.cik||!i.cik||normalizeCompanyTicker(i.ticker)!==i.ticker||!/^[A-Z0-9][A-Z0-9-]{0,19}$/.test(i.ticker??'')||normalizeCompanyExchange(i.exchange)!==i.exchange||!i.exchange||i.securityKey!==i.exchange+'|'+i.ticker||i.issuerKey!=='SEC:'+i.cik)throw Error('SUBMISSIONS_IDENTITY_INVALID');
 const legacy=i.securityKey==='NYSE|IONQ'&&i.cik==='0001824920',suffix=i.exchange.toLowerCase().replace(/ /g,'-')+'-'+i.ticker.toLowerCase()+'-'+i.cik;
 return {legacy,key:legacy?IONQ_SUBMISSIONS_KEY:'public:company:'+suffix+':submissions:v1',ledgerName:legacy?'ionq-submissions-publication-ledger.json':'company-submissions-'+suffix+'-publication-ledger.json'};
}
function record(i,a,d,f,p){
 if(!accn(a)||!day(d)||!validForm(f)||!validDoc(p))return null;
 return {accession:a,filed:d,form:f,doc:p,url:sourceFor(i.cik,a,p)};
}
function bodyFor(i,asOf,filings){
 const ns=companySubmissionsNamespace(i);
 return {schema:ns.legacy?legacySchema:sharedSchema,ticker:i.ticker,cik:i.cik,asOf,filings,...(ns.legacy?{}:{securityKey:i.securityKey})};
}
export function projectCompanySubmissions(input,asOf,i){
 try{
  companySubmissionsNamespace(i);
  if(!day(asOf)||normalizeCompanyCik(input?.cik)!==i.cik)return null;
  const actual=Array.isArray(input.tickers)&&Array.isArray(input.exchanges);
  if(!actual)return null;
  const exchanges=[...new Set(input.exchanges.map(normalizeCompanyExchange))];
  if(exchanges.length!==1||exchanges[0]!==i.exchange||!input.tickers.some(t=>normalizeCompanyTicker(t)===i.ticker))return null;
  const r=input.filings?.recent,ks=['accessionNumber','filingDate','form','primaryDocument'];
  if(!r||ks.some(k=>!Array.isArray(r[k]))||!r.accessionNumber.length||r.accessionNumber.length>10000||ks.some(k=>r[k].length!==r.accessionNumber.length))return null;
  const seen=new Set(),out=[];
  for(let n=0;n<r.accessionNumber.length;n++){
   const [a,d,f,p]=ks.map(k=>r[k][n]);
   if(!accn(a)||seen.has(a)||!day(d)||d>asOf||typeof f!=='string'||typeof p!=='string')return null;
   seen.add(a);
   const row=record(i,a,d,f,p);
   if(row)out.push(row);
  }
  if(!out.length)return null;
  return bodyFor(i,asOf,out.sort(order).slice(0,20));
 }catch{return null;}
}
// Preserve the old singular-ticker input adapter and legacy wire schema.
export function projectIonqSubmissions(input,asOf){
 if(input?.ticker!=='IONQ'||input.cik!=='0001824920')return null;
 return projectCompanySubmissions({...input,tickers:['IONQ'],exchanges:['NYSE']},asOf,IONQ_SUBMISSIONS_IDENTITY);
}
export function parseCompanySubmissions(b,asOf,i){
 try{
  const ns=companySubmissionsNamespace(i),keys=['schema','ticker','cik','asOf','filings',...(ns.legacy?[]:['securityKey'])];
  if(!day(asOf)||!exact(b,keys)||b.schema!==(ns.legacy?legacySchema:sharedSchema)||b.ticker!==i.ticker||b.cik!==i.cik||!day(b.asOf)||b.asOf>asOf||(!ns.legacy&&b.securityKey!==i.securityKey)||!Array.isArray(b.filings)||!b.filings.length||b.filings.length>20)return null;
  const seen=new Set(),out=[];
  for(const v of b.filings){
   if(!exact(v,['accession','filed','form','doc','url']))return null;
   const r=record(i,v.accession,v.filed,v.form,v.doc);
   if(!r||v.url!==r.url||v.filed>b.asOf||seen.has(v.accession))return null;
   seen.add(v.accession);out.push(r);
  }
  // Legacy lists may use SEC's original same-day ordering. Canonicalize on read.
  return bodyFor(i,b.asOf,out.sort(order));
 }catch{return null;}
}
export const parseIonqSubmissions=(b,asOf)=>parseCompanySubmissions(b,asOf,IONQ_SUBMISSIONS_IDENTITY);
export async function readCompanySubmissions(db,i,now=Date.now()){
 if(!db?.prepare||!Number.isSafeInteger(now)||now<1)return null;
 try{
  const row=await db.prepare('SELECT body,stored_at FROM market_public_snapshots_v1 WHERE snapshot_key=?').bind(companySubmissionsNamespace(i).key).first();
  const stored=Number(row?.stored_at);
  if(!row||!Number.isSafeInteger(stored)||stored<1||stored>now)return null;
  const b=parseCompanySubmissions(JSON.parse(row.body),new Date(now).toISOString().slice(0,10),i);
  return b&&b.asOf<=new Date(stored).toISOString().slice(0,10)?b:null;
 }catch{return null;}
}
export const readIonqSubmissions=(db,now=Date.now())=>readCompanySubmissions(db,IONQ_SUBMISSIONS_IDENTITY,now);
// A bounded list may age out at the tail, but never remove/alter an overlapping
// known filing, nor overwrite a newer head with an older head.
export function compareCompanySubmissions(next,prior){
 if(!next?.filings?.length||!prior?.filings?.length)return 'CONFLICT';
 const n=next.filings,p=prior.filings,lookup=new Map(n.map(r=>[r.accession,r]));
 for(const row of p){
  const same=lookup.get(row.accession);
  if(same&&JSON.stringify(same)!==JSON.stringify(row))return 'CONFLICT';
 }
 if(order(n[0],p[0])>0)return 'OLDER';
 if(JSON.stringify(n)===JSON.stringify(p))return 'UNCHANGED';
 for(const row of p)if(!lookup.has(row.accession)&&(n.length<20||order(row,n.at(-1))<=0))return 'CONFLICT';
 return 'NEWER';
}
