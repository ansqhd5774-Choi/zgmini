import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {gzipSync} from 'node:zlib';
import {openCore8SavedReader} from '../scripts/pc-writer/fund-flow-core8-saved-reader.mjs';
test('saved reader validates batches and preserves original database bytes',async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'core8-reader-'));
 const file=path.join(dir,'input.sqlite');
 try{
  const db=new DatabaseSync(file);
  db.exec('CREATE TABLE market_input_batches_v1(batch_key TEXT PRIMARY KEY,body TEXT,stored_at INTEGER)');
  const put=db.prepare('INSERT INTO market_input_batches_v1 VALUES(?,?,?)');
  const body={method:'FUND_FLOW_CORE8_R1',series:Object.fromEntries(['WRMFNS','DPSACBW027SBOG'].map(id=>[id,[{observationDate:'2022-01-05',value:10}]]))};
  put.run('fundFlowCore8:2022-01-05','gzip:'+gzipSync(JSON.stringify(body)).toString('base64'),1);
  put.run('fundFlowCore8:2022-01-06','{}',2);
  db.close();
  const before=fs.readFileSync(file);
  const reader=openCore8SavedReader(file);
  try{
   assert.deepEqual(await reader.readInput('fundFlowCore8'),{body,storedAt:1});
   for(const key of ['macro','fundFlows','fundFlowCore8SecUsd','fundFlowCore8Tic','fundFlowCore8Funding'])assert.equal(await reader.readInput(key),null);
   await assert.rejects(reader.readInput('credit'),/CORE8_BACKTEST_KEY/);
   assert.equal(reader.writeInput,undefined);
  }finally{reader.close();}
  assert.deepEqual(fs.readFileSync(file),before);
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});

test('stress snapshot matches uncached scores and reads each key once',async()=>{
 const {evaluateCore8Stress,STRESS_WINDOWS}=await import('../scripts/pc-writer/fund-flow-core8-backtest.mjs');
 const {readSavedCore8Score}=await import('../scripts/pc-writer/fund-flow-core8-funding-storage.mjs');
 const counts=new Map();
 const store={async readInput(key){counts.set(key,(counts.get(key)??0)+1);return null;}};
 const start=performance.now();
 const actual=await evaluateCore8Stress(store);
 const cachedMs=performance.now()-start;
 const referenceStart=performance.now();
 let evaluations=0;
 for(const [i,[id,from,to]] of STRESS_WINDOWS.entries()){
  const expected=[];
  for(let t=Date.parse(from);t<=Date.parse(to);t+=86400000){
   if(new Date(t).getUTCDay()!==3)continue;
   const asOf=new Date(t).toISOString().slice(0,10);
   expected.push({asOf,...await readSavedCore8Score({readInput:async()=>null},{asOf,mode:'phase1',holidays:[]})});
  }
  evaluations+=expected.length;
  assert.deepEqual(actual.windows[i],{id,start:from,end:to,evaluations:expected});
 }
 assert.equal(counts.size,6);
 assert.ok([...counts.values()].every(n=>n===1));
 console.log(JSON.stringify({evaluations,sourceReads:Object.fromEntries(counts),cachedMs,referenceMs:performance.now()-referenceStart}));
});

test('nonempty SQLite snapshot matches uncached weekly evaluation',async()=>{
 const {evaluateCore8Stress}=await import('../scripts/pc-writer/fund-flow-core8-backtest.mjs');
 const {readSavedCore8Score}=await import('../scripts/pc-writer/fund-flow-core8-funding-storage.mjs');
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'core8-stress-'));
 const file=path.join(dir,'input.sqlite');
 try{
  const db=new DatabaseSync(file);
  db.exec('CREATE TABLE market_input_batches_v1(batch_key TEXT PRIMARY KEY,body TEXT,stored_at INTEGER)');
  const rows=Array.from({length:400},(_,i)=>({observationDate:new Date(Date.UTC(2019,0,2+i*7)).toISOString().slice(0,10),value:100+i+Math.sin(i)*10}));
  const body={method:'FUND_FLOW_CORE8_R1',series:{WRMFNS:rows,DPSACBW027SBOG:rows}};
  db.prepare('INSERT INTO market_input_batches_v1 VALUES(?,?,?)').run('fundFlowCore8:2026-12-22','gzip:'+gzipSync(JSON.stringify(body)).toString('base64'),1);
  db.close();
  const before=fs.readFileSync(file);
  const reader=openCore8SavedReader(file);
  try{
   assert.deepEqual((await reader.readInput('fundFlowCore8')).body,body);
   const metrics={};
   const actual=await evaluateCore8Stress(reader,{metrics});
   assert.equal(metrics.reads,6);
   assert.ok(metrics.readMs>=0&&metrics.calculationMs>=0);
   for(const w of actual.windows)for(const e of w.evaluations){
    assert.deepEqual(e,{asOf:e.asOf,...await readSavedCore8Score(reader,{asOf:e.asOf,mode:'phase1',holidays:[]})});
   }
   assert.ok(actual.windows.some(w=>w.evaluations.some(e=>Object.values(e.rows).some(row=>row.raw_value!=null))));
   console.log(JSON.stringify(metrics));
  }finally{reader.close();}
  assert.deepEqual(fs.readFileSync(file),before);
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});

test('coverage research checks both canonical modes and preserves SQLite bytes',async()=>{
 const {inspectCore8Coverage}=await import('../scripts/pc-writer/fund-flow-core8-coverage-research.mjs');
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'core8-coverage-'));
 const file=path.join(dir,'input.sqlite');
 try{
  const db=new DatabaseSync(file);
  db.exec('CREATE TABLE market_input_batches_v1(batch_key TEXT PRIMARY KEY,body TEXT,stored_at INTEGER)');
  const rows=Array.from({length:400},(_,i)=>({observationDate:new Date(Date.UTC(2019,0,2+i*7)).toISOString().slice(0,10),value:100+i}));
  db.prepare('INSERT INTO market_input_batches_v1 VALUES(?,?,?)').run('fundFlowCore8:2026-12-22',JSON.stringify({method:'FUND_FLOW_CORE8_R1',series:{WRMFNS:rows,DPSACBW027SBOG:rows}}),1);
  db.close();
  const before=fs.readFileSync(file);
  const report=await inspectCore8Coverage(file);
  assert.equal(report.publicationAllowed,false);
  assert.equal(Object.keys(report.batches).length,6);
  assert.equal(report.batches.fundFlowCore8.series.WRMFNS.count,400);
  assert.equal(report.batches.macro.present,false);
  assert.deepEqual(Object.keys(report.reports),['phase1','core']);
  for(const windows of Object.values(report.reports)){
   assert.deepEqual(windows.map(w=>w.evaluations),[9,52,9,55]);
   assert.ok(windows.some(w=>w.validScores>0));
   assert.ok(windows.every(w=>Object.keys(w.components).length===8));
  }
  assert.deepEqual(fs.readFileSync(file),before);
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
