import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {readRetainedCompanyForm4} from '../scripts/research/company-v4-retained-form4.mjs';
import {fetchForm4Aggregate} from '../scripts/research/company-v4-targeted.mjs';

const cik='0001838359',accession='0001838359-26-000123',file='ownership.xml';
const request={cik,accession,file},asOf='2027-01-02';
const xml=(issuer=cik,shares='12.5')=>`<ownershipDocument><documentType>4</documentType><periodOfReport>2026-12-28</periodOfReport><issuer><issuerCik>${issuer}</issuerCik></issuer><reportingOwner><reportingOwnerId><rptOwnerCik>456</rptOwnerCik></reportingOwnerId></reportingOwner><nonDerivativeTable><nonDerivativeTransaction><transactionDate><value>2026-12-28</value></transactionDate><transactionCoding><transactionCode>P</transactionCode></transactionCoding><transactionAmounts><transactionShares><value>${shares}</value></transactionShares><transactionAcquiredDisposedCode><value>A</value></transactionAcquiredDisposedCode></transactionAmounts></nonDerivativeTransaction></nonDerivativeTable></ownershipDocument>`;
const submissions={filings:{recent:{form:['4'],accessionNumber:[accession],acceptanceDateTime:['2026-12-29T16:00:00Z'],filingDate:['2026-12-29'],primaryDocument:[file]}}};
function fixture(t){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'v4-retained-form4-'));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const store=body=>{
  const sha=createHash('sha256').update(body).digest('hex');
  const target=path.join(dir,`CIK${cik}.form4-${accession}-${file}-${sha}.xml`);
  fs.writeFileSync(target,body);return target;
 };
 return {dir,store,aggregate:()=>fetchForm4Aggregate(submissions,cik,asOf,40,r=>readRetainedCompanyForm4(dir,r))};
}
test('stored collector naming and SHA feed the existing aggregate without network or mutation',async t=>{
 const f=fixture(t),body=xml(),target=f.store(body),before=fs.readFileSync(target);
 const previous=globalThis.fetch;let calls=0;
 globalThis.fetch=async()=>{calls++;throw Error('NETWORK_FORBIDDEN');};
 t.after(()=>{globalThis.fetch=previous;});
 assert.equal(readRetainedCompanyForm4(f.dir,request),body);
 const result=await f.aggregate();
 assert.equal(result.status,'READY');assert.equal(result.buy_count,1);assert.equal(result.buy_shares,12.5);
 assert.equal(result.sell_count,0);assert.equal(result.fetchedCount,1);assert.equal(calls,0);
 assert.deepEqual(fs.readFileSync(target),before);assert.equal(fs.readdirSync(f.dir).length,1);
});
test('missing retained evidence remains MISSING with null counts',async t=>{
 const f=fixture(t);assert.throws(()=>readRetainedCompanyForm4(f.dir,request),/V4_FORM4_STORED_MISSING/);
 const result=await f.aggregate();assert.equal(result.status,'MISSING');assert.equal(result.buy_count,null);assert.equal(result.sell_count,null);
});
test('changed bytes under an unchanged evidence hash cannot produce READY',async t=>{
 const f=fixture(t),target=f.store(xml());fs.writeFileSync(target,xml(cik,'13.5'));
 assert.throws(()=>readRetainedCompanyForm4(f.dir,request),/V4_FORM4_STORED_HASH_MISMATCH/);
 assert.equal((await f.aggregate()).status,'MISSING');
});
test('multiple valid byte versions of the same filing are ambiguous',async t=>{
 const f=fixture(t);f.store(xml());f.store(xml(cik,'20'));
 assert.throws(()=>readRetainedCompanyForm4(f.dir,request),/V4_FORM4_STORED_AMBIGUOUS/);
 assert.equal((await f.aggregate()).status,'MISSING');
});
test('existing aggregation rejects a hash-valid XML for a different issuer',async t=>{
 const f=fixture(t);f.store(xml('0000000123'));
 assert.equal((await f.aggregate()).status,'MISSING');
});
test('invalid identity and path traversal are rejected before a filesystem read',()=>{
 for(const r of [{...request,cik:'bad'},{...request,accession:'bad'},{...request,file:'../ownership.xml'},{...request,file:'nested/ownership.xml'}])assert.throws(()=>readRetainedCompanyForm4(path.resolve('missing-v4-form4'),r),/V4_FORM4_STORED_SCOPE_INVALID/);
 assert.throws(()=>readRetainedCompanyForm4('relative',request),/V4_FORM4_STORED_SCOPE_INVALID/);
});
test('hard-linked retained evidence is not accepted',t=>{
 const f=fixture(t),target=f.store(xml());fs.linkSync(target,path.join(f.dir,'second-link.xml'));
 assert.throws(()=>readRetainedCompanyForm4(f.dir,request),/V4_FORM4_STORED_FILE_UNSAFE/);
});
test('redirected evidence directories are rejected without altering their contents',t=>{
 const f=fixture(t);f.store(xml());const link=f.dir+'-junction';
 try{fs.symlinkSync(f.dir,link,process.platform==='win32'?'junction':'dir');}
 catch(e){if(['EPERM','EACCES'].includes(e.code)){t.skip('Directory link creation not permitted');return;}throw e;}
 t.after(()=>fs.unlinkSync(link));
 assert.throws(()=>readRetainedCompanyForm4(link,request),/V4_FORM4_STORED_DIRECTORY_UNSAFE/);
 assert.equal(fs.readdirSync(f.dir).length,1);
});
