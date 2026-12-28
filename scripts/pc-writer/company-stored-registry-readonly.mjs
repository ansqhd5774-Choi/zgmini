// #1883 D248: read-only candidate inventory of the existing SEC input directory.
// No new collection, migration, public projection, or historical receipt creation.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {buildStoredCompanyRegistry} from '../../lib/company-stored-registry.mjs';
const MAX_BYTES=8*1024*1024,MAX_FILES=30000;
const digest=b=>createHash('sha256').update(b).digest('hex');
const stamp=s=>JSON.stringify([s.dev,s.ino,s.size,s.mtimeMs,s.ctimeMs,s.nlink]);
const same=(a,b)=>process.platform==='win32'?a.toLowerCase()===b.toLowerCase():a===b;
function directory(p){
 const st=fs.lstatSync(p);
 if(!st.isDirectory()||st.isSymbolicLink()||!same(fs.realpathSync.native(p),p))throw Error('REGISTRY_DIRECTORY_UNSAFE');
}
function readStable(file){
 const st=fs.lstatSync(file);
 if(!st.isFile()||st.isSymbolicLink()||st.nlink!==1||st.size<1||st.size>MAX_BYTES)throw Error('REGISTRY_FILE_UNSAFE');
 const fd=fs.openSync(file,'r');
 try{
  const start=fs.fstatSync(fd),bytes=fs.readFileSync(fd),end=fs.fstatSync(fd),after=fs.lstatSync(file);
  if(!after.isFile()||after.isSymbolicLink()||bytes.length!==st.size||[start,end,after].some(x=>stamp(x)!==stamp(st)))throw Error('REGISTRY_FILE_CHANGED');
  return bytes;
 }finally{fs.closeSync(fd);}
}
export function inspectRetainedCompanyRegistry({base,now=Date.now(),ciks=null}={}){
 if(!path.isAbsolute(base??'')||!Number.isSafeInteger(now)||now<1||!Number.isFinite(new Date(now).getTime()))throw Error('REGISTRY_SCOPE_INVALID');
 if(ciks!==null&&(!Array.isArray(ciks)||ciks.length>100||ciks.some(c=>typeof c!=='string'||!/^\d{10}$/.test(c))))throw Error('REGISTRY_SCOPE_INVALID');
 const selected=ciks===null?null:new Set(ciks.map(c=>'CIK'+c+'.json'));
 const home=path.resolve(base);
 const root=path.join(home,'manual-input','e1-r5','incoming','submissions');
 directory(root);
 const entries=()=>fs.readdirSync(root,{withFileTypes:true}).filter(x=>/^CIK\d{10}\.json$/.test(x.name)&&(!selected||selected.has(x.name))).sort((a,b)=>a.name.localeCompare(b.name));
 const before=entries();if(before.length>MAX_FILES)throw Error('REGISTRY_FILE_COUNT_LIMIT');
 const records=[],readErrors={};
 for(const entry of before){
  const cik=entry.name.slice(3,13),file=path.join(root,entry.name);
  try{
   directory(root);if(!entry.isFile())throw Error('REGISTRY_FILE_UNSAFE');
   const bytes=readStable(file),checkedAt=new Date().toISOString();
   // This lane verifies only present bytes, not historical transport evidence.
   // Existing receipts are neither authenticated nor superseded by this inventory.
   records.push({cik,bytes,receipt:null,receiptVerified:false,readback:{cik,sha256:digest(bytes),checkedAt}});
  }catch(e){const k=['REGISTRY_FILE_UNSAFE','REGISTRY_FILE_CHANGED','REGISTRY_DIRECTORY_UNSAFE'].includes(e.message)?e.message:'REGISTRY_READ_UNVERIFIED';readErrors[k]=(readErrors[k]??0)+1;}
 }
 directory(root);
 const after=entries();
 if(JSON.stringify(before.map(x=>x.name))!==JSON.stringify(after.map(x=>x.name)))throw Error('REGISTRY_INVENTORY_CHANGED');
 const asOf=new Date().toISOString().slice(0,10);
 const registry=buildStoredCompanyRegistry({records,asOf,allowCurrentReadback:true});
 const byExchange={};for(const x of registry.securities)byExchange[x.exchange]=(byExchange[x.exchange]??0)+1;
 return {registry,summary:{schema:'ZGMINI_D248_RETAINED_REGISTRY_READBACK_V1',status:'CANDIDATE_ONLY',asOf,storedFiles:before.length,readFiles:records.length,readErrors,counts:registry.counts,validationRejections:registry.validationRejections,rejectedIssuerCount:registry.rejectedIssuerCount,byExchange,historicalReceiptInspectionPerformed:false,providerObservationDateVerified:false,listingStatusVerified:false,publicationAllowed:false,providerCalls:0,operationalWrites:0,d1Writes:0}};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){
 if(process.argv.length!==3)throw Error('Usage: node company-stored-registry-readonly.mjs ABSOLUTE_PC_WRITER_BASE');
 console.log('D248_REGISTRY_READBACK='+JSON.stringify(inspectRetainedCompanyRegistry({base:process.argv[2]}).summary));
}
