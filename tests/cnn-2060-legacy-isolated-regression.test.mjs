import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {mergeCnnArchivedDay} from '../lib/cnn-observed-archive-r1.mjs';
import * as legacy from './fixtures/2060/cnn-legacy-72e78ff9.mjs';
import * as candidate from './fixtures/2060/cnn-candidate-guarded-72e78ff9.mjs';

// #2060 isolated replay only. Fixtures are under tests/, never on a PC,
// in a production import, a public API or the operating repository checkout.
const point=(observedAt,score)=>({observedAt,score});
const verified=(observedAt,score)=>({status:'verified',score,observedAt,
 history:[{timestamp:observedAt,score}],intradayObservations:[]});
function fixture({dayCount=1}={}){
 const t=Date.parse('2026-10-31T20:00:00Z'),date='2026-10-01';
 const current={body:JSON.stringify(verified(new Date(t).toISOString(),17.9)),stored_at:t};
 const archives=Array.from({length:dayCount},(_,i)=>{
  const day=new Date(Date.UTC(2026,9,1+i)).toISOString().slice(0,10);
  const at=Date.parse(day+'T20:00:00Z'),iso=new Date(at).toISOString();
  return {snapshot_key:day,body:JSON.stringify(mergeCnnArchivedDay(null,day,[point(iso,17.9)],at).body),stored_at:at};
 });
 const rows=new Map(),writes=[];
 const local={prepare(sql){assert.match(sql,/kind='output'/);return {bind(key){
  assert.ok(['fear-greed','fear-greed-observed'].includes(key));
  return {async first(){assert.equal(key,'fear-greed');return current},
   async all(){assert.equal(key,'fear-greed-observed');return {results:archives}}}
 }}}};
 const remote={
  async query(db,sql,params){
   assert.equal(db,'core');
   if(sql.includes('SELECT snapshot_key,'))
    return {results:[...rows].filter(([key])=>key!=='current').map(([snapshot_key,row])=>({snapshot_key,body:row.body,stored_at:row.stored_at}))};
   const key=params[0]==='fear-greed'?'current':params[1];
   return {results:rows.has(key)?[rows.get(key)]:[]};
  },
  async request(db,[statement]){
   assert.equal(db,'core');
   const [key,...p]=statement.params;
   if(key==='fear-greed'){
    const [body,stored_at,expectedAt,expectedBody]=p,prev=rows.get('current');
    if(!prev||(prev.stored_at===expectedAt&&prev.body===expectedBody&&stored_at>prev.stored_at)){
     rows.set('current',{body,stored_at});writes.push('current');
    }
   }else{
    assert.equal(key,'fear-greed-observed');
    const [day,body,stored_at]=p;rows.set(day,{body,stored_at});writes.push(day);
   }
  }
 };
 return {t,date,current,archives,rows,writes,local,remote};
}
function newer(f,overrides={}){
 return {body:JSON.stringify({...verified(new Date(f.t+60000).toISOString(),18.1),...overrides}),stored_at:f.t+60000};
}
function seeded(f,row){for(const a of f.archives)f.rows.set(a.snapshot_key,{body:a.body,stored_at:a.stored_at});f.rows.set('current',row);}

test('pinned legacy and candidate are complete different source snapshots; runtime not imported',()=>{
 const p='tests/fixtures/2060/';
 const original=readFileSync(new URL('../'+p+'cnn-legacy-72e78ff9.mjs',import.meta.url),'utf8');
 const guarded=readFileSync(new URL('../'+p+'cnn-candidate-guarded-72e78ff9.mjs',import.meta.url),'utf8');
 assert.match(original,/return \{status:archive.status==='VERIFIED'&&current.status==='VERIFIED'/);
 assert.doesNotMatch(original,/CNN_CURRENT_REMOTE_NEWER_INVALID/);
 // Restore only the test-relative import before verifying the exact operating
 // checkout byte identity (read-only PC A receipt #7914).
 const originalBytes=original.replace('../../../lib/cnn-observed-archive-r1.mjs','../../lib/cnn-observed-archive-r1.mjs');
 const baselineSha256=createHash('sha256').update(originalBytes,'utf8').digest('hex');
 assert.equal(baselineSha256,'e93914393007cc674bd890f3f7aef09a9d77796186c6ce9ff12d708f6e6ec1fb',
  'Operating readback and pinned historical fixture must be byte-identical');

 assert.match(guarded,/CNN_CURRENT_REMOTE_NEWER_INVALID/);
 assert.match(guarded,/safelyPreserved=current.status==='REMOTE_NEWER_PRESERVED'&&current.writes===0/);
 assert.doesNotMatch(original,/outcome:accepted/);
});
test('original and candidate both preserve normal first publication and identical repeat',async()=>{
 for(const mod of [legacy,candidate]){
  const f=fixture(),first=await mod.publishCnnMinute(f.local,f.remote,'core');
  assert.equal(first.status,'VERIFIED');
  assert.deepEqual(f.writes,[f.date,'current']);
  const prior=[...f.rows.entries()];
  const repeat=await mod.publishCnnMinute(f.local,f.remote,'core');
  assert.equal(repeat.status,'VERIFIED');assert.equal(repeat.current.writes,0);
  assert.deepEqual([...f.rows.entries()],prior);
  assert.deepEqual(f.writes,[f.date,'current']);
 }
});
test('safe valid newer observation is a zero-write false failure only on legacy',async()=>{
 const results=[];
 for(const mod of [legacy,candidate]){
  const f=fixture(),r=newer(f);seeded(f,r);
  const out=await mod.publishCnnMinute(f.local,f.remote,'core');
  results.push(out);
  assert.equal(out.current.writes,0);
  assert.deepEqual(f.rows.get('current'),r);assert.deepEqual(f.writes,[]);
 }
 assert.equal(results[0].status,'PARTIAL');
 assert.equal(results[1].status,'VERIFIED');
 assert.equal(results[1].outcome,'REMOTE_NEWER_PRESERVED');
});
test('candidate rejects malformed newer rows instead of promoting false success',async()=>{
 const cases=[
  {status:'pending'},
  {score:101},
  {score:null},
  {observedAt:'not-an-instant'},
 ];
 for(const change of cases){
  const f=fixture(),r=newer(f,change);seeded(f,r);
  await assert.rejects(()=>candidate.publishCnnMinute(f.local,f.remote,'core'),/CNN_CURRENT_REMOTE_NEWER_INVALID/);
  assert.deepEqual(f.writes,[]);assert.deepEqual(f.rows.get('current'),r);
 }
});
test('candidate rejects same observedAt with different score as source collision',async()=>{
 const f=fixture(),r=newer(f,{observedAt:new Date(f.t).toISOString(),score:18.1});
 seeded(f,r);
 await assert.rejects(()=>candidate.publishCnnMinute(f.local,f.remote,'core'),/CNN_CURRENT_REMOTE_NEWER_SOURCE_MISMATCH/);
 assert.deepEqual(f.writes,[]);assert.deepEqual(f.rows.get('current'),r);
});
test('candidate never promotes archive backlog to success, newer current retained',async()=>{
 const f=fixture({dayCount:25}),r=newer(f);
 f.rows.set('current',r);
 const out=await candidate.publishCnnMinute(f.local,f.remote,'core');
 assert.equal(out.archive.status,'BACKLOG');
 assert.equal(out.archive.deferredDays,1);
 assert.equal(out.current.writes,0);
 assert.equal(out.status,'PARTIAL');assert.equal(out.outcome,'UNVERIFIED');
 assert.deepEqual(f.rows.get('current'),r);
 assert.equal(f.writes.includes('current'),false);
});
test('candidate does not promote uncertain post-CAS race, even if newer current wins',async()=>{
 const f=fixture(),r=newer(f);
 for(const a of f.archives)f.rows.set(a.snapshot_key,{body:a.body,stored_at:a.stored_at});
 const request=f.remote.request.bind(f.remote);
 f.remote.request=async(...args)=>{f.rows.set('current',r);return request(...args)};
 const out=await candidate.publishCnnMinute(f.local,f.remote,'core');
 assert.equal(out.current.status,'REMOTE_NEWER_PRESERVED');
 assert.equal(out.current.writes,null);
 assert.equal(out.status,'PARTIAL');assert.equal(out.outcome,'UNVERIFIED');
 assert.deepEqual(f.rows.get('current'),r);assert.deepEqual(f.writes,[]);
});
test('candidate fails closed when the archive D1 metadata read throws',async()=>{
 const f=fixture();
 f.remote.query=async()=>{throw Error('REMOTE_METADATA_UNAVAILABLE')};
 await assert.rejects(()=>candidate.publishCnnMinute(f.local,f.remote,'core'),/REMOTE_METADATA_UNAVAILABLE/);
 assert.deepEqual(f.writes,[]);
});
