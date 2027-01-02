// Stored SEC XML only. No provider transport, source mutation or publication.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';

const fail=code=>{throw Object.assign(Error(code),{code});};
const stamp=s=>JSON.stringify([s.dev,s.ino,s.size,s.mtimeMs,s.ctimeMs,s.nlink]);
const canonical=p=>process.platform==='win32'?p.toLowerCase():p;
export function readRetainedCompanyForm4(directory,{cik,accession,file}={}){
 if(!path.isAbsolute(directory??'')||!/^\d{10}$/.test(cik??'')||!/^\d{10}-\d{2}-\d{6}$/.test(accession??'')||!/^[A-Za-z0-9_.-]+\.xml$/.test(file??''))fail('V4_FORM4_STORED_SCOPE_INVALID');
 const root=path.resolve(directory);
 const checkRoot=()=>{
  const s=fs.lstatSync(root);
  if(!s.isDirectory()||s.isSymbolicLink()||canonical(fs.realpathSync.native(root))!==canonical(root))fail('V4_FORM4_STORED_DIRECTORY_UNSAFE');
 };
 checkRoot();
 const prefix='CIK'+cik+'.form4-'+accession+'-'+file+'-';
 const names=fs.readdirSync(root).filter(n=>n.startsWith(prefix)&&/^[a-f0-9]{64}\.xml$/.test(n.slice(prefix.length)));
 if(names.length!==1)fail(names.length?'V4_FORM4_STORED_AMBIGUOUS':'V4_FORM4_STORED_MISSING');
 const name=names[0],target=path.join(root,name),expected=name.slice(prefix.length,-4);
 const before=fs.lstatSync(target);
 if(!before.isFile()||before.isSymbolicLink()||before.nlink!==1||before.size<1||before.size>8*1024*1024)fail('V4_FORM4_STORED_FILE_UNSAFE');
 const fd=fs.openSync(target,'r');
 try{
  if(stamp(fs.fstatSync(fd))!==stamp(before))fail('V4_FORM4_STORED_CHANGED');
  const bytes=fs.readFileSync(fd);
  checkRoot();
  if(stamp(fs.fstatSync(fd))!==stamp(before)||stamp(fs.lstatSync(target))!==stamp(before)||bytes.length!==before.size)fail('V4_FORM4_STORED_CHANGED');
  if(createHash('sha256').update(bytes).digest('hex')!==expected)fail('V4_FORM4_STORED_HASH_MISMATCH');
  return bytes.toString('utf8');
 }finally{fs.closeSync(fd);}
}
