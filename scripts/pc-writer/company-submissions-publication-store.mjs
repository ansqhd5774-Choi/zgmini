// #1883 D246-4: durable local source/ledger adapter for the existing Core lease.
// No provider request, scheduling, new DB schema or independent writer lane.
import fs from 'node:fs';
import path from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import {companySubmissionsNamespace} from '../../lib/ionq-submissions-public.mjs';
import {validateCompanySubmissions} from '../../lib/company-submissions-refresh.mjs';
import {publishCompanySubmissionsEffects} from './company-submissions-publication.mjs';
const MAX_SOURCE=8*1024*1024,MAX_LEDGER=128*1024;
const hash=b=>createHash('sha256').update(b).digest('hex');
const stamp=s=>JSON.stringify([s.size,s.mtimeMs,s.ctimeMs,s.dev,s.ino,s.nlink]);
const canonical=p=>process.platform==='win32'?p.toLowerCase():p;
function dir(p){
 const s=fs.lstatSync(p);
 if(!s.isDirectory()||s.isSymbolicLink()||canonical(fs.realpathSync.native(p))!==canonical(p))throw Error('SUBMISSIONS_PUBLICATION_DIRECTORY_UNSAFE');
}
function bytes(p,max){
 let s;try{s=fs.lstatSync(p);}catch(e){if(e.code==='ENOENT')return null;throw e;}
 if(!s.isFile()||s.isSymbolicLink()||s.nlink!==1||s.size<1||s.size>max)throw Error('SUBMISSIONS_PUBLICATION_FILE_UNSAFE');
 const fd=fs.openSync(p,'r');
 try{
  const a=fs.fstatSync(fd),b=fs.readFileSync(fd),z=fs.fstatSync(fd),t=fs.lstatSync(p);
  if(b.length!==s.size||stamp(a)!==stamp(s)||stamp(z)!==stamp(s)||stamp(t)!==stamp(s))throw Error('SUBMISSIONS_PUBLICATION_FILE_CHANGED');
  return b;
 }finally{fs.closeSync(fd);}
}
const json=b=>b===null?null:JSON.parse(b.toString('utf8'));
export function createCompanySubmissionsPublicationStore({pcHome,target,identity,now=Date.now(),rename=fs.renameSync}={}){
 const ns=companySubmissionsNamespace(identity);
 if(!path.isAbsolute(pcHome??'')||!path.isAbsolute(target??'')||!Number.isSafeInteger(now)||now<1||typeof rename!=='function')throw Error('SUBMISSIONS_PUBLICATION_SCOPE_INVALID');
 const home=path.resolve(pcHome),file=path.resolve(target),parent=path.dirname(file),ledger=path.join(home,ns.ledgerName);
 // Only retained submissions under the existing PC Writer root; IONQ keeps its exact installed input.
 const expected=ns.legacy?path.join(home,'ionq-submissions-intake','CIK'+identity.cik+'.json'):path.join(home,'manual-input','e1-r5','incoming','submissions','CIK'+identity.cik+'.json');
 if(canonical(file)!==canonical(expected))throw Error('SUBMISSIONS_PUBLICATION_SCOPE_INVALID');
 dir(home);dir(parent);
 const source=()=>{dir(home);dir(parent);return bytes(file,MAX_SOURCE);};
 const ledgerBytes=()=>{dir(home);return bytes(ledger,MAX_LEDGER);};
 let observed,hasRead=false;
 const asOf=new Date(now).toISOString().slice(0,10);
 return Object.freeze({
  readSource(){const b=source();if(b===null)return null;const doc=json(b);if(!validateCompanySubmissions(doc,identity,asOf))return {doc:null,sha256:hash(b)};return {doc,sha256:hash(b)};},
  isSourceCurrent(expected){const b=source();return b!==null&&hash(b)===expected;},
  readLedger(){const b=ledgerBytes();observed=b===null?null:hash(b);hasRead=true;return json(b);},
  saveLedger(value){
   if(!hasRead||value?.key!==ns.key||value.schema!=='ZGMINI_COMPANY_SUBMISSIONS_PUBLICATION_LEDGER_V1')throw Error('SUBMISSIONS_PUBLICATION_LEDGER_SCOPE');
   const current=ledgerBytes(),actual=current===null?null:hash(current);
   if(actual!==observed)throw Error('SUBMISSIONS_PUBLICATION_LEDGER_CHANGED');
   const b=Buffer.from(JSON.stringify(value)+'\n');
   if(b.length>MAX_LEDGER)throw Error('SUBMISSIONS_PUBLICATION_LEDGER_LIMIT');
   const temp=ledger+'.'+randomUUID()+'.part',fd=fs.openSync(temp,'wx',0o600);
   try{fs.writeFileSync(fd,b);fs.fsyncSync(fd);}finally{fs.closeSync(fd);}
   if(!bytes(temp,MAX_LEDGER).equals(b))throw Error('SUBMISSIONS_PUBLICATION_STAGE_UNVERIFIED');
   const again=ledgerBytes();
   if((again===null?null:hash(again))!==observed)throw Error('SUBMISSIONS_PUBLICATION_LEDGER_CHANGED');
   // Existing Core lease serializes cooperative writers; no OS-wide atomic CAS claim.
   rename(temp,ledger);
   const saved=ledgerBytes();
   if(!saved||!saved.equals(b))throw Error('SUBMISSIONS_PUBLICATION_LEDGER_READBACK');
   observed=hash(saved);
  }
 });
}
export async function publishStoredCompanySubmissions({pcHome,target,identity,remote,coreDb,now=Date.now(),rename}={}){
 const store=createCompanySubmissionsPublicationStore({pcHome,target,identity,now,rename});
 return publishCompanySubmissionsEffects({identity,remote,coreDb,now,...store});
}
