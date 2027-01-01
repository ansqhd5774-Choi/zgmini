import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {ReadableStream} from 'node:stream/web';
import {
 APPROVED_CORE_COLLECTION,collectApprovedCoreForm4Once,collectApprovedCoreForm4,
 collectRegisteredCompanySubmissions
} from '../scripts/pc-writer/company-submissions-core-bridge.mjs';
import {fetchForm4Aggregate} from '../scripts/research/company-v4-targeted.mjs';
const identity=APPROVED_CORE_COLLECTION[0],now=Date.parse('2026-12-28T10:00:00Z');
const guard={flagState:'TRUE',rootStatus:'EXISTS_VERIFIED',ledgerStatus:'VALID'};
const accession='0001838359-26-000123',acceptedAt='2026-12-20T12:00:00Z';
const doc={cik:identity.cik,tickers:[identity.ticker],filings:{recent:{
 accessionNumber:[accession],filingDate:['2026-12-20'],form:['4'],primaryDocument:['ownership.xml'],acceptanceDateTime:[acceptedAt]
}}};
const xml=`<?xml version="1.0"?><ownershipDocument><documentType>4</documentType><periodOfReport>2026-12-19</periodOfReport><issuer><issuerCik>1838359</issuerCik></issuer><reportingOwner><reportingOwnerId><rptOwnerCik>1234567</rptOwnerCik></reportingOwnerId></reportingOwner><nonDerivativeTable><nonDerivativeTransaction><transactionDate><value>2026-12-19</value></transactionDate><transactionCoding><transactionCode>P</transactionCode></transactionCoding><transactionAmounts><transactionShares><value>100</value></transactionShares><transactionAcquiredDisposedCode><value>A</value></transactionAcquiredDisposedCode></transactionAmounts></nonDerivativeTransaction></nonDerivativeTable></ownershipDocument>`;
function fixture(){
 const base=fs.mkdtempSync(path.join(os.tmpdir(),'v4-form4-integration-'));
 const dir=path.join(base,'manual-input','e1-r5','incoming','submissions');
 fs.mkdirSync(dir,{recursive:true});
 fs.writeFileSync(path.join(dir,'CIK'+identity.cik+'.json'),JSON.stringify(doc));
 return {base,dir,dispose:()=>fs.rmSync(base,{recursive:true,force:true})};
}
const stream=(body)=>new ReadableStream({start(controller){controller.enqueue(Buffer.from(body));controller.close();}});
const response=(body,status=200)=>({status,ok:status===200,body:stream(body)});
test('Form 4 guarded adapter rejects access before any provider request',async()=>{
 let count=0;
 const got=await collectApprovedCoreForm4({identity,document:doc,guard:{},secSharedGuard:true,fetchImpl:async()=>{count++;return response(xml);},now});
 assert.equal(got.status,'SEC_SHARED_GUARD_REQUIRED');
 assert.equal(got.providerRequests,0);assert.equal(count,0);
});
test('Form 4 XML success uses injected quota transport and emits no public write',async()=>{
 let count=0;
 const got=await collectApprovedCoreForm4({identity,document:doc,guard,secSharedGuard:true,fetchImpl:async(url,init)=>{
  count++;assert.match(url,/www\.sec\.gov\/Archives\/edgar\/data\/1838359\/000183835926000123\/ownership\.xml$/);
  assert.equal(init.method,'GET');return response(xml);
 },now});
 assert.equal(count,1);assert.equal(got.providerRequests,1);assert.equal(got.status,'READY');
 assert.equal(got.buy_count,1);assert.equal(got.buy_shares,100);
 assert.equal(got.publicationAllowed,false);
});
test('Form 4 XML transport failure is MISSING, not a false READY',async()=>{
 const got=await collectApprovedCoreForm4({identity,document:doc,guard,secSharedGuard:true,fetchImpl:async()=>response('not XML'),now});
 assert.equal(got.status,'MISSING');assert.equal(got.providerRequests,1);
 assert.equal(got.buy_count,null);
});
test('Form 4 missing accession metadata fails closed with no requests',async()=>{
 let count=0;
 const bad=structuredClone(doc);bad.filings.recent.accessionNumber=['invalid'];
 const got=await fetchForm4Aggregate(bad,identity.cik,'2026-12-28',40,async()=>{count++;return xml;});
 assert.equal(got.status,'MISSING');assert.equal(count,0);
});
test('Core one-day durable claim blocks duplicate including failed XML',async()=>{
 const f=fixture();let count=0;
 try{
  const fetchImpl=async()=>{count++;return response('not XML');};
  const first=await collectApprovedCoreForm4Once({base:f.base,identity,guard,secSharedGuard:true,fetchImpl,now});
  const second=await collectApprovedCoreForm4Once({base:f.base,identity,guard,secSharedGuard:true,fetchImpl,now});
  assert.equal(first.status,'MISSING');assert.equal(count,1);
  assert.equal(second.status,'FORM4_ALREADY_ATTEMPTED_KST_DATE');
  assert.equal(second.providerRequests,0);
  assert.equal(fs.readdirSync(f.dir).filter(x=>x.endsWith('.attempt.json')).length,1);
  assert.equal(fs.readdirSync(f.dir).filter(x=>x.endsWith('.xml')).length,1);
  assert.equal(fs.readdirSync(f.dir).filter(x=>x.endsWith('.tmp')).length,0);
 }finally{f.dispose();}
});
test('Core Form 4 denied before daily claim leaves no transport effects',async()=>{
 const f=fixture();let calls=0;
 try{
  const got=await collectApprovedCoreForm4Once({base:f.base,identity,guard:{},secSharedGuard:true,fetchImpl:async()=>{calls++;return response(xml)},now});
  assert.equal(got.status,'SEC_SHARED_GUARD_REQUIRED');assert.equal(calls,0);
  assert.equal(fs.readdirSync(f.dir).filter(x=>x.includes('.form4-')).length,0);
 }finally{f.dispose();}
});

import {aggregateForm4FromSubmissions} from '../lib/company-analysis-v4/form4.mjs';
test('shared Form4 aggregate matches Research adapter and Core uses allowed dependency',async()=>{
 const read=async()=>xml;
 assert.deepEqual(await aggregateForm4FromSubmissions(doc,identity.cik,'2026-12-28',40,read),await fetchForm4Aggregate(doc,identity.cik,'2026-12-28',40,read));
 const source=fs.readFileSync(new URL('../scripts/pc-writer/company-submissions-core-bridge.mjs',import.meta.url),'utf8');
 assert.ok(!source.includes('../research/'));
 assert.ok(source.includes('../../lib/company-analysis-v4/form4.mjs'));
});

test('daily Core retains exact XML and blocks duplicate transport',async()=>{
 const f=fixture();let calls=0;
 try{const args={base:f.base,identity,guard,secSharedGuard:true,fetchImpl:async()=>{calls++;return response(xml)},now};
 const got=await collectApprovedCoreForm4Once(args);assert.equal(got.status,'READY');
 const files=fs.readdirSync(f.dir).filter(x=>x.endsWith('.xml'));assert.equal(files.length,1);
 assert.equal(fs.readFileSync(path.join(f.dir,files[0]),'utf8'),xml);
 assert.equal(fs.readdirSync(f.dir).filter(x=>x.endsWith('.attempt.json')).length,1);
 assert.equal(fs.readdirSync(f.dir).filter(x=>x.endsWith('.tmp')).length,0);
 assert.equal((await collectApprovedCoreForm4Once(args)).providerRequests,0);assert.equal(calls,1);
 }finally{f.dispose();}
});
test('tampered retained XML fails closed on next authorized day',async()=>{
 const f=fixture();
 try{const args={base:f.base,identity,guard,secSharedGuard:true,fetchImpl:async()=>response(xml),now};
 assert.equal((await collectApprovedCoreForm4Once(args)).status,'READY');
 const file=fs.readdirSync(f.dir).find(x=>x.endsWith('.xml'));fs.writeFileSync(path.join(f.dir,file),'x'.repeat(Buffer.byteLength(xml)));
 assert.equal((await collectApprovedCoreForm4Once({...args,now:now+86400000})).status,'MISSING');
 }finally{f.dispose();}
});
test('symlink evidence is rejected without modifying external target',async()=>{
 if(process.platform==='win32')return;
 const f=fixture();
 try{const args={base:f.base,identity,guard,secSharedGuard:true,fetchImpl:async()=>response(xml),now};
 await collectApprovedCoreForm4Once(args);
 const file=path.join(f.dir,fs.readdirSync(f.dir).find(x=>x.endsWith('.xml')));
 const external=path.join(f.base,'outside.xml');fs.writeFileSync(external,xml);fs.unlinkSync(file);fs.symlinkSync(external,file);
 assert.equal((await collectApprovedCoreForm4Once({...args,now:now+86400000})).status,'MISSING');assert.equal(fs.readFileSync(external,'utf8'),xml);
 }finally{f.dispose();}
});

test('Windows NTFS Junction blocks redirected submissions directory before transport',{skip:process.platform!=='win32'},async()=>{
 const f=fixture();let calls=0;
 const outside=path.join(f.base,'outside-submissions');
 try{
  fs.renameSync(f.dir,outside);
  fs.symlinkSync(outside,f.dir,'junction');
  assert.equal(fs.lstatSync(f.dir).isSymbolicLink(),true);
  const before=fs.readdirSync(outside).sort();
  const original=fs.readFileSync(path.join(outside,'CIK'+identity.cik+'.json'));
  await assert.rejects(collectApprovedCoreForm4Once({base:f.base,identity,guard,secSharedGuard:true,fetchImpl:async()=>{calls++;return response(xml)},now}));
  assert.equal(calls,0);
  assert.deepEqual(fs.readdirSync(outside).sort(),before);
  assert.deepEqual(fs.readFileSync(path.join(outside,'CIK'+identity.cik+'.json')),original);
 }finally{if(fs.existsSync(f.dir)&&fs.lstatSync(f.dir).isSymbolicLink())fs.unlinkSync(f.dir);f.dispose();}
});
