import test from 'node:test';
import assert from 'node:assert/strict';
import {DOMAIN_WEIGHTS} from '../lib/market-score/composite-model-r1.mjs';
import {compareStoredCompositeRows,readStoredCompositeComparison} from '../scripts/pc-writer/composite-v2-shadow-compare.mjs';
const day=i=>new Date(Date.UTC(2026,0,i)).toISOString().slice(0,10);
const row=(i,score=50)=>({snapshot_key:day(i),stored_at:Date.parse(day(i)+'T12:00:00Z'),body:{status:'SUCCESS',modelVersion:'CM-R1',asOfDate:day(i),updatedAt:day(i)+'T12:00:00Z',overall:{status:'READY',score},domains:DOMAIN_WEIGHTS.map(d=>({id:d.id,status:'READY',score,trend:[{label:day(1),value:score}]}))}});
test('daily and latest vintage remain separate and bounded',()=>{
 const current={...row(15),snapshot_key:'current'};
 const r=compareStoredCompositeRows([row(1),row(2),row(15),row(16),current],{from:day(2),asOf:day(15)});
 assert.equal(r.storedDailySnapshot.paired,2);
 assert.equal(r.storedLatestVintage.paired,1);
 assert.ok(r.storedLatestVintage.points.every(p=>p.label>=day(2)&&p.label<=day(15)));
 assert.equal(r.storedLatestVintage.lookAheadSafe,false);
});
test('missing domain carries prior score while retaining missing metadata',()=>{
 const a=row(2);a.body.domains[0].status='PARTIAL';a.body.domains[0].score=null;
 const r=compareStoredCompositeRows([a],{asOf:day(2)}).storedDailySnapshot;
 assert.equal(r.paired,1);assert.equal(r.missingDays,0);assert.equal(r.points[0].score,50);
 assert.deepEqual(r.points[0].missingDomains,[DOMAIN_WEIGHTS[0].id]);
});
test('future stored timestamp is excluded',()=>{
 const a=row(2);a.stored_at=Date.parse(day(3));
 assert.equal(compareStoredCompositeRows([a],{asOf:day(2)}).storedDailySnapshot.days,0);
});
test('regime requires consecutive complete observations and confirms transitions',()=>{
 const rows=Array.from({length:25},(_,i)=>row(i+1,i<13?40:40+(i-12)*3));
 const r=compareStoredCompositeRows(rows,{asOf:day(25)}).storedDailySnapshot.regime;
 assert.ok(r.points.some(p=>p.state!==null));
 assert.ok(r.transitions>0);
 const gap=compareStoredCompositeRows(rows.filter((_,i)=>i!==12),{asOf:day(25)}).storedDailySnapshot.regime;
 assert.ok(gap.points.every(p=>p.date<day(13)||p.date>=day(24)));
});
test('reader uses only bounded SELECT and preserves source',async()=>{
 const rows=[row(2)];const before=JSON.stringify(rows);let calls=0;
 const db={prepare(sql){calls++;assert.match(sql,/^SELECT /);assert.match(sql,/market_public_snapshots_v1/);return {bind(...args){assert.deepEqual(args,[day(1),day(2)]);return {async all(){return {results:rows}}}}}}};
 const r=await readStoredCompositeComparison(db,{from:day(1),asOf:day(2)});
 assert.equal(calls,1);assert.equal(r.operationalWrites,0);assert.equal(r.publicationAllowed,false);
 assert.equal(r.storedDailySnapshot.paired,1);assert.equal(JSON.stringify(rows),before);
});

test('native SQLite export reads actual database and preserves bytes',async()=>{
 const {DatabaseSync}=await import('node:sqlite');
 const fs=await import('node:fs');
 const os=await import('node:os');
 const path=await import('node:path');
 const {compareNativeStoredComposite}=await import('../scripts/pc-writer/composite-v2-shadow-compare.mjs');
 const base=fs.mkdtempSync(path.join(os.tmpdir(),'cm-v2-shadow-'));
 try{
  fs.mkdirSync(path.join(base,'storage'));
  const file=path.join(base,'storage','core.sqlite');
  const db=new DatabaseSync(file);
  try{
   db.exec('CREATE TABLE market_public_snapshots_v1(snapshot_key TEXT PRIMARY KEY,body TEXT NOT NULL,stored_at INTEGER NOT NULL)');
   const insert=db.prepare('INSERT INTO market_public_snapshots_v1 VALUES(?,?,?)');
   for(const r of [row(1),row(2),row(3),{...row(2),snapshot_key:'current'}])insert.run(r.snapshot_key,JSON.stringify(r.body),r.stored_at);
  }finally{db.close();}
  const before=fs.readFileSync(file);
  const result=await compareNativeStoredComposite(base,{from:day(1),asOf:day(2)});
  assert.equal(result.storedDailySnapshot.paired,2);
  assert.equal(result.storedLatestVintage.paired,2);
  assert.equal(result.operationalWrites,0);
  assert.equal(result.providerCalls,0);
  assert.equal(result.publicationAllowed,false);
  assert.deepEqual(fs.readFileSync(file),before);
 }finally{fs.rmSync(base,{recursive:true,force:true});}
});
