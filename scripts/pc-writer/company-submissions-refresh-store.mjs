// #1883 D246: filesystem adapter for one existing, verified submissions file.
// Only the approved Core lane may call it. Cooperative writers share this
// issuer claim and the existing Core lease; this is not an OS-wide atomic CAS.
import fs from 'node:fs';
import path from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
const MAX=8*1024*1024, META=16384;
const digest=b=>createHash('sha256').update(b).digest('hex');
const hex=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const day=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
const safeStatus=s=>typeof s==='string'&&/^[A-Z0-9_]{1,80}$/.test(s);
const need=(v,code)=>{if(!v)throw Error(code);};
const canonical=p=>process.platform==='win32'?p.replace(/^\\\\\?\\/,'').toLowerCase():p;
function directory(p){const s=fs.lstatSync(p);need(s.isDirectory()&&!s.isSymbolicLink()&&canonical(fs.realpathSync.native(p))===canonical(p),'SUBMISSIONS_STORE_DIRECTORY_UNSAFE');}
function readBytes(p,max){
 let s;try{s=fs.lstatSync(p);}catch(e){if(e.code==='ENOENT')return null;throw e;}
 need(s.isFile()&&!s.isSymbolicLink()&&s.nlink===1&&s.size>0&&s.size<=max,'SUBMISSIONS_STORE_FILE_UNSAFE');
 const fd=fs.openSync(p,'r');
 try{
  const a=fs.fstatSync(fd),b=fs.readFileSync(fd),z=fs.fstatSync(fd),t=fs.lstatSync(p);
  const stamp=x=>JSON.stringify([x.size,x.mtimeMs,x.ctimeMs,x.dev,x.ino,x.nlink]);
  need(b.length===s.size&&stamp(a)===stamp(s)&&stamp(z)===stamp(s)&&stamp(t)===stamp(s),'SUBMISSIONS_STORE_FILE_CHANGED');
  return b;
 }finally{fs.closeSync(fd);}
}
function json(p){const b=readBytes(p,META);return b===null?null:JSON.parse(b.toString('utf8'));}
function exclusive(p,b){const fd=fs.openSync(p,'wx',0o600);try{fs.writeFileSync(fd,b);fs.fsyncSync(fd);}finally{fs.closeSync(fd);}}
const encode=x=>Buffer.from(JSON.stringify(x)+'\n');
const validEtag=x=>typeof x==='string'&&/^(?:W\/)?"[^"\r\n]{1,200}"$/.test(x);
export function createStoredCompanySubmissionsRefreshStore({target,cik}={}){
 need(typeof target==='string'&&path.isAbsolute(target)&&typeof cik==='string'&&/^\d{10}$/.test(cik)&&Number(cik)>0,'SUBMISSIONS_STORE_SCOPE_INVALID');
 target=path.resolve(target);need(path.basename(target)==='CIK'+cik+'.json','SUBMISSIONS_STORE_SCOPE_INVALID');
 const parent=path.dirname(target),state=path.join(parent,'refresh-v1-'+cik),active=path.join(state,'active.json'),validatorFile=path.join(state,'validator.json');
 directory(parent);let owner=null;
 function stateDirectory(create=false){
  directory(parent);
  try{directory(state);return true;}catch(e){if(e.code!=='ENOENT')throw e;if(!create)return false;}
  try{fs.mkdirSync(state,{mode:0o700});}catch(e){if(e.code!=='EEXIST')throw e;}
  directory(state);return true;
 }
 const current=()=>{directory(parent);const bytes=readBytes(target,MAX);return bytes===null?null:{bytes,sha256:digest(bytes)};};
 const binding=c=>need(c===cik,'SUBMISSIONS_STORE_CIK_MISMATCH');
 const attemptFile=d=>path.join(state,'attempt-'+d+'.json');
 const validClaim=(v,d)=>v?.schema==='ZGMINI_SUBMISSIONS_REFRESH_CLAIM_V1'&&v.cik===cik&&v.date===d&&hex(v.previousSha256)&&typeof v.nonce==='string'&&/^[a-f0-9-]{36}$/.test(v.nonce);
 function owns(){
  need(owner&&stateDirectory()&&JSON.stringify(json(active))===JSON.stringify(owner)&&JSON.stringify(json(attemptFile(owner.date)))===JSON.stringify(owner),'SUBMISSIONS_STORE_OWNERSHIP_UNVERIFIED');
 }
 function release(){owns();fs.unlinkSync(active);owner=null;}
 function atomicValidator(v){
  const part=path.join(state,'validator-'+owner.nonce+'.part');
  if(json(validatorFile)!==null)readBytes(validatorFile,META);
  exclusive(part,encode(v));fs.renameSync(part,validatorFile);
  need(JSON.stringify(json(validatorFile))===JSON.stringify(v),'SUBMISSIONS_STORE_VALIDATOR_UNVERIFIED');
 }
 return Object.freeze({
  read(c){binding(c);const v=current();if(!v)return null;
   let validator=null;if(stateDirectory()){
    const e=json(validatorFile);if(e?.sha256===v.sha256&&validEtag(e.etag))validator={sha256:e.sha256,etag:e.etag};
   }
   return {...v,validator};
  },
  claim(c,date,expected){binding(c);need(day(date)&&hex(expected)&&!owner,'SUBMISSIONS_STORE_CLAIM_INVALID');
   if(current()?.sha256!==expected)return null;
   stateDirectory(true);
   const prior=json(attemptFile(date));if(prior!==null){need(validClaim(prior,date),'SUBMISSIONS_STORE_ATTEMPT_UNVERIFIED');return false;}
   const candidate={schema:'ZGMINI_SUBMISSIONS_REFRESH_CLAIM_V1',cik,date,previousSha256:expected,nonce:randomUUID()};
   try{exclusive(active,encode(candidate));}catch(e){if(e.code==='EEXIST')return null;throw e;}
   // Never remove an uncertain claim or automatically replay an interrupted effect.
   const after=json(attemptFile(date));
   if(after!==null){need(validClaim(after,date)&&JSON.stringify(json(active))===JSON.stringify(candidate),'SUBMISSIONS_STORE_ATTEMPT_UNVERIFIED');fs.unlinkSync(active);return false;}
   exclusive(attemptFile(date),encode(candidate));owner=candidate;owns();
   need(current()?.sha256===expected,'SUBMISSIONS_STORE_SOURCE_CHANGED');return true;
  },
  isCurrent(c,expected){binding(c);return hex(expected)&&current()?.sha256===expected;},
  compareAndReplace(c,expected,bytes,meta){binding(c);owns();
   need(expected===owner.previousSha256&&Buffer.isBuffer(bytes)&&bytes.length>0&&bytes.length<=MAX&&hex(meta?.sha256)&&digest(bytes)===meta.sha256,'SUBMISSIONS_STORE_REPLACEMENT_INVALID');
   const before=current();if(before?.sha256!==expected)return false;
   const backup=path.join(state,'previous-'+owner.date+'.json'),part=path.join(state,'replace-'+owner.nonce+'.part');
   exclusive(backup,before.bytes);need(digest(readBytes(backup,MAX))===expected,'SUBMISSIONS_STORE_BACKUP_UNVERIFIED');
   exclusive(part,bytes);need(digest(readBytes(part,MAX))===meta.sha256,'SUBMISSIONS_STORE_STAGE_UNVERIFIED');
   owns();if(current()?.sha256!==expected)return false;
   fs.renameSync(part,target);need(current()?.sha256===meta.sha256,'SUBMISSIONS_STORE_REPLACEMENT_UNVERIFIED');
   if(meta.validator?.sha256===meta.sha256&&validEtag(meta.validator.etag))atomicValidator({sha256:meta.sha256,etag:meta.validator.etag});
   return true;
  },
  finish(c,date,receipt){binding(c);owns();
   need(date===owner.date&&safeStatus(receipt?.status)&&[0,1].includes(receipt.providerRequests),'SUBMISSIONS_STORE_RECEIPT_INVALID');
   const uncertain=['REPLACEMENT_OUTCOME_UNVERIFIED','ATTEMPT_OUTCOME_UNVERIFIED'].includes(receipt.status);
   const observed=current()?.sha256??null;
   if(receipt.status==='UPDATED')need(hex(receipt.sha256)&&observed===receipt.sha256&&receipt.previousSha256===owner.previousSha256&&digest(readBytes(path.join(state,'previous-'+date+'.json'),MAX))===owner.previousSha256,'SUBMISSIONS_STORE_UPDATED_UNVERIFIED');
   else if(!uncertain&&receipt.status!=='SOURCE_CHANGED_PRESERVED')need(observed===owner.previousSha256,'SUBMISSIONS_STORE_PRESERVATION_UNVERIFIED');
   const v={schema:'ZGMINI_SUBMISSIONS_REFRESH_RESULT_V1',cik,date,nonce:owner.nonce,previousSha256:owner.previousSha256,observedSha256:observed,status:receipt.status,providerRequests:receipt.providerRequests};
   const file=path.join(state,'result-'+date+'.json');exclusive(file,encode(v));need(JSON.stringify(json(file))===JSON.stringify(v),'SUBMISSIONS_STORE_RECEIPT_UNVERIFIED');
   if(!uncertain)release(); // uncertain issuer-local state remains for reconciliation
  }
 });
}
