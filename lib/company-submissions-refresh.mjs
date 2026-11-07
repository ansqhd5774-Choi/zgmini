// #1883 D246-3: common bounded SEC submissions refresh candidate.
// No scheduling, direct network, DB access, or publication. The existing Core
// caller supplies the authenticated identity, guarded fetch, and scoped store.
import {createHash} from 'node:crypto';
import {normalizeCompanyCik,normalizeCompanyTicker,normalizeCompanyExchange} from './company-security-identity.mjs';
export const SEC_SUBMISSIONS_REFRESH_MAX_BYTES=8*1024*1024;
const digest=b=>createHash('sha256').update(b).digest('hex');
const day=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
const hash=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
export function validateCompanySubmissions(doc,identity,asOf,onReject){
 const reject=code=>{if(typeof onReject==='function')onReject(code);return null;};
 if(!day(asOf)||identity?.status!=='RESOLVED'||!/^\d{10}$/.test(identity.cik??'')||normalizeCompanyCik(identity.cik)!==identity.cik||normalizeCompanyCik(doc?.cik)!==identity.cik||identity.securityKey!==identity.exchange+'|'+identity.ticker||identity.issuerKey!=='SEC:'+identity.cik||!/^[A-Z0-9][A-Z0-9-]{0,19}$/.test(identity.ticker??'')||normalizeCompanyTicker(identity.ticker)!==identity.ticker||normalizeCompanyExchange(identity.exchange)!==identity.exchange||!identity.exchange||!day(identity.asOf)||identity.asOf>asOf||!Array.isArray(identity.sourceSymbols)||!Array.isArray(doc?.tickers)||!Array.isArray(doc.exchanges)||typeof doc.name!=='string'||!doc.name.trim())return reject('IDENTITY_CONTRACT');
 const exchanges=[...new Set(doc.exchanges.map(normalizeCompanyExchange))];
 if(exchanges.length!==1||exchanges[0]!==identity.exchange||!doc.tickers.some(t=>identity.sourceSymbols.includes(t)&&normalizeCompanyTicker(t)===identity.ticker))return reject('EXCHANGE_TICKER_BINDING');
 const r=doc.filings?.recent,keys=['accessionNumber','filingDate','form','primaryDocument'];
 if(!r||keys.some(k=>!Array.isArray(r[k]))||r.accessionNumber.length<1||r.accessionNumber.length>10000||keys.some(k=>r[k].length!==r.accessionNumber.length)||!Array.isArray(doc.filings.files))return reject('RECENT_ARRAY_CONTRACT');
 const rows=new Map();
 for(let n=0;n<r.accessionNumber.length;n++){
  const [a,d,f,p]=keys.map(k=>r[k][n]);
  if(typeof a!=='string'||!/^\d{10}-\d{2}-\d{6}$/.test(a)||rows.has(a)||!day(d)||d>asOf||typeof f!=='string'||!f.trim()||f.length>40||typeof p!=='string'||p.length>512||/[\u0000-\u001f\u007f]/.test(p))return reject('RECENT_ROW_CONTRACT');
  rows.set(a,JSON.stringify([d,f,p]));
 }
 const older=new Map();
 for(const x of doc.filings.files){
  if(!x||typeof x.name!=='string'||!/^CIK\d{10}-submissions-\d+\.json$/.test(x.name)||!x.name.startsWith('CIK'+identity.cik+'-')||older.has(x.name)||!day(x.filingFrom)||!day(x.filingTo)||x.filingFrom>x.filingTo||x.filingTo>asOf||!Number.isSafeInteger(x.filingCount)||x.filingCount<1)return reject('OLDER_FILE_CONTRACT');
  older.set(x.name,JSON.stringify([x.filingFrom,x.filingTo,x.filingCount]));
 }
 return {rows,older,recentCount:rows.size,olderFileCount:older.size,latestFiling:r.filingDate.slice().sort().at(-1)};
}
export function classifySubmissionsRefresh(previous,next){
 if(!previous||!next)return 'INVALID_RESPONSE';
 if(next.latestFiling<previous.latestFiling)return 'REGRESSION_PRESERVED';
 // A rolling SEC archive requires separate verified historical reconciliation.
 // Never discard a retained accession or silently rewrite a known filing here.
 for(const [a,row] of previous.rows)if(next.rows.get(a)!==row)return 'CONFLICT_PRESERVED';
 for(const [a,row] of previous.older)if(next.older.get(a)!==row)return 'CONFLICT_PRESERVED';
 return 'ACCEPTABLE';
}
function decode(bytes,identity,asOf){
 if(!Buffer.isBuffer(bytes)||bytes.length<1||bytes.length>SEC_SUBMISSIONS_REFRESH_MAX_BYTES)return null;
 try{const str=bytes.toString('utf8');if(!Buffer.from(str,'utf8').equals(bytes))return null;return validateCompanySubmissions(JSON.parse(str.replace(/^\uFEFF/,'')),identity,asOf);}catch{return null;}
}
export async function refreshCompanySubmissions({identity,guard,store,fetchImpl,now=Date.now()}={}){
 let calls=0,replacementStarted=false;
 const result=(status,extra={})=>({status,providerRequests:calls,...extra});
 if(!Number.isSafeInteger(now)||now<1||!Number.isFinite(new Date(now+9*3600000).getTime()))return result('INVALID_TIME');
 if(guard?.flagState!=='TRUE'||guard?.rootStatus!=='EXISTS_VERIFIED'||guard?.ledgerStatus!=='VALID'||typeof fetchImpl!=='function')return result('SEC_SHARED_GUARD_REQUIRED');
 if(identity?.status!=='RESOLVED'||typeof identity.cik!=='string'||!/^\d{10}$/.test(identity.cik)||normalizeCompanyCik(identity.cik)!==identity.cik||identity.issuerKey!=='SEC:'+identity.cik)return result('IDENTITY_UNVERIFIED');
 if(!store||!['read','claim','compareAndReplace','isCurrent','finish'].every(k=>typeof store[k]==='function'))return result('STORE_UNVERIFIED');
 const asOf=new Date(now).toISOString().slice(0,10),kst=new Date(now+9*3600000).toISOString(),date=kst.slice(0,10);
 if(Number(kst.slice(11,13))<18)return result('BEFORE_KST_18');
 let previous,meta,expected;
 try{
  previous=await store.read(identity.cik);
  if(!previous)return result('INITIAL_INTAKE_REQUIRED');
  meta=decode(previous.bytes,identity,asOf);
  if(!meta||!hash(previous.sha256)||digest(previous.bytes)!==previous.sha256)return result('INVALID_EXISTING_PRESERVED');
  expected=previous.sha256;
 }catch{return result('STORED_READ_UNVERIFIED');}
 const old={sha256:expected,recentCount:meta.recentCount,olderFileCount:meta.olderFileCount,latestFiling:meta.latestFiling};
 let claim;
 try{claim=await store.claim(identity.cik,date,expected);if(claim===false)return result('ALREADY_ATTEMPTED_KST_DATE',old);if(claim!==true)return result('ATTEMPT_CLAIM_UNVERIFIED',old);}catch{return result('ATTEMPT_CLAIM_UNVERIFIED',old);}
 const finish=async(code,extra={})=>{
  const receipt=result(code,{...old,...extra});
  try{await store.finish(identity.cik,date,receipt);return receipt;}catch{return result('ATTEMPT_OUTCOME_UNVERIFIED',{previousSha256:expected,observedStatus:code});}
 };
 try{
  // One logical protected invocation. Existing quota bridge may perform bounded
  // internal retries; providerRequests is NOT a physical wire-request count.
  const headers={'User-Agent':'ZGMINI/1.0 (+https://zgmini.kr)','Accept':'application/json'};
  // Only a verified remote validator bound to the current bytes is eligible.
  const v=previous.validator;
  if(v?.sha256===expected&&typeof v.etag==='string'&&/^(?:W\/)?"[^"\r\n]{1,200}"$/.test(v.etag))headers['If-None-Match']=v.etag;
  calls++;
  const r=await fetchImpl('https://data.sec.gov/submissions/CIK'+identity.cik+'.json',{method:'GET',redirect:'error',headers,signal:AbortSignal.timeout(20000)});
  if(r.status===304){
   if(!headers['If-None-Match'])return finish('UNSOLICITED_304_PRESERVED');
   return finish(await store.isCurrent(identity.cik,expected)?'NOT_MODIFIED':'SOURCE_CHANGED_PRESERVED');
  }
  if(r.status!==200||!r.body)return finish('HTTP_FAILED_PRESERVED',{httpStatus:Number.isInteger(r.status)?r.status:null});
  const len=Number(r.headers.get('content-length')??0);
  if(len>SEC_SUBMISSIONS_REFRESH_MAX_BYTES){try{await r.body.cancel();}catch{}return finish('SIZE_LIMIT_PRESERVED');}
  const reader=r.body.getReader(),chunks=[];let size=0;
  try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>SEC_SUBMISSIONS_REFRESH_MAX_BYTES){await reader.cancel();return finish('SIZE_LIMIT_PRESERVED');}chunks.push(Buffer.from(value));}}finally{reader.releaseLock();}
  const bytes=Buffer.concat(chunks),next=decode(bytes,identity,asOf);
  if(!next)return finish('INVALID_RESPONSE');
  const outcome=classifySubmissionsRefresh(meta,next);
  if(outcome!=='ACCEPTABLE')return finish(outcome);
  const nextSha=digest(bytes);
  if(nextSha===expected)return finish(await store.isCurrent(identity.cik,expected)?'SAME_HASH':'SOURCE_CHANGED_PRESERVED');
  const etag=r.headers.get('etag'),validator=typeof etag==='string'&&/^(?:W\/)?"[^"\r\n]{1,200}"$/.test(etag)?{sha256:nextSha,etag}:null;
  replacementStarted=true;
  const replaced=await store.compareAndReplace(identity.cik,expected,bytes,{sha256:nextSha,validator});
  if(replaced===false)return finish('SOURCE_CHANGED_PRESERVED');
  if(replaced!==true||!await store.isCurrent(identity.cik,nextSha))return finish('REPLACEMENT_OUTCOME_UNVERIFIED');
  return finish('UPDATED',{previousSha256:expected,sha256:nextSha,recentCount:next.recentCount,olderFileCount:next.olderFileCount,latestFiling:next.latestFiling});
 }catch{return finish(replacementStarted?'REPLACEMENT_OUTCOME_UNVERIFIED':'FAILED_ATTEMPT_PRESERVED');}
}
