import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {mergeCnnArchivedDay,groupVerifiedCnnObservations,CNN_OBSERVED_ARCHIVE_VERSION} from '../lib/cnn-observed-archive-r1.mjs';
import {sampleCnnObservedPoints} from '../lib/cnn-observed-sampling-r1.mjs';
import {publishCnnObservedArchive,publishCnnCurrent,publishCnnMinute} from '../scripts/pc-writer/cnn-observed-archive-publication-r1.mjs';
import {refreshPublicFeeds} from '../worker/public-feed-refresh.mjs';

const point=(observedAt,score)=>({observedAt,score});
const verified=(observedAt,score,extra=[])=>({
 status:'verified',score,observedAt,history:[{timestamp:observedAt,score}],intradayObservations:extra,
});

test('archives only verified timestamps, deduplicates repeated polling, preserves real changes',()=>{
 const now=Date.parse('2026-10-31T20:00:00Z');
 const date='2026-10-31';
 const points=[point('2026-10-31T15:00:00Z',17.9),point('2026-10-31T15:15:00Z',18.5)];
 const one=mergeCnnArchivedDay(null,date,points,now);
 assert.equal(one.changed,true);
 assert.equal(one.body.version,CNN_OBSERVED_ARCHIVE_VERSION);
 const duplicate=mergeCnnArchivedDay(one.body,date,points,now);
 assert.equal(duplicate.changed,false);
 assert.equal(duplicate.body.observations.length,2);
 const revised=mergeCnnArchivedDay(duplicate.body,date,[point('2026-10-31T15:15:00Z',18.6)],now);
 assert.deepEqual(revised.body.observations.map(x=>x.score),[17.9,18.6]);
 assert.throws(()=>mergeCnnArchivedDay(null,date,[point('2026-10-31T16:00:00Z',101)],now),/INVALID/);
 assert.throws(()=>mergeCnnArchivedDay(null,date,[point('2026-11-01T16:00:00Z',30)],now),/INVALID/);
});

test('no synthetic quarter-hour points between CNN observations',()=>{
 const now=Date.parse('2026-10-31T22:00:00Z');
 const output=verified('2026-10-31T20:00:00Z',30,[point('2026-10-31T15:00:00Z',17.9)]);
 const byDate=groupVerifiedCnnObservations(output,now);
 const day=mergeCnnArchivedDay(null,'2026-10-31',byDate.get('2026-10-31'),now);
 assert.deepEqual(day.body.observations.map(x=>x.observedAt),['2026-10-31T15:00:00.000Z','2026-10-31T20:00:00.000Z']);
 assert.throws(()=>groupVerifiedCnnObservations({status:'unavailable',score:null}),/INVALID/);
});

test('one year later early dates are retained instead of expiring at day eight',()=>{
 const start=mergeCnnArchivedDay(null,'2026-10-31',[point('2026-10-31T15:00:00Z',17.9)],Date.parse('2026-10-31T20:00:00Z'));
 const after=mergeCnnArchivedDay(start.body,'2026-10-31',[],Date.parse('2027-11-01T20:00:00Z'));
 assert.equal(after.changed,false);
 assert.equal(after.body.observations[0].score,17.9);
});

test('1Y chart sampling stays within display limit while retaining actual minima/maxima',()=>{
 const start=Date.parse('2026-11-01T00:00:00Z');
 const rows=Array.from({length:365*96},(_,i)=>point(new Date(start+i*900000).toISOString(),50));
 rows[1200].score=1; rows[29000].score=100;
 const sample=sampleCnnObservedPoints(rows);
 assert.ok(sample.length<=1200);
 assert.equal(sample[0].observedAt,rows[0].observedAt);
 assert.equal(sample.at(-1).observedAt,rows.at(-1).observedAt);
 assert.ok(sample.some(x=>x.score===1));
 assert.ok(sample.some(x=>x.score===100));
 assert.equal(rows.length,35040);
});

test('publish only score archive daily rows with verified D1 readback',async()=>{
 const t=Date.parse('2026-10-31T20:00:00Z');
 const payload=JSON.stringify(mergeCnnArchivedDay(null,'2026-10-31',[point('2026-10-31T20:00:00Z',17.9)],t).body);
 const remoteRows=new Map();
 const local={prepare(){return {bind(){return this},async all(){return {results:[{snapshot_key:'2026-10-31',body:payload,stored_at:t}]}}}}};
 const remote={
  async query(db,sql,params){
   if(sql.includes('SELECT snapshot_key,body,stored_at'))return {results:[...remoteRows].map(([snapshot_key,row])=>({snapshot_key,body:row.body,stored_at:row.stored_at}))};
   return {results:remoteRows.has(params[1])?[remoteRows.get(params[1])]:[]};
  },
  async request(db,statements){
   const p=statements[0].params;
   remoteRows.set(p[1],{body:p[2],stored_at:p[3]});
  },
 };
 const first=await publishCnnObservedArchive(local,remote,'core');
 assert.deepEqual(first,{status:'VERIFIED',storedDays:1,publishedDays:1,deferredDays:0});
 const second=await publishCnnObservedArchive(local,remote,'core');
 assert.equal(second.publishedDays,0);
 assert.equal(remoteRows.get('2026-10-31').body,payload);
});

test('current source feed archives first, then advances the current snapshot; Korea untouched',async()=>{
 const events=[];
 const outputs=new Map();
 let now=Date.parse('2026-10-31T15:00:00Z'), score=17.9;
 const store={
  initialize:async()=>{},readOutput:async k=>outputs.get(k)??null,readAttempt:async()=>null,
  writeAttempt:async()=>{},
  appendVerifiedObservations:async()=>{events.push('archive')},
  writeOutput:async(k,body,t)=>{events.push('current');outputs.set(k,{body,storedAt:t})},
 };
 const locks={claim:async()=>1,finish:async()=>{}};
 const collectors={'fear-greed':async()=>Response.json(verified(new Date(now).toISOString(),score))};
 await refreshPublicFeeds({store,locks,collectors,now,maxFeedsPerRun:1});
 assert.deepEqual(events,['archive','current']);
 events.length=0;now+=15*60000;score=20;
 await refreshPublicFeeds({store,locks,collectors,now,maxFeedsPerRun:1});
 assert.deepEqual(events,['archive','current']);
 assert.equal(outputs.size,1);
});

test('integration keeps current output, 15-minute cadence and read-only visitor route',()=>{
 const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
 assert.match(read('worker/public-feed-store.mjs'),/appendVerifiedObservations/);
 assert.match(read('worker/public-feed-store.mjs'),/FEED_STORAGE_LIMIT/);
 assert.match(read('worker/public-feed-store.mjs'),/intervalMs:15\*60000/);
 assert.match(read('scripts/pc-writer/run-local.mjs'),/publishCnnObservedArchive/);
 assert.match(read('app/api/fear-greed/observations/route.ts'),/SELECT snapshot_key,body/);
 assert.doesNotMatch(read('app/api/fear-greed/observations/route.ts'),/fetch\(['"]https:\/\//);
 assert.match(read('app/fear-greed/usa/cnn-panel.tsx'),/\/api\/fear-greed\/observations\?period=/);
 assert.doesNotMatch(read('app/korea-composite-view.tsx'),/\/api\/fear-greed\/observations/);
});


test('late verified CNN original is archived without regressing current or replaying stale sidecars',async()=>{
 const currentAt='2026-10-31T15:00:00.000Z',lateAt='2026-10-31T14:59:00.000Z';
 const previous={body:verified(currentAt,20),storedAt:Date.parse(currentAt)};
 const now=previous.storedAt+15*60000;
 const events=[];
 const store={initialize:async()=>{},readOutput:async k=>k==='fear-greed'?previous:null,
  readAttempt:async()=>null,writeAttempt:async()=>{},
  appendVerifiedObservations:async(body,at)=>{
   const byDate=groupVerifiedCnnObservations(body,at);
   const merged=mergeCnnArchivedDay(null,'2026-10-31',byDate.get('2026-10-31'),at);
   events.push(merged.body.observations);
  },
  writeOutput:async()=>assert.fail('late source must not replace current')};
 const locks={claim:async()=>1,finish:async()=>{}};
 const collectors={'fear-greed':async()=>Response.json(verified(lateAt,19.831,[point(currentAt,5)]))};
 const result=await refreshPublicFeeds({store,locks,collectors,now,maxFeedsPerRun:1});
 assert.deepEqual(events,[[{observedAt:lateAt,score:19.831}]]);
 assert.deepEqual(result.feeds.find(x=>x.key==='fear-greed'),{key:'fear-greed',status:'COMPLETE',archivedLateObservation:true});
 assert.equal(previous.body.score,20);
});
test('invalid late CNN score and failed archive do not advance current',async()=>{
 const priorAt='2026-10-31T15:00:00.000Z',now=Date.parse(priorAt)+15*60000;
 const store={initialize:async()=>{},readOutput:async()=>({body:verified(priorAt,20),storedAt:Date.parse(priorAt)}),
  readAttempt:async()=>null,writeAttempt:async()=>{},appendVerifiedObservations:async(body,at)=>{groupVerifiedCnnObservations(body,at);throw Error('ARCHIVE_WRITE_FAILED')},
  writeOutput:async()=>assert.fail('failed archive must not replace current')};
 const locks={claim:async()=>1,finish:async()=>{}};
 for(const score of [101,19.831]){
  const result=await refreshPublicFeeds({store,locks,collectors:{'fear-greed':async()=>Response.json(verified('2026-10-31T14:59:00.000Z',score))},now,maxFeedsPerRun:1});
  assert.equal(result.feeds.find(x=>x.key==='fear-greed').status,'FAILED');
 }
});


// Test the saved-only entry against the same public table contract, with no
// real Cloudflare credential, network, or operating PC storage.
function minutePublicationFixture(){
 const t=Date.parse('2026-10-31T20:00:00Z'),date='2026-10-31';
 const current={body:JSON.stringify(verified(new Date(t).toISOString(),17.9)),stored_at:t};
 const archive={snapshot_key:date,body:JSON.stringify(mergeCnnArchivedDay(null,date,[point(new Date(t).toISOString(),17.9)],t).body),stored_at:t};
 const rows=new Map(),writes=[];
 const local={prepare(sql){assert.match(sql,/kind='output'/);return {bind(key){assert.ok(['fear-greed','fear-greed-observed'].includes(key));return {async first(){assert.equal(key,'fear-greed');return current},async all(){assert.equal(key,'fear-greed-observed');return {results:[archive]}}}}}}};
 const remote={async query(db,sql,params){
  assert.equal(db,'core');
  if(sql.includes('SELECT snapshot_key,body,stored_at'))return {results:rows.has(date)?[{snapshot_key:date,body:rows.get(date).body,stored_at:rows.get(date).stored_at}]:[]};
  const key=params[0]==='fear-greed'?'current':params[1];
  return {results:rows.has(key)?[rows.get(key)]:[]};
 },async request(db,[statement]){
  assert.equal(db,'core');
  const [key,...p]=statement.params;
  if(key==='fear-greed'){
   const [body,stored_at,expectedAt,expectedBody]=p,previous=rows.get('current');
   if(!previous||(previous.stored_at===expectedAt&&previous.body===expectedBody&&stored_at>previous.stored_at)){
    rows.set('current',{body,stored_at});writes.push('current');
   }
  }else{
   assert.equal(key,'fear-greed-observed');
   const [day,body,stored_at]=p;rows.set(day,{body,stored_at});writes.push(day);
  }
 }};
 return {t,date,current,archive,rows,writes,local,remote};
}
test('CNN minute publisher reuses archive, reads back current, and skips identical repeats',async()=>{
 const f=minutePublicationFixture();
 const r=await publishCnnMinute(f.local,f.remote,'core');
 assert.equal(r.status,'VERIFIED');assert.equal(r.providerCalls,0);
 assert.deepEqual(f.writes,[f.date,'current']);
 assert.deepEqual(f.rows.get('current'),f.current);
 const again=await publishCnnMinute(f.local,f.remote,'core');
 assert.equal(again.status,'VERIFIED');assert.equal(again.current.writes,0);
 assert.deepEqual(f.writes,[f.date,'current']);
});
test('CNN minute stores and publishes a new observedAt even when the real score stays identical',async()=>{
 const oldAt='2026-10-31T20:00:00.000Z',newAt='2026-10-31T20:01:00.000Z',score=17.9;
 const start=Date.parse(oldAt),newTime=Date.parse(newAt),archiveRows=new Map();
 let current={body:verified(oldAt,score),storedAt:start},archiveWrites=0;
 const store={
  initialize:async()=>{},
  readOutput:async key=>key==='fear-greed'?current:null,
  readAttempt:async()=>null,writeAttempt:async()=>{},
  appendVerifiedObservations:async(body,at)=>{
   for(const [date,points]of groupVerifiedCnnObservations(body,at)){
    const merged=mergeCnnArchivedDay(archiveRows.get(date)??null,date,points,at);
    if(merged.changed){archiveRows.set(date,merged.body);archiveWrites++;}
   }
  },
  writeOutput:async(key,body,at)=>{assert.equal(key,'fear-greed');current={body,storedAt:at};},
 };
 const locks={claim:async()=>1,finish:async()=>{}};
 const collectors={'fear-greed':async()=>Response.json(verified(newAt,score))};
 const collectAt=newTime+1000;
 const first=await refreshPublicFeeds({env:{ZGMINI_COMPUTE_TARGET:'pc'},store,locks,collectors,
  now:collectAt,cnnMinuteOnly:true,maxFeedsPerRun:1,clock:()=>collectAt});
 assert.equal(first.feeds[0].status,'COMPLETE');
 assert.equal(current.body.score,score,'a real new source timestamp does not require a score change');
 assert.equal(current.body.observedAt,newAt);
 assert.deepEqual(archiveRows.get('2026-10-31').observations.map(p=>p.observedAt),[oldAt,newAt]);
 assert.equal(archiveWrites,1);
 const repeated=await refreshPublicFeeds({env:{ZGMINI_COMPUTE_TARGET:'pc'},store,locks,collectors,
  now:collectAt+61000,cnnMinuteOnly:true,maxFeedsPerRun:1,clock:()=>collectAt+61000});
 assert.equal(repeated.feeds[0].status,'COMPLETE');
 assert.equal(archiveWrites,1,'identical source timestamp does not create a second observation');
 assert.equal(archiveRows.get('2026-10-31').observations.length,2);

 const f=minutePublicationFixture();
 assert.equal((await publishCnnMinute(f.local,f.remote,'core')).status,'VERIFIED');
 f.current.body=JSON.stringify(current.body);f.current.stored_at=collectAt+61000;
 f.archive.body=JSON.stringify(archiveRows.get('2026-10-31'));
 f.archive.stored_at=collectAt+61000;
 const posted=await publishCnnMinute(f.local,f.remote,'core');
 assert.equal(posted.status,'VERIFIED');
 assert.equal(posted.archive.publishedDays,1);
 assert.equal(posted.current.writes,1);
 assert.deepEqual(JSON.parse(f.rows.get('2026-10-31').body).observations.map(p=>p.observedAt),[oldAt,newAt]);
 assert.equal(JSON.parse(f.rows.get('current').body).observedAt,newAt);
 assert.equal(JSON.parse(f.rows.get('current').body).score,score);
 assert.equal((await publishCnnMinute(f.local,f.remote,'core')).current.writes,0);
});
test('CNN current CAS cannot overwrite a concurrently published newer observation',async()=>{
 const f=minutePublicationFixture();
 const request=f.remote.request.bind(f.remote);
 const newer={body:JSON.stringify(verified(new Date(f.t+60000).toISOString(),18.1)),stored_at:f.t+60000};
 f.remote.request=async(...args)=>{f.rows.set('current',newer);return request(...args)};
 const r=await publishCnnCurrent(f.local,f.remote,'core');
 assert.equal(r.status,'REMOTE_NEWER_PRESERVED');
 assert.deepEqual(f.rows.get('current'),newer);assert.deepEqual(f.writes,[]);
});
test('CNN newer remote storage cannot conceal same observedAt with distinct fractional score',async()=>{
 const f=minutePublicationFixture();
 const original=JSON.parse(f.current.body);
 const newer={body:JSON.stringify(verified(original.observedAt,original.score+0.03125)),stored_at:f.current.stored_at+60000};
 f.rows.set('current',newer);
 await assert.rejects(()=>publishCnnCurrent(f.local,f.remote,'core'),/CNN_CURRENT_REMOTE_NEWER_SOURCE_MISMATCH/);
 assert.deepEqual(f.rows.get('current'),newer);
 assert.equal(f.writes.length,0);
});
test('newer stored_at cannot preserve unverified or invalid CNN current payload',async()=>{
 for(const mutated of [
  body=>({...body,status:'unavailable'}),
  body=>({...body,score:null}),
  body=>({...body,score:101}),
  body=>({...body,observedAt:'not-a-timestamp'})
 ]){
  const f=minutePublicationFixture();
  const invalid={body:JSON.stringify(mutated(JSON.parse(f.current.body))),stored_at:f.current.stored_at+60000};
  f.rows.set('current',invalid);
  await assert.rejects(()=>publishCnnCurrent(f.local,f.remote,'core'),/CNN_CURRENT_REMOTE_NEWER_INVALID/);
  assert.deepEqual(f.rows.get('current'),invalid);
  assert.equal(f.writes.length,0);
 }
});
test('CNN post-CAS newer same-time divergent score is not reported as preserved',async()=>{
 const f=minutePublicationFixture();
 const original=JSON.parse(f.current.body);
 const newer={body:JSON.stringify(verified(original.observedAt,original.score+0.03125)),stored_at:f.current.stored_at+60000};
 f.remote.request=async()=>{f.rows.set('current',newer);};
 await assert.rejects(()=>publishCnnCurrent(f.local,f.remote,'core'),/CNN_CURRENT_REMOTE_NEWER_SOURCE_MISMATCH/);
 assert.deepEqual(f.rows.get('current'),newer);
 assert.equal(f.writes.length,0);
});
test('CNN unknown write is verified by readback, equal-time conflict stops without overwrite',async()=>{
 const f=minutePublicationFixture();
 const request=f.remote.request.bind(f.remote);
 f.remote.request=async(...args)=>{await request(...args);throw Error('D1_OUTCOME_UNKNOWN')};
 assert.equal((await publishCnnCurrent(f.local,f.remote,'core')).status,'VERIFIED');
 f.rows.set('current',{...f.current,body:JSON.stringify(verified(new Date(f.t).toISOString(),20))});
 await assert.rejects(()=>publishCnnCurrent(f.local,f.remote,'core'),/CNN_CURRENT_PREIMAGE_CONFLICT/);
 assert.equal(f.writes.length,1);
});

test('skipped D1 archive day with identical stored_at but different score is never VERIFIED',async()=>{
 const t=Date.parse('2026-10-31T20:00:00Z'),date='2026-10-31';
 const localBody=JSON.stringify(mergeCnnArchivedDay(null,date,[point('2026-10-31T20:00:00Z',17.9125)],t).body);
 const remoteBody=JSON.stringify(mergeCnnArchivedDay(null,date,[point('2026-10-31T20:00:00Z',17.9499)],t).body);
 let writes=0,readbacks=0;
 const local={prepare:()=>({bind:()=>({all:async()=>({results:[{snapshot_key:date,body:localBody,stored_at:t}]})})})};
 const remote={
  query:async(db,sql,params)=>{
   assert.match(sql,/SELECT snapshot_key,body,stored_at/);
   assert.deepEqual(params,['fear-greed-observed']);
   readbacks++;
   return {results:[{snapshot_key:date,body:remoteBody,stored_at:t}]};
  },
  request:async()=>{writes++;}
 };
 await assert.rejects(()=>publishCnnObservedArchive(local,remote,'core'),/CNN_ARCHIVE_SKIPPED_BODY_MISMATCH/);
 assert.equal(readbacks,1);
 assert.equal(writes,0);
});
test('remote-newer archive day stops for source-aware reconciliation without writes',async()=>{
 const t=Date.parse('2026-10-31T20:00:00Z'),date='2026-10-31';
 const body=JSON.stringify(mergeCnnArchivedDay(null,date,[point('2026-10-31T20:00:00Z',17.9)],t).body);
 let writes=0;
 const local={prepare:()=>({bind:()=>({all:async()=>({results:[{snapshot_key:date,body,stored_at:t}]})})})};
 const remote={
  query:async(db,sql)=>{
   assert.match(sql,/SELECT snapshot_key,body,stored_at/);
   return {results:[{snapshot_key:date,body,stored_at:t+60000}]};
  },
  request:async()=>{writes++;}
 };
 await assert.rejects(()=>publishCnnObservedArchive(local,remote,'core'),/CNN_ARCHIVE_REMOTE_NEWER_RECONCILE_REQUIRED/);
 assert.equal(writes,0);
});
test('bulk D1 archive read checks many skipped dates without per-day network fanout',async()=>{
 const t=Date.parse('2026-10-31T20:00:00Z');
 const dates=['2026-10-30','2026-10-31','2026-11-01'];
 const rows=dates.map(day=>{
  const stored_at=t;
  const body=JSON.stringify({version:CNN_OBSERVED_ARCHIVE_VERSION,date:day,
   observations:[{observedAt:day+'T18:00:00.000Z',score:17.9125}]});
  return {snapshot_key:day,body,stored_at};
 });
 let queries=0,writes=0;
 const local={prepare:()=>({bind:()=>({all:async()=>({results:rows})})})};
 const remote={
  query:async(db,sql,params)=>{queries++;
   assert.match(sql,/SELECT snapshot_key,body,stored_at/);
   assert.deepEqual(params,['fear-greed-observed']);
   return {results:rows};
  },
  request:async()=>{writes++;}
 };
 const outcome=await publishCnnObservedArchive(local,remote,'core');
 assert.deepEqual(outcome,{status:'VERIFIED',storedDays:3,publishedDays:0,deferredDays:0});
 assert.equal(queries,1,'already stored dates are checked in a single D1 bulk read');
 assert.equal(writes,0);
});

test('CNN archive D1 CAS preserves a concurrent different source revision',async()=>{
 const date='2026-10-31',t=Date.parse('2026-10-31T20:00:00Z');
 const make=(score)=>JSON.stringify(mergeCnnArchivedDay(null,date,[point('2026-10-31T19:00:00Z',score)],t).body);
 const localBody=make(19.9);
 const before={body:make(17.9),stored_at:t-120000};
 const concurrent={body:make(18.125),stored_at:t-60000};
 let remoteRow=before,acceptedWrites=0;
 const local={prepare:()=>({bind:()=>({all:async()=>({results:[
  {snapshot_key:date,body:localBody,stored_at:t}]})})})};
 const remote={
  query:async(db,sql,params)=>{
   assert.equal(db,'core');
   if(sql.includes('SELECT snapshot_key,body,stored_at'))
    return {results:[{snapshot_key:date,...before}]};
   assert.deepEqual(params,['fear-greed-observed',date]);
   return {results:[remoteRow]};
  },
  request:async(db,[statement])=>{
   assert.equal(db,'core');
   assert.match(statement.sql,/public_feed_snapshots_v1\.stored_at=\? AND public_feed_snapshots_v1\.body=\?/);
   const [key,day,body,at,preAt,preBody]=statement.params;
   assert.deepEqual([key,day,preAt,preBody],['fear-greed-observed',date,before.stored_at,before.body]);
   remoteRow=concurrent; // Simulate another Writer immediately before the CAS UPDATE.
   if(remoteRow.stored_at===preAt&&remoteRow.body===preBody&&at>remoteRow.stored_at){
    remoteRow={body,stored_at:at};acceptedWrites++;
   }
  }
 };
 await assert.rejects(()=>publishCnnObservedArchive(local,remote,'core'),/CNN_ARCHIVE_READBACK_MISMATCH/);
 assert.equal(acceptedWrites,0);
 assert.deepEqual(remoteRow,concurrent,'concurrent newer original score must remain unchanged');
});

test('CNN archive D1 CAS updates when the exact older preimage remains unchanged',async()=>{
 const date='2026-10-31',t=Date.parse('2026-10-31T20:00:00Z');
 const make=(score)=>JSON.stringify(mergeCnnArchivedDay(null,date,[point('2026-10-31T19:00:00Z',score)],t).body);
 const localBody=make(19.9875);
 let remoteRow={body:make(17.9),stored_at:t-120000},writes=0;
 const local={prepare:()=>({bind:()=>({all:async()=>({results:[
  {snapshot_key:date,body:localBody,stored_at:t}]})})})};
 const remote={
  query:async(db,sql,params)=>{
   if(sql.includes('SELECT snapshot_key,body,stored_at'))
    return {results:[{snapshot_key:date,...remoteRow}]};
   return {results:[remoteRow]};
  },
  request:async(db,[statement])=>{
   assert.match(statement.sql,/public_feed_snapshots_v1\.stored_at=\? AND public_feed_snapshots_v1\.body=\?/);
   const [key,day,body,at,preAt,preBody]=statement.params;
   assert.deepEqual([key,day],['fear-greed-observed',date]);
   if(remoteRow.stored_at===preAt&&remoteRow.body===preBody&&at>remoteRow.stored_at){
    remoteRow={body,stored_at:at};writes++;
   }
  }
 };
 assert.deepEqual(await publishCnnObservedArchive(local,remote,'core'),{
  status:'VERIFIED',storedDays:1,publishedDays:1,deferredDays:0});
 assert.deepEqual(remoteRow,{body:localBody,stored_at:t});
 assert.equal(writes,1);
});

test('missing D1 bulk results must not be mistaken for an empty archive',async()=>{
 const date='2026-10-31',t=Date.parse('2026-10-31T20:00:00Z');
 const body=JSON.stringify(mergeCnnArchivedDay(null,date,[point('2026-10-31T20:00:00Z',17.9)],t).body);
 const local={prepare:()=>({bind:()=>({all:async()=>({results:[{snapshot_key:date,body,stored_at:t}]})})})};
 for(const malformed of [null,{}, {results:null},{results:{}}]){
  let writes=0;
  const remote={query:async()=>malformed,request:async()=>{writes++}};
  await assert.rejects(()=>publishCnnObservedArchive(local,remote,'core'),
   /CNN_ARCHIVE_REMOTE_BULK_READ_INVALID/);
  assert.equal(writes,0,'ambiguous D1 query result must not trigger a write');
 }
});
test('D1 bulk query duplicated or malformed day cannot silently collapse source preimage',async()=>{
 const date='2026-10-31',t=Date.parse('2026-10-31T20:00:00Z');
 const body=JSON.stringify(mergeCnnArchivedDay(null,date,[point('2026-10-31T20:00:00Z',17.9)],t).body);
 const local={prepare:()=>({bind:()=>({all:async()=>({results:[{snapshot_key:date,body,stored_at:t}]})})})};
 const duplicate={snapshot_key:date,body,stored_at:t};
 for(const results of [
  [duplicate,duplicate],
  [{snapshot_key:date,body,stored_at:'invalid'}],
  [{snapshot_key:date,body:null,stored_at:t}],
  [{snapshot_key:null,body,stored_at:t}]
 ]){
  let writes=0;
  const remote={query:async()=>({results}),request:async()=>{writes++}};
  await assert.rejects(()=>publishCnnObservedArchive(local,remote,'core'),
   /CNN_ARCHIVE_REMOTE_BULK_READ_INVALID/);
  assert.equal(writes,0);
 }
});
test('explicitly empty valid D1 archive is allowed to publish with mandatory post-write readback',async()=>{
 const date='2026-10-31',t=Date.parse('2026-10-31T20:00:00Z');
 const body=JSON.stringify(mergeCnnArchivedDay(null,date,[point('2026-10-31T20:00:00Z',17.9)],t).body);
 const local={prepare:()=>({bind:()=>({all:async()=>({results:[{snapshot_key:date,body,stored_at:t}]})})})};
 let current,reads=0,writes=0;
 const remote={
  query:async(db,sql)=>{
   reads++;
   if(sql.includes('SELECT snapshot_key,body,stored_at'))return {results:[]};
   return {results:current?[current]:[]};
  },
  request:async(db,[statement])=>{
   writes++;
   const [key,day,encoded,at]=statement.params;
   assert.deepEqual([key,day],['fear-greed-observed',date]);
   current={body:encoded,stored_at:at};
  }
 };
 const result=await publishCnnObservedArchive(local,remote,'core');
 assert.deepEqual(result,{status:'VERIFIED',storedDays:1,publishedDays:1,deferredDays:0});
 assert.equal(writes,1);assert.equal(reads,2);
 assert.deepEqual(current,{body,stored_at:t});
});

test('CNN current ambiguous preimage stops before any write',async()=>{
 for(const malformed of [null,{}, {results:null},{results:{}},
  {results:[null]}, {results:[{body:'{}',stored_at:'1'}]},
  {results:[{body:'{}',stored_at:1},{body:'{}',stored_at:1}]}]){
  const f=minutePublicationFixture();
  f.remote.query=async()=>malformed;
  await assert.rejects(()=>publishCnnCurrent(f.local,f.remote,'core'),/CNN_CURRENT_REMOTE_READ_INVALID/);
  assert.deepEqual(f.writes,[]);
 }
});

test('CNN current duplicate post-write rows cannot yield VERIFIED',async()=>{
 const f=minutePublicationFixture();
 const query=f.remote.query.bind(f.remote);
 f.remote.query=async(...args)=>{
  const response=await query(...args);
  return f.writes.length?{results:[f.current,f.current]}:response;
 };
 await assert.rejects(()=>publishCnnCurrent(f.local,f.remote,'core'),/CNN_CURRENT_REMOTE_READ_INVALID/);
 assert.deepEqual(f.writes,['current']);
});

test('CNN archive malformed or duplicate post-write rows cannot yield VERIFIED',async()=>{
 for(const kind of ['missing','duplicate','invalid-timestamp']){
  const f=minutePublicationFixture();
  const query=f.remote.query.bind(f.remote);
  f.remote.query=async(db,sql,params)=>{
   const response=await query(db,sql,params);
   if(sql.includes('SELECT snapshot_key,body,stored_at'))return response;
   if(kind==='missing')return {};
   if(kind==='invalid-timestamp')return {results:[{...f.archive,stored_at:String(f.archive.stored_at)}]};
   return {results:[f.archive,f.archive]};
  };
  await assert.rejects(()=>publishCnnObservedArchive(f.local,f.remote,'core'),/CNN_ARCHIVE_REMOTE_READBACK_INVALID/);
  assert.deepEqual(f.writes,[f.date]);
 }
});

test('CNN archive rejects malformed local observations before contacting D1',async()=>{
 const f=minutePublicationFixture(), original=JSON.parse(f.archive.body);
 const valid=original.observations[0];
 const mutations=[
  {...original,observations:[]},
  {...original,observations:[{...valid,score:101}]},
  {...original,observations:[{...valid,score:'17.9'}]},
  {...original,observations:[{...valid,observedAt:'invalid'}]},
  {...original,observations:[{...valid,observedAt:'2026-11-01T00:00:00.000Z'}]},
  {...original,observations:[valid,valid]},
  {...original,observations:[{...valid,checkedAt:valid.observedAt}]},
  {...original,rawInputs:{private:'not-for-publication'}},
 ];
 for(const body of mutations){
  let calls=0;
  f.archive.body=JSON.stringify(body);
  const remote={query:async()=>{calls++;},request:async()=>{calls++;}};
  await assert.rejects(()=>publishCnnObservedArchive(f.local,remote,'core'),/CNN_ARCHIVE_LOCAL_INVALID/);
  assert.equal(calls,0);
 }
});

test('CNN archive rejects invalid local row metadata and duplicate days before D1',async()=>{
 const f=minutePublicationFixture();
 for(const results of [null,{},[null],[{...f.archive,stored_at:'1'}],
  [{...f.archive,stored_at:0}],[{...f.archive,body:'not-json'}],[f.archive,f.archive]]){
  let calls=0;
  const local={prepare:()=>({bind:()=>({all:async()=>({results})})})};
  const remote={query:async()=>{calls++;},request:async()=>{calls++;}};
  await assert.rejects(()=>publishCnnObservedArchive(local,remote,'core'),/CNN_ARCHIVE_LOCAL_INVALID/);
  assert.equal(calls,0);
 }
});

test('CNN archive validates later local days before publishing any earlier day',async()=>{
 const f=minutePublicationFixture();
 const invalid={snapshot_key:'2026-11-01',stored_at:f.t+86400000,
  body:JSON.stringify({version:CNN_OBSERVED_ARCHIVE_VERSION,date:'2026-11-01',
   observations:[{observedAt:'2026-11-01T20:00:00.000Z',score:-1}]})};
 const local={prepare:()=>({bind:()=>({all:async()=>({results:[f.archive,invalid]})})})};
 let calls=0;
 const remote={query:async()=>{calls++;},request:async()=>{calls++;}};
 await assert.rejects(()=>publishCnnObservedArchive(local,remote,'core',{maxDaysPerRun:1}),/CNN_ARCHIVE_LOCAL_INVALID/);
 assert.equal(calls,0);
});

// #2060: successful preservation is an accepted no-write result only after
// the archive was verified; a race with unknown write outcome remains partial.
test('CNN minute accepts a verified newer D1 current row with exact stored archive',async()=>{
 const f=minutePublicationFixture();
 const newer={body:JSON.stringify(verified(new Date(f.t+60000).toISOString(),18.1)),stored_at:f.t+60000};
 f.rows.set(f.date,{body:f.archive.body,stored_at:f.archive.stored_at});
 f.rows.set('current',newer);
 const result=await publishCnnMinute(f.local,f.remote,'core');
 assert.equal(result.status,'VERIFIED');
 assert.equal(result.outcome,'REMOTE_NEWER_PRESERVED');
 assert.equal(result.archive.status,'VERIFIED');
 assert.deepEqual(result.current,{status:'REMOTE_NEWER_PRESERVED',storedAt:newer.stored_at,writes:0});
 assert.deepEqual(f.writes,[]);
 assert.deepEqual(f.rows.get('current'),newer);
});

test('CNN minute preserves a newer current but refuses archive backlog success',async()=>{
 const f=minutePublicationFixture();
 const newer={body:JSON.stringify(verified(new Date(f.t+60000).toISOString(),18.1)),stored_at:f.t+60000};
 f.rows.set('current',newer);
 const originalPrepare=f.local.prepare.bind(f.local);
 const manyDays=Array.from({length:25},(_,i)=>{
  const date=new Date(Date.UTC(2026,9,1+i)).toISOString().slice(0,10);
  const at=Date.parse(date+'T20:00:00.000Z');
  return {snapshot_key:date,stored_at:at,
   body:JSON.stringify(mergeCnnArchivedDay(null,date,[point(date+'T20:00:00.000Z',17.9)],at).body)};
 });
 f.local.prepare=sql=>sql.includes('ORDER BY snapshot_key ASC')?{
  bind:()=>({all:async()=>({results:manyDays})})
 }:originalPrepare(sql);
 const result=await publishCnnMinute(f.local,f.remote,'core');
 assert.equal(result.archive.status,'BACKLOG');
 assert.equal(result.archive.deferredDays,1);
 assert.equal(result.current.status,'REMOTE_NEWER_PRESERVED');
 assert.equal(result.status,'PARTIAL');
 assert.equal(result.outcome,'UNVERIFIED');
 assert.deepEqual(f.rows.get('current'),newer);
 assert(!f.writes.includes('current'));
});

test('CNN minute never accepts a newer malformed D1 current as preservation',async()=>{
 const f=minutePublicationFixture();
 f.rows.set(f.date,{body:f.archive.body,stored_at:f.archive.stored_at});
 const invalid={body:JSON.stringify({...verified(new Date(f.t+60000).toISOString(),18.1),score:101}),stored_at:f.t+60000};
 f.rows.set('current',invalid);
 await assert.rejects(()=>publishCnnMinute(f.local,f.remote,'core'),/CNN_CURRENT_REMOTE_NEWER_INVALID/);
 assert.deepEqual(f.writes,[]);
 assert.deepEqual(f.rows.get('current'),invalid);
});

test('CNN minute keeps an unknown post-CAS write outcome partial even if remote wins',async()=>{
 const f=minutePublicationFixture();
 f.rows.set(f.date,{body:f.archive.body,stored_at:f.archive.stored_at});
 const newer={body:JSON.stringify(verified(new Date(f.t+60000).toISOString(),18.1)),stored_at:f.t+60000};
 const request=f.remote.request.bind(f.remote);
 f.remote.request=async(...args)=>{f.rows.set('current',newer);return request(...args)};
 const result=await publishCnnMinute(f.local,f.remote,'core');
 assert.equal(result.archive.status,'VERIFIED');
 assert.equal(result.current.status,'REMOTE_NEWER_PRESERVED');
 assert.equal(result.current.writes,null);
 assert.equal(result.status,'PARTIAL');
 assert.equal(result.outcome,'UNVERIFIED');
 assert.deepEqual(f.writes,[]);
});
