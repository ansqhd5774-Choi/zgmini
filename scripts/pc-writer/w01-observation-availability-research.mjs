// Inspect existing observation-level provenance without changing PIT or score rules.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {gunzipSync} from 'node:zlib';
import {INFLATION_CAUSAL_19} from '../../lib/inflation-causal-public-catalog.mjs';
import {INFLATION_CANDIDATES_7} from '../../lib/inflation-causal-candidates-public-7-catalog.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');
const finite=x=>typeof x==='number'&&Number.isFinite(x);
const time=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}(?:T.*)?$/.test(x)&&Number.isFinite(Date.parse(x));
const cutoff=Date.parse('2026-12-04T00:00:00Z');
const keys=['availableAt','releaseDate','realtimeStart','realtimeEnd','vintageId','vintageMethod','revision','releaseTime','firstPublishedAt','publishedAt'];
function summarize(rows){
 if(!Array.isArray(rows))return {state:'NO_ROWS'};
 const usable=rows.filter(r=>r&&typeof r==='object'&&time(r.date??r.observationDate??r.month)&& (finite(r.value)||typeof r.value==='string'||typeof r.netUsdDecimal==='string'));
 return {state:'READABLE',rows:rows.length,observations:usable.length,metadata:Object.fromEntries(keys.map(k=>[k,usable.filter(r=>r[k]!=null&&r[k]!=='').length])),validAvailableAt:usable.filter(r=>time(r.availableAt)).length,availableBeforeCurrent:usable.filter(r=>time(r.availableAt)&&Date.parse(r.availableAt)<cutoff).length,validReleaseDate:usable.filter(r=>time(r.releaseDate)).length,validRealtimeStart:usable.filter(r=>time(r.realtimeStart)).length,vintageMethods:[...new Set(usable.map(r=>r.vintageMethod).filter(v=>['INITIAL_RELEASE_ONLY','CURRENT_VINTAGE_ONLY','INITIAL_RELEASE','CURRENT_VINTAGE','FULL_VINTAGE','PCE_SAME_VINTAGE_PC1'].includes(v)))],realtimePairs:usable.filter(r=>time(r.realtimeStart)&&time(r.realtimeEnd)).length};
}
function read(root,relative){
 const file=path.join(root,...relative.split('/')),st=fs.lstatSync(file);
 if(!st.isFile()||st.isSymbolicLink()||st.size<1||st.size>32000000)throw Error('FILE');
 const bytes=fs.readFileSync(file);if(bytes.length!==st.size)throw Error('DRIFT');
 return JSON.parse(bytes.toString('utf8'));
}
export function inspectObservationAvailability(root){
 const db=new DatabaseSync(path.join(root,'storage','core.sqlite'),{readOnly:true});
 const sources={},dbModes={},errors=[];
 const attempt=(id,fn)=>{try{fn();}catch(e){errors.push({id,code:['ERR_ACCESS_DENIED','ERR_SQLITE_ERROR','ENOENT'].includes(e?.code)?e.code:'SOURCE_UNAVAILABLE'});}};
 try{
  db.exec('BEGIN');
  const ids=[...INFLATION_CAUSAL_19,...INFLATION_CANDIDATES_7,{id:'corePce',series:'PCEPILFE'},{id:'coreCpi',series:'CPILFESL'},{id:'cpi',series:'CPIAUCSL'},{id:'inflationExpectations',series:'EXPINF5YR'},{id:'headlinePce',series:'PCEPI'}];
  for(const meta of ids)attempt('db:'+meta.id,()=>{
   const modes=db.prepare("SELECT provider,history_mode,COUNT(*) AS count,MIN(retrieved_at) AS earliest,MAX(retrieved_at) AS latest FROM api_history_snapshots_v1 WHERE dataset=? GROUP BY provider,history_mode").all(meta.series);
   dbModes[meta.id]=[];
   for(const m of modes){
    const s=db.prepare("SELECT snapshot_sha256,retrieved_at,chunk_hashes_json,provenance_json,row_count FROM api_history_snapshots_v1 WHERE provider=? AND dataset=? AND history_mode=? ORDER BY retrieved_at DESC LIMIT 1").get(m.provider,meta.series,m.history_mode);
    const hashes=JSON.parse(s.chunk_hashes_json),provenance=JSON.parse(s.provenance_json);
    if(!Array.isArray(hashes)||!hashes.length||hashes.length>100)throw Error('MANIFEST');
    const manifestMatched=sha(JSON.stringify({schemaVersion:1,provider:m.provider,dataset:meta.series,provenance,chunks:hashes}))===s.snapshot_sha256;
    let verifiedChunks=0;const rows=[];
    for(const h of hashes){
     const c=db.prepare("SELECT payload_json,row_count FROM api_history_chunks_v1 WHERE provider=? AND dataset=? AND chunk_sha256=?").get(m.provider,meta.series,h);
     if(!c||sha(c.payload_json)!==h)throw Error('CHUNK');
     const p=JSON.parse(c.payload_json);if(!Array.isArray(p)||p.length!==c.row_count)throw Error('COUNT');rows.push(...p);verifiedChunks++;
    }
    dbModes[meta.id].push({mode:m.history_mode,provider:m.provider,snapshots:m.count,earliest:m.earliest,latest:m.latest,manifestMatched,verifiedChunks,rowCountMatched:rows.length===s.row_count,...summarize(rows)});
   }
  });
  const specs=[
   {id:'3',file:'inflation-causal-r1/gas-dhhngsp.json'},{id:'4',file:'inflation-causal-r1/electricity-industrial-eia.json'},
   {id:'21',file:'supply-r10/gscpi.json'},{id:'26',file:'supply-r10/DPCERA3M086SBEA.json'},
   {id:'2',file:'inflation-causal-candidates-r1/eia-us-regular-gasoline-weekly.json'},{id:'16',file:'inflation-causal-candidates-r1/treasury-mts-customs-duties.json'},
   {id:'28',file:'inflation-causal-candidates-r1/census-m3-manufacturing-inventories.json'},{id:'29',file:'inflation-causal-candidates-r1/fed-g17-manufacturing-ip.json'}
  ];
  for(const p of specs)attempt(p.id,()=>{const d=read(root,p.file);sources[p.id]=summarize(Array.isArray(d)?d:d.observations??d.rows);});
  for(const [file,ids2] of [['inflation-causal-r1/bls-ppi8.json',['5','6','7','8','9','10','11','25']],['inflation-causal-candidates-r1/bls-cpi-ppi3.json',['22','23','24']]])attempt(file,()=>{
   const d=read(root,file);for(const id of ids2){const m=ids.find(x=>x.id===id);sources[id]=summarize(d.series?.[m.series]);}
  });
  attempt('31',()=>{const m=read(root,'inflation-causal/sce31/latest.json');if(!/^[a-f0-9]{64}$/.test(m.downloadSha256))throw Error('REF');sources['31']=summarize(read(root,'inflation-causal/sce31/'+m.downloadSha256+'.json').observations);});
  attempt('macro',()=>{const row=db.prepare("SELECT body FROM market_input_batches_v1 WHERE batch_key LIKE 'macro:%' ORDER BY stored_at DESC LIMIT 1").get();const d=JSON.parse(row.body.startsWith('gzip:')?gunzipSync(Buffer.from(row.body.slice(5),'base64'),{maxOutputLength:30000000}).toString('utf8'):row.body);sources['18']=summarize(d.series?.DTWEXBGS);});
  return {sources,dbModes,errors,checks:[1],operationalWrites:0};
 }finally{db.close();}
}
