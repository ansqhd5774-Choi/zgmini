import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {inspectEarningsSavedFileState2258} from '../scripts/pc-writer/earnings-r5-saved-file-state-2258.mjs';

function fixture(t){
 const base=fs.mkdtempSync(path.join(os.tmpdir(),'earnings-saved-files-2258-'));
 t.after(()=>fs.rmSync(base,{recursive:true,force:true}));
 const write=(name,value)=>fs.writeFileSync(path.join(base,name),JSON.stringify(value));
 return {base,write};
}
test('both saved Writer evidence files are independently readable',t=>{
 const f=fixture(t);
 f.write('local-writer-last-run.json',{status:'VERIFIED'});
 f.write('local-market-result.json',{status:'SUCCESS'});
 const r=inspectEarningsSavedFileState2258({base:f.base});
 assert.equal(r.status,'READY');
 assert.equal(r.files.writer.status,'READY');
 assert.equal(r.files.market.status,'READY');
 assert.equal(r.providerCalls,0);
 assert.equal(r.productionWrites,0);
 assert.equal(r.d1Writes,0);
 assert.equal(Object.hasOwn(r.files.writer,'content'),false);
});
test('missing market result is distinguished from a readable Writer report',t=>{
 const f=fixture(t);
 f.write('local-writer-last-run.json',{status:'VERIFIED'});
 const r=inspectEarningsSavedFileState2258({base:f.base});
 assert.equal(r.status,'PARTIAL');
 assert.equal(r.files.writer.status,'READY');
 assert.equal(r.files.market.status,'MISSING');
});
test('malformed JSON is distinguished from a missing file',t=>{
 const f=fixture(t);
 f.write('local-writer-last-run.json',{status:'VERIFIED'});
 fs.writeFileSync(path.join(f.base,'local-market-result.json'),'{broken');
 const r=inspectEarningsSavedFileState2258({base:f.base});
 assert.equal(r.files.market.status,'INVALID_JSON');
});
test('symbolic links are not accepted as saved evidence files',t=>{
 const f=fixture(t);
 f.write('local-writer-last-run.json',{status:'VERIFIED'});
 f.write('market-source.json',{status:'SUCCESS'});
 try{fs.symlinkSync(path.join(f.base,'market-source.json'),path.join(f.base,'local-market-result.json'));}
 catch(error){t.skip('Symbolic link creation is unavailable in this environment: '+error.code);return;}
 const r=inspectEarningsSavedFileState2258({base:f.base});
 assert.equal(r.files.market.status,'SYMLINK');
});
test('an unavailable base path is reported separately',t=>{
 const r=inspectEarningsSavedFileState2258({base:path.join(os.tmpdir(),'missing-2258-'+Date.now())});
 assert.equal(r.status,'STATE_UNKNOWN');
 assert.equal(r.code,'EARNINGS_SAVED_EVIDENCE_ROOT_MISSING');
});
test('invalid base arguments fail closed',()=>{
 const r=inspectEarningsSavedFileState2258({});
 assert.equal(r.status,'STATE_UNKNOWN');
 assert.equal(r.code,'EARNINGS_SAVED_EVIDENCE_BASE_INVALID');
});

test('per-file checks work with exact read grants and no base directory access',t=>{
 const f=fixture(t);
 const pc=path.join(f.base,'pc-writer');
 fs.mkdirSync(pc);
 const writerFile=path.join(pc,'local-writer-last-run.json');
 const marketFile=path.join(pc,'local-market-result.json');
 f.write('local-writer-last-run.json',{status:'VERIFIED'});
 f.write('local-market-result.json',{status:'SUCCESS'});
 fs.copyFileSync(path.join(f.base,'local-writer-last-run.json'),writerFile);
 fs.copyFileSync(path.join(f.base,'local-market-result.json'),marketFile);
 const r=inspectEarningsSavedFileState2258({writerFile,marketFile});
 assert.equal(r.status,'READY');
 assert.equal(r.files.writer.status,'READY');
 assert.equal(r.files.market.status,'READY');
});
