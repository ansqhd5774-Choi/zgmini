import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {collectIonqSubmissionsOnce,validateIonqSubmissions} from '../scripts/pc-writer/ionq-submissions-intake.mjs';
const now=Date.parse('2026-12-04T12:00:00Z');
const doc=()=>({cik:'0001824920',name:'IonQ, Inc.',tickers:['IONQ'],exchanges:['NYSE'],filings:{recent:{accessionNumber:['0001193125-26-449829'],filingDate:['2026-11-05'],form:['10-Q'],primaryDocument:['ionq-20260930.htm']},files:[]}});
function setup(t){const base=fs.mkdtempSync(path.join(os.tmpdir(),'ionq-submissions-'));t.after(()=>fs.rmSync(base,{recursive:true,force:true}));return base;}
test('one fixed protected request, exact raw storage and no repeat',async t=>{
 const base=setup(t);let calls=0;
 const bytes=JSON.stringify(doc());
 const fetchImpl=async(url,opts)=>{calls++;assert.equal(url,'https://data.sec.gov/submissions/CIK0001824920.json');assert.equal(opts.method,'GET');assert.equal(opts.redirect,'error');return new Response(bytes);};
 const args={base,fetchImpl,secSharedGuard:true,now};
 const r=await collectIonqSubmissionsOnce(args);
 assert.equal(r.status,'VERIFIED');assert.equal(r.recentCount,1);assert.equal(r.providerRequests,1);
 assert.equal(fs.readFileSync(path.join(base,'ionq-submissions-intake','CIK0001824920.json'),'utf8'),bytes);
 assert.equal((await collectIonqSubmissionsOnce(args)).status,'ALREADY_STORED');assert.equal(calls,1);
});
test('disabled shared guard creates no claim or network call',async t=>{
 const base=setup(t);const r=await collectIonqSubmissionsOnce({base,fetchImpl:()=>{throw Error('must not call')},now});
 assert.equal(r.status,'SEC_SHARED_GUARD_REQUIRED');assert.deepEqual(fs.readdirSync(base),[]);
});
test('failed or invalid response keeps exclusive claim and does not retry',async t=>{
 const base=setup(t);let calls=0;const args={base,secSharedGuard:true,now,fetchImpl:async()=>{calls++;return new Response(JSON.stringify({...doc(),cik:'1'}));}};
 assert.equal((await collectIonqSubmissionsOnce(args)).status,'INVALID_RESPONSE');
 assert.equal((await collectIonqSubmissionsOnce(args)).status,'PREVIOUS_ATTEMPT_PRESERVED');assert.equal(calls,1);
 assert.equal(fs.existsSync(path.join(base,'ionq-submissions-intake','CIK0001824920.json')),false);
});
test('metadata rejects duplicate, wrong identity, future and mismatched array lengths',()=>{
 const d=doc();assert.equal(validateIonqSubmissions(d,'2026-12-04').recentCount,1);
 assert.equal(validateIonqSubmissions({...d,tickers:['OTHER']},'2026-12-04'),null);
 assert.equal(validateIonqSubmissions(d,'2026-01-01'),null);
 d.filings.recent.form=[];assert.equal(validateIonqSubmissions(d,'2026-12-04'),null);
});
test('concurrent requests perform at most one guarded call',async t=>{
 const base=setup(t);let calls=0;const args={base,secSharedGuard:true,now,fetchImpl:async()=>{calls++;return new Response(JSON.stringify(doc()));}};
 const r=await Promise.all([collectIonqSubmissionsOnce(args),collectIonqSubmissionsOnce(args)]);
 assert.equal(calls,1);assert.ok(r.some(x=>x.status==='VERIFIED'));assert.ok(r.some(x=>x.status==='PREVIOUS_ATTEMPT_PRESERVED'||x.status==='ALREADY_STORED'));
});

test('Core hook uses the existing protected fetch after normal collection, outside import and CNN lanes',()=>{
 const source=fs.readFileSync(new URL('../scripts/pc-writer/collect-local.mjs',import.meta.url),'utf8');
 const hook=source.indexOf("const {collectCompanySubmissionsCycle,loadApprovedCoreCollectionScope}=await import('./company-submissions-core-bridge.mjs');");
 assert.ok(hook>source.indexOf('if(importOnly)return'));
 assert.ok(hook>source.indexOf("const feed=await runPublicFeeds"));
 assert.ok(hook<source.indexOf('report.ionqSubmissions=ionqSubmissions'));
 assert.match(source,/if\(lane==='core'\)\{\s*try\{\s*const \{collectCompanySubmissionsCycle,loadApprovedCoreCollectionScope\}=await import\('\.\/company-submissions-core-bridge\.mjs'\);\s*const scope=await loadApprovedCoreCollectionScope\(\{base\}\);/);
 assert.ok(source.includes('collectCompanySubmissionsCycle({base,...scope,secSharedGuard:secGuardOptions.secSharedGuard,guard:inspectSecGuardRuntimeContext(),fetchImpl:globalThis.fetch})'));
 assert.match(source,/\}catch\{\s*ionqSubmissions=\{status:'FAILED_PRESERVE_EXISTING',providerRequests:0\};\s*ionqSubmissionsRefresh=\{status:'SUBMISSIONS_REFRESH_UNVERIFIED',providerRequests:null\};\s*\}/);
 assert.ok(source.includes("const legacy=companySubmissions.find(x=>x.securityKey==='NYSE|IONQ');"));
 assert.ok(source.includes('report.companySubmissions=companySubmissions;'));
 const bridge=fs.readFileSync(new URL('../scripts/pc-writer/company-submissions-core-bridge.mjs',import.meta.url),'utf8');
 assert.ok(bridge.includes('return collectRegisteredCompanySubmissions({...args,identities:work.collection})'));
 assert.ok(bridge.includes('collectCompanySubmissionsOnce({base,identity,secSharedGuard,fetchImpl,now})'));
 assert.ok(bridge.includes('refreshRegisteredCompanySubmissions({base,identity,initial,guard,fetchImpl,now})'));
});
