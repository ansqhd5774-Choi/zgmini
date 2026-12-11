import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {spawn} from 'node:child_process';
import {createStoredCompanySubmissionsRefreshStore} from '../scripts/pc-writer/company-submissions-refresh-store.mjs';
const cik='0000000123',date='2026-12-10',nextDate='2026-12-11';
const old=Buffer.from('{"fixture":"old"}'),next=Buffer.from('{"fixture":"next"}');
const hash=b=>createHash('sha256').update(b).digest('hex');
const sha=hash(old),nextSha=hash(next);
const setup=(t,{missing=false}={})=>{
 const base=fs.mkdtempSync(path.join(fs.realpathSync.native(os.tmpdir()),'zgmini-submissions-store-'));
 t.after(()=>fs.rmSync(base,{recursive:true,force:true}));
 const target=path.join(base,'CIK'+cik+'.json'),state=path.join(base,'refresh-v1-'+cik);
 if(!missing)fs.writeFileSync(target,old);
 const open=()=>createStoredCompanySubmissionsRefreshStore({target,cik});
 return {base,target,state,open,store:open()};
};
const finish=(s,status='HTTP_FAILED_PRESERVED',extra={})=>s.finish(cik,date,{status,providerRequests:1,...extra});
const meta={sha256:nextSha,validator:{sha256:nextSha,etag:'"fixture-v2"'}};
test('read verifies existing bytes and does not create state',t=>{
 const m=setup(t);assert.equal(m.store.read(cik).sha256,sha);assert.deepEqual(m.store.read(cik).bytes,old);assert.equal(fs.existsSync(m.state),false);
});
test('missing source stays absent, claim does not create state',t=>{
 const m=setup(t,{missing:true});assert.equal(m.store.read(cik),null);assert.equal(m.store.claim(cik,date,sha),null);assert.equal(fs.existsSync(m.state),false);
});
test('scope, CIK, invalid date and wrong digest rejected before state',t=>{
 const m=setup(t);assert.throws(()=>createStoredCompanySubmissionsRefreshStore({target:m.target,cik:'0000000456'}));assert.throws(()=>m.store.read('0000000456'));assert.throws(()=>m.store.claim(cik,'2026-02-30',sha));assert.equal(m.store.claim(cik,date,nextSha),null);assert.equal(fs.existsSync(m.state),false);
});
test('durable same-day claim survives new instance and blocks next day while active',t=>{
 const m=setup(t);assert.equal(m.store.claim(cik,date,sha),true);assert.equal(m.open().claim(cik,date,sha),false);assert.equal(m.open().claim(cik,nextDate,sha),null);assert.equal(fs.existsSync(path.join(m.state,'active.json')),true);
});
test('verified replacement preserves exact backup, receipt, validator and releases claim',t=>{
 const m=setup(t);assert.equal(m.store.claim(cik,date,sha),true);assert.equal(m.store.compareAndReplace(cik,sha,next,meta),true);finish(m.store,'UPDATED',{sha256:nextSha,previousSha256:sha});assert.deepEqual(fs.readFileSync(m.target),next);assert.deepEqual(fs.readFileSync(path.join(m.state,'previous-'+date+'.json')),old);assert.equal(m.open().read(cik).validator.etag,'"fixture-v2"');const receipt=JSON.parse(fs.readFileSync(path.join(m.state,'result-'+date+'.json')));assert.equal(receipt.observedSha256,nextSha);assert.equal(receipt.previousSha256,sha);assert.equal(fs.existsSync(path.join(m.state,'active.json')),false);assert.equal(m.open().claim(cik,date,nextSha),false);assert.equal(m.open().claim(cik,nextDate,nextSha),true);
});
test('HTTP failure retains old bytes and consumes only attempted date',t=>{
 const m=setup(t);m.store.claim(cik,date,sha);finish(m.store);assert.deepEqual(fs.readFileSync(m.target),old);assert.equal(m.open().claim(cik,date,sha),false);assert.equal(m.open().claim(cik,nextDate,sha),true);
});
test('replacement uncertainty persists issuer-local active claim',t=>{
 const m=setup(t);m.store.claim(cik,date,sha);finish(m.store,'REPLACEMENT_OUTCOME_UNVERIFIED');assert.equal(m.open().claim(cik,date,sha),false);assert.equal(m.open().claim(cik,nextDate,sha),null);assert.deepEqual(fs.readFileSync(m.target),old);
});
test('a different issuer remains independent of an uncertain active claim',t=>{
 const m=setup(t);m.store.claim(cik,date,sha);finish(m.store,'REPLACEMENT_OUTCOME_UNVERIFIED');const c='0000000456',target=path.join(m.base,'CIK'+c+'.json');fs.writeFileSync(target,old);const other=createStoredCompanySubmissionsRefreshStore({target,cik:c});assert.equal(other.claim(c,nextDate,sha),true);
});
test('corrupt attempt marker blocks replay',t=>{
 const m=setup(t);m.store.claim(cik,date,sha);finish(m.store);fs.writeFileSync(path.join(m.state,'attempt-'+date+'.json'),'{}');assert.throws(()=>m.open().claim(cik,date,sha),/ATTEMPT_UNVERIFIED/);
});
test('CAS conflict preserves external successor and does not write backup',t=>{
 const m=setup(t);m.store.claim(cik,date,sha);fs.writeFileSync(m.target,next);assert.equal(m.store.compareAndReplace(cik,sha,old,{sha256:sha}),false);finish(m.store,'SOURCE_CHANGED_PRESERVED');assert.deepEqual(fs.readFileSync(m.target),next);assert.equal(fs.existsSync(path.join(m.state,'previous-'+date+'.json')),false);
});
test('invalid candidate digest rejected before backup or replacement',t=>{
 const m=setup(t);m.store.claim(cik,date,sha);assert.throws(()=>m.store.compareAndReplace(cik,sha,next,{sha256:sha}),/REPLACEMENT_INVALID/);assert.deepEqual(fs.readFileSync(m.target),old);assert.equal(fs.existsSync(path.join(m.state,'previous-'+date+'.json')),false);
});
test('stale validator cannot be applied to changed source hash',t=>{
 const m=setup(t);m.store.claim(cik,date,sha);m.store.compareAndReplace(cik,sha,next,meta);finish(m.store,'UPDATED',{sha256:nextSha,previousSha256:sha});fs.writeFileSync(m.target,old);assert.equal(m.open().read(cik).validator,null);
});
test('receipt collision retains active claim without overwriting evidence',t=>{
 const m=setup(t);m.store.claim(cik,date,sha);const receipt=path.join(m.state,'result-'+date+'.json');fs.writeFileSync(receipt,'prior');assert.throws(()=>finish(m.store));assert.equal(fs.readFileSync(receipt,'utf8'),'prior');assert.equal(m.open().claim(cik,nextDate,sha),null);
});
test('unexpected owner mutation blocks replacement and preserves source',t=>{
 const m=setup(t);m.store.claim(cik,date,sha);fs.writeFileSync(path.join(m.state,'active.json'),'{}');assert.throws(()=>m.store.compareAndReplace(cik,sha,next,meta),/OWNERSHIP_UNVERIFIED/);assert.deepEqual(fs.readFileSync(m.target),old);
});
test('known preservation receipt cannot lie about changed target',t=>{
 const m=setup(t);m.store.claim(cik,date,sha);fs.writeFileSync(m.target,next);assert.throws(()=>finish(m.store),/PRESERVATION_UNVERIFIED/);assert.equal(fs.existsSync(path.join(m.state,'active.json')),true);
});
test('symlinked source is rejected',t=>{
 const m=setup(t);const other=path.join(m.base,'other.json');fs.writeFileSync(other,old);fs.unlinkSync(m.target);try{fs.symlinkSync(other,m.target,'file');}
 catch(e){
  // Windows without Developer Mode / SeCreateSymbolicLinkPrivilege cannot
  // construct this fixture. Do not skip an actual store assertion failure.
  if(process.platform==='win32'&&e.code==='EPERM'&&e.syscall==='symlink'){t.skip('Windows file symlink fixture creation privilege unavailable');return;}
  throw e;
 }
 assert.throws(()=>m.store.read(cik),/FILE_UNSAFE/);
});
test('hardlinked source is rejected',t=>{
 const m=setup(t);fs.linkSync(m.target,path.join(m.base,'other.json'));assert.throws(()=>m.store.read(cik),/FILE_UNSAFE/);
});
test('symlinked or junction state directory is rejected before claim',t=>{
 const m=setup(t);const other=path.join(m.base,'other');fs.mkdirSync(other);fs.symlinkSync(other,m.state,process.platform==='win32'?'junction':'dir');assert.throws(()=>m.store.claim(cik,date,sha),/DIRECTORY_UNSAFE/);assert.deepEqual(fs.readdirSync(other),[]);
});
test('two independent processes acquire at most one claim',async t=>{
 const m=setup(t),url=new URL('../scripts/pc-writer/company-submissions-refresh-store.mjs',import.meta.url).href;
 const script='import {createStoredCompanySubmissionsRefreshStore as open} from '+JSON.stringify(url)+';const [target,cik,date,sha]=process.argv.slice(1);console.log(JSON.stringify(open({target,cik}).claim(cik,date,sha)));';
 const run=()=>new Promise((resolve,reject)=>{
  const p=spawn(process.execPath,['--input-type=module','-e',script,m.target,cik,date,sha],{stdio:['ignore','pipe','pipe']});let out='',err='';p.stdout.on('data',x=>out+=x);p.stderr.on('data',x=>err+=x);p.on('error',reject);p.on('close',code=>{try{assert.equal(code,0,err);resolve(JSON.parse(out));}catch(e){reject(e);}});
 });
 const both=await Promise.all([run(),run()]);assert.equal(both.filter(x=>x===true).length,1);assert.ok(both.some(x=>x===false||x===null));assert.equal(m.open().claim(cik,nextDate,sha),null);
});
