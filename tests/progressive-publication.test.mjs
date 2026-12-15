import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
import {createHash} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {progressivePublication,auxiliaryInputCheckpoint,projectWriterChildOutcome} from '../scripts/pc-writer/progressive-publication.mjs';
async function cycle({enabled=true,exit=0,before='a',after='a'}={}){
 const calls=[];let reads=0;
 const result=await progressivePublication({enabled,publish:async({early})=>{calls.push(early?'early':'final');return {status:early?exit:0};},collectAuxiliary:async()=>{calls.push('auxiliary');return {status:'DONE'};},checkpoint:()=>++reads===1?before:after});
 return {calls,result};
}
test('valid stored score publishes before auxiliary collection and unchanged inputs skip duplicate publication',async()=>{
 const {calls,result}=await cycle();assert.deepEqual(calls,['early','auxiliary']);assert.equal(result.progressive.finalSkipped,true);assert.equal(result.publication.status,0);
});
test('changed auxiliary inputs trigger a second publication after storage',async()=>{
 const {calls,result}=await cycle({after:'b'});assert.deepEqual(calls,['early','auxiliary','final']);assert.equal(result.progressive.finalSkipped,false);
});
test('unknown checkpoints never suppress the normal publisher',async()=>{
 for(const args of [{before:null},{after:null}])assert.deepEqual((await cycle(args)).calls,['early','auxiliary','final']);
});
test('early failure retains normal publication/recovery and disabled lanes preserve original ordering',async()=>{
 assert.deepEqual((await cycle({exit:1})).calls,['early','auxiliary','final']);
 assert.deepEqual((await cycle({enabled:false})).calls,['auxiliary','final']);
});
test('auxiliary exceptions and unreadable checkpoints preserve the normal publication path',async()=>{
 const calls=[];
 const result=await progressivePublication({enabled:true,publish:async({early})=>{calls.push(early?'early':'final');return {status:0};},checkpoint:()=>{throw Error('SQLITE_BUSY');},collectAuxiliary:()=>{throw Error('AUXILIARY_FAILED');}});
 assert.deepEqual(calls,['early','final']);assert.equal(result.progressive.auxiliaryStatus,'FAILED_PREVIOUS_INPUTS_PRESERVED');assert.equal(result.progressive.finalSkipped,false);
});
test('checkpoint reads actual stored outputs and supply inputs without DB initialization or writes',()=>{
 const base=fs.mkdtempSync(path.join(os.tmpdir(),'zg-progressive-'));fs.mkdirSync(path.join(base,'storage'));
 assert.equal(auxiliaryInputCheckpoint(base),null);assert.equal(fs.existsSync(path.join(base,'storage','core.sqlite')),false);
 const db=new DatabaseSync(path.join(base,'storage','core.sqlite'));
 db.exec('CREATE TABLE public_feed_snapshots_v1(kind TEXT,feed_key TEXT,snapshot_key TEXT,body TEXT,stored_at INTEGER)');
 db.prepare('INSERT INTO public_feed_snapshots_v1 VALUES(?,?,?,?,?)').run('output','sector','current','{}',1);db.close();
 const a=auxiliaryInputCheckpoint(base);assert.equal(typeof a,'string');assert.equal(auxiliaryInputCheckpoint(base),a);
 const write=new DatabaseSync(path.join(base,'storage','core.sqlite'));write.exec('UPDATE public_feed_snapshots_v1 SET stored_at=2');write.close();
 assert.notEqual(auxiliaryInputCheckpoint(base),a);
 const b=auxiliaryInputCheckpoint(base);fs.mkdirSync(path.join(base,'supply-r10'));fs.writeFileSync(path.join(base,'supply-r10','inputs.json'),'{}');assert.notEqual(auxiliaryInputCheckpoint(base),b);
 const c=auxiliaryInputCheckpoint(base);fs.mkdirSync(path.join(base,'asset-r10-alpaca'));fs.writeFileSync(path.join(base,'asset-r10-alpaca','incremental-checkpoint.json'),'{"through":"2026-10-20"}');assert.equal(auxiliaryInputCheckpoint(base),c);
});

test('Core progressive timing distinguishes early, auxiliary and final Writer without changing results',async()=>{
 const unchanged=await cycle();
 const t=unchanged.result.progressive.stageTiming;
 assert.equal(t.scope,'MONOTONIC_CORE_PROGRESSIVE_PUBLICATION_ONLY');
 assert.equal(t.finalPublicationMs,0);
 for(const key of ['totalMs','earlyPublicationMs','auxiliaryMs','checkpointMs'])
  assert.ok(Number.isFinite(t[key])&&t[key]>=0);
 assert.ok(t.totalMs>=t.earlyPublicationMs+t.auxiliaryMs+t.checkpointMs);
 assert.deepEqual(unchanged.calls,['early','auxiliary']);

 const changed=await cycle({after:'b'});
 assert.equal(changed.result.progressive.finalSkipped,false);
 assert.ok(Number.isFinite(changed.result.progressive.stageTiming.finalPublicationMs));
 assert.deepEqual(changed.calls,['early','auxiliary','final']);

 const disabled=await cycle({enabled:false});
 assert.equal(disabled.result.progressive.stageTiming.earlyPublicationMs,null);
 assert.ok(disabled.result.progressive.stageTiming.finalPublicationMs>=0);
 assert.deepEqual(disabled.calls,['auxiliary','final']);
});


test('preserves separate early and final Writer receipts in the Core progressive receipt',async()=>{
 const early={schema:'CORE_WRITER_CHILD_OUTCOME_V1',receiptState:'READY',
  receiptStatus:'VERIFIED_WITH_GAPS',coreCycleMatches:true,sourceMatches:true,
  failureCount:1,failures:[{id:'market-publication',reason:'D1_READBACK_FAILED'}]};
 const final={schema:'CORE_WRITER_CHILD_OUTCOME_V1',receiptState:'READY',
  receiptStatus:'VERIFIED',coreCycleMatches:true,sourceMatches:true,
  failureCount:0,failures:[]};
 const result=await progressivePublication({
  enabled:true,
  publish:async({early:initial})=>({status:initial?1:0,writerOutcome:initial?early:final}),
  collectAuxiliary:async()=>({status:'DONE'}),
  checkpoint:()=>null,
 });
 assert.deepEqual(result.progressive.earlyWriterOutcome,early);
 assert.deepEqual(result.progressive.finalWriterOutcome,final);
 assert.equal(result.progressive.earlyExit,1);
 assert.equal(result.publication.status,0);
});

test('projects only bound Writer receipt fields and strips raw failure text',()=>{
 const secret='PRIVATE_TOKEN_VALUE_DO_NOT_RETURN';
 const stdout=Buffer.from([
  'Writer log line',
  JSON.stringify({source:'a'.repeat(40),coreCycleId:'12345678-1234-4234-8234-123456789012',
   status:'VERIFIED_WITH_GAPS',error:'LOCAL_PUBLICATION_FAILED',
   failures:[{id:'market-publication',reason:'D1_READBACK_FAILED',message:secret}],
   message:secret}),
  '',
 ].join('\n'));
 const result=projectWriterChildOutcome({status:1,signal:null,stdout,stderr:secret},{
  expectedSource:'a'.repeat(40),expectedCoreCycleId:'12345678-1234-4234-8234-123456789012',
 });
 assert.equal(result.receiptState,'READY');
 assert.equal(result.receiptStatus,'VERIFIED_WITH_GAPS');
 assert.equal(result.coreCycleMatches,true);
 assert.equal(result.sourceMatches,true);
 assert.equal(result.failureCount,1);
 assert.deepEqual(result.failures,[{id:'market-publication',reason:'D1_READBACK_FAILED'}]);
 assert.equal(result.processExitCode,1);
 assert.equal(JSON.stringify(result).includes(secret),false);
 assert.equal(JSON.stringify(result).includes('message'),false);
});

test('marks Writer receipt identity mismatch and hashes unknown failure tokens',()=>{
 const unknown='PRIVATE_FAILURE_TOKEN_VALUE';
 const stdout=Buffer.from(JSON.stringify({
  source:'b'.repeat(40),coreCycleId:'22345678-1234-4234-8234-123456789012',
  status:'FAILED',failures:[{id:'market-publication',reason:unknown}],
 }));
 const result=projectWriterChildOutcome({status:1,stdout},{
  expectedSource:'a'.repeat(40),expectedCoreCycleId:'12345678-1234-4234-8234-123456789012',
 });
 assert.equal(result.sourceMatches,false);
 assert.equal(result.coreCycleMatches,false);
 assert.deepEqual(result.failures[0],{
  id:'market-publication',reason:'UNCLASSIFIED_FAILURE',
  reasonSha256:createHash('sha256').update(unknown,'utf8').digest('hex')
 });
 assert.equal(JSON.stringify(result).includes(unknown),false);
});

test('unavailable or oversized Writer stdout is classified without exposing bytes',()=>{
 const missing=projectWriterChildOutcome({status:1,stdout:null});
 assert.equal(missing.receiptState,'UNAVAILABLE');
 const oversized=projectWriterChildOutcome({status:1,stdout:Buffer.alloc(8*1024*1024+1,0x61)});
 assert.equal(oversized.receiptState,'OVERSIZED');
 assert.equal(Object.hasOwn(oversized,'stdoutSha256'),false);
});
