// D249: per-security durable ledger; only invoke under existing Writer lease.
import fs from 'node:fs';
import path from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import {companyRpoNamespace} from '../../lib/company-rpo-public.mjs';
import {readCompanyRpoCandidate} from '../../lib/company-rpo-candidate.mjs';
import {publishCompanyRpoEffects,RPO_LEDGER_SCHEMA} from './company-rpo-publication.mjs';
const max=2*1024*1024;
const hash=b=>createHash('sha256').update(b).digest('hex');
const stamp=s=>JSON.stringify([s.size,s.mtimeMs,s.ctimeMs,s.dev,s.ino,s.nlink]);
const canonical=p=>process.platform==='win32'?p.toLowerCase():p;
function dir(p){const s=fs.lstatSync(p);if(!s.isDirectory()||s.isSymbolicLink()||canonical(fs.realpathSync.native(p))!==canonical(p))throw Error('RPO_DIRECTORY_UNSAFE');}
function bytes(p){
 let s;try{s=fs.lstatSync(p);}catch(e){if(e.code==='ENOENT')return null;throw e;}
 if(!s.isFile()||s.isSymbolicLink()||s.nlink!==1||s.size<1||s.size>max)throw Error('RPO_LEDGER_FILE_UNSAFE');
 const fd=fs.openSync(p,'r');
 try{const a=fs.fstatSync(fd),b=fs.readFileSync(fd),z=fs.fstatSync(fd),t=fs.lstatSync(p);if(b.length!==s.size||[a,z,t].some(x=>stamp(x)!==stamp(s)))throw Error('RPO_LEDGER_FILE_CHANGED');return b;}finally{fs.closeSync(fd);}
}
export function createCompanyRpoLedger({pcHome,identity,rename=fs.renameSync}={}){
 if(!path.isAbsolute(pcHome??'')||typeof rename!=='function')throw Error('RPO_LEDGER_ARGUMENTS_INVALID');
 const {key,ledgerName}=companyRpoNamespace(identity),home=path.resolve(pcHome),ledger=path.join(home,ledgerName);
 dir(home);
 const read=()=>{dir(home);return bytes(ledger);};
 const digest=b=>b===null?null:hash(b);
 let observed,hasRead=false;
 return Object.freeze({
  readLedger(){const b=read();observed=digest(b);hasRead=true;return b===null?null:JSON.parse(b.toString('utf8'));},
  saveLedger(value){
   if(!hasRead||value?.key!==key||value.schema!==RPO_LEDGER_SCHEMA||!['SUBMITTING','VERIFIED'].includes(value.status))throw Error('RPO_LEDGER_SCOPE');
   if(digest(read())!==observed)throw Error('RPO_LEDGER_CHANGED');
   const b=Buffer.from(JSON.stringify(value)+'\n');if(b.length>max)throw Error('RPO_LEDGER_LIMIT');
   const temp=ledger+'.'+randomUUID()+'.part';
   const fd=fs.openSync(temp,'wx',0o600);
   try{
    try{fs.writeFileSync(fd,b);fs.fsyncSync(fd);}finally{fs.closeSync(fd);}
    if(!bytes(temp)?.equals(b))throw Error('RPO_STAGE_UNVERIFIED');
    if(digest(read())!==observed)throw Error('RPO_LEDGER_CHANGED');
    rename(temp,ledger);
    const saved=read();if(!saved?.equals(b))throw Error('RPO_LEDGER_READBACK');observed=hash(saved);
   }finally{try{fs.unlinkSync(temp);}catch(e){if(e.code!=='ENOENT')throw e;}}
  }
 });
}
const active=new Set();
export async function publishStoredCompanyRpo({pcHome,identity,approvedPublication,remote,coreDb,now=Date.now(),rename,prepare=readCompanyRpoCandidate}={}){
 const result=status=>({status,d1Writes:0,providerCalls:0});
 if(!Array.isArray(approvedPublication)||!approvedPublication.length)return result('NO_APPROVED_SCOPE');
 const ns=companyRpoNamespace(identity);
 let scope;try{scope=approvedPublication.filter(i=>companyRpoNamespace(i).key===ns.key);}catch{return result('INVALID_SCOPE_PRESERVED');}
 if(scope.length!==1)return result('NO_UNAMBIGUOUS_APPROVED_SCOPE');
 if(!path.isAbsolute(pcHome??''))throw Error('RPO_HOME_INVALID');
 const home=path.resolve(pcHome),ledger=canonical(path.join(home,ns.ledgerName)),archive=path.join(home,'manual-input','e1-r5','incoming','companyfacts.zip');
 if(active.has(ledger))return result('LOCAL_BUSY');
 active.add(ledger);
 try{
  const store=createCompanyRpoLedger({pcHome:home,identity,rename});
  const fingerprint=()=>{let s;try{s=fs.lstatSync(archive);}catch(e){if(e.code==='ENOENT')return null;throw e;}if(!s.isFile()||s.isSymbolicLink()||canonical(fs.realpathSync.native(archive))!==canonical(archive))throw Error('RPO_ARCHIVE_UNSAFE');return stamp(s);};
  return await publishCompanyRpoEffects({identity,approvedPublication,remote,coreDb,now,...store,fingerprint,prepare:asOf=>prepare(archive,asOf,identity)});
 }finally{active.delete(ledger);}
}
