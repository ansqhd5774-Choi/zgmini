// Read-only per-file diagnostics for the saved E1-R5 Writer evidence.
// Exposes only fixed-file status metadata; never returns stored content or writes.
import fs from 'node:fs';
import path from 'node:path';

const FILES=Object.freeze({
 writer:'local-writer-last-run.json',
 market:'local-market-result.json',
});
const maxBytes=32*1024*1024;
const errorStatus=error=>{
 if(error?.code==='ENOENT')return 'MISSING';
 if(error?.code==='EACCES'||error?.code==='EPERM'||error?.code==='ERR_ACCESS_DENIED')return 'ACCESS_DENIED';
 if(error?.code==='ELOOP')return 'SYMLINK';
 return 'READ_FAILED';
};
function inspectFilePath(file,name,fileSystem,root=null){
 const suffix=('/pc-writer/'+name).toLowerCase();
 if(typeof file!=='string'||!file)return {status:'PATH_UNEXPECTED'};
 if(root===null&&!file.replace(/\\/g,'/').toLowerCase().endsWith(suffix))
  return {status:'PATH_UNEXPECTED'};
 let stat;
 try{stat=fileSystem.lstatSync(file);}
 catch(error){return {status:errorStatus(error)};}
 if(stat.isSymbolicLink())return {status:'SYMLINK'};
 if(!stat.isFile())return {status:'NOT_REGULAR_FILE'};
 if(stat.nlink!==1)return {status:'MULTILINK_FILE'};
 if(!Number.isSafeInteger(stat.size)||stat.size<2)return {status:'INVALID_SIZE'};
 if(stat.size>maxBytes)return {status:'TOO_LARGE'};
 let real,bytes;
 try{
  real=fileSystem.realpathSync.native(file);
  if(root===null){
   if(!real.replace(/\\/g,'/').toLowerCase().endsWith(suffix))
    return {status:'PATH_ESCAPE'};
  }else{
   const relative=path.relative(root,real);
   if(!relative||relative==='..'||relative.startsWith('..'+path.sep)||path.isAbsolute(relative))
    return {status:'PATH_ESCAPE'};
  }
  bytes=fileSystem.readFileSync(real);
 }catch(error){return {status:errorStatus(error)};}
 if(bytes.length!==stat.size)return {status:'CHANGED_DURING_READ'};
 try{
  const value=JSON.parse(bytes.toString('utf8'));
  if(!value||typeof value!=='object'||Array.isArray(value))return {status:'INVALID_JSON'};
 }catch{return {status:'INVALID_JSON'};}
 return {status:'READY',size:bytes.length};
}
function inspectFile(root,name,fileSystem){
 return inspectFilePath(path.join(root,name),name,fileSystem,root);
}

export function inspectEarningsSavedFileState2258({base,writerFile,marketFile,fileSystem=fs}={}){
 const exactFiles=writerFile!==undefined||marketFile!==undefined;
 if(exactFiles&&(typeof writerFile!=='string'||typeof marketFile!=='string'))return {
  status:'STATE_UNKNOWN',code:'EARNINGS_SAVED_EVIDENCE_FILE_ARGS_INVALID',
  files:{writer:{status:'NOT_CHECKED'},market:{status:'NOT_CHECKED'}},
  providerCalls:0,productionWrites:0,d1Writes:0,
 };
 if(exactFiles){
  const files={
   writer:inspectFilePath(writerFile,FILES.writer,fileSystem),
   market:inspectFilePath(marketFile,FILES.market,fileSystem),
  };
  const ready=Object.values(files).every(x=>x.status==='READY');
  return {
   status:ready?'READY':'PARTIAL',
   code:ready?'EARNINGS_SAVED_EVIDENCE_FILES_READABLE':'EARNINGS_SAVED_EVIDENCE_FILE_READ_INCOMPLETE',
   files,providerCalls:0,productionWrites:0,d1Writes:0,
  };
 }
 if(typeof base!=='string'||!base)return {
  status:'STATE_UNKNOWN',code:'EARNINGS_SAVED_EVIDENCE_BASE_INVALID',
  files:{writer:{status:'NOT_CHECKED'},market:{status:'NOT_CHECKED'}},
  providerCalls:0,productionWrites:0,d1Writes:0,
 };
 let root;
 try{root=fileSystem.realpathSync.native(base);}
 catch(error){
  return {
   status:'STATE_UNKNOWN',code:errorStatus(error)==='MISSING'?'EARNINGS_SAVED_EVIDENCE_ROOT_MISSING':
    errorStatus(error)==='ACCESS_DENIED'?'EARNINGS_SAVED_EVIDENCE_ROOT_ACCESS_DENIED':'EARNINGS_SAVED_EVIDENCE_ROOT_UNVERIFIED',
   files:{writer:{status:'NOT_CHECKED'},market:{status:'NOT_CHECKED'}},
   providerCalls:0,productionWrites:0,d1Writes:0,
  };
 }
 const files={
  writer:inspectFile(root,FILES.writer,fileSystem),
  market:inspectFile(root,FILES.market,fileSystem),
 };
 const ready=Object.values(files).every(x=>x.status==='READY');
 return {
  status:ready?'READY':'PARTIAL',
  code:ready?'EARNINGS_SAVED_EVIDENCE_FILES_READABLE':'EARNINGS_SAVED_EVIDENCE_FILE_READ_INCOMPLETE',
  files,providerCalls:0,productionWrites:0,d1Writes:0,
 };
}
