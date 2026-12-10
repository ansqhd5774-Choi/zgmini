// PC-local replay: existing official source snapshots only; no network.
import {parseReleaseCalendar,parseBlsAnnualCalendar,RELEASE_SOURCES} from '../../lib/release-calendar.mjs';
export function historicalReleaseTiming(body,raw,today){
 if(!Array.isArray(body?.events)||!Array.isArray(raw)||!/^20\d\d-\d\d-\d\d$/.test(today))throw Error('HISTORY_TIMING_INPUT_INVALID');
 const key=e=>[e.source,e.id,e.date].join('|');
 const times=new Map(),parsedInputs=new Map();let parseFailures=0;
 for(const row of raw){
  try{
   const b=JSON.parse(row.body),annual=/^release-calendar:bls:annual:(20\d\d)$/.exec(row.feed_key);
   const source=annual||row.feed_key==='release-calendar:bls'?'bls':row.feed_key==='release-calendar:bea'?'bea':null;
   if(!source)throw Error('HISTORY_SOURCE_INVALID');
   const expected=annual?'https://www.bls.gov/schedule/'+annual[1]+'/home.htm':RELEASE_SOURCES[source].url;
   if(b.sourceUrl!==expected||typeof b.text!=='string'||b.text.length>1000000)throw Error('HISTORY_ORIGIN_INVALID');
   // Identical dated/current source snapshots require only one parse.
   const identity=row.feed_key+'\\n'+b.text;
   if(parsedInputs.has(identity))continue;
   parsedInputs.set(identity,true);
   const parsed=annual?parseBlsAnnualCalendar(b.text,Number(annual[1])):parseReleaseCalendar(b.text,source);
   for(const e of parsed){
    if(e.date>=today||!e.releaseAt)continue;
    const k=key(e);if(!times.has(k))times.set(k,new Set());
    times.get(k).add(e.releaseAt);
   }
  }catch{parseFailures++;}
 }
 // A partial scan cannot establish absence of conflicts.
 if(parseFailures)return {body,updated:0,conflicts:0,parseFailures,status:'SOURCE_PARSE_FAILED'};
 let updated=0,conflicts=0,existingMismatch=0;
 const seen=new Set();
 const events=body.events.map(e=>{
  const k=key(e);if(seen.has(k))throw Error('HISTORY_DUPLICATE_EVENT');seen.add(k);
  const t=times.get(k);
  if(!t)return e;
  if(t.size!==1){conflicts++;return e;}
  const releaseAt=[...t][0];
  if(e.releaseAt){if(e.releaseAt!==releaseAt)existingMismatch++;return e;}
  updated++;return {...e,releaseAt};
 });
 return {body:updated?{...body,events}:body,updated,conflicts,existingMismatch,parseFailures,status:updated?'RECOVERABLE':'UNCHANGED'};
}
export async function planHistoricalReleaseTiming(db,body,{now=Date.now()}={}){
 const today=new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(now));
 const where="kind='input' AND (feed_key IN ('release-calendar:bls','release-calendar:bea') OR feed_key GLOB 'release-calendar:bls:annual:20[0-9][0-9]')";
 const size=await db.prepare('SELECT COUNT(*) AS n,COALESCE(SUM(length(body)),0) AS bytes FROM public_feed_snapshots_v1 WHERE '+where).first();
 if(size.n>2000||size.bytes>128*1024*1024)return {body,updated:0,status:'SOURCE_BOUND_STOP'};
 const raw=(await db.prepare('SELECT feed_key,body FROM public_feed_snapshots_v1 WHERE '+where).all()).results;
 return historicalReleaseTiming(body,raw,today);
}
export async function replayHistoricalReleaseTiming(db,store,{now=Date.now()}={}){
 const old=await store.readOutput('release-calendar');
 if(!old?.body?.events)return {status:'NO_OUTPUT',providerRequests:0};
 const result=await planHistoricalReleaseTiming(db,old.body,{now});
 const {body,...evidence}=result;
 if(result.updated){
  if(now<=old.storedAt)throw Error('HISTORY_TIMING_CLOCK_STOP');
  const latest=await store.readOutput('release-calendar');
  if(latest?.storedAt!==old.storedAt||JSON.stringify(latest.body)!==JSON.stringify(old.body))throw Error('HISTORY_TIMING_PREIMAGE_CHANGED');
  await store.writeOutput('release-calendar',body,now);
  const saved=await store.readOutput('release-calendar');
  if(saved?.storedAt!==now||JSON.stringify(saved.body)!==JSON.stringify(body))throw Error('HISTORY_TIMING_READBACK_FAILED');
 }
 return {...evidence,status:result.updated?'LOCAL_VERIFIED':result.status,providerRequests:0};
}
