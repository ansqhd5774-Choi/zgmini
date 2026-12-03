import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {acquireIdentityResearch} from '../scripts/research/company-universe-intake.mjs';
import {IDENTITY_SOURCES} from '../scripts/research/company-universe-identity.mjs';

const nasdaq='Symbol|Security Name|Market Category|Test Issue|Financial Status|Round Lot Size|ETF|NextShares\nAAA|AAA common|Q|N|N|100|N|N\nFile Creation Time: 1203202612:11|||||||';
const other='ACT Symbol|Security Name|Exchange|CQS Symbol|ETF|Round Lot Size|Test Issue|NASDAQ Symbol\nBBB|BBB common|N|BBB|N|100|N|BBB\nFile Creation Time: 1203202614:01|||||||';
const sec=JSON.stringify({fields:['cik','name','ticker','exchange'],data:[[1,'AAA','AAA','Nasdaq'],[2,'BBB','BBB','NYSE']]});
const runId='18830000-5675-4b19-9e20-202612040006';
async function fixture(fn){
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'zgmini-intake-fixture-'));
 const base=path.join(root,'operating'),workspace=path.join(root,'research');fs.mkdirSync(base);fs.mkdirSync(workspace);
 try{await fn({base,workspace,runId});}finally{fs.rmSync(root,{recursive:true,force:true});}
}
test('independent directory captures, missing SEC shared guard, verified snapshot reuse',()=>fixture(async opts=>{
 const calls=[],values={[IDENTITY_SOURCES.nasdaq]:nasdaq,[IDENTITY_SOURCES.other]:other,[IDENTITY_SOURCES.sec]:sec};
 const fetchImpl=async url=>{calls.push(url);return new Response(values[url],{status:200});};
 const first=await acquireIdentityResearch({...opts,execute:true,env:{},fetchImpl});
 assert.equal(first.status,'PARTIAL');assert.equal(first.providerCalls,2);
 assert.equal(first.outcomes.nasdaq.status,'ACQUIRED_VERIFIED');assert.equal(first.outcomes.other.status,'ACQUIRED_VERIFIED');
 assert.equal(first.outcomes.sec.code,'EXISTING_SEC_SHARED_GUARD_REQUIRED');
 assert.deepEqual(calls,[IDENTITY_SOURCES.nasdaq,IDENTITY_SOURCES.other]);
 const env={ZGMINI_SEC_SHARED_GUARD_ENABLED:'true',ZGMINI_SEC_SHARED_STATE_ROOT:opts.base};
 const quotaFactory=q=>{assert.equal(q.secSharedGuard,true);assert.equal(q.secSharedBase,opts.base);return {fetch:q.originalFetch};};
 const second=await acquireIdentityResearch({...opts,execute:true,env,fetchImpl,quotaFactory});
 assert.equal(second.status,'IDENTITY_SNAPSHOT_VERIFIED');assert.equal(second.providerCalls,1);
 assert.equal(second.outcomes.nasdaq.status,'REUSED_VERIFIED');assert.equal(second.summary.secMapping.total.uniqueMatch,2);
 assert.equal(second.inventory.status,'MISSING'); // no claim that fixture contains SEC archive
 const third=await acquireIdentityResearch({...opts,execute:true,env,fetchImpl,quotaFactory});
 assert.equal(third.providerCalls,0);assert.equal(calls.length,3);assert.equal(third.outcomes.sec.status,'REUSED_VERIFIED');
}));
test('invalid response cannot cause automatic refetch of consumed attempt',()=>fixture(async opts=>{
 let calls=0;const fetchImpl=async url=>{calls++;return new Response(url===IDENTITY_SOURCES.nasdaq?'not a directory':other,{status:200});};
 const first=await acquireIdentityResearch({...opts,execute:true,env:{},fetchImpl});
 assert.equal(first.outcomes.nasdaq.code,'DIRECTORY_CONTRACT_INVALID');assert.equal(first.providerCalls,2);
 const second=await acquireIdentityResearch({...opts,execute:true,env:{},fetchImpl});
 assert.equal(second.outcomes.nasdaq.code,'PREVIOUS_ATTEMPT_RECONCILE');assert.equal(second.providerCalls,0);assert.equal(calls,2);
}));
test('dry run performs no network or file write',async()=>{
 const v=await acquireIdentityResearch({fetchImpl:()=>{throw Error('NOT_ALLOWED')}});
 assert.equal(v.status,'DRY_RUN');assert.equal(v.providerCalls,0);
});
