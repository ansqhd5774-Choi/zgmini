import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
const hash=b=>createHash('sha256').update(b).digest('hex');
const from='2025-12-01',to='2026-02-28';
export function verifyDocument(root,row){
 const file=path.resolve(root,row?.file??'');
 if(!file.startsWith(path.resolve(root)+path.sep)||!(/^[a-f0-9]{64}$/i.test(row?.sha256??'')))return 'INVALID_REFERENCE';
 try{return hash(fs.readFileSync(file))===row.sha256.toLowerCase()?'VALID':'HASH_MISMATCH';}catch(e){return e.code==='ENOENT'?'MISSING':'UNREADABLE';}
}
export function inspectSourceIntegrity(base){
 const root=path.join(base,'manual-input/e1-r5/sec-guidance-r17');
 const ledgers=['historical-backfill-r1.json','historical-backfill-r2.json','historical-backfill-r3.json'].map(file=>{
 const ledger=JSON.parse(fs.readFileSync(path.join(root,file),'utf8'));
 const entries=Object.values(ledger.completed??{}).filter(x=>x.filed>=from&&x.filed<=to);
 return {file,entries:entries.map(x=>({accession:x.accessionNumber,filed:x.filed,acceptedAt:x.acceptedAt??null,documents:(x.sourceFiles??[]).length?(x.sourceFiles??[]).map(row=>({file:row.file,status:verifyDocument(root,row)})):[{status:'NO_REFERENCE'}]}))};
 });
 const checkpoint=JSON.parse(fs.readFileSync(path.join(root,'checkpoint.json'),'utf8'));
 const current=Object.values(checkpoint.completed??{}).filter(x=>x.filed>=from&&x.filed<=to).map(x=>{
 const dir=path.join(root,'documents',String(x.cik).padStart(10,'0'),String(x.accessionNumber).replaceAll('-',''));
 let status='MISSING';try{status=fs.readdirSync(dir,{withFileTypes:true}).filter(e=>e.isFile()).some(e=>hash(fs.readFileSync(path.join(dir,e.name)))===x.sourceSha256)?'VALID':'HASH_MISMATCH';}catch(e){if(e.code!=='ENOENT')status='UNREADABLE';}return {accession:x.accessionNumber,status};});
 const incoming=path.join(base,'manual-input/e1-r5/incoming');
 const macro=['bea-section1-all.xlsx','bls-satellite-input-to-industry-indexes.xlsx','pc.series','pc.data.0.Current','pr.series','pr.measure','pr.duration','pr.data.0.Current'].map(file=>{try{const b=fs.readFileSync(path.join(incoming,file));return {file,status:'PRESENT',bytes:b.length,sha256:hash(b),releaseDateVerification:'UNVERIFIED'};}catch(e){return {file,status:e.code==='ENOENT'?'MISSING':'UNREADABLE',releaseDateVerification:'UNVERIFIED'};}});
 return {from,to,ledgers,current,macro,operationalWrites:0,providerCalls:0};
}
