import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {mkdtempSync,readFileSync,existsSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {CAPACITY_SQL,PAGE_SQL} from './fixtures/2060/cnn-archive-parity-readonly.mjs';
import {verifyArchiveFromFile} from './fixtures/2060/cnn-archive-sqlite-readonly.mjs';

const row=(day,stamp=100,score=20)=>({snapshot_key:day,stored_at:stamp,body:JSON.stringify({version:'CNN_OBSERVED_ARCHIVE_R1',date:day,observations:[{observedAt:day+'T00:00:00.000Z',score}]})});
const rows=Array.from({length:6},(_,i)=>row('2026-12-'+String(i+10)));
function temp(t){
 const dir=mkdtempSync(join(tmpdir(),'cnn-2060-'));
 t.after(()=>rmSync(dir,{recursive:true,force:true}));
 return join(dir,'archive.sqlite');
}
function seed(path,wal=false){
 const db=new DatabaseSync(path);
 try{
  if(wal)db.exec('PRAGMA journal_mode=WAL');
  db.exec('CREATE TABLE public_feed_snapshots_v1(kind TEXT,feed_key TEXT,snapshot_key TEXT,body TEXT,stored_at INTEGER,PRIMARY KEY(kind,feed_key,snapshot_key))');
  const put=db.prepare('INSERT INTO public_feed_snapshots_v1 VALUES(?,?,?,?,?)');
  for(const r of rows)put.run('output','fear-greed-observed',r.snapshot_key,r.body,r.stored_at);
  put.run('output','other-feed','2026-12-09','{}',100);
 }finally{db.close();}
}
function mockD1(remote=rows,{capacity,onPage}={}){
 const calls=[];
 const d1Client={query:async(core,sql,args)=>{
  assert.equal(core,'fixture');calls.push(sql);
  if(sql===CAPACITY_SQL){
   assert.deepEqual(args,[]);
   const sizes=remote.map(r=>Buffer.byteLength(r.body));
   return {results:[capacity??{row_count:remote.length,total_bytes:sizes.reduce((a,b)=>a+b,0),max_bytes:Math.max(0,...sizes)}]};
  }
  assert.equal(sql,PAGE_SQL);
  const [cursor,size]=args;
  assert.equal(size,5);
  if(onPage)onPage();
  return {results:remote.filter(r=>r.snapshot_key>cursor).slice(0,size)};
 }};
 return {d1Client,calls};
}

test('2060 file adapter matches complete multipage archive without modifying database',async t=>{
 const sqlitePath=temp(t);seed(sqlitePath);
 const before=readFileSync(sqlitePath);
 const {d1Client,calls}=mockD1();
 const result=await verifyArchiveFromFile({sqlitePath,d1Client,core:'fixture'});
 assert.equal(result.status,'PASS');
 assert.deepEqual(result.counts,{matched:6,backlog:0,newer:0,mismatch:0,remoteOnly:0});
 assert.equal(result.localSnapshot,'SINGLE_READ_TRANSACTION');
 assert.equal(result.remoteSnapshot,'NON_ATOMIC');
 assert.equal(result.localCapacity.rowCount,6);
 assert.equal(result.remoteCapacity.rowCount,6);
 assert.equal(result.d1Writes,0);
 assert.equal(result.operationalWrites,0);
 assert.deepEqual(calls,[CAPACITY_SQL,PAGE_SQL,PAGE_SQL,PAGE_SQL,PAGE_SQL]);
 assert.deepEqual(readFileSync(sqlitePath),before);
});

test('2060 missing database returns UNKNOWN and is not created',async t=>{
 const sqlitePath=temp(t);
 const {d1Client,calls}=mockD1();
 assert.equal((await verifyArchiveFromFile({sqlitePath,d1Client,core:'fixture'})).status,'UNKNOWN');
 assert.equal(existsSync(sqlitePath),false);
 assert.equal(calls.length,0);
});

test('2060 file adapter preserves remote newer classification and local bytes',async t=>{
 const sqlitePath=temp(t);seed(sqlitePath);
 const before=readFileSync(sqlitePath);
 const {d1Client}=mockD1([row(rows[0].snapshot_key,101),...rows.slice(1)]);
 const result=await verifyArchiveFromFile({sqlitePath,d1Client,core:'fixture'});
 assert.equal(result.status,'RECONCILE_REQUIRED');
 assert.equal(result.counts.newer,1);
 assert.deepEqual(readFileSync(sqlitePath),before);
});

test('2060 file adapter stops at capacity limit before page reads',async t=>{
 const sqlitePath=temp(t);seed(sqlitePath);
 const before=readFileSync(sqlitePath);
 const {d1Client,calls}=mockD1(rows,{capacity:{row_count:500,total_bytes:1000,max_bytes:100}});
 const result=await verifyArchiveFromFile({sqlitePath,d1Client,core:'fixture'});
 assert.equal(result.status,'LIMIT_EXCEEDED');
 assert.deepEqual(calls,[CAPACITY_SQL]);
 assert.deepEqual(readFileSync(sqlitePath),before);
});

test('2060 file adapter fails closed during D1 read and returns no private error',async t=>{
 const sqlitePath=temp(t);seed(sqlitePath);
 const before=readFileSync(sqlitePath);
 const {d1Client}=mockD1(rows,{onPage:()=>{throw Error('synthetic private failure');}});
 const result=await verifyArchiveFromFile({sqlitePath,d1Client,core:'fixture'});
 assert.equal(result.status,'UNKNOWN');
 assert.equal(JSON.stringify(result).includes('synthetic private failure'),false);
 assert.deepEqual(readFileSync(sqlitePath),before);
});

test('2060 local SQLite transaction pins both scans during concurrent fixture WAL write',async t=>{
 const sqlitePath=temp(t);seed(sqlitePath,true);
 const writer=new DatabaseSync(sqlitePath);
 try{
  let updated=false;
  const {d1Client}=mockD1(rows,{onPage:()=>{
   if(updated)return;
   updated=true;
   writer.prepare("UPDATE public_feed_snapshots_v1 SET stored_at=101 WHERE kind='output' AND feed_key='fear-greed-observed' AND snapshot_key=?").run(rows[0].snapshot_key);
  }});
  const result=await verifyArchiveFromFile({sqlitePath,d1Client,core:'fixture'});
  assert.equal(updated,true);
  assert.equal(result.status,'PASS');
  assert.equal(result.counts.matched,6);
  assert.equal(writer.prepare("SELECT stored_at FROM public_feed_snapshots_v1 WHERE feed_key='fear-greed-observed' AND snapshot_key=?").get(rows[0].snapshot_key).stored_at,101);
  const fresh=await verifyArchiveFromFile({sqlitePath,d1Client:mockD1().d1Client,core:'fixture'});
  assert.equal(fresh.status,'BACKLOG');
 }finally{writer.close();}
});
