import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {collectFullFilings,filingUrl,CONTRACT} from '../scripts/research/2784-sec-full-filing.mjs';
const cik='0000001800',accession='0000001800-24-000001';
const row={cik,accession,acceptedAt:'2024-01-01T12:00:00Z',cutoffs:['2024-02-01T12:00:00Z'],url:filingUrl(cik,accession)};
const raw='<SEC-HEADER>\nACCESSION NUMBER: '+accession+'\nCENTRAL INDEX KEY: '+cik+'\nCOMPANY CONFORMED NAME: Example\nSTANDARD INDUSTRIAL CLASSIFICATION: Example [7373]\n</SEC-HEADER><ix:nonNumeric name="dei:EntityCentralIndexKey">'+cik+'</ix:nonNumeric><ix:nonNumeric name="dei:TradingSymbol">EX</ix:nonNumeric><ix:nonNumeric name="dei:SecurityExchangeName">NYSE</ix:nonNumeric>';
const hash=x=>createHash('sha256').update(x).digest('hex');
function setup(t){const base=fs.mkdtempSync(path.join(os.tmpdir(),'2784-full-'));t.after(()=>fs.rmSync(base,{recursive:true,force:true}));const requests=[row];return {base,requests,expectedPlanSha256:hash(JSON.stringify(requests)),userAgent:'Test test@example.com',fetchImpl:async()=>new Response(raw)}}
test('canonical URL and limits',()=>{assert.equal(row.url,'https://www.sec.gov/Archives/edgar/data/1800/000000180024000001/0000001800-24-000001.txt');assert.throws(()=>filingUrl('../','x'));assert.equal(CONTRACT.maxRequests,100);assert.equal(CONTRACT.intervalMs,650)});
test('collect and resume without network',async t=>{const o=setup(t),a=await collectFullFilings(o);assert.equal(a.calls,1);assert.equal(a.completed,1);const b=await collectFullFilings({...o,fetchImpl:()=>{throw Error('unexpected network')}});assert.equal(b.calls,0);const state=JSON.parse(fs.readFileSync(a.checkpoint));assert.equal(Object.values(state.completed)[0].sha256,hash(raw));assert.equal(Object.values(state.completed)[0].evidence.sic,'7373')});
test('tampered plan fails before fetch',async t=>{const o=setup(t);await assert.rejects(collectFullFilings({...o,expectedPlanSha256:'0'.repeat(64)}),/INVALID_COLLECTION_SCOPE/)});
test('HTTP error stops without completion',async t=>{const o=setup(t);await assert.rejects(collectFullFilings({...o,fetchImpl:async()=>new Response('',{status:429})}),/SEC_HTTP_429/);assert.equal((await collectFullFilings(o)).completed,1)});
test('wrong identity rejected',async t=>{const o=setup(t);await assert.rejects(collectFullFilings({...o,fetchImpl:async()=>new Response('wrong')}),/FILING_IDENTITY_UNVERIFIED/)});
test('tampered retained bytes fail closed',async t=>{const o=setup(t),a=await collectFullFilings(o);fs.writeFileSync(path.join(path.dirname(a.checkpoint),cik+'_'+accession+'.txt'),'tampered');await assert.rejects(collectFullFilings(o),/RETAINED_HASH_MISMATCH/)});

test('residual lock fails closed without network',async t=>{const o=setup(t),root=path.join(o.base,'manual-input','e1-r5','research','2784','full-filings',o.expectedPlanSha256);fs.mkdirSync(root,{recursive:true});fs.writeFileSync(path.join(root,'collection.lock'),'');await assert.rejects(collectFullFilings({...o,fetchImpl:()=>{throw Error('unexpected network')}}),/COLLECTION_LOCK_REQUIRES_OPERATOR_VERIFICATION/);assert.ok(fs.existsSync(path.join(root,'collection.lock')))});
test('untracked raw quarantined and independently recollected',async t=>{const o=setup(t),root=path.join(o.base,'manual-input','e1-r5','research','2784','full-filings',o.expectedPlanSha256);fs.mkdirSync(root,{recursive:true});const file=path.join(root,cik+'_'+accession+'.txt');fs.writeFileSync(file,'orphan');const a=await collectFullFilings(o);assert.equal(a.calls,1);assert.equal(fs.readFileSync(file+'.unverified','utf8'),'orphan');assert.equal(fs.readFileSync(file,'utf8'),raw)});

test('approved entry rejects disabled shared guard before network or storage',async t=>{
 const {runApprovedFullFilingCollection}=await import('../scripts/research/2784-sec-full-filing.mjs');
 const o=setup(t),key='ZGMINI_SEC_SHARED_GUARD_ENABLED',old=process.env[key];
 try{process.env[key]='false';await assert.rejects(runApprovedFullFilingCollection(o,{transport:()=>{throw Error('unexpected network')}}),/SEC_SHARED_GUARD_NOT_VERIFIED/);assert.deepEqual(fs.readdirSync(o.base),[])}
 finally{if(old===undefined)delete process.env[key];else process.env[key]=old}
});

test('approved entry requires bounded receiver transport',async t=>{const {runApprovedFullFilingCollection}=await import('../scripts/research/2784-sec-full-filing.mjs');await assert.rejects(runApprovedFullFilingCollection(setup(t)),/SEC_APPROVED_TRANSPORT_REQUIRED/)});
