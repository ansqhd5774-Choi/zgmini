import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {buildCompanyRpoCandidate} from '../lib/company-rpo-candidate.mjs';
import {companyRpoNamespace} from '../lib/company-rpo-public.mjs';
import {publishCompanyRpoEffects,RPO_LEDGER_SCHEMA} from '../scripts/pc-writer/company-rpo-publication.mjs';
import {createCompanyRpoLedger,publishStoredCompanyRpo} from '../scripts/pc-writer/company-rpo-publication-store.mjs';
const identity={status:'RESOLVED',ticker:'ADI',exchange:'NASDAQ',cik:'0000006281',securityKey:'NASDAQ|ADI',issuerKey:'SEC:0000006281'};
const other={status:'RESOLVED',ticker:'ADP',exchange:'NASDAQ',cik:'0000008670',securityKey:'NASDAQ|ADP',issuerKey:'SEC:0000008670'};
const ns=companyRpoNamespace(identity),now=Date.parse('2026-12-11T12:00:00Z');
const candidate=(date,val=100,filed='2026-11-24')=>buildCompanyRpoCandidate({cik:6281,facts:{'us-gaap':{RevenueRemainingPerformanceObligation:{units:{USD:[{val,end:'2026-10-31',filed,form:'10-K',accn:'0000006281-26-000001'}]}}}}},date,identity);
function harness(){
 const s={row:null,ledger:null,requests:0,queries:0,fp:'one',mode:'ok',val:100,filed:'2026-11-24'};
 const remote={async query(db,sql,params){s.queries++;assert.equal(params[0],ns.key);assert.match(sql,/^SELECT/);if(s.mode==='readfail')throw Error('read');return {results:s.row?[s.row]:[]};},async request(db,batch){s.requests++;assert.equal(s.ledger.status,'SUBMITTING');assert.equal(batch.length,1);const {sql,params}=batch[0];if(s.mode==='noeffect')throw Error('lost');if(sql.startsWith('INSERT')){assert.equal(params[0],ns.key);if(!s.row)s.row={body:params[1],stored_at:params[2]};}else{assert.equal(params[2],ns.key);if(s.row?.body===params[3]&&s.row?.stored_at===params[4])s.row={body:params[0],stored_at:params[1]};}if(s.mode==='lost')throw Error('lost after commit');}};
 const run=(extra={})=>publishCompanyRpoEffects({identity,approvedPublication:[identity],remote,coreDb:'fixture',now,readLedger:()=>s.ledger,saveLedger:v=>{s.ledger=structuredClone(v);},fingerprint:()=>s.fp,prepare:date=>candidate(date,s.val,s.filed),...extra});
 return {s,run};
}
test('no scope, wrong scope, duplicate scope cause zero effects',async()=>{const {s,run}=harness();for(const scope of [[],[other],[identity,identity]])assert.equal((await run({approvedPublication:scope})).d1Writes,0);assert.equal(s.requests,0);assert.equal(s.queries,0);assert.equal(s.ledger,null);});
test('initial insert and exact readback, unchanged source no replay',async()=>{const {s,run}=harness();assert.equal((await run()).status,'VERIFIED');assert.equal(s.ledger.status,'VERIFIED');assert.equal((await run()).status,'UNCHANGED_SOURCE');assert.equal(s.requests,1);});
test('lost response with committed effect verifies',async()=>{const {s,run}=harness();s.mode='lost';assert.equal((await run()).status,'VERIFIED');assert.equal(s.requests,1);});
test('unknown outcome stays pending and is never replayed; exact reconciliation only',async()=>{const {s,run}=harness();s.mode='noeffect';assert.equal((await run()).d1Writes,null);assert.equal(s.ledger.status,'SUBMITTING');s.mode='ok';assert.equal((await run()).status,'OUTCOME_UNKNOWN_PRESERVED');assert.equal(s.requests,1);s.row={body:s.ledger.body,stored_at:s.ledger.storedAt};assert.equal((await run()).status,'RECONCILED');assert.equal(s.requests,1);});
test('later filing CAS update preserves prior value until verified',async()=>{const {s,run}=harness();await run();s.fp='two';s.val=200;s.filed='2026-12-01';assert.equal((await run()).status,'VERIFIED');assert.equal(JSON.parse(s.row.body).points[0].value,200);assert.equal(s.requests,2);});
test('same date conflicting value cannot replace existing data',async()=>{const {s,run}=harness();await run();s.fp='two';s.val=999;assert.equal((await run()).status,'CONFLICT_PRESERVED');assert.equal(s.requests,1);});
test('verified ledger drift and malformed remote are preserved',async()=>{const {s,run}=harness();await run();s.row=null;assert.equal((await run()).status,'VERIFIED_LEDGER_REMOTE_DRIFT_PRESERVED');s.row={body:'bad',stored_at:now};assert.equal((await run()).status,'REMOTE_INVALID_PRESERVED');assert.equal(s.requests,1);});
test('source change and missing candidate cause no write',async()=>{const {s,run}=harness();assert.equal((await run({prepare:date=>{s.fp='changed';return candidate(date);}})).status,'SKIPPED_SOURCE_CHANGED');assert.equal((await run({prepare:()=>null})).status,'SKIPPED_NOT_READY');assert.equal(s.requests,0);});
test('ledger persistence failure before request prevents write',async()=>{const {s,run}=harness();await assert.rejects(run({saveLedger:()=>{throw Error('disk');}}),/disk/);assert.equal(s.requests,0);});
function temp(t){const root=fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'rpo-test-')));t.after(()=>fs.rmSync(root,{recursive:true,force:true}));return root;}
const ledgerValue={schema:RPO_LEDGER_SCHEMA,key:ns.key,status:'SUBMITTING',storedAt:now,archiveFingerprint:'test',body:'fixture'};
test('disk ledger requires read and exact scope; writes and readback',t=>{const root=temp(t),store=createCompanyRpoLedger({pcHome:root,identity});assert.throws(()=>store.saveLedger(ledgerValue),/SCOPE/);assert.equal(store.readLedger(),null);assert.throws(()=>store.saveLedger({...ledgerValue,key:companyRpoNamespace(other).key}),/SCOPE/);store.saveLedger(ledgerValue);assert.deepEqual(store.readLedger(),ledgerValue);assert.deepEqual(fs.readdirSync(root),[ns.ledgerName]);});
test('concurrent ledger modification blocks overwrite',t=>{const root=temp(t),a=createCompanyRpoLedger({pcHome:root,identity}),b=createCompanyRpoLedger({pcHome:root,identity});a.readLedger();b.readLedger();a.saveLedger(ledgerValue);assert.throws(()=>b.saveLedger({...ledgerValue,body:'different'}),/CHANGED/);assert.deepEqual(a.readLedger(),ledgerValue);});
test('failed rename preserves existing ledger and removes temporary file',t=>{const root=temp(t),a=createCompanyRpoLedger({pcHome:root,identity});a.readLedger();a.saveLedger(ledgerValue);const b=createCompanyRpoLedger({pcHome:root,identity,rename:()=>{throw Error('rename failed');}});b.readLedger();assert.throws(()=>b.saveLedger({...ledgerValue,status:'VERIFIED'}),/rename failed/);assert.deepEqual(a.readLedger(),ledgerValue);assert.deepEqual(fs.readdirSync(root),[ns.ledgerName]);});
test('no approval exits before filesystem access',async()=>{assert.equal((await publishStoredCompanyRpo({approvedPublication:[]})).status,'NO_APPROVED_SCOPE');});
