import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {readApprovedCoreSubmissionFromZip,APPROVED_CORE_COLLECTION} from '../scripts/pc-writer/company-submissions-core-bridge.mjs';
test('Core fallback denies unapproved identities before storage reads',async()=>{
 await assert.rejects(readApprovedCoreSubmissionFromZip({base:'/tmp',identity:{cik:'0001824920',ticker:'IONQ'}}),/CORE_ZIP_SCOPE_UNAPPROVED/);
});
test('Core approved individual document is preferred without ZIP extraction',async()=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'core-zip-'));
 try{
  const dir=path.join(root,'manual-input','e1-r5','incoming','submissions');fs.mkdirSync(dir,{recursive:true});
  fs.writeFileSync(path.join(dir,'CIK0001838359.json'),JSON.stringify({cik:1838359,tickers:['RGTI'],filings:{recent:{accessionNumber:[]}}}));
  const result=await readApprovedCoreSubmissionFromZip({base:root,identity:APPROVED_CORE_COLLECTION[0]});
  assert.equal(result.status,'INDIVIDUAL_VERIFIED');
  assert.equal(result.document.cik,1838359);
  assert.deepEqual(fs.readdirSync(dir),['CIK0001838359.json']);
 } finally{fs.rmSync(root,{recursive:true,force:true});}
});
test('Core invalid individual document fails closed and does not read ZIP',async()=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'core-zip-'));
 try{
  const dir=path.join(root,'manual-input','e1-r5','incoming','submissions');fs.mkdirSync(dir,{recursive:true});
  fs.writeFileSync(path.join(dir,'CIK0001838359.json'),JSON.stringify({cik:1838359,tickers:['OTHER']}));
  await assert.rejects(readApprovedCoreSubmissionFromZip({base:root,identity:APPROVED_CORE_COLLECTION[0]}),/CORE_ZIP_IDENTITY_INVALID/);
 }finally{fs.rmSync(root,{recursive:true,force:true});}
});
