import {groupVerifiedCnnObservations, CNN_OBSERVED_ARCHIVE_KEY, CNN_OBSERVED_ARCHIVE_VERSION} from '../../lib/cnn-observed-archive-r1.mjs';

// An absent row is valid only when D1 explicitly returns an empty array.
// A singleton query must never silently select a row from ambiguous results.
function readSingleD1Row(response,code){
 const rows=response?.results;
 if(!Array.isArray(rows)||rows.length>1)throw Error(code);
 if(!rows.length)return undefined;
 const row=rows[0];
 if(typeof row?.body!=='string'||!Number.isSafeInteger(row.stored_at)||row.stored_at<=0)
  throw Error(code);
 return row;
}

// The stored archive is score-only. Reject malformed or ambiguous saved
// rows without repairing, synthesizing, or forwarding their contents.
function validateLocalArchiveRow(row){
 const invalid=()=>{throw Error('CNN_ARCHIVE_LOCAL_INVALID');};
 if(typeof row?.snapshot_key!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(row.snapshot_key)||
    typeof row.body!=='string'||!Number.isSafeInteger(row.stored_at)||row.stored_at<=0)invalid();
 let body;
 try{body=JSON.parse(row.body);}catch{invalid();}
 if(body?.version!==CNN_OBSERVED_ARCHIVE_VERSION||body.date!==row.snapshot_key||
    !Array.isArray(body.observations)||!body.observations.length||body.observations.length>1500||
    Object.keys(body).some(key=>!['version','date','observations'].includes(key)))invalid();
 const seen=new Set();
 for(const point of body.observations){
  if(typeof point?.observedAt!=='string'||typeof point.score!=='number'||
     !Number.isFinite(point.score)||point.score<0||point.score>100||
     Object.keys(point).some(key=>!['observedAt','score'].includes(key)))invalid();
  const time=Date.parse(point.observedAt);
  if(!Number.isFinite(time))invalid();
  const canonical=new Date(time).toISOString();
  if(canonical!==point.observedAt||canonical.slice(0,10)!==row.snapshot_key||seen.has(canonical))invalid();
  seen.add(canonical);
 }
}

// Public observed scores only. No CNN raw inputs or local source histories are
// transferred to D1. Existing public_feed_snapshots_v1 schema is reused.
export async function publishCnnObservedArchive(local,remote,db,{maxDaysPerRun=24}={}){
 const result=await local.prepare("SELECT snapshot_key,body,stored_at FROM public_feed_snapshots_v1 WHERE kind='output' AND feed_key=? ORDER BY snapshot_key ASC")
  .bind(CNN_OBSERVED_ARCHIVE_KEY).all();
 const rows=result?.results;
 if(!Array.isArray(rows))throw Error('CNN_ARCHIVE_LOCAL_INVALID');
 if(!rows.length)return {status:'PENDING',storedDays:0,publishedDays:0,deferredDays:0};
 // Validate the complete saved score-only archive before any D1 interaction.
 const localDates=new Set();
 for(const row of rows){
  validateLocalArchiveRow(row);
  if(localDates.has(row.snapshot_key))throw Error('CNN_ARCHIVE_LOCAL_INVALID');
  localDates.add(row.snapshot_key);
 }
 // One bulk D1 read collects both metadata and actual bytes; no per-day
 // network request for already-published archives.
 const response=await remote.query(db,"SELECT snapshot_key,body,stored_at FROM public_feed_snapshots_v1 WHERE kind='output' AND feed_key=?",[CNN_OBSERVED_ARCHIVE_KEY]);
 // Missing/malformed results cannot be interpreted as an empty D1 archive.
 // Otherwise a failed read could turn into a blind publication attempt.
 if(!Array.isArray(response?.results))throw Error('CNN_ARCHIVE_REMOTE_BULK_READ_INVALID');
 const remoteDates=new Map();
 for(const row of response.results){
  if(typeof row?.snapshot_key!=='string'||typeof row.body!=='string'||
     !Number.isSafeInteger(row.stored_at)||row.stored_at<=0||
     remoteDates.has(row.snapshot_key))
   throw Error('CNN_ARCHIVE_REMOTE_BULK_READ_INVALID');
  remoteDates.set(row.snapshot_key,row);
 }
 // Timestamp-only comparisons do not prove the D1 archive matches.
 // Validate the bulk readback bytes before skipping already published rows.
 // A newer remote timestamp requires a separate, source-aware reconcile, never
 // a blind overwrite or implicit success.
 const pending=[];
 for(const row of rows){
  const actual=remoteDates.get(row.snapshot_key);
  if(!actual){pending.push(row);continue;}
  if(actual.stored_at<row.stored_at){pending.push(row);continue;}
  if(actual.stored_at>row.stored_at)
   throw Error('CNN_ARCHIVE_REMOTE_NEWER_RECONCILE_REQUIRED');
  if(actual.body!==row.body)
   throw Error('CNN_ARCHIVE_SKIPPED_BODY_MISMATCH');
 }
 let published=0;
 for(const row of pending.slice(0,maxDaysPerRun)){
  // CAS the exact pre-read D1 bytes. A concurrent writer must not be
  // overwritten just because our stored_at is numerically larger.
  const preimage=remoteDates.get(row.snapshot_key);
  const params=[CNN_OBSERVED_ARCHIVE_KEY,row.snapshot_key,row.body,row.stored_at,
   preimage?.stored_at??-1,preimage?.body??''];
  let writeError;
  try{
   await remote.request(db,[{sql:"INSERT INTO public_feed_snapshots_v1(kind,feed_key,snapshot_key,body,stored_at) VALUES('output',?,?,?,?) ON CONFLICT(kind,feed_key,snapshot_key) DO UPDATE SET body=excluded.body,stored_at=excluded.stored_at WHERE excluded.stored_at>public_feed_snapshots_v1.stored_at AND public_feed_snapshots_v1.stored_at=? AND public_feed_snapshots_v1.body=?",params}]);
  }catch(error){writeError=error;}
  // A failed/unknown write outcome must be resolved by readback, never retried blindly.
  const actual=readSingleD1Row(await remote.query(db,"SELECT body,stored_at FROM public_feed_snapshots_v1 WHERE kind='output' AND feed_key=? AND snapshot_key=?",
    [CNN_OBSERVED_ARCHIVE_KEY,row.snapshot_key]),'CNN_ARCHIVE_REMOTE_READBACK_INVALID');
  if(actual?.body!==row.body||actual?.stored_at!==row.stored_at)
   throw writeError??Error('CNN_ARCHIVE_READBACK_MISMATCH');
  published++;
 }
 return {status:pending.length>published?'BACKLOG':'VERIFIED',storedDays:rows.length,publishedDays:published,deferredDays:pending.length-published};
}

// Shared CNN current publication: exact local public output, monotonic source
// observation and timestamp, CAS on the remote preimage, mandatory readback.
export async function publishCnnCurrent(local,remote,db){
 const key='fear-greed';
 const row=await local.prepare("SELECT body,stored_at FROM public_feed_snapshots_v1 WHERE kind='output' AND feed_key=? AND snapshot_key='current'").bind(key).first();
 if(!row)return {status:'PENDING'};
 const body=JSON.parse(row.body);
 if(!Number.isSafeInteger(row.stored_at)||row.stored_at<=0||!Array.isArray(body.history)||!body.history.length)throw Error('CNN_CURRENT_LOCAL_INVALID');
 groupVerifiedCnnObservations(body,row.stored_at);
 const read=async()=>readSingleD1Row(await remote.query(db,"SELECT body,stored_at FROM public_feed_snapshots_v1 WHERE kind='output' AND feed_key=? AND snapshot_key='current'",[key]),'CNN_CURRENT_REMOTE_READ_INVALID');
 const previous=await read();
 const exact=actual=>actual?.stored_at===row.stored_at&&actual.body===row.body;
 const newer=actual=>{
  if(!(actual?.stored_at>row.stored_at))return false;
  const observed=JSON.parse(actual.body);
  const remoteAt=Date.parse(observed?.observedAt),localAt=Date.parse(body.observedAt);
  if(observed?.status!=='verified'||!Number.isFinite(remoteAt)||
     typeof observed.score!=='number'||!Number.isFinite(observed.score)||
     observed.score<0||observed.score>100)
   throw Error('CNN_CURRENT_REMOTE_NEWER_INVALID');
  if(remoteAt===localAt&&(!Number.isFinite(observed.score)||!Object.is(observed.score,body.score)))
   throw Error('CNN_CURRENT_REMOTE_NEWER_SOURCE_MISMATCH');
  return remoteAt>=localAt;
 };
 if(exact(previous))return {status:'VERIFIED',storedAt:row.stored_at,writes:0};
 if(newer(previous))return {status:'REMOTE_NEWER_PRESERVED',storedAt:previous.stored_at,writes:0};
 if(previous&&(previous.stored_at>=row.stored_at||Date.parse(JSON.parse(previous.body).observedAt)>Date.parse(body.observedAt)))throw Error('CNN_CURRENT_PREIMAGE_CONFLICT');
 const sql="INSERT INTO public_feed_snapshots_v1(kind,feed_key,snapshot_key,body,stored_at) VALUES('output',?,'current',?,?) ON CONFLICT(kind,feed_key,snapshot_key) DO UPDATE SET body=excluded.body,stored_at=excluded.stored_at WHERE excluded.stored_at>public_feed_snapshots_v1.stored_at AND public_feed_snapshots_v1.stored_at=? AND public_feed_snapshots_v1.body=?";
 let failure;
 try{await remote.request(db,[{sql,params:[key,row.body,row.stored_at,previous?.stored_at??-1,previous?.body??'']}]);}catch(error){failure=error;}
 const actual=await read();
 if(exact(actual))return {status:'VERIFIED',storedAt:row.stored_at,writes:1};
 if(newer(actual))return {status:'REMOTE_NEWER_PRESERVED',storedAt:actual.stored_at,writes:null};
 throw failure??Error('CNN_CURRENT_REMOTE_READBACK_MISMATCH');
}

// Saved-only minute publication candidate. The same archive publisher is
// used by Core; no provider calls, private HTTP checks, or other feed writes.
export async function publishCnnMinute(local,remote,db){
 const archive=await publishCnnObservedArchive(local,remote,db);
 const current=await publishCnnCurrent(local,remote,db);
 const safelyPreserved=current.status==='REMOTE_NEWER_PRESERVED'&&current.writes===0;
 const accepted=archive.status==='VERIFIED'&&
  (current.status==='VERIFIED'||safelyPreserved);
 return {status:accepted?'VERIFIED':'PARTIAL',
  outcome:accepted?(safelyPreserved?'REMOTE_NEWER_PRESERVED':'VERIFIED'):'UNVERIFIED',
  archive,current,providerCalls:0};
}
