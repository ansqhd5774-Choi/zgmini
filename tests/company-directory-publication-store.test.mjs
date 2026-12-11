import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createCompanyDirectoryLedger,publishStoredCompanyDirectory} from '../scripts/pc-writer/company-directory-publication-store.mjs';
import {COMPANY_DIRECTORY_KEY} from '../lib/company-public-directory.mjs';
import {companySubmissionsNamespace,projectCompanySubmissions} from '../lib/ionq-submissions-public.mjs';
const now=Date.parse('2026-12-11T12:00:00Z'),asOf='2026-12-11';
const identity={status:'RESOLVED',ticker:'AAA',cik:'0000000001',exchange:'NASDAQ',securityKey:'NASDAQ|AAA',issuerKey:'SEC:0000000001'};
const pending={schema:'ZGMINI_COMPANY_DIRECTORY_PUBLICATION_LEDGER_V1',key:COMPANY_DIRECTORY_KEY,status:'SUBMITTING',storedAt:now,body:JSON.stringify({schema:'ZGMINI_COMPANY_PUBLIC_DIRECTORY_V1',asOf,entries:[{ticker:'AAA',cik:identity.cik,exchange:'NASDAQ'}]})};
function fixture(t){
 const pcHome=fs.mkdtempSync(path.join(fs.realpathSync.native(os.tmpdir()),'zgmini-directory-'));
 t.after(()=>fs.rmSync(pcHome,{recursive:true,force:true}));
 return {pcHome,file:path.join(pcHome,'company-directory-publication-ledger.json')};
}
test('durable pending and verified records survive a new adapter',t=>{
 const f=fixture(t),a=createCompanyDirectoryLedger(f);
 assert.equal(a.readLedger(),null);a.saveLedger(pending);
 const b=createCompanyDirectoryLedger(f);
 assert.deepEqual(b.readLedger(),pending);b.saveLedger({...pending,status:'VERIFIED'});
 assert.deepEqual(createCompanyDirectoryLedger(f).readLedger(),{...pending,status:'VERIFIED'});
 assert.equal(fs.readdirSync(f.pcHome).length,1);
});
test('concurrent ledger modification and wrong scope are rejected without replacement',t=>{
 const f=fixture(t),a=createCompanyDirectoryLedger(f),b=createCompanyDirectoryLedger(f);
 a.readLedger();b.readLedger();a.saveLedger(pending);
 assert.throws(()=>b.saveLedger(pending),/LEDGER_CHANGED/);
 assert.throws(()=>a.saveLedger({...pending,key:'wrong'}),/LEDGER_SCOPE/);
 assert.deepEqual(JSON.parse(fs.readFileSync(f.file,'utf8')),pending);
});
test('hardlink ledger is rejected and no-scope call has no filesystem effects',async t=>{
 const f=fixture(t);
 assert.equal((await publishStoredCompanyDirectory({pcHome:f.pcHome,approvedPublication:[]})).status,'NO_APPROVED_SCOPE');
 assert.deepEqual(fs.readdirSync(f.pcHome),[]);
 const original=path.join(f.pcHome,'original.json');fs.writeFileSync(original,JSON.stringify(pending));fs.linkSync(original,f.file);
 assert.throws(()=>createCompanyDirectoryLedger(f).readLedger(),/FILE_UNSAFE/);
});
test('failed pending save prevents D1 write; restart reconciles only exact committed data',async t=>{
 const f=fixture(t);let writes=0,row=null;
 const body=projectCompanySubmissions({cik:identity.cik,tickers:['AAA'],exchanges:['NASDAQ'],filings:{recent:{accessionNumber:['0000000001-26-000001'],filingDate:[asOf],form:['8-K'],primaryDocument:['filing.htm']}}},asOf,identity);
 assert.ok(body);
 const remote={query:async(db,sql,[key])=>({results:key===COMPANY_DIRECTORY_KEY?(row?[row]:[]):key===companySubmissionsNamespace(identity).key?[{body:JSON.stringify(body),stored_at:now}]:[]}),request:async()=>{writes++;throw Error('unknown');}};
 const args={pcHome:f.pcHome,approvedPublication:[identity],remote,coreDb:'fixture',now};
 await assert.rejects(publishStoredCompanyDirectory({...args,rename(){throw Error('stage failure');}}),/stage failure/);assert.equal(writes,0);
 assert.equal((await publishStoredCompanyDirectory(args)).status,'OUTCOME_UNKNOWN_PRESERVED');assert.equal(writes,1);
 const saved=JSON.parse(fs.readFileSync(f.file,'utf8'));assert.equal(saved.status,'SUBMITTING');
 assert.equal((await publishStoredCompanyDirectory(args)).status,'OUTCOME_UNKNOWN_PRESERVED');assert.equal(writes,1);
 row={body:saved.body,stored_at:saved.storedAt};
 assert.equal((await publishStoredCompanyDirectory(args)).status,'RECONCILED');assert.equal(writes,1);
 assert.equal(JSON.parse(fs.readFileSync(f.file,'utf8')).status,'VERIFIED');
});
