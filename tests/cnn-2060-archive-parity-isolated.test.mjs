import test from 'node:test';
import assert from 'node:assert/strict';
import {compare,inspect,PAGE_SQL,readPages,d1ReadAdapter,verifyArchive,CAPACITY_SQL,inspectCapacity,verifyArchiveWithPreflight} from './fixtures/2060/cnn-archive-parity-readonly.mjs';
const row=(day='2026-12-16',stamp=100,score=20)=>({snapshot_key:day,stored_at:stamp,body:JSON.stringify({version:'CNN_OBSERVED_ARCHIVE_R1',date:day,observations:[{observedAt:day+'T00:00:00.000Z',score}]})});
for(const [name,a,b,stable,expected] of [
 ['exact',[row()],[row()],true,'PASS'],
 ['missing',[row()],[],true,'BACKLOG'],
 ['older',[row()],[row(undefined,99)],true,'BACKLOG'],
 ['newer',[row()],[row(undefined,101)],true,'RECONCILE_REQUIRED'],
 ['same stamp different bytes',[row()],[row(undefined,100,21)],true,'MISMATCH'],
 ['remote only',[row()],[row(),row('2026-12-15')],true,'REMOTE_ONLY'],
 ['duplicate',[row(),row()],[row()],true,'INVALID'],
 ['invalid score',[row(undefined,100,101)],[row()],true,'INVALID'],
 ['drift',[row()],[row()],false,'UNKNOWN'],
 ['empty',[],[],true,'PENDING']
])test('2060 archive parity '+name,()=>assert.equal(compare(a,b,stable).status,expected));

 // Read-only adapter contract: two complete samples from each store.
 // No live adapter, credentials, writes or network calls in this fixture.
 test('2060 stable read-only adapter',async()=>assert.equal((await inspect(async()=>[row()],async()=>[row()])).status,'PASS'));
 test('2060 local drift detected',async()=>{let n=0;assert.equal((await inspect(async()=>[row(undefined,100+n++)],async()=>[row()])).status,'UNKNOWN');});
 test('2060 remote drift detected',async()=>{let n=0;assert.equal((await inspect(async()=>[row()],async()=>[row(undefined,100+n++)])).status,'UNKNOWN');});
 test('2060 failed read is unknown',async()=>assert.equal((await inspect(async()=>{throw Error('unavailable')},async()=>[row()])).status,'UNKNOWN'));
 test('2060 reordered dates are stable',async()=>{let n=0;const rows=[row(),row('2026-12-15')];assert.equal((await inspect(async()=>n++?rows.slice().reverse():rows,async()=>rows)).status,'PASS');});

 // Fixed observed-feed pagination contract; injected query only, no live connection.
 test('2060 fixed pagination complete',async()=>{const rows=[row('2026-12-14'),row('2026-12-15'),row()];const out=await readPages(async(sql,[cursor,size])=>{assert.equal(sql,PAGE_SQL);return rows.filter(r=>r.snapshot_key>cursor).slice(0,size)},{size:2});assert.deepEqual(out,rows);});
 test('2060 pagination rejects duplicate cursor',async()=>assert.rejects(readPages(async()=>[row()],{size:1}),/ORDER/));
 test('2060 pagination rejects truncated scan',async()=>assert.rejects(readPages(async()=>[row()],{size:1,maxPages:1}),/INCOMPLETE/));
 test('2060 pagination rejects oversized page',async()=>assert.rejects(readPages(async()=>[row(),row()],{size:1}),/SHAPE/));
 test('2060 pagination exact boundary requires terminal page',async()=>{let n=0;assert.equal((await readPages(async()=>n++?[]:[row()],{size:1})).length,1);assert.equal(n,2);});

 // Integrate complete bounded scans with the two-sample comparison.
 const fixtureQuery=rows=>async(sql,[cursor,size])=>{assert.equal(sql,PAGE_SQL);return rows.filter(r=>r.snapshot_key>cursor).slice(0,size);};
 const inspectPages=(local,remote)=>inspect(()=>readPages(local,{size:2}),()=>readPages(remote,{size:2}));
 test('2060 integrated multipage exact',async()=>{const rows=[row('2026-12-14'),row('2026-12-15'),row()];assert.equal((await inspectPages(fixtureQuery(rows),fixtureQuery(rows))).status,'PASS');});
 test('2060 integrated missing middle date',async()=>{const rows=[row('2026-12-14'),row('2026-12-15'),row()];assert.equal((await inspectPages(fixtureQuery(rows),fixtureQuery([rows[0],rows[2]]))).status,'BACKLOG');});
 test('2060 integrated remote only date',async()=>assert.equal((await inspectPages(fixtureQuery([row()]),fixtureQuery([row('2026-12-15'),row()]))).status,'REMOTE_ONLY'));
 test('2060 integrated later page failure',async()=>{const rows=[row('2026-12-14'),row('2026-12-15'),row()];const q=fixtureQuery(rows);assert.equal((await inspectPages(q,async(sql,args)=>{if(args[0])throw Error('unavailable');return q(sql,args);})).status,'UNKNOWN');});
 test('2060 integrated second scan drift',async()=>{let scans=0;const q=async(sql,args)=>{if(!args[0])scans++;return fixtureQuery([row(undefined,scans===1?100:101)])(sql,args);};assert.equal((await inspectPages(fixtureQuery([row()]),q)).status,'UNKNOWN');});

 // Real SQLite engine, isolated temporary in-memory database only.
 test('2060 actual SQLite fixed SELECT and query-only guard',async()=>{
  const {DatabaseSync}=await import('node:sqlite');
  const db=new DatabaseSync(':memory:');
  try{
   db.exec("CREATE TABLE public_feed_snapshots_v1(kind TEXT,feed_key TEXT,snapshot_key TEXT,body TEXT,stored_at INTEGER,PRIMARY KEY(kind,feed_key,snapshot_key))");
   const rows=[row('2026-12-14'),row('2026-12-15'),row()];
   const insert=db.prepare("INSERT INTO public_feed_snapshots_v1 VALUES(?,?,?,?,?)");
   for(const r of rows)insert.run('output','fear-greed-observed',r.snapshot_key,r.body,r.stored_at);
   insert.run('output','other-feed','2026-12-13','{}',100);
   db.exec('PRAGMA query_only=ON');
   const query=async(sql,args)=>db.prepare(sql).all(...args);
   assert.equal((await inspectPages(query,fixtureQuery(rows))).status,'PASS');
   assert.throws(()=>db.exec('DELETE FROM public_feed_snapshots_v1'));
  }finally{db.close();}
 });

 // Adapter for the existing authenticated D1 client query response contract.
 // Client and database are injected by an approved caller; no credentials here.
 test('2060 D1 client response adapter',async()=>{const rows=[row('2026-12-14'),row('2026-12-15'),row()];const q=fixtureQuery(rows);const adapter=d1ReadAdapter({query:async(core,sql,args)=>{assert.equal(core,'fixture');return {results:await q(sql,args)};}},'fixture');assert.equal((await inspectPages(q,adapter)).status,'PASS');});
 test('2060 D1 malformed response stays unknown',async()=>assert.equal((await inspectPages(fixtureQuery([row()]),d1ReadAdapter({query:async()=>({})},'fixture'))).status,'UNKNOWN'));
 test('2060 D1 adapter denies non-fixed SQL',async()=>{let calls=0;const adapter=d1ReadAdapter({query:async()=>{calls++;}},'fixture');await assert.rejects(adapter('DELETE FROM public_feed_snapshots_v1',['',1]),/QUERY_DENIED/);assert.equal(calls,0);});

 // Standalone verification entry contract. No operational registration.
 test('2060 standalone receipt excludes raw payload',async()=>{
  const rows=[row()],q=fixtureQuery(rows);
  const result=await verifyArchive({localQuery:q,d1Client:{query:async(_core,sql,args)=>({results:await q(sql,args)})},core:'fixture'});
  assert.equal(result.status,'PASS');assert.equal(result.counts.matched,1);
  assert.equal(result.d1Writes,0);assert.equal(result.operationalWrites,0);
  assert.equal(JSON.stringify(result).includes(rows[0].body),false);
 });
 test('2060 standalone unavailable client fails closed',async()=>{
  const result=await verifyArchive({localQuery:fixtureQuery([row()]),d1Client:{query:async()=>{throw Error('private failure');}},core:'fixture'});
  assert.equal(result.status,'UNKNOWN');assert.equal(JSON.stringify(result).includes('private failure'),false);
 });

test('2060 rejects oversized individual body',()=>{const r={...row(),body:' '.repeat(750001)};assert.equal(compare([r],[r],true).status,'INVALID');});
test('2060 rejects aggregate byte budget',async()=>{let n=0;const body=' '.repeat(749999);await assert.rejects(readPages(async()=>Array.from({length:5},()=>({snapshot_key:String(++n).padStart(8,'0'),body,stored_at:100})),{size:5}),/BYTE_LIMIT/);});

for(const [name,rows,expected] of [
 ['within',[{row_count:499,total_bytes:1000,max_bytes:100}],'WITHIN_LIMIT'],
 ['row limit',[{row_count:500,total_bytes:1000,max_bytes:100}],'LIMIT_EXCEEDED'],
 ['byte limit',[{row_count:100,total_bytes:67108865,max_bytes:700000}],'LIMIT_EXCEEDED'],
 ['body limit',[{row_count:1,total_bytes:750001,max_bytes:750001}],'LIMIT_EXCEEDED'],
 ['invalid',[{row_count:-1,total_bytes:0,max_bytes:0}],'UNKNOWN'],
 ['empty response',[],'UNKNOWN']
])test('2060 capacity '+name,async()=>assert.equal((await inspectCapacity(async(sql,args)=>{assert.equal(sql,CAPACITY_SQL);assert.deepEqual(args,[]);return rows;})).status,expected));
test('2060 capacity real SQLite aggregate',async()=>{
 const {DatabaseSync}=await import('node:sqlite');const db=new DatabaseSync(':memory:');
 try{db.exec("CREATE TABLE public_feed_snapshots_v1(kind TEXT,feed_key TEXT,body TEXT); INSERT INTO public_feed_snapshots_v1 VALUES('output','fear-greed-observed','abc'),('output','other','ignored'); PRAGMA query_only=ON");
 assert.deepEqual(await inspectCapacity(async(sql,args)=>db.prepare(sql).all(...args)),{status:'WITHIN_LIMIT',rowCount:1,totalBytes:3,maxBytes:3});
 }finally{db.close();}
});

for(const [name,localCount,remoteCount,expected] of [['pass',1,1,'PASS'],['local limit',500,1,'LIMIT_EXCEEDED'],['remote limit',1,500,'LIMIT_EXCEEDED'],['invalid',-1,1,'UNKNOWN']]){
 test('2060 integrated preflight '+name,async()=>{
  let scans=0;const rows=[row()];
  const query=count=>async(sql,args)=>{if(sql===CAPACITY_SQL)return [{row_count:count,total_bytes:200,max_bytes:200}];scans++;return fixtureQuery(rows)(sql,args);};
  const result=await verifyArchiveWithPreflight({localQuery:query(localCount),d1Client:{query:async(_core,sql,args)=>({results:await query(remoteCount)(sql,args)})},core:'fixture'});
  assert.equal(result.status,expected);assert.equal(scans,expected==='PASS'?4:0);
 });
}
