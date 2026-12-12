// D248: durable directory ledger under the existing single-owner Writer lease.
import fs from 'node:fs';
import path from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import {COMPANY_DIRECTORY_KEY} from '../../lib/company-public-directory.mjs';
import {publishCompanyDirectoryEffects} from './company-directory-publication.mjs';
const MAX_LEDGER=4*1024*1024;
const hash=b=>createHash('sha256').update(b).digest('hex');
const stamp=s=>JSON.stringify([s.size,s.mtimeMs,s.ctimeMs,s.dev,s.ino,s.nlink]);
const canonical=p=>process.platform==='win32'?p.toLowerCase():p;
function dir(p){
 const s=fs.lstatSync(p);
 if(!s.isDirectory()||s.isSymbolicLink()||canonical(fs.realpathSync.native(p))!==canonical(p))throw Error('COMPANY_DIRECTORY_DIRECTORY_UNSAFE');
}
function bytes(p,max){
 let s;try{s=fs.lstatSync(p);}catch(e){if(e.code==='ENOENT')return null;throw e;}
 if(!s.isFile()||s.isSymbolicLink()||s.nlink!==1||s.size<1||s.size>max)throw Error('COMPANY_DIRECTORY_FILE_UNSAFE');
 const fd=fs.openSync(p,'r');
 try{
  const a=fs.fstatSync(fd),b=fs.readFileSync(fd),z=fs.fstatSync(fd),t=fs.lstatSync(p);
  if(b.length!==s.size||stamp(a)!==stamp(s)||stamp(z)!==stamp(s)||stamp(t)!==stamp(s))throw Error('COMPANY_DIRECTORY_FILE_CHANGED');
  return b;
 }finally{fs.closeSync(fd);}
}
const json=b=>b===null?null:JSON.parse(b.toString('utf8'));

export function createCompanyDirectoryLedger({pcHome,rename=fs.renameSync}={}){
 if(!path.isAbsolute(pcHome??'')||typeof rename!=='function')throw Error('COMPANY_DIRECTORY_SCOPE_INVALID');
 const home=path.resolve(pcHome),ledger=path.join(home,'company-directory-publication-ledger.json');
 dir(home);
 const ledgerBytes=()=>{dir(home);return bytes(ledger,MAX_LEDGER);};
 let observed,hasRead=false;
 return Object.freeze({
  readLedger(){const b=ledgerBytes();observed=b===null?null:hash(b);hasRead=true;return json(b);},
  saveLedger(value){
   if(!hasRead||value?.key!==COMPANY_DIRECTORY_KEY||value.schema!=='ZGMINI_COMPANY_DIRECTORY_PUBLICATION_LEDGER_V1')throw Error('COMPANY_DIRECTORY_LEDGER_SCOPE');
   const current=ledgerBytes(),actual=current===null?null:hash(current);
   if(actual!==observed)throw Error('COMPANY_DIRECTORY_LEDGER_CHANGED');
   const b=Buffer.from(JSON.stringify(value)+'\n');
   if(b.length>MAX_LEDGER)throw Error('COMPANY_DIRECTORY_LEDGER_LIMIT');
   const temp=ledger+'.'+randomUUID()+'.part',fd=fs.openSync(temp,'wx',0o600);
   try{fs.writeFileSync(fd,b);fs.fsyncSync(fd);}finally{fs.closeSync(fd);}
   if(!bytes(temp,MAX_LEDGER).equals(b))throw Error('COMPANY_DIRECTORY_STAGE_UNVERIFIED');
   const again=ledgerBytes();
   if((again===null?null:hash(again))!==observed)throw Error('COMPANY_DIRECTORY_LEDGER_CHANGED');
   rename(temp,ledger);
   const saved=ledgerBytes();
   if(!saved||!saved.equals(b))throw Error('COMPANY_DIRECTORY_LEDGER_READBACK');
   observed=hash(saved);
  }
 });
}
export async function publishStoredCompanyDirectory({pcHome,approvedPublication,remote,coreDb,now=Date.now(),rename,incremental=false}={}){
 if(!Array.isArray(approvedPublication)||!approvedPublication.length)return {status:'NO_APPROVED_SCOPE',d1Writes:0,providerCalls:0};
 const store=createCompanyDirectoryLedger({pcHome,rename});
 return publishCompanyDirectoryEffects({approvedPublication,remote,coreDb,now,incremental,...store});
}
