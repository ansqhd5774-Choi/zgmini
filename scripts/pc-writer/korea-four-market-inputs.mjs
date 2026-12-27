import fs from 'node:fs';import path from 'node:path';import {createHash} from 'node:crypto';import {DatabaseSync} from 'node:sqlite';
import {validateKonexBackfill} from './konex-backfill-input.mjs';
import {validNationalCaps} from '../../worker/korea-national-market.mjs';
const hash=x=>createHash('sha256').update(x).digest('hex');
export const KOREA_WARMUP_MANIFEST_SHA256='75eb68679b85bccc48524f904b66e025fca4647e57fc46353e869fd3acd371cb';
export const KONEX_BACKFILL_MANIFEST_SHA256='95ae3b7d33e6d584ea18232aeb68fde80eccb06434f4f41fe90f93a120e295f3';
export function readKoreaFourMarketInputs({warmupDirectory='E:/ZGmini/data/korea-2535-history-extension',konexDirectory='E:/ZGmini/data/konex-2535-backfill'}={}){
 const db=new DatabaseSync(path.join(warmupDirectory,'storage','core.sqlite'),{readOnly:true});let rows;
 try{rows=db.prepare("SELECT snapshot_key AS date,body FROM public_feed_snapshots_v1 WHERE kind='korea-rev7-fsc-private-v1' AND feed_key='equity-warmup' ORDER BY snapshot_key").all().filter(r=>JSON.parse(r.body).status==='SUCCESS');}finally{db.close();}
 const digest=hash(JSON.stringify(rows.map(r=>({date:r.date,sha256:hash(r.body)}))));
 if(rows.length!==75||digest!==KOREA_WARMUP_MANIFEST_SHA256)throw Error('KOREA_WARMUP_MANIFEST_MISMATCH');
 const warmup=rows.map(r=>{const s=JSON.parse(r.body);if(s.scope!=='EQUITIES_WARMUP_ONLY'||s.requestedDate!==r.date||s.series?.date!==r.date||r.date>='20230126')throw Error('KOREA_WARMUP_SCOPE');if(s.marketInputs?.KONEX?.rows?.some(p=>['close','high','low','changeAmount','shareVolume','tradeValue','marketCap','listedShares'].some(k=>!Number.isFinite(p[k]))))throw Error('KOREA_WARMUP_KONEX_FIELDS');return s;});
 const dates=fs.readdirSync(konexDirectory).filter(n=>/^\d{8}\.json$/.test(n)).map(n=>n.slice(0,8));const konex=validateKonexBackfill(konexDirectory,dates);
 if(konex.manifestSha256!==KONEX_BACKFILL_MANIFEST_SHA256)throw Error('KONEX_BACKFILL_MANIFEST_MISMATCH');
 return {warmup,konex,manifestSha256:hash(digest+konex.manifestSha256)};
}
export async function hydrateKoreaFourMarketInputs(store,{readInputs=readKoreaFourMarketInputs}={}){
 const expected=hash(KOREA_WARMUP_MANIFEST_SHA256+KONEX_BACKFILL_MANIFEST_SHA256),prior=await store.read('meta','four-market-inputs');
 if(prior?.manifestSha256===expected&&prior.status==='COMPLETE')return prior;
 if(!store.active)throw Error('LEASE_REQUIRED');
 const input=readInputs();if(input.manifestSha256!==expected)throw Error('KOREA_FOUR_MARKET_INPUTS_MISMATCH');
 const save=async(key,date,body)=>{const before=await store.read(key,date);if(before){if(JSON.stringify(before)!==JSON.stringify(body))throw Error('KOREA_FOUR_MARKET_INPUT_CONFLICT');return;}await store.renewLease();await store.db.batch([store.guard(),store.statement(key,date,body)]);};
 for(const s of input.warmup)await save('equity-warmup',s.requestedDate,s);
 for(const [date,body] of input.konex.inputs)await save('konex-raw',date,body);
 const meta={status:'COMPLETE',manifestSha256:expected,warmupDates:input.warmup.map(s=>s.requestedDate),konexDates:input.konex.tradingDates};
 await store.renewLease();await store.db.batch([store.guard(),store.statement('meta','four-market-inputs',meta,true)]);return meta;
}
export const NATIONAL_CAP_MANIFEST_SHA256='042fa70a28b8716082a8f3cbeef3e54ccc7b32b3c27ce5e6a79e5362c8e94c4b';
export function readKoreaNationalCaps({directory='E:/ZGmini/data/korea-2535-national'}={}){
 const bytes=fs.readFileSync(path.join(directory,'capitalization-history.json'));
 if(hash(bytes)!==NATIONAL_CAP_MANIFEST_SHA256)throw Error('NATIONAL_CAP_MANIFEST_MISMATCH');
 const input=JSON.parse(bytes);
 if(input.schema!=='ZGMINI_KOREA_NATIONAL_CAP_HISTORY_V1'||input.source!=='FSC_STOCK_INDEX_LISTED_CAP_AND_KONEX_EQUITIES'||input.rows.length!==281||input.rows.some((r,i)=>!validNationalCaps(r)||(i&&input.rows[i-1].date>=r.date)))throw Error('NATIONAL_CAP_INPUT_INVALID');
 return input.rows;
}
export async function hydrateKoreaNationalCaps(store,{readCaps=readKoreaNationalCaps}={}){
 const prior=await store.read('meta','national-caps');
 if(prior?.status==='COMPLETE'&&prior.manifestSha256===NATIONAL_CAP_MANIFEST_SHA256)return prior;
 if(!store.active)throw Error('LEASE_REQUIRED');
 const rows=readCaps();
 if(!Array.isArray(rows)||!rows.length||rows.some((r,i)=>!validNationalCaps(r)||(i&&rows[i-1].date>=r.date)))throw Error('NATIONAL_CAP_INPUT_INVALID');
 for(let i=0;i<rows.length;i+=32){const statements=[];for(const r of rows.slice(i,i+32)){const old=await store.read('national-cap',r.date);if(old&&JSON.stringify(old)!==JSON.stringify(r))throw Error('NATIONAL_CAP_INPUT_CONFLICT');if(!old)statements.push(store.statement('national-cap',r.date,r));}await store.renewLease();if(statements.length)await store.db.batch([store.guard(),...statements]);}
 const meta={status:'COMPLETE',manifestSha256:NATIONAL_CAP_MANIFEST_SHA256,rows:rows.length};
 await store.renewLease();await store.db.batch([store.guard(),store.statement('meta','national-caps',meta,true)]);return meta;
}
