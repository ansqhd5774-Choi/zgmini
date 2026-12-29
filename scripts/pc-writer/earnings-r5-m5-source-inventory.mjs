import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
const hash=b=>createHash('sha256').update(b).digest('hex');
export function inventoryM5(base){
 const root=path.join(base,'manual-input/e1-r5');
 const bytes=fs.readFileSync(path.join(root,'research/m5/guidance-candidates.json'));
 if(hash(bytes)!=='65e5f656a9884006b8c6543ec692be5f33d4c22892b2b46deb912b91c3343d7a')throw Error('SAMPLE_HASH_MISMATCH');
 const rows=JSON.parse(bytes.toString('utf8').replace(/^\uFEFF/,''));
 if(rows.length!==168||new Set(rows.map(x=>x.Accession)).size!==168)throw Error('SAMPLE_INVALID');
 const archive=path.join(root,'sec-guidance-r17');
 const ledgers=['checkpoint.json','historical-backfill-r1.json','historical-backfill-r2.json','historical-backfill-r3.json'].map(file=>({file,entries:Object.values(JSON.parse(fs.readFileSync(path.join(archive,file),'utf8')).completed??{})}));
 const results=rows.map(x=>{
 if(!/^\d{10}$/.test(x.CIK)||!/^\d{10}-\d{2}-\d{6}$/.test(x.Accession))throw Error('IDENTIFIER_INVALID');
 const dir=path.join(archive,'documents',x.CIK,x.Accession.replaceAll('-',''));
 const refs=ledgers.flatMap(l=>l.entries.filter(e=>e.accessionNumber===x.Accession).map(e=>({ledger:l.file,sourceFiles:e.sourceFiles??[],sourceSha256:e.sourceSha256??null})));
 let files=[],status='PRESENT';
 try{files=fs.readdirSync(dir,{withFileTypes:true}).map(e=>{if(!e.isFile()||e.isSymbolicLink())return {name:e.name,status:'UNSUPPORTED_ENTRY'};const p=path.join(dir,e.name);const st=fs.lstatSync(p);if(st.nlink!==1||path.relative(p,fs.realpathSync.native(p))!=='')return {name:e.name,status:'UNTRUSTED'};const b=fs.readFileSync(p);const sha256=hash(b);const expected=refs.flatMap(r=>r.sourceFiles).filter(r=>path.basename(r.file??'')===e.name).map(r=>r.sha256);return {name:e.name,bytes:b.length,sha256,expected,status:expected.length?(expected.every(h=>h===sha256)?'MATCH':'HASH_MISMATCH'):'UNREFERENCED'};});}catch(e){status=e.code==='ENOENT'?'MISSING':'UNREADABLE';}
 return {cik:x.CIK,accession:x.Accession,primary:x.PrimaryDocument,status,primaryPresent:files.some(f=>f.name===x.PrimaryDocument&&f.sha256),refs,files};
 });
 return {sampleCount:rows.length,results,operationalWrites:0,providerCalls:0};
}
