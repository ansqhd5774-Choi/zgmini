// Fixed read-only QFR SQLite preflight research. No network, no process spawn, no writes.
import fs from 'node:fs';
import path from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {checkQfrSchema,PROVIDER,DATASET} from './EARNINGS_CENSUS_QFR_R2_SQLITE_APPEND.mjs';

const SHA=/^[a-f0-9]{64}$/;
const safeIso=s=>typeof s==='string'&&Number.isFinite(Date.parse(s))&&
 new Date(s).toISOString()===s;
const fail=code=>{throw Object.assign(new Error(code),{code});};

/**
 * dataRoot is provided by the fixed independent research dataPath binding.
 * The only file opened is pc-writer/storage/core.sqlite beneath that root.
 * This function validates every previously stored QFR chunk/snapshot using
 * the existing R2 validator, then returns bounded metadata for the R1 SHA.
 */
export function inspectQfrStoredR2Preflight(dataRoot,{expectedSourceSha256}={}){
 const result={status:'STATE_UNKNOWN',code:'QFR_R2_RESEARCH_PREFLIGHT_UNKNOWN',
  dataset:DATASET,provider:PROVIDER,existingSnapshots:null,existingChunks:null,
  latest:null,expectedSourceSha256:SHA.test(expectedSourceSha256??'')?expectedSourceSha256:null,
  matchingSnapshots:null,expectedSourceAlreadyStored:null,
  networkCalls:0,providerCalls:0,sqliteWrites:0,d1Queries:0,d1Writes:0,
  scoreWrites:0,operationalWrites:0,rawPayloadExposed:false};
 if(typeof dataRoot!=='string'||!path.isAbsolute(dataRoot)||
  !SHA.test(expectedSourceSha256??''))return {...result,code:'QFR_R2_RESEARCH_ARGUMENT_INVALID'};
 let db,stage='ROOT_RESOLUTION';
 try{
  const root=fs.realpathSync(dataRoot);
  if(path.basename(root).toLowerCase()!=='pc-writer')return {...result,code:'QFR_R2_DATA_ROOT_INVALID'};
  const storage=path.join(root,'storage');
  const storageStat=fs.lstatSync(storage);
  if(storageStat.isSymbolicLink()||!storageStat.isDirectory())
   return {...result,code:'QFR_R2_STORAGE_PATH_UNSAFE'};
  const file=path.join(storage,'core.sqlite');
  const stat=fs.lstatSync(file);
  if(stat.isSymbolicLink()||!stat.isFile()||stat.nlink!==1||stat.size<100||stat.size>2_000_000_000)
   return {...result,code:'QFR_R2_SQLITE_FILE_UNSAFE'};
  const real=fs.realpathSync(file),rel=path.relative(root,real);
  if(!rel||rel==='..'||rel.startsWith('..'+path.sep)||path.isAbsolute(rel))
   return {...result,code:'QFR_R2_SQLITE_PATH_ESCAPE'};
  stage='SQLITE_OPEN_READ_ONLY';
  db=new DatabaseSync(real,{readOnly:true,timeout:4000});
  stage='EXISTING_R2_ALL_CHUNK_AND_SNAPSHOT_VALIDATION';
  const counts=checkQfrSchema(db);
  stage='LATEST_QFR_SNAPSHOT_PROJECTION';
  const rows=db.prepare(`SELECT snapshot_sha256,retrieved_at,latest_observation_date,
    row_count,chunk_hashes_json,provenance_json,status,history_mode
    FROM api_history_snapshots_v1 WHERE provider=? AND dataset=?
    ORDER BY retrieved_at DESC LIMIT 50`).all(PROVIDER,DATASET);
  const seen=new Set(),summaries=[];
  let matchingSnapshots=0;
  for(const row of rows){
   let hashes,meta;
   try{hashes=JSON.parse(row.chunk_hashes_json);meta=JSON.parse(row.provenance_json);}
   catch{return {...result,code:'QFR_R2_SNAPSHOT_METADATA_INVALID',
     existingSnapshots:counts.priorSnapshots,existingChunks:counts.priorChunks};}
   if(!Array.isArray(hashes)||hashes.length!==1||!SHA.test(hashes[0])||
    !SHA.test(row.snapshot_sha256)||!safeIso(row.retrieved_at)||
    row.status!=='READY_DIRECT_CENSUS_QFR'||row.history_mode!=='CURRENT_RETRIEVAL_NOT_PIT')
    return {...result,code:'QFR_R2_SNAPSHOT_CONTRACT_INVALID',
     existingSnapshots:counts.priorSnapshots,existingChunks:counts.priorChunks};
   const chunk=db.prepare(`SELECT chunk_sha256,row_count,first_observation_date,
      last_observation_date,payload_json FROM api_history_chunks_v1
      WHERE provider=? AND dataset=? AND chunk_sha256=? LIMIT 2`)
      .all(PROVIDER,DATASET,hashes[0]);
   if(chunk.length!==1)return {...result,code:'QFR_R2_CHUNK_LINK_INVALID',
     existingSnapshots:counts.priorSnapshots,existingChunks:counts.priorChunks};
   let payload;
   try{payload=JSON.parse(chunk[0].payload_json);}catch{
    return {...result,code:'QFR_R2_CHUNK_JSON_INVALID',
     existingSnapshots:counts.priorSnapshots,existingChunks:counts.priorChunks};}
   const sourceSha=payload?.sourceSha256;
   if(!SHA.test(sourceSha??'')||meta?.sourceSha256!==sourceSha||
    meta?.sourceRetrievedAt!==row.retrieved_at||
    meta?.contract!=='EARNINGS_CENSUS_QFR_MFG_RAW_ZIP_V1'||
    !Array.isArray(payload.history)||payload.history.length!==5||
    payload.observedThrough!==row.latest_observation_date||
    row.row_count!==5||chunk[0].row_count!==5||
    chunk[0].last_observation_date!==payload.observedThrough)
    return {...result,code:'QFR_R2_STORED_LINEAGE_INVALID',
     existingSnapshots:counts.priorSnapshots,existingChunks:counts.priorChunks};
   if(sourceSha===expectedSourceSha256)matchingSnapshots++;
   if(!seen.has(sourceSha)){
    seen.add(sourceSha);
    summaries.push({observedThrough:payload.observedThrough,
     retrievedAt:row.retrieved_at,sourceStoredAt:Date.parse(row.retrieved_at),
     sourceSha256:sourceSha,snapshotSha256:row.snapshot_sha256,
     chunkSha256:hashes[0],historyPoints:payload.history.length});
   }
  }
  const latest=summaries[0]??null;
  return {...result,status:'PASS',code:'QFR_R2_LOCAL_SQLITE_PREFLIGHT_VERIFIED',
   existingSnapshots:counts.priorSnapshots,existingChunks:counts.priorChunks,
   latest,sourceVersionsObserved:summaries.length,
   expectedSourceAlreadyStored:matchingSnapshots>0,matchingSnapshots,
   note:'Existing R2 checkQfrSchema validated every stored chunk and snapshot. This is a local stored-state preflight only; it does not re-fetch Census or append the new R1 archive.'};
 }catch(error){
  const code=String(error?.code??error?.message??'');
  return {...result,code:/^QFR_[A-Z0-9_]+$/.test(code)?code:'QFR_R2_SQLITE_READ_FAILED',
   stage,errorType:['Error','TypeError','RangeError'].includes(error?.name)?error.name:null,
   diagnosticCode:['ERR_ACCESS_DENIED','ERR_SQLITE_ERROR','ERR_INVALID_ARG_TYPE','ERR_INVALID_STATE'].includes(code)?code:null};
 }finally{try{db?.close();}catch{}}
}
