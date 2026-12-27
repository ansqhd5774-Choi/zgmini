import {mergeRegimeReconstruction,REGIME_PREFIX} from '../lib/market-score/regime-reconstruction-r1.mjs';
import {mergeReconstruction,PREFIX} from '../lib/market-score/composite-reconstruction-r1.mjs';
import {readPaidBreadthRow,overlayPaidBreadth} from './breadth-paid-public.mjs';
import {assertMarketInput,readValidatedInput,VALIDATED_INPUT_KEYS} from './market-input-validation.mjs';
import {assertCompleteMarket} from './market-publication-validation.mjs';
import {PUBLIC_DISPLAY_MAX_AGE_MS} from './public-display-freshness.mjs';
// Private normalized inputs and separately stored public projections.
// Public reads never call providers or compute scores.
import {gzipSync,gunzipSync} from 'node:zlib';
import {Buffer} from 'node:buffer';
import {liquidityHistoryRow} from './market-score-response-store.mjs';
import {LIQUIDITY_ACTIVE_HISTORY_METHOD} from './liquidity-active-history-reader.mjs';
import {mergeStoredMacro} from './candidate-market-operational-store.mjs';
import {BIS_INPUT_TTL} from './bis-input-policy.mjs';
import {recordStoredEmploymentR54Event} from '../lib/market-score/employment-r54-calculation-event.mjs';
import {MARKETPARQUET_REMOVED_CODE} from '../lib/marketparquet-retirement.mjs';
import {maskRetiredMarketPublicSnapshot} from './market-retired-public-snapshot-mask.mjs';
import {readCreditScoreHistory,overlayStoredCreditDailyHistory} from './credit-stored-daily-history.mjs';
export {maskRetiredMarketPublicSnapshot};
const decodeInput=text=>JSON.parse(text.startsWith('gzip:')?gunzipSync(Buffer.from(text.slice(5),'base64'),{maxOutputLength:32000000}).toString('utf8'):text);
export function marketOperationalStore(db){
 if(!db)throw Error('STORAGE_UNAVAILABLE');
 let ready;
 const init=()=>ready??=Promise.all([
  db.prepare('CREATE TABLE IF NOT EXISTS market_input_batches_v1 (batch_key TEXT PRIMARY KEY,body TEXT NOT NULL,stored_at INTEGER NOT NULL)').run(),
  db.prepare('CREATE TABLE IF NOT EXISTS market_public_snapshots_v1 (snapshot_key TEXT PRIMARY KEY,body TEXT NOT NULL,stored_at INTEGER NOT NULL)').run(),
  db.prepare('CREATE TABLE IF NOT EXISTS market_collection_jobs_v1 (job TEXT PRIMARY KEY,lease_id TEXT,lease_until INTEGER NOT NULL DEFAULT 0,finished_at INTEGER NOT NULL DEFAULT 0,status TEXT)').run(),
  db.prepare('CREATE TABLE IF NOT EXISTS market_liquidity_active_history_v1 (as_of_date TEXT NOT NULL,methodology_version TEXT NOT NULL,score REAL NOT NULL,stored_at INTEGER NOT NULL,PRIMARY KEY(as_of_date,methodology_version))').run(),
 ]).catch(error=>{ready=null;throw error});
 const read=async(table,key)=>{const row=await db.prepare(`SELECT body,stored_at FROM ${table} WHERE ${table==='market_input_batches_v1'?'batch_key':'snapshot_key'}=?`).bind(key).first();return row?{body:JSON.parse(row.body),storedAt:row.stored_at}:null};
 return {
  initialize:init,
  async readInput(key){await init();if(VALIDATED_INPUT_KEYS.includes(key))return readValidatedInput(db,key,decodeInput);const row=await db.prepare('SELECT body,stored_at FROM market_input_batches_v1 WHERE batch_key LIKE ? ORDER BY stored_at DESC LIMIT 1').bind(key+':%').first();return row?{body:decodeInput(row.body),storedAt:row.stored_at}:null},
  async readReconstruction(){const rows=await db.prepare('SELECT snapshot_key,body FROM market_public_snapshots_v1 WHERE snapshot_key LIKE ? ORDER BY snapshot_key').bind(PREFIX+'%').all();return rows.results??[];},
  async readRegimeReconstruction(){const rows=await db.prepare('SELECT snapshot_key,body FROM market_public_snapshots_v1 WHERE snapshot_key LIKE ? ORDER BY snapshot_key').bind(REGIME_PREFIX+'%').all();return rows.results??[];},
  readScore:()=>read('market_public_snapshots_v1','current'),
  readCreditScoreHistory:options=>readCreditScoreHistory(db,options),
  readPaidBreadth:()=>readPaidBreadthRow(db),
  async readScoreHistory({sinceDate='0000-00-00',limit=370}={}){
   await init();
   const bounded=Math.max(1,Math.min(1000,Math.trunc(Number(limit)||370)));
   const rows=await db.prepare("SELECT snapshot_key,body,stored_at FROM market_public_snapshots_v1 WHERE snapshot_key!='current' AND snapshot_key>=? ORDER BY snapshot_key ASC LIMIT ?").bind(sinceDate,bounded).all();
   const list=Array.isArray(rows?.results)?rows.results:[];
   return list.flatMap(row=>{
    try{
     const body=JSON.parse(row.body);
     return [{date:row.snapshot_key,score:body?.overall?.status==='READY'?body?.overall?.score:null,body,storedAt:row.stored_at}];
    }catch{return []}
   });
  },
  async writeInput(key,body,now){assertMarketInput(key,body);await init();const json=JSON.stringify(body);if(Buffer.byteLength(json)>32000000)throw Error('INPUT_STORAGE_LIMIT');const encoded='gzip:'+gzipSync(json).toString('base64');if(encoded.length>1800000)throw Error('INPUT_STORAGE_LIMIT');await db.prepare('INSERT INTO market_input_batches_v1 VALUES(?,?,?) ON CONFLICT(batch_key) DO UPDATE SET body=excluded.body,stored_at=excluded.stored_at').bind(key+':'+new Date(now).toISOString().slice(0,10),encoded,now).run()},
  async writeScore(body,now){
   // This exact calculated event is stored atomically with the public score body.
   // Visitor GETs never create history points; R6 independent observations excluded.
   recordStoredEmploymentR54Event(body,now);
   assertCompleteMarket(body);await init();const encoded=JSON.stringify(body);const statements=[];
   const liquidity=liquidityHistoryRow(encoded,now);
   if(liquidity)statements.push(db.prepare('INSERT INTO market_liquidity_active_history_v1 VALUES(?,?,?,?) ON CONFLICT(as_of_date,methodology_version) DO UPDATE SET score=excluded.score,stored_at=excluded.stored_at').bind(liquidity.asOfDate,LIQUIDITY_ACTIVE_HISTORY_METHOD,liquidity.score,liquidity.storedAt));
   for(const key of [new Date(now).toISOString().slice(0,10),'current'])statements.push(db.prepare('INSERT INTO market_public_snapshots_v1 VALUES(?,?,?) ON CONFLICT(snapshot_key) DO UPDATE SET body=excluded.body,stored_at=excluded.stored_at').bind(key,encoded,now));
   await db.batch(statements);
  },
  async claim(job,now){
   await init();const id=crypto.randomUUID();
   await db.prepare('INSERT OR IGNORE INTO market_collection_jobs_v1(job) VALUES(?)').bind(job).run();
   await db.prepare('UPDATE market_collection_jobs_v1 SET lease_id=?,lease_until=?,finished_at=?,status=? WHERE job=? AND lease_until<=?').bind(id,now+180000,now,'RUNNING',job,now).run();
   const row=await db.prepare('SELECT lease_id FROM market_collection_jobs_v1 WHERE job=?').bind(job).first();return row?.lease_id===id?id:null;
  },
  async next(jobs){await init();const rows=[];for(const job of jobs){const row=await db.prepare('SELECT finished_at,status FROM market_collection_jobs_v1 WHERE job=?').bind(job).first();rows.push({job,time:row?.finished_at??0,status:row?.status??null})}const priority=x=>x.status==='BACKLOG'?0:1;return rows.sort((a,b)=>priority(a)-priority(b)||a.time-b.time)[0].job},
  async finish(job,id,now,status){await db.prepare('UPDATE market_collection_jobs_v1 SET lease_id=NULL,lease_until=0,finished_at=?,status=? WHERE job=? AND lease_id=?').bind(now,status,job,id).run()},
 };
}

export async function readStoredMarketInputs(store,now=Date.now()){
 const batches=await Promise.all(['macro','credit','supply','fundFlows','bisDsr','bisTc','rates'].map(key=>store.readInput(key)));
 const fresh=(x,i)=>x&&now>=x.storedAt&&now-x.storedAt<(i===4||i===5?BIS_INPUT_TTL:36*3600000)?(i===0?mergeStoredMacro(null,x,now):x.body):{};
 return batches.map(fresh).reduce((all,part)=>({...all,...part,series:{...all.series,...part.series},external:{...all.external,...part.external},providerSummary:{...all.providerSummary,...part.providerSummary}}),{series:{},external:{},providerSummary:{}});
}


/** @param {Request} request @param {{store?:ReturnType<typeof marketOperationalStore>,now?:number}} [options] */
export async function storedMarketResponse(request,{store,now=Date.now()}={}){
 const headers={'cache-control':'no-store','x-robots-tag':'noindex','x-market-cache':'STORED','vary':'Accept','x-content-type-options':'nosniff'};
 if(request.method!=='GET')return Response.json({status:'FAILED',reason:'METHOD_NOT_ALLOWED'},{status:405,headers});
 let snapshot;try{snapshot=await store.readScore()}catch{}
 if(!snapshot||now<snapshot.storedAt||now-snapshot.storedAt>=PUBLIC_DISPLAY_MAX_AGE_MS)return Response.json({status:'FAILED',reason:snapshot?'STORED_SCORE_STALE':'STORED_SCORE_PENDING',overall:{score:null,status:'UNAVAILABLE',trend:[]},domains:[],dataQuality:{overallComputable:false,reweighted:false}},{status:503,headers});
 headers['cache-control']='public, max-age=60, must-revalidate';
 headers['x-market-snapshot-at']=new Date(snapshot.storedAt).toISOString();
 let publicBody=await overlayStoredCreditDailyHistory(
  await overlayPaidBreadth(maskRetiredMarketPublicSnapshot(snapshot.body),{readPaid:store.readPaidBreadth,now}),
  {storedAt:snapshot.storedAt,readHistory:store.readCreditScoreHistory});
 if(!publicBody)return Response.json({status:'UNAVAILABLE',reason:MARKETPARQUET_REMOVED_CODE,overall:{score:null,status:'UNAVAILABLE',trend:[]},domains:[]},{status:503,headers:{...headers,'cache-control':'no-store'}});
 if(publicBody.modelVersion!=='CM-V2'&&Array.isArray(publicBody.overall?.trend)&&store.readReconstruction){
  try{const rows=await store.readReconstruction();if(rows.length)publicBody={...publicBody,overall:{...publicBody.overall,trend:mergeReconstruction(publicBody.overall.trend,rows)}};}catch{}
 }
 if(store.readRegimeReconstruction){try{const rows=await store.readRegimeReconstruction();if(rows.length)publicBody={...publicBody,marketRegime:mergeRegimeReconstruction(publicBody.marketRegime,rows)};headers['x-market-regime-reconstruction']=String(rows.length);}catch{headers['x-market-regime-reconstruction']='ERROR';}}
 if(request.headers.get('accept')?.includes('application/x-ndjson'))return new Response(JSON.stringify({type:'complete',body:publicBody,cacheControl:headers['cache-control']})+'\n',{headers:{...headers,'content-type':'application/x-ndjson; charset=utf-8','vary':'Accept'}});
 return Response.json(publicBody,{headers});
}
