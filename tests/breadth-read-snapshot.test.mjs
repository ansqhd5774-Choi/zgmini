import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {withBreadthReadScope,useBreadthReadScope} from '../scripts/pc-writer/breadth-read-snapshot.mjs';

function fixture(fn,{wal=true}={}){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'breadth-read-snapshot-'));
 const core=path.join(dir,'core.sqlite');
 const w=new DatabaseSync(core);
 try{
  if(wal)w.exec('PRAGMA journal_mode=WAL');
  w.exec('CREATE TABLE breadth(v INTEGER);CREATE TABLE unrelated(v INTEGER);INSERT INTO breadth VALUES(10);INSERT INTO unrelated VALUES(0)');
  return fn(core,w);
 }finally{w.close();fs.rmSync(dir,{recursive:true,force:true});}
}
const get=s=>s.prepare('SELECT v FROM breadth').get().v;
test('unrelated WAL commit does not abort or block the reader',()=>fixture((core,w)=>{
 const result=withBreadthReadScope(core,s=>{
  assert.equal(get(s),10);
  w.exec('UPDATE unrelated SET v=1');
  assert.equal(get(s),10);
  return get(s);
 });
 assert.equal(result,10);
 assert.equal(w.prepare('SELECT v FROM unrelated').get().v,1);
}));
test('relevant WAL commit is rejected after coherent read',()=>fixture((core,w)=>{
 assert.throws(()=>withBreadthReadScope(core,s=>{
  assert.equal(get(s),10);
  w.exec('UPDATE breadth SET v=20');
  assert.equal(get(s),10);
  return get(s);
 }),/SOURCE_CHANGED_DURING_READ/);
 assert.equal(withBreadthReadScope(core,get),20);
}));
test('multiple readers share one view, and scope cannot be reused',()=>fixture((core,w)=>{
 let held;
 const result=withBreadthReadScope(core,s=>{
  held=s;
  const a=useBreadthReadScope(core,s,get);
  w.exec('UPDATE unrelated SET v=2');
  const b=useBreadthReadScope(core,s,get);
  assert.throws(()=>useBreadthReadScope(core+'.other',s,get),/BREADTH_READ_SCOPE_INVALID/);
  return [a,b];
 });
 assert.deepEqual(result,[10,10]);
 assert.throws(()=>useBreadthReadScope(core,held,get),/BREADTH_READ_SCOPE_INVALID/);
 assert.throws(()=>get(held),/BREADTH_READ_SCOPE_EXPIRED/);
}));
test('metadata reads are included in freshness guard',()=>fixture((core,w)=>{
 assert.throws(()=>withBreadthReadScope(core,s=>{
  s.prepare('SELECT MAX(v) m FROM breadth').get();
  w.exec('INSERT INTO breadth VALUES(30)');
 }),/SOURCE_CHANGED_DURING_READ/);
}));
test('non-WAL preserves optimistic failure without long writer lock',()=>fixture((core,w)=>{
 assert.throws(()=>withBreadthReadScope(core,s=>{
  assert.equal(get(s),10);
  w.exec('UPDATE unrelated SET v=1');
  return get(s);
 }),/SOURCE_CHANGED_DURING_READ/);
 assert.equal(withBreadthReadScope(core,get),10);
},{wal:false}));
test('failed callback releases transaction and prohibits write SQL',()=>fixture((core,w)=>{
 assert.throws(()=>withBreadthReadScope(core,s=>s.prepare('UPDATE breadth SET v=99')),/BREADTH_READ_QUERY_FORBIDDEN/);
 assert.throws(()=>withBreadthReadScope(core,s=>{get(s);throw Error('TEST_FAILURE');}),/TEST_FAILURE/);
 w.exec('UPDATE breadth SET v=20');
 assert.equal(withBreadthReadScope(core,get),20);
}));
