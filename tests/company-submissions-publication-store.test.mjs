import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {createHash} from 'node:crypto';
import {createCompanySubmissionsPublicationStore,publishStoredCompanySubmissions} from '../scripts/pc-writer/company-submissions-publication-store.mjs';
import {IONQ_SUBMISSIONS_IDENTITY,IONQ_SUBMISSIONS_KEY} from '../lib/ionq-submissions-public.mjs';
const now=Date.parse('2026-12-11T12:00:00Z'),identity={...IONQ_SUBMISSIONS_IDENTITY,asOf:'2026-12-11',sourceSymbols:['IONQ']};
const doc={cik:1824920,name:'Fixture',tickers:['IONQ'],exchanges:['NYSE'],filings:{recent:{accessionNumber:['0001193125-26-000001'],filingDate:['2026-12-10'],form:['8-K'],primaryDocument:['filing.htm']},files:[]}};
const hash=b=>createHash('sha256').update(b).digest('hex');
function setup(t){
 const pcHome=fs.mkdtempSync(path.join(fs.realpathSync.native(os.tmpdir()),'zgmini-submission-pub-'));
 t.after(()=>fs.rmSync(pcHome,{recursive:true,force:true}));
 const folder=path.join(pcHome,'ionq-submissions-intake');fs.mkdirSync(folder);
 const target=path.join(folder,'CIK0001824920.json'),ledger=path.join(pcHome,'ionq-submissions-publication-ledger.json'),raw=Buffer.from(JSON.stringify(doc));fs.writeFileSync(target,raw);
 const args={pcHome,target,identity,now,coreDb:'fixture'};
 let row=null,writes=0;
 args.remote={query:async(db,sql,params)=>{assert.equal(db,'fixture');assert.match(sql,/^SELECT /);assert.deepEqual(params,[IONQ_SUBMISSIONS_KEY]);return {results:row?[row]:[]};},
 request:async(db,batch)=>{assert.equal(db,'fixture');assert.equal(batch.length,1);const pending=JSON.parse(fs.readFileSync(ledger));assert.equal(pending.status,'SUBMITTING');writes++;const p=batch[0].params;assert.equal(p[0],IONQ_SUBMISSIONS_KEY);row={body:p[1],stored_at:p[2]};return [{}];}};
 return {args,target,ledger,raw,store:()=>createCompanySubmissionsPublicationStore(args),run:()=>publishStoredCompanySubmissions(args),get row(){return row;},set row(v){row=v;},get writes(){return writes;}};
}
const record=(status='UNCHANGED')=>({schema:'ZGMINI_COMPANY_SUBMISSIONS_PUBLICATION_LEDGER_V1',key:IONQ_SUBMISSIONS_KEY,status,sourceSha256:'a'.repeat(64)});
test('existing exact raw source and read-only creation',t=>{const m=setup(t),s=m.store();assert.equal(s.readSource().sha256,hash(m.raw));assert.equal(s.isSourceCurrent(hash(m.raw)),true);assert.equal(s.readLedger(),null);assert.equal(fs.existsSync(m.ledger),false);});
test('actual local ledger and mock D1 insert then unchanged',async t=>{const m=setup(t);assert.equal((await m.run()).status,'VERIFIED');assert.equal(JSON.parse(fs.readFileSync(m.ledger)).status,'VERIFIED');assert.equal((await m.run()).status,'UNCHANGED');assert.equal(m.writes,1);assert.deepEqual(fs.readFileSync(m.target),m.raw);});
test('missing retained source does not create ledger',async t=>{const m=setup(t);fs.unlinkSync(m.target);assert.equal((await m.run()).status,'SKIPPED_SOURCE_MISSING');assert.equal(m.writes,0);assert.equal(fs.existsSync(m.ledger),false);});
test('invalid raw identity preserved',async t=>{const m=setup(t);fs.writeFileSync(m.target,JSON.stringify({...doc,cik:1}));assert.equal((await m.run()).status,'SKIPPED_SOURCE_MISSING');assert.equal(m.writes,0);});
test('wrong target rejected',t=>{const m=setup(t);assert.throws(()=>createCompanySubmissionsPublicationStore({...m.args,target:m.ledger}),/SCOPE_INVALID/);});
test('source mutation invalidates exact digest',t=>{const m=setup(t),s=m.store();const v=s.readSource();fs.appendFileSync(m.target,' ');assert.equal(s.isSourceCurrent(v.sha256),false);});
test('ledger must be read before write',t=>{const m=setup(t);assert.throws(()=>m.store().saveLedger(record()),/LEDGER_SCOPE/);});
test('changed ledger preserved',t=>{const m=setup(t),s=m.store();assert.equal(s.readLedger(),null);fs.writeFileSync(m.ledger,'{}');assert.throws(()=>s.saveLedger(record()),/LEDGER_CHANGED/);assert.equal(fs.readFileSync(m.ledger,'utf8'),'{}');});
test('rename failure prevents mock write',async t=>{const m=setup(t);m.args.rename=()=>{throw Error('fixture rename');};await assert.rejects(m.run(),/fixture rename/);assert.equal(m.writes,0);assert.equal(fs.existsSync(m.ledger),false);});
test('unknown write persisted across reopened adapter and no replay',async t=>{const m=setup(t);let attempts=0;m.args.remote.request=async()=>{attempts++;throw Error('lost');};assert.equal((await m.run()).status,'OUTCOME_UNKNOWN_PRESERVED');assert.equal(JSON.parse(fs.readFileSync(m.ledger)).status,'SUBMITTING');assert.equal((await m.run()).status,'OUTCOME_UNKNOWN_PRESERVED');assert.equal(attempts,1);const pending=JSON.parse(fs.readFileSync(m.ledger));m.row={body:pending.body,stored_at:pending.storedAt};assert.equal((await m.run()).status,'RECONCILED');assert.equal(attempts,1);});
test('hardlinked source rejected',t=>{const m=setup(t);fs.linkSync(m.target,path.join(m.args.pcHome,'other.json'));assert.throws(()=>m.store().readSource(),/FILE_UNSAFE/);});
test('hardlinked ledger rejected without replacement',t=>{const m=setup(t);fs.writeFileSync(m.ledger,JSON.stringify(record()));fs.linkSync(m.ledger,path.join(m.args.pcHome,'other.json'));assert.throws(()=>m.store().readLedger(),/FILE_UNSAFE/);});
