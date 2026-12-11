import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {inspectRetainedCompanyRegistry} from '../scripts/research/company-stored-registry-readonly.mjs';
const doc=(cik,tickers,exchanges)=>({cik:Number(cik),name:'Fixture',tickers,exchanges,filings:{recent:{accessionNumber:['0001193125-26-000001'],filingDate:['2020-01-01'],form:['8-K'],primaryDocument:['filing.htm']},files:[]}});
function setup(t){
 const base=fs.mkdtempSync(path.join(fs.realpathSync.native(os.tmpdir()),'zgmini-d248-'));
 t.after(()=>fs.rmSync(base,{recursive:true,force:true}));
 const root=path.join(base,'manual-input','e1-r5','incoming','submissions');fs.mkdirSync(root,{recursive:true});
 const put=(cik,value)=>fs.writeFileSync(path.join(root,'CIK'+cik+'.json'),JSON.stringify(value));
 return {base,root,put};
}
test('read-only inventory uses exact existing input root and excludes unrelated files',t=>{
 const {base,root,put}=setup(t);
 put('0000000001',doc(1,['AAA','AAA.B'],['NASDAQ']));
 put('0000000002',doc(2,['BBB'],['NYSE']));
 put('0000000003',doc(3,['CCC'],['NYSE','NASDAQ']));
 fs.writeFileSync(path.join(root,'unrelated.json'),'{}');
 fs.mkdirSync(path.join(root,'CIK0000000004.json'));
 const names=fs.readdirSync(root);
 const bytes=fs.readFileSync(path.join(root,'CIK0000000001.json'));
 const {registry,summary}=inspectRetainedCompanyRegistry({base});
 assert.equal(summary.storedFiles,4);assert.equal(summary.readFiles,3);
 assert.equal(summary.readErrors.REGISTRY_FILE_UNSAFE,1);
 assert.equal(summary.counts.ambiguousExchange,1);
 assert.equal(summary.counts.securities,3);assert.equal(summary.counts.issuers,2);
 assert.deepEqual(summary.byExchange,{NASDAQ:2,NYSE:1});
 assert.equal(summary.historicalReceiptInspectionPerformed,false);
 assert.equal(summary.publicationAllowed,false);assert.equal(summary.providerCalls,0);
 assert.ok(registry.securities.every(x=>x.observedAt===null&&x.evidence==='CURRENT_READBACK_ONLY'));
 assert.deepEqual(fs.readdirSync(root),names);
 assert.deepEqual(fs.readFileSync(path.join(root,'CIK0000000001.json')),bytes);
});
test('missing input root is not created',t=>{
 const base=fs.mkdtempSync(path.join(fs.realpathSync.native(os.tmpdir()),'zgmini-d248-missing-'));
 t.after(()=>fs.rmSync(base,{recursive:true,force:true}));
 assert.throws(()=>inspectRetainedCompanyRegistry({base}));
 assert.deepEqual(fs.readdirSync(base),[]);
});
