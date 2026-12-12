// Read-only corpus verification for reference cache identity. No network or writes.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
const hash=b=>createHash('sha256').update(b).digest('hex');
const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const inside=(root,file)=>{
 const relative=path.relative(root,file);
 return relative!==''&&!relative.startsWith('..'+path.sep)&&relative!=='..'&&!path.isAbsolute(relative);
};
const safeRelative=(root,file)=>{
 const resolved=path.resolve(root,file);
 if(!inside(root,resolved))throw Error('CORPUS_PATH_ESCAPE');
 const physical=fs.realpathSync(resolved);
 if(!inside(root,physical)||physical!==resolved)throw Error('CORPUS_REALPATH_ESCAPE');
 return {resolved,relative:path.relative(root,resolved).split(path.sep).join('/')};
};
function fileState(root,file,expected=''){
 const {resolved,relative}=safeRelative(root,file),physical=fs.realpathSync(resolved);
 if(!inside(root,physical))throw Error('CORPUS_REALPATH_ESCAPE');
 const s=fs.statSync(physical,{bigint:true});
 if(!s.isFile())throw Error('CORPUS_FILE_TYPE_INVALID');
 const physicalRelative=path.relative(root,physical).split(path.sep).join('/');
 return [relative,physicalRelative,expected,String(s.dev),String(s.ino),String(s.size),String(s.mtimeNs),String(s.ctimeNs)].join('|');
}
function readRoot(root){
 if(typeof root!=='string'||!root)throw Error('CORPUS_ROOT_INVALID');
 const real=fs.realpathSync(root);
 const ledgerFile=path.join(real,'historical-backfill-r3.json');
 const checkpointFile=path.join(real,'checkpoint.json');
 const ledgerBytes=fs.readFileSync(ledgerFile),checkpointBytes=fs.readFileSync(checkpointFile);
 const ledger=JSON.parse(ledgerBytes.toString('utf8')),checkpoint=JSON.parse(checkpointBytes.toString('utf8'));
 if(ledger.version!=='E1-R5-SEC-HISTORY-BACKFILL-R3'||checkpoint.version!=='E1-R5-R17-SEC-GUIDANCE-R1'||!ledger.completed||!checkpoint.completed)throw Error('CORPUS_CONTRACT_INVALID');
 const rows=Object.values(ledger.completed),current=Object.values(checkpoint.completed);
 if(!rows.length||!current.length)throw Error('CORPUS_EMPTY');
 return {real,ledgerFile,checkpointFile,ledgerBytes,checkpointBytes,rows,current};
}
function collectState(root,rows,current){
 const expectedFiles=new Map(),states=new Map();
 const add=file=>{
  const state=fileState(root,file),key=state.split('|',1)[0];
  const prior=states.get(key);
  if(prior&&prior!==state)throw Error('CORPUS_FILE_STATE_CONFLICT');
  states.set(key,state);
 };
 for(const row of rows){
  if(!Array.isArray(row.sourceFiles)||!row.sourceFiles.length)throw Error('CORPUS_REFERENCE_MISSING');
  for(const item of row.sourceFiles){
   if(!hex(item?.sha256))throw Error('CORPUS_HASH_INVALID');
   const {relative}=safeRelative(root,item.file),prior=expectedFiles.get(relative);
   if(prior&&prior!==item.sha256)throw Error('CORPUS_HASH_CONFLICT');
   expectedFiles.set(relative,item.sha256);
   add(item.file);
  }
 }
 for(const row of current){
  const cik=String(row.cik??'').replace(/\D/g,'').padStart(10,'0'),accession=String(row.accessionNumber??'').replaceAll('-','');
  if(!/^\d{10}$/.test(cik)||!/^\d{18}$/.test(accession)||!hex(row.sourceSha256))throw Error('CHECKPOINT_REFERENCE_INVALID');
  const dir=path.join(root,'documents',cik,accession),physicalDir=fs.realpathSync(dir);
  if(!inside(root,physicalDir))throw Error('CHECKPOINT_PATH_ESCAPE');
  let found=false;
  for(const entry of fs.readdirSync(dir,{withFileTypes:true})){
   if(!entry.isFile())continue;
   const relative=path.relative(root,path.join(dir,entry.name));
   add(relative);
   found=true;
  }
  if(!found)throw Error('CHECKPOINT_DOCUMENT_MISSING');
 }
 const files=[...expectedFiles].sort(([a],[b])=>a.localeCompare(b));
 const state=[...states.values()].sort();
 return {files,state,expectedFiles:files.length,stateFiles:state.length};
}
export function inspectEarningsReferenceCorpus({root}={}){
 const x=readRoot(root),{real,ledgerFile,checkpointFile,ledgerBytes,checkpointBytes,rows,current}=x;
 const state=collectState(real,rows,current),verified=new Map();
 for(const [relative,expected] of state.files){
  const file=path.join(real,relative),physical=fs.realpathSync(file);
  const bytes=fs.readFileSync(physical),actual=hash(bytes);
  if(actual!==expected)throw Error('CORPUS_CONTENT_HASH_MISMATCH:'+relative);
  verified.set(physical,actual);
 }
 for(const row of current){
  const cik=String(row.cik??'').replace(/\D/g,'').padStart(10,'0'),accession=String(row.accessionNumber??'').replaceAll('-','');
  const dir=path.join(real,'documents',cik,accession);
  let matched=false;
  for(const entry of fs.readdirSync(dir,{withFileTypes:true})){
   if(!entry.isFile())continue;
   const f=path.join(dir,entry.name),physical=fs.realpathSync(f);
   if(!inside(real,physical))throw Error('CHECKPOINT_PATH_ESCAPE');
   const bytes=fs.readFileSync(physical);
   if(hash(bytes)===row.sourceSha256){matched=true;verified.set(physical,row.sourceSha256);}
  }
  if(!matched)throw Error('CHECKPOINT_DOCUMENT_HASH_MISMATCH');
 }
 if(hash(fs.readFileSync(ledgerFile))!==hash(ledgerBytes)||hash(fs.readFileSync(checkpointFile))!==hash(checkpointBytes))throw Error('CORPUS_LEDGER_CHANGED_DURING_READ');
 const ledgerHash=hash(ledgerBytes),checkpointHash=hash(checkpointBytes);
 return {r3LedgerSha256:ledgerHash,checkpointSha256:checkpointHash,
  documentCorpusSha256:hash(JSON.stringify({checkpoint:checkpointHash,files:state.files,state:state.state})),
  ledgerRows:rows.length,checkpointRows:current.length,verifiedFiles:verified.size,stateFiles:state.stateFiles};
}
// Fast Writer-side identity check. Full document bytes are SHA-256 verified when
// the cache is refreshed; the recurring reader checks the same manifest refs,
// paths, file identities and NTFS/FS metadata without re-reading all SEC bytes.
export function inspectEarningsReferenceCorpusState({root}={}){
 const x=readRoot(root),state=collectState(x.real,x.rows,x.current);
 if(hash(fs.readFileSync(x.ledgerFile))!==hash(x.ledgerBytes)||hash(fs.readFileSync(x.checkpointFile))!==hash(x.checkpointBytes))throw Error('CORPUS_LEDGER_CHANGED_DURING_READ');
 const ledgerHash=hash(x.ledgerBytes),checkpointHash=hash(x.checkpointBytes);
 return {r3LedgerSha256:ledgerHash,checkpointSha256:checkpointHash,
  documentCorpusSha256:hash(JSON.stringify({checkpoint:checkpointHash,files:state.files,state:state.state})),
  ledgerRows:x.rows.length,checkpointRows:x.current.length,stateFiles:state.stateFiles};
}
