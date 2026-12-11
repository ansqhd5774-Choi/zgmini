// Read-only corpus verification for reference cache identity. No network or writes.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
const hash=b=>createHash('sha256').update(b).digest('hex');
const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const read=p=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^\uFEFF/,''));
function inside(root,file){
 const relative=path.relative(root,file);
 return relative!==''&&!relative.startsWith('..'+path.sep)&&relative!=='..'&&!path.isAbsolute(relative);
}
export function inspectEarningsReferenceCorpus({root}={}){
 if(typeof root!=='string'||!root)throw Error('CORPUS_ROOT_INVALID');
 const real=fs.realpathSync(root);
 const descriptors=new Map(),verified=new Map();
 function verifyFile(file,expected){
  if(!hex(expected))throw Error('CORPUS_HASH_INVALID');
  const resolved=path.resolve(real,file);
  if(!inside(real,resolved))throw Error('CORPUS_PATH_ESCAPE');
  const physical=fs.realpathSync(resolved);
  if(!inside(real,physical))throw Error('CORPUS_REALPATH_ESCAPE');
  const rel=path.relative(real,resolved).split(path.sep).join('/');
  const previous=descriptors.get(rel);
  if(previous&&previous!==expected)throw Error('CORPUS_HASH_CONFLICT');
  if(!verified.has(physical))verified.set(physical,hash(fs.readFileSync(physical)));
  if(verified.get(physical)!==expected)throw Error('CORPUS_CONTENT_HASH_MISMATCH:'+rel);
  descriptors.set(rel,expected);
 }
 const ledgerFile=path.join(real,'historical-backfill-r3.json');
 const checkpointFile=path.join(real,'checkpoint.json');
 const ledgerBytes=fs.readFileSync(ledgerFile),checkpointBytes=fs.readFileSync(checkpointFile);
 const ledger=JSON.parse(ledgerBytes.toString('utf8')),checkpoint=JSON.parse(checkpointBytes.toString('utf8'));
 if(ledger.version!=='E1-R5-SEC-HISTORY-BACKFILL-R3'||checkpoint.version!=='E1-R5-R17-SEC-GUIDANCE-R1'||!ledger.completed||!checkpoint.completed)throw Error('CORPUS_CONTRACT_INVALID');
 const rows=Object.values(ledger.completed),current=Object.values(checkpoint.completed);
 if(!rows.length||!current.length)throw Error('CORPUS_EMPTY');
 for(const row of rows){
  if(!Array.isArray(row.sourceFiles)||!row.sourceFiles.length)throw Error('CORPUS_REFERENCE_MISSING');
  for(const item of row.sourceFiles)verifyFile(item.file,item.sha256);
 }
 for(const row of current){
  const cik=String(row.cik??'').replace(/\D/g,'').padStart(10,'0'),accession=String(row.accessionNumber??'').replaceAll('-','');
  if(!/^\d{10}$/.test(cik)||!/^\d{18}$/.test(accession)||!hex(row.sourceSha256))throw Error('CHECKPOINT_REFERENCE_INVALID');
  const dir=path.join(real,'documents',cik,accession);
  if(!inside(real,fs.realpathSync(dir)))throw Error('CHECKPOINT_PATH_ESCAPE');
  let matched=false;
  for(const entry of fs.readdirSync(dir,{withFileTypes:true})){
   if(!entry.isFile())continue;
   const f=path.join(dir,entry.name),physical=fs.realpathSync(f);
   if(!inside(real,physical))throw Error('CHECKPOINT_PATH_ESCAPE');
   if(!verified.has(physical))verified.set(physical,hash(fs.readFileSync(physical)));
   if(verified.get(physical)===row.sourceSha256){verifyFile(path.relative(real,f),row.sourceSha256);matched=true;}
  }
  if(!matched)throw Error('CHECKPOINT_DOCUMENT_HASH_MISMATCH');
 }
 if(hash(fs.readFileSync(ledgerFile))!==hash(ledgerBytes)||hash(fs.readFileSync(checkpointFile))!==hash(checkpointBytes))throw Error('CORPUS_LEDGER_CHANGED_DURING_READ');
 const files=[...descriptors].sort(([a],[b])=>a.localeCompare(b));
 return {r3LedgerSha256:hash(ledgerBytes),checkpointSha256:hash(checkpointBytes),documentCorpusSha256:hash(JSON.stringify({checkpoint:hash(checkpointBytes),files})),ledgerRows:rows.length,checkpointRows:current.length,verifiedFiles:files.length};
}
