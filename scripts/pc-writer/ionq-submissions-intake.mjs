// #1883 D247 candidate: identity-driven first intake, legacy IONQ compatibility.
// The caller MUST supply the existing Core quota-protected fetch, never raw fetch.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {validateCompanySubmissions} from '../../lib/company-submissions-refresh.mjs';
import {companySubmissionsNamespace,IONQ_SUBMISSIONS_IDENTITY} from '../../lib/ionq-submissions-public.mjs';
const CIK='0001824920',MAX_BYTES=8*1024*1024;
const day=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(Date.parse(d)).toISOString().slice(0,10)===d;
export function validateIonqSubmissions(doc,asOf){
 if(!day(asOf)||!/^\d{1,10}$/.test(String(doc?.cik??''))||String(doc.cik).padStart(10,'0')!==CIK||!Array.isArray(doc.tickers)||!doc.tickers.includes('IONQ')||typeof doc.name!=='string'||!doc.name.trim())return null;
 const r=doc.filings?.recent,keys=['accessionNumber','filingDate','form','primaryDocument'];
 if(!r||keys.some(k=>!Array.isArray(r[k]))||r.accessionNumber.length<1||r.accessionNumber.length>10000||keys.some(k=>r[k].length!==r.accessionNumber.length)||!Array.isArray(doc.filings.files))return null;
 const seen=new Set();
 for(let i=0;i<r.accessionNumber.length;i++){
  const a=r.accessionNumber[i];
  if(typeof a!=='string'||!/^\d{10}-\d{2}-\d{6}$/.test(a)||seen.has(a)||!day(r.filingDate[i])||r.filingDate[i]>asOf||typeof r.form[i]!=='string'||!r.form[i].trim()||typeof r.primaryDocument[i]!=='string')return null;
  seen.add(a);
 }
 return {recentCount:seen.size,olderFileCount:doc.filings.files.length,latestFiling:r.filingDate.slice().sort().at(-1)};
}
const digest=b=>createHash('sha256').update(b).digest('hex');
function readExisting(file,asOf,validate=validateIonqSubmissions){
 const st=fs.lstatSync(file);if(!st.isFile()||st.isSymbolicLink()||st.size<1||st.size>MAX_BYTES)throw Error('IONQ_SUBMISSIONS_LOCAL_INVALID');
 const bytes=fs.readFileSync(file),meta=validate(JSON.parse(bytes.toString('utf8')),asOf);
 if(!meta)throw Error('IONQ_SUBMISSIONS_LOCAL_INVALID');
 return {...meta,sha256:digest(bytes),bytes:bytes.length};
}
export async function collectCompanySubmissionsOnce({base,identity,fetchImpl,secSharedGuard=false,now=Date.now()}={}){
 const result=(status,extra={})=>({status,providerRequests:0,...extra});
 if(secSharedGuard!==true||typeof fetchImpl!=='function')return result('SEC_SHARED_GUARD_REQUIRED');
 if(!path.isAbsolute(base??'')||!Number.isSafeInteger(now)||now<1)throw Error('IONQ_SUBMISSIONS_ARGUMENTS_INVALID');
 const asOf=new Date(now).toISOString().slice(0,10);
 let ns;
 try{ns=companySubmissionsNamespace(identity);}catch{return result('IDENTITY_UNVERIFIED');}
 if(!ns.legacy&&(!day(identity.asOf)||identity.asOf>asOf||!Array.isArray(identity.sourceSymbols)||!identity.sourceSymbols.includes(identity.ticker)&&!identity.sourceSymbols.some(x=>typeof x==='string'&&x.trim().toUpperCase().replace(/\./g,'-')===identity.ticker)))return result('IDENTITY_UNVERIFIED');
 const validate=ns.legacy?validateIonqSubmissions:(doc,date)=>{
  const m=validateCompanySubmissions(doc,identity,date);
  return m?{recentCount:m.recentCount,olderFileCount:m.olderFileCount,latestFiling:m.latestFiling}:null;
 };
 const root=fs.realpathSync.native(base);
 const segments=ns.legacy?['ionq-submissions-intake']:['manual-input','e1-r5','incoming','submissions'];
 let dir=root;
 for(const segment of segments){
  dir=path.join(dir,segment);
  try{fs.mkdirSync(dir);}catch(e){if(e.code!=='EEXIST')throw e;}
  if(!fs.lstatSync(dir).isDirectory()||fs.lstatSync(dir).isSymbolicLink()||fs.realpathSync.native(dir)!==dir)throw Error('SUBMISSIONS_PATH_UNSAFE');
 }
 const target=path.join(dir,'CIK'+identity.cik+'.json'),claim=path.join(dir,ns.legacy?'initial-attempt.json':'CIK'+identity.cik+'.initial-attempt.json');
 const URL='https://data.sec.gov/submissions/CIK'+identity.cik+'.json';
 if(fs.existsSync(target)){try{return result('ALREADY_STORED',readExisting(target,asOf,validate));}catch{return result('INVALID_EXISTING_PRESERVED');}}
 // Durable exclusive one-shot claim: uncertainty never causes an automatic second request.
 try{fs.writeFileSync(claim,JSON.stringify({schema:ns.legacy?'ZGMINI_IONQ_SUBMISSIONS_INITIAL_V1':'ZGMINI_COMPANY_SUBMISSIONS_INITIAL_V1',at:new Date(now).toISOString()}),{flag:'wx'});}
 catch(e){if(e.code==='EEXIST')return result('PREVIOUS_ATTEMPT_PRESERVED');throw e;}
 let calls=0;
 try{
  calls++;
  const response=await fetchImpl(URL,{method:'GET',redirect:'error',headers:{'User-Agent':'ZGMINI/1.0 (+https://zgmini.kr)','Accept':'application/json'},signal:AbortSignal.timeout(20000)});
  if(!response.ok||!response.body)return result('HTTP_FAILED',{providerRequests:calls,httpStatus:response.status});
  const length=Number(response.headers.get('content-length')??0);
  if(length>MAX_BYTES)return result('SIZE_LIMIT',{providerRequests:calls});
  const chunks=[];let size=0;
  const reader=response.body.getReader();
  try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>MAX_BYTES){await reader.cancel();return result('SIZE_LIMIT',{providerRequests:calls});}chunks.push(Buffer.from(value));}}
  finally{reader.releaseLock();}
  const bytes=Buffer.concat(chunks),meta=validate(JSON.parse(bytes.toString('utf8')),asOf);
  if(!meta)return result('INVALID_RESPONSE',{providerRequests:calls});
  const part=target+'.part';
  fs.writeFileSync(part,bytes,{flag:'wx'});
  // Do not replace an independently supplied file. The private claim serializes our own lane.
  try{fs.linkSync(part,target);}catch(e){if(e.code==='EEXIST')return result('EXISTING_PRESERVED',{providerRequests:calls});throw e;}finally{fs.unlinkSync(part);}
  const verified=readExisting(target,asOf,validate);
  if(verified.sha256!==digest(bytes))return result('READBACK_UNVERIFIED',{providerRequests:calls});
  return result('VERIFIED',{providerRequests:calls,...verified});
 }catch{return result('FAILED_ATTEMPT_PRESERVED',{providerRequests:calls});}
}

// Existing production entry point and legacy claim schema remain unchanged.
export const collectIonqSubmissionsOnce=args=>collectCompanySubmissionsOnce({...args,identity:IONQ_SUBMISSIONS_IDENTITY});
