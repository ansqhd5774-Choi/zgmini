import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {runFscProbeOnly} from '../scripts/pc-writer/fsc-2535-cli.mjs';
import {FSC_HISTORY_KIND} from '../worker/korea-rev7-fsc-store.mjs';
test('KONEX readonly CLI preserves original SQLite bytes and returns aggregates only',async()=>{
 const base=fs.mkdtempSync(path.join(os.tmpdir(),'konex-readonly-'));
 try{
  fs.mkdirSync(path.join(base,'storage'));const file=path.join(base,'storage','core.sqlite');
  const db=new DatabaseSync(file);
  db.exec('CREATE TABLE public_feed_snapshots_v1(kind TEXT,feed_key TEXT,snapshot_key TEXT,body TEXT)');
  db.prepare('INSERT INTO public_feed_snapshots_v1 VALUES(?,?,?,?)').run(FSC_HISTORY_KIND,'raw','20261223',JSON.stringify({status:'SUCCESS',series:{date:'20261223'},marketInputs:{KONEX:{rows:[{date:'20261223',securityId:'PRIVATE-ID',close:100,high:101,low:99,changeAmount:1,shareVolume:10,tradeValue:1000,marketCap:10000,listedShares:100}]}}}));
  db.close();const before=fs.readFileSync(file);
  const r=await runFscProbeOnly(base,['--konex-replay-readonly']);
  assert.equal(r.status,'PASS');assert.equal(r.operationalWrites,0);assert.equal(r.providerCalls,0);assert.equal(r.publicationAllowed,false);assert.equal(r.result.uniqueSecurities,1);assert.equal(r.result.productionEligible,false);
  assert.ok(!JSON.stringify(r).includes('PRIVATE-ID'));assert.deepEqual(fs.readFileSync(file),before);
  await assert.rejects(runFscProbeOnly(base,['--konex-replay-readonly','extra']),/FSC_PROBE_SCOPE/);
  fs.unlinkSync(file);await assert.rejects(runFscProbeOnly(base,['--konex-replay-readonly']));assert.equal(fs.existsSync(file),false);
 }finally{fs.rmSync(base,{recursive:true,force:true});}
});

test('KONEX staged readonly CLI rejects arbitrary paths and missing database without provider calls',async()=>{
 const base=fs.mkdtempSync(path.join(os.tmpdir(),'konex-staged-readonly-'));
 try{
  const probe=()=>{throw Error('UNEXPECTED_PROVIDER_CALL');};
  await assert.rejects(runFscProbeOnly(base,['--konex-staged-replay-readonly','extra'],{probe}),/FSC_PROBE_SCOPE/);
  await assert.rejects(runFscProbeOnly(base,['--konex-staged-research-readonly','extra'],{probe}),/FSC_PROBE_SCOPE/);
  await assert.rejects(runFscProbeOnly(base,['--konex-staged-research-readonly'],{probe}),e=>!String(e).includes('UNEXPECTED_PROVIDER_CALL'));
  await assert.rejects(runFscProbeOnly(base,['--konex-staged-replay-readonly'],{probe}),e=>!String(e).includes('UNEXPECTED_PROVIDER_CALL'));
  assert.deepEqual(fs.readdirSync(base),[]);
 }finally{fs.rmSync(base,{recursive:true,force:true});}
});
import {spawnSync} from 'node:child_process';
test('actual research CLI returns a safe SQLite failure code instead of hiding the cause',()=>{
 const base=fs.mkdtempSync(path.join(os.tmpdir(),'konex-cli-failure-'));
 try{const r=spawnSync(process.execPath,['scripts/pc-writer/fsc-2535-cli.mjs','--konex-staged-research-readonly'],{encoding:'utf8',env:{...process.env,ZGMINI_PC_HOME:base}});const receipt=JSON.parse(r.stdout);assert.equal(r.status,1);assert.equal(receipt.code,'ERR_SQLITE_ERROR');assert.equal(receipt.firstFail,'FSC_ISOLATED_READONLY');assert.equal(receipt.publicationAllowed,false);assert.equal(r.stdout.includes(base),false);assert.deepEqual(fs.readdirSync(base),[]);}
 finally{fs.rmSync(base,{recursive:true,force:true});}
});
