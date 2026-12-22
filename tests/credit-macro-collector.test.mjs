import test from 'node:test';import assert from 'node:assert/strict';
import {localDatabase} from '../scripts/pc-writer/local-db.mjs';
import {creditMacroStore} from '../scripts/pc-writer/credit-macro-store.mjs';
import {collectCreditMacro,creditMacroSlot} from '../scripts/pc-writer/credit-macro-collector.mjs';
import {prepareCreditMacro,publishCreditMacro} from '../scripts/pc-writer/credit-macro-publication.mjs';
import {publicProjectionStore,storedProjectionResponse} from '../worker/market-public-projection-store.mjs';
import {publicFeedStore} from '../worker/public-feed-store.mjs';
import {CREDIT_MACRO_KEY} from '../lib/credit-macro-registry.mjs';
import {fixtureFetch} from './credit-macro-fixtures.mjs';
const bootstrap=Date.parse('2026-12-21T18:00:00Z'),primary=Date.parse('2026-12-21T22:10:00Z'),retry=Date.parse('2026-12-22T00:10:00Z');
const env={FRED_API_KEY:'PRIVATE_KEY_CANARY'};
async function fixtureDatabase(){const db=localDatabase(':memory:');await publicFeedStore(db).initialize();return db;}
async function collect(db,now=bootstrap,options={}){const f=fixtureFetch(options);return {result:await collectCreditMacro({db,env,now,historyBudgetMs:0,fetchImpl:f.fetchImpl}),calls:f.calls};}
test('private Credit records preserve unrelated feeds and never become public input/output rows',async()=>{
 const db=await fixtureDatabase();try{
  await db.prepare('INSERT INTO public_feed_snapshots_v1 VALUES(?,?,?,?,?)').bind('output','existing-feed','current','{"preserved":true}',bootstrap).run();
  const schemaBefore=(await db.prepare("SELECT name,sql FROM sqlite_master WHERE type='table'").all()).results;
  const store=await creditMacroStore(db);await store.saveGroup('cmt',[{seriesId:'CMT_10Y',observationDate:'2026-12-18',value:0}],{sourceAsOfDate:'2026-12-21'},bootstrap);
  assert.deepEqual((await publicFeedStore(db).readOutput('existing-feed')).body,{preserved:true});
  assert.equal(await publicFeedStore(db).readInput('raw:CMT_10Y'),null);assert.equal(await publicFeedStore(db).readOutput('raw:CMT_10Y'),null);
  assert.equal((await store.rows())[0].value,0);
  assert.deepEqual((await db.prepare("SELECT name,sql FROM sqlite_master WHERE type='table'").all()).results,schemaBefore);
  await assert.rejects(store.setMeta('existing-feed',{invalid:true},bootstrap),/META_SCOPE/);
 }finally{db.close();}
});

test('a failed observation transaction preserves every prior value and source metadata',async()=>{
 const db=await fixtureDatabase();try{
  const store=await creditMacroStore(db),point={seriesId:'CMT_10Y',observationDate:'2026-12-18',value:4};
  await store.saveGroup('cmt',[point],{sourceAsOfDate:'2026-12-21'},bootstrap);const before=await store.meta('cmt');
  await db.exec("CREATE TRIGGER reject_credit_test BEFORE INSERT ON public_feed_snapshots_v1 WHEN NEW.kind='credit-macro-private-v1' AND NEW.snapshot_key='2026-12-19' BEGIN SELECT RAISE(ABORT,'controlled failure'); END");
  await assert.rejects(store.saveGroup('cmt',[{...point,value:0},{...point,observationDate:'2026-12-19'}],{sourceAsOfDate:'2026-12-22'},primary),/controlled failure/);
  assert.deepEqual(await store.meta('cmt'),before);assert.deepEqual((await store.rows()).map(p=>[p.observationDate,p.value]),[['2026-12-18',4]]);
 }finally{db.close();}
});

test('runtime store fails closed when the approved base table is absent without initializing schema',async()=>{
 const db=localDatabase(':memory:');try{
  await assert.rejects(creditMacroStore(db),/no such table/);
  assert.deepEqual((await db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all()).results,[]);
 }finally{db.close();}
});

test('eight datasets are independently stored, derived and prepared without exposing credentials',async()=>{
 const db=await fixtureDatabase();try{
  const {result}=await collect(db);assert.equal(result.datasets,8);assert.equal(result.status,'READY');assert.equal(result.historyStatus,'BACKLOG');
  const p=await prepareCreditMacro(db);assert.equal(p.prepared,true);assert.equal(p.body.series.length,37);assert.equal(p.body.derived.length,20);assert.equal(p.body.scoreIncluded,false);
  assert.equal(p.body.series.find(s=>s.id==='IORB').value,0);assert.equal(JSON.stringify(p).includes('PRIVATE_KEY_CANARY'),false);
  const tables=(await db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all()).results.map(r=>r.name);assert.deepEqual(tables,['public_feed_snapshots_v1']);
 }finally{db.close();}
});
test('a failed primary preserves observations and 09 KST retries only the failed source once',async()=>{
 const db=await fixtureDatabase();try{
  await collect(db);const first=await collect(db,primary,{failure:'ebp_csv.csv'});assert.equal(first.result.status,'PARTIAL');
  let p=await prepareCreditMacro(db);assert.equal(p.body.datasets.find(d=>d.id==='ebp').status,'SOURCE_FAILED');assert.equal(p.body.series.find(s=>s.id==='EBP').value,-.1);
  const fixed=await collect(db,retry);assert.equal(fixed.result.slot,'RETRY');assert.equal(fixed.calls.length,1);assert.ok(fixed.calls[0].path.endsWith('ebp_csv.csv'));
  const again=await collect(db,retry+1000);assert.equal(again.calls.length,0);
  p=await prepareCreditMacro(db);assert.equal(p.body.datasets.find(d=>d.id==='ebp').status,'READY');
 }finally{db.close();}
});
test('HQM schema failure cannot replace its previous valid observations',async()=>{
 const db=await fixtureDatabase();try{
  await collect(db);const before=(await prepareCreditMacro(db)).body.series.filter(s=>s.group==='hqm');await collect(db,primary,{invalidHqm:true});
  const after=(await prepareCreditMacro(db)).body;assert.deepEqual(after.series.filter(s=>s.group==='hqm'),before);assert.equal(after.datasets.find(d=>d.id==='hqm').status,'SOURCE_FAILED');
 }finally{db.close();}
});
test('history insertions preserve current source freshness, track revisions and reject scope substitution',async()=>{
 const db=await fixtureDatabase();try{
  const store=await creditMacroStore(db),rows=[{seriesId:'CMT_10Y',observationDate:'2026-12-18',value:4}];await store.saveGroup('cmt',rows,{sourceAsOfDate:'2026-12-21'},bootstrap);const before=await store.meta('cmt');
  await store.saveGroup('cmt',[{seriesId:'CMT_10Y',observationDate:'1990-01-02',value:8}],{sourceAsOfDate:'2026-12-21'},primary,{updateMetadata:false});assert.deepEqual(await store.meta('cmt'),before);
  await store.saveGroup('cmt',[{...rows[0],value:0}],{sourceAsOfDate:'2026-12-21'},primary);assert.equal((await store.meta('cmt')).revisions,1);assert.equal((await store.rows()).find(r=>r.observationDate==='2026-12-18').value,0);
  await assert.rejects(store.saveGroup('cmt',[{seriesId:'IORB',observationDate:'2026-12-18',value:1}],{sourceAsOfDate:'2026-12-21'},retry));
 }finally{db.close();}
});
test('KST slots wait for existing Core cycles and never create a new schedule',()=>{
 assert.equal(creditMacroSlot(null,{},bootstrap).slot,'BOOTSTRAP');assert.equal(creditMacroSlot(null,{},primary).slot,'PRIMARY');
 const s={primaryDate:'2026-12-22'};assert.equal(creditMacroSlot(s,{ofr:{status:'SOURCE_FAILED'}},primary),null);assert.equal(creditMacroSlot(s,{ofr:{status:'SOURCE_FAILED'}},retry).slot,'RETRY');assert.equal(creditMacroSlot({...s,retryDate:'2026-12-22'},{ofr:{status:'SOURCE_FAILED'}},retry),null);
});
test('three-day acceptance counts actual primary runs and resets across an unobserved day',async()=>{
 const db=await fixtureDatabase();try{
  await collect(db);const store=await creditMacroStore(db);await store.setMeta('__cmt_history__',{nextYear:2026,status:'COMPLETE'},bootstrap);
  for(let n=0;n<3;n++){await collect(db,primary+n*86400000);const q=await store.meta('__quality__');assert.equal(q.consecutiveSuccessfulDays,n+1);assert.equal(q.verified,n===2);}
  // Keep this source fresh so the missing day alone breaks the streak.
  await collect(db,primary+4*86400000,{ofrDate:'2026-12-18'});assert.equal((await store.meta('__quality__')).consecutiveSuccessfulDays,1);assert.equal((await store.meta('__quality__')).verified,false);
 }finally{db.close();}
});
function remoteFixture({throwAfterWrite=false,newer=false}={}){let row=null,writes=0;return {get writes(){return writes;},get row(){return row;},set row(x){row=x;},query:async()=>({results:row?[row]:[]}),request:async(_db,statements)=>{writes++;const [,body,at]=statements[0].params;row={body,stored_at:newer?at+1:at};if(throwAfterWrite)throw Error('response lost');}};}
test('public publication confirms stored bytes after an uncertain write without retrying the effect',async()=>{
 const db=await fixtureDatabase();try{await collect(db);const prepared=await prepareCreditMacro(db),remote=remoteFixture({throwAfterWrite:true});const result=await publishCreditMacro(remote,'core',prepared);assert.equal(result.status,'VERIFIED');assert.equal(remote.writes,1);const unchanged=await publishCreditMacro(remote,'core',prepared);assert.equal(unchanged.status,'VERIFIED_UNCHANGED');assert.equal(remote.writes,1);}finally{db.close();}
});
test('a newer public release is preserved and mismatched readback is not PASS',async()=>{
 const db=await fixtureDatabase();try{await collect(db);const p=await prepareCreditMacro(db),r=remoteFixture();r.row={body:'{"newer":true}',stored_at:p.storedAt+1};assert.equal((await publishCreditMacro(r,'core',p)).status,'REMOTE_NEWER_PRESERVED');assert.equal(r.writes,0);const bad={query:async()=>({results:[]}),request:async()=>{}};await assert.rejects(publishCreditMacro(bad,'core',p),/READBACK_MISMATCH/);}finally{db.close();}
});
test('public GET reads the saved fixed key and does not fabricate unavailable data',async()=>{
 const db=await fixtureDatabase();try{await db.exec('CREATE TABLE market_public_snapshots_v1(snapshot_key TEXT PRIMARY KEY,body TEXT,stored_at INTEGER)');const store=publicProjectionStore(db),request=new Request('https://example.test/api/credit-macro-stress');assert.equal((await storedProjectionResponse(request,{store,key:CREDIT_MACRO_KEY,now:primary})).status,503);await store.write(CREDIT_MACRO_KEY,{status:'PARTIAL',scoreIncluded:false},primary);const response=await storedProjectionResponse(request,{store,key:CREDIT_MACRO_KEY,now:primary});assert.equal(response.status,200);assert.equal(response.headers.get('x-public-projection'),'STORED');assert.equal((await response.json()).status,'PARTIAL');}finally{db.close();}
});
