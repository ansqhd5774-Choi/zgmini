import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';

// Only sources modified by the intervening auxiliary stages are included.
// Unknown checkpoint means recalculate; never assume missing input is unchanged.
export function auxiliaryInputCheckpoint(base){
 let db;
 try{
  db=new DatabaseSync(path.join(base,'storage','core.sqlite'),{readOnly:true});
  db.exec('PRAGMA query_only=ON; PRAGMA busy_timeout=30000;');
  const outputs=db.prepare("SELECT feed_key,snapshot_key,body,stored_at FROM public_feed_snapshots_v1 WHERE kind='output' ORDER BY feed_key,snapshot_key").all();
  const file=path.join(base,'supply-r10','inputs.json');
  const supply=fs.existsSync(file)?fs.readFileSync(file,'utf8'):null;
  // The S&P 500 shadow input is collected between the early and final Writer
  // passes. Include its actual stored checkpoint; otherwise fresh market-price
  // observations could be mistaken for unchanged auxiliary inputs and the
  // final R10 calculation/publication would be skipped.
  const hasInputTable=db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='market_input_batches_v1'").get();
  const sp500=hasInputTable?db.prepare("SELECT batch_key,body,stored_at FROM market_input_batches_v1 WHERE batch_key LIKE 'shadowSp500Benchmark:%' ORDER BY stored_at DESC LIMIT 1").get()??null:null;
  return createHash('sha256').update(JSON.stringify({outputs,supply,sp500})).digest('hex');
 }catch{return null;}finally{db?.close();}
}

const MAX_WRITER_STDOUT_BYTES=8*1024*1024;
const WRITER_STATUSES=new Set(['VERIFIED','VERIFIED_WITH_GAPS','FAILED','DRY_RUN_PASS','DRY_RUN_PARTIAL']);
const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const SHA40=/^[a-f0-9]{40}$/i;
const SAFE_FAILURE_IDS=new Set([
 'market','korea-calculation','us-breadth-calculation','composite-observed-publication',
 'market-publication','us-breadth-publication','projection-publication:health',
 'projection-publication:earnings','projection-publication:inflation',
 'projection-publication:employment','projection-publication:assetBubble',
 'asset-r10-sidecars-publication','inflation-19-publication','inflation-7-publication',
 'w05-stored-sidecar-publication','ionq-publication','ionq-history-publication',
 'ionq-supplemental-publication','rate-sentiment-publication','korea-publication',
 'cnn-current-publication','cnn-observed-archive-publication',
 'employment-r6-one-year-publication','company-rpo-publication',
 'company-directory-publication','api-connection-health-snapshot',
 'market-calendar-er1-future','market-calendar-r44-delta',
 'market-calendar-taxonomy','market-calendar-sec-taxonomy',
 'earnings-r5-reference-display'
]);
const SAFE_FAILURE_CODES=new Set([
 'D1_WRITE_FAILED','D1_READBACK_FAILED','D1_READBACK_MISMATCH','D1_READBACK_UNVERIFIED',
 'D1_RESPONSE_INVALID','D1_HTTP_ERROR','OUTPUT_VALIDATION_FAILED','PROJECTION_NOT_READY',
 'PROJECTION_SOURCE_MISSING','PROJECTION_SOURCE_STALE','PROJECTION_BUILD_FAILED',
 'PROJECTION_PUBLICATION_FAILED','MARKET_PUBLICATION_FAILED','MARKET_NOT_READY',
 'MARKET_SOURCE_UNVERIFIED','PUBLICATION_COMPATIBILITY_BLOCKED',
 'PUBLICATION_SOURCE_NOT_APPROVED','PUBLICATION_READBACK_FAILED',
 'PUBLICATION_BODY_MISMATCH','PUBLICATION_LEDGER_WRITE_FAILED',
 'LOCAL_WRITER_FAILED','LOCAL_PUBLICATION_FAILED','LOCAL_D1_CLIENT_FAILED',
 'LOCAL_DATABASE_UNAVAILABLE','EARNINGS_R5_REFERENCE_INPUT_UNVERIFIED',
 'EARNINGS_R5_REFERENCE_CACHE_UNAVAILABLE','EARNINGS_REFERENCE_CACHE_INVALID',
 'EARNINGS_CURRENT_NOT_VERIFIED'
]);
function safeFailure(value){
 if(typeof value!=='string'||value.length>2048)return {reason:'UNCLASSIFIED_FAILURE'};
 if(SAFE_FAILURE_CODES.has(value))return {reason:value};
 return {reason:'UNCLASSIFIED_FAILURE',
  ...(value.length?{reasonSha256:createHash('sha256').update(value,'utf8').digest('hex')}:{})};
}
function parseLastWriterReceipt(stdout){
 let bytes;
 try{bytes=Buffer.isBuffer(stdout)?stdout:Buffer.from(typeof stdout==='string'?stdout:'');}
 catch{return {state:'UNAVAILABLE'};}
 if(bytes.length===0)return {state:'UNAVAILABLE'};
 if(bytes.length>MAX_WRITER_STDOUT_BYTES)return {state:'OVERSIZED'};
 const text=bytes.toString('utf8');
 const lines=text.split(/\r?\n/);
 for(let i=lines.length-1;i>=0;i--){
  const line=lines[i].trim();
  if(!line||line.length>MAX_WRITER_STDOUT_BYTES)continue;
  try{
   const value=JSON.parse(line);
   if(value&&typeof value==='object'&&!Array.isArray(value))return {state:'READY',value,bytes};
  }catch{}
 }
 return {state:'INVALID'};
}
// Captures only fixed Writer receipt fields from the child stdout. Raw stdout,
// stderr, free-form messages, credentials and nested report data never escape.
export function projectWriterChildOutcome(child,{expectedSource,expectedCoreCycleId}={}){
 const processExitCode=Number.isInteger(child?.status)&&child.status>=0&&child.status<=255?child.status:null;
 const processSignal=typeof child?.signal==='string'&&/^SIG[A-Z0-9]{1,12}$/.test(child.signal)?child.signal:null;
 const processError=typeof child?.error?.code==='string'&&/^[A-Z][A-Z0-9_]{1,100}$/.test(child.error.code)?
  safeFailure(child.error.code):null;
 const parsed=parseLastWriterReceipt(child?.stdout);
 const base={
  schema:'CORE_WRITER_CHILD_OUTCOME_V1',
  processExitCode,processSignal,
  processError:processError??null,
  receiptState:parsed.state,
 };
 if(parsed.state!=='READY')return base;
 const value=parsed.value;
 const failures=Array.isArray(value.failures)?value.failures:[];
 const projected=failures.slice(0,16).map(item=>{
  const rawId=typeof item?.id==='string'?item.id:'';
  const id=SAFE_FAILURE_IDS.has(rawId)?rawId:'UNCLASSIFIED_STAGE';
  const reason=safeFailure(item?.reason);
  return {id,...reason};
 });
 return {
  ...base,
  receiptStatus:WRITER_STATUSES.has(value.status)?value.status:'UNKNOWN',
  receiptError:safeFailure(value.error??''),
  coreCycleMatches:Boolean(UUID.test(expectedCoreCycleId??'')&&value.coreCycleId===expectedCoreCycleId),
  sourceMatches:Boolean(SHA40.test(expectedSource??'')&&value.source===expectedSource),
  failureCount:Array.isArray(value.failures)?Math.min(failures.length,10000):null,
  failuresTruncated:failures.length>16,
  failures:projected,
  stdoutSha256:createHash('sha256').update(parsed.bytes).digest('hex'),
 };
}
// Private Core checkpoint diagnostics: these timings measure the existing
// early/final Writer and auxiliary paths without changing their call order.
export async function progressivePublication({enabled,publish,collectAuxiliary,checkpoint}){
 const clock=()=>process.hrtime.bigint();
 const ms=started=>Math.max(0,Number((clock()-started)/1_000_000n));
 const totalStart=clock();
 const readCheckpoint=async()=>{try{return await checkpoint();}catch{return null;}};
 const earlyStart=clock();
 const early=enabled?await publish({early:true}):null;
 const earlyPublicationMs=enabled?ms(earlyStart):null;
 const earlyVerifiedAt=early?.status===0?new Date().toISOString():null;
 const beforeStart=clock();
 const before=enabled&&early?.status===0?await readCheckpoint():null;
 const beforeCheckpointMs=enabled&&early?.status===0?ms(beforeStart):0;
 const auxiliaryStartedAt=new Date().toISOString();
 const auxiliaryStart=clock();
 let auxiliary;
 try{auxiliary=await collectAuxiliary();}catch{auxiliary={status:'FAILED_PREVIOUS_INPUTS_PRESERVED'};}
 const auxiliaryMs=ms(auxiliaryStart);
 const afterStart=clock();
 const after=before===null?null:await readCheckpoint();
 const afterCheckpointMs=before===null?0:ms(afterStart);
 const unchanged=before!==null&&after!==null&&before===after;
 const finalStart=clock();
 const final=unchanged?early:await publish({early:false});
 const finalPublicationMs=unchanged?0:ms(finalStart);
 return {publication:final,auxiliary,progressive:{
  enabled,earlyExit:early?.status??null,earlyVerifiedAt,auxiliaryStartedAt,
  auxiliaryStatus:auxiliary?.status??'COMPLETE',
  // Preserve independent summaries from both Writer children before the
  // final pass can overwrite local-writer-last-run.json.
  earlyWriterOutcome:early?.writerOutcome??null,
  finalWriterOutcome:final?.writerOutcome??null,
  finalSkipped:unchanged,reason:unchanged?'AUXILIARY_INPUTS_UNCHANGED':before===null?'CHECKPOINT_UNAVAILABLE_OR_EARLY_NOT_VERIFIED':'AUXILIARY_INPUTS_CHANGED',
  stageTiming:{scope:'MONOTONIC_CORE_PROGRESSIVE_PUBLICATION_ONLY',
   totalMs:ms(totalStart),earlyPublicationMs,auxiliaryMs,
   checkpointMs:beforeCheckpointMs+afterCheckpointMs,finalPublicationMs},
 }};
}
