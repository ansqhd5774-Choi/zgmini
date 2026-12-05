import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {runForwardProspectiveCycleR1} from '../scripts/pc-writer/earnings-r5-forward-prospective-cycle-r1.mjs';

function fixture(t){
 const base=fs.mkdtempSync(path.join(os.tmpdir(),'zgmini-e1-dedupe-'));t.after(()=>fs.rmSync(base,{recursive:true,force:true}));
 const e1=path.join(base,'manual-input/e1-r5');
 for(const name of ['sec-guidance-r17/checkpoint.json','sec-guidance-r17/historical-backfill-r1.json','reports/e1-r5-sec-history-backfill-last.json','cfo-survey-r1/releases.json','incoming/companyfacts/a.json','sec-guidance-r17/documents/a.txt']){const file=path.join(e1,name);fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,'{}');}
 const ledgerFile=path.join(e1,'forward-shadow-r1/snapshots.json');fs.mkdirSync(path.dirname(ledgerFile),{recursive:true});
 const old={snapshotId:'retained-1',snapshotDate:'2026-12-04',recordedAt:'2026-12-04T00:00:00Z'};fs.writeFileSync(ledgerFile,JSON.stringify({snapshots:[old]}));
 const calls={g4:0,cross:0,readiness:0,snapshot:0};
 const options={base,now:'2026-12-04T19:00:00Z',validatorFingerprint:'validator-v1',
  runG4Pit:()=>{calls.g4++;return {status:'STORED',snapshot:{snapshotId:'g4',snapshotDate:'2026-12-04'},snapshotCount:1};},
  runEarningsR5SecCrossFilingAudit:()=>{calls.cross++;return {report:{status:'PASS'}};},
  runForwardReadinessR3:()=>{calls.readiness++;return {report:{rawComponentsReady:true,status:'RAW_READY_VALIDATION_PENDING'}};},
  runForwardShadowSnapshotR1:()=>{calls.snapshot++;return {status:'NOOP',snapshot:old,snapshotCount:1,ledgerFile};}};
 return {base,e1,ledgerFile,calls,options,run:()=>runForwardProspectiveCycleR1(options),lastRunFile:path.join(base,'local-earnings-r5-forward-prospective-last-run.json')};
}
test('SNAPSHOT_NOOP marks the validated input and repeated scheduler invocations do not repeat heavy work',t=>{
 const f=fixture(t);assert.equal(f.run().status,'SNAPSHOT_NOOP');
 for(let i=0;i<4;i++){const r=f.run();assert.equal(r.status,'NOOP_UNCHANGED');assert.equal(r.decision.reason,'UNCHANGED_PROCESSED_INPUT');assert.equal(r.networkCalls,0);}
 assert.deepEqual(f.calls,{g4:1,cross:1,readiness:1,snapshot:1});assert.equal(JSON.parse(fs.readFileSync(f.ledgerFile)).snapshots[0].recordedAt,'2026-12-04T00:00:00Z');
});
test('a changed SEC input reruns validation once',t=>{const f=fixture(t);f.run();fs.appendFileSync(path.join(f.e1,'sec-guidance-r17/documents/a.txt'),'changed');assert.equal(f.run().status,'SNAPSHOT_NOOP');f.run();assert.equal(f.calls.cross,2);});
test('an existing nested companyfacts file change refreshes G4 without repeating SEC validation',t=>{
 const f=fixture(t);f.run();fs.appendFileSync(path.join(f.e1,'incoming/companyfacts/a.json'),' ');f.run();assert.equal(f.calls.g4,2);assert.equal(f.calls.cross,1);
});
test('market SQLite changes refresh G4 independently of SEC validation',t=>{
 const f=fixture(t);f.run();fs.mkdirSync(path.join(f.base,'storage'));fs.writeFileSync(path.join(f.base,'storage/core.sqlite-wal'),'changed');f.run();assert.equal(f.calls.g4,2);assert.equal(f.calls.cross,1);
});
test('a market-only update reuses SEC/BEA/CFO components instead of rereading the large companyfacts corpus',t=>{
 const f=fixture(t);let secReads=0,beaReads=0,cfoReads=0;
 f.options.runG4Pit=({readers})=>{
  f.calls.g4++;
  const sec=readers.sec?readers.sec():(secReads++,{S1:{value:1,sourceHash:'sec'},S2:{value:2,sourceHash:'sec'}});
  const s6=readers.s6?readers.s6():(beaReads++,{value:6});
  const cfo=readers.s12b?readers.s12b():(cfoReads++,{value:12});
  return {status:'STORED',snapshot:{state:{...sec,S6:s6,S12B:cfo}}};
 };
 f.run();fs.mkdirSync(path.join(f.base,'storage'));fs.writeFileSync(path.join(f.base,'storage/core.sqlite-wal'),'market update');f.run();
 assert.deepEqual({secReads,beaReads,cfoReads},{secReads:1,beaReads:1,cfoReads:1});assert.equal(f.calls.g4,2);assert.equal(f.calls.cross,1);
 fs.appendFileSync(path.join(f.e1,'incoming/companyfacts/a.json'),'changed');f.run();assert.equal(secReads,2);assert.equal(beaReads,1);assert.equal(cfoReads,1);
});
test('new UTC day and validator change each cause a fresh validation',t=>{
 const f=fixture(t);f.run();f.options.now='2026-12-05T00:00:00Z';f.run();assert.equal(f.calls.cross,2);f.options.validatorFingerprint='validator-v2';f.run();assert.equal(f.calls.cross,3);
});
test('failed audits are never acknowledged as successfully processed',t=>{
 const f=fixture(t);f.options.runEarningsR5SecCrossFilingAudit=()=>{f.calls.cross++;return {report:{status:'FAIL'}};};
 assert.equal(f.run().status,'CROSS_AUDIT_NOT_READY');assert.equal(f.run().processedInputs,undefined);assert.equal(f.calls.cross,2);
});
test('failed G4 can retry without forcing heavy SEC validation to repeat',t=>{
 const f=fixture(t);f.options.runG4Pit=()=>{f.calls.g4++;if(f.calls.g4===1)throw Error('G4_FAILED');return {status:'NOOP'};};
 f.run();f.run();f.run();assert.equal(f.calls.g4,2);assert.equal(f.calls.cross,1);
});
test('input changed while validating is not acknowledged and is validated again',t=>{
 const f=fixture(t);f.options.runEarningsR5SecCrossFilingAudit=()=>{f.calls.cross++;if(f.calls.cross===1)fs.appendFileSync(path.join(f.e1,'sec-guidance-r17/documents/a.txt'),'concurrent');return {report:{status:'PASS'}};};
 assert.equal(f.run().processedInputs,undefined);assert.ok(f.run().processedInputs);assert.equal(f.calls.cross,2);
});
test('a deleted snapshot ledger and a partial prior report cannot suppress validation',t=>{
 const f=fixture(t);f.run();fs.unlinkSync(f.ledgerFile);f.run();assert.equal(f.calls.cross,2);fs.writeFileSync(f.lastRunFile,'{');f.run();assert.equal(f.calls.cross,3);
});
