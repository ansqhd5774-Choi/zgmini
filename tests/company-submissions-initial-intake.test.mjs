import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {collectCompanySubmissionsOnce,collectIonqSubmissionsOnce} from '../scripts/pc-writer/ionq-submissions-intake.mjs';
const now=Date.parse('2026-12-11T09:30:00Z');
const identity=(ticker,cik,exchange='NASDAQ')=>({status:'RESOLVED',ticker,cik,exchange,securityKey:exchange+'|'+ticker,issuerKey:'SEC:'+cik,sourceSymbols:[ticker],asOf:'2026-12-10'});
const a=identity('ADI','0000006281'),b=identity('ADP','0000008670');
const doc=i=>({cik:Number(i.cik),name:'Fixture',tickers:[i.ticker],exchanges:[i.exchange],filings:{recent:{accessionNumber:['0001193125-26-000001'],filingDate:['2026-12-10'],form:['8-K'],primaryDocument:['filing.htm']},files:[]}});
function setup(t){
 const base=fs.mkdtempSync(path.join(fs.realpathSync.native(os.tmpdir()),'zgmini-d247-'));
 t.after(()=>fs.rmSync(base,{recursive:true,force:true}));
 const calls=[];
 const args={base,now,secSharedGuard:true,fetchImpl:async(url)=>{calls.push(url);const i=[a,b,identity('IONQ','0001824920','NYSE')].find(i=>url.endsWith('CIK'+i.cik+'.json'));assert.ok(i);return new Response(JSON.stringify(doc(i)));}};
 return {base,calls,args};
}
test('two identities use same intake with isolated files and claims',async t=>{
 const f=setup(t);
 for(const i of [a,b]){
  assert.equal((await collectCompanySubmissionsOnce({...f.args,identity:i})).status,'VERIFIED');
  assert.equal((await collectCompanySubmissionsOnce({...f.args,identity:i})).status,'ALREADY_STORED');
  const dir=path.join(f.base,'manual-input','e1-r5','incoming','submissions');
  assert.equal(JSON.parse(fs.readFileSync(path.join(dir,'CIK'+i.cik+'.json'))).cik,Number(i.cik));
  assert.ok(fs.existsSync(path.join(dir,'CIK'+i.cik+'.initial-attempt.json')));
 }
 assert.equal(f.calls.length,2);
});
test('legacy retained file and initial claim untouched',async t=>{
 const f=setup(t),i=identity('IONQ','0001824920','NYSE');
 const dir=path.join(f.base,'ionq-submissions-intake');fs.mkdirSync(dir);
 const raw=JSON.stringify(doc(i));fs.writeFileSync(path.join(dir,'CIK0001824920.json'),raw);
 fs.writeFileSync(path.join(dir,'initial-attempt.json'),'legacy');
 assert.equal((await collectIonqSubmissionsOnce(f.args)).status,'ALREADY_STORED');
 assert.equal(f.calls.length,0);
 assert.equal(fs.readFileSync(path.join(dir,'initial-attempt.json'),'utf8'),'legacy');
 assert.equal(fs.readFileSync(path.join(dir,'CIK0001824920.json'),'utf8'),raw);
});
test('guard and invalid identity refuse before fetch',async t=>{
 const f=setup(t);
 assert.equal((await collectCompanySubmissionsOnce({...f.args,identity:a,secSharedGuard:false})).status,'SEC_SHARED_GUARD_REQUIRED');
 assert.equal((await collectCompanySubmissionsOnce({...f.args,identity:{...a,cik:'../escape'}})).status,'IDENTITY_UNVERIFIED');
 assert.equal(f.calls.length,0);
 assert.deepEqual(fs.readdirSync(f.base),[]);
});
test('wrong issuer response stays uncommitted and attempt not replayed',async t=>{
 const f=setup(t);let calls=0;
 const args={...f.args,identity:a,fetchImpl:async()=>{calls++;return new Response(JSON.stringify(doc(b)));}};
 assert.equal((await collectCompanySubmissionsOnce(args)).status,'INVALID_RESPONSE');
 assert.equal((await collectCompanySubmissionsOnce(args)).status,'PREVIOUS_ATTEMPT_PRESERVED');
 assert.equal(calls,1);
 assert.equal(fs.existsSync(path.join(f.base,'manual-input','e1-r5','incoming','submissions','CIK'+a.cik+'.json')),false);
});
test('concurrent same issuer claims allow one logical request',async t=>{
 const f=setup(t),args={...f.args,identity:a};
 const results=await Promise.all([collectCompanySubmissionsOnce(args),collectCompanySubmissionsOnce(args)]);
 assert.deepEqual(results.map(x=>x.status).sort(),['PREVIOUS_ATTEMPT_PRESERVED','VERIFIED']);
 assert.equal(f.calls.length,1);
});
