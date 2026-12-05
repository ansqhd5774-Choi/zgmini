import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveCoreApproval} from './core-release-approval.mjs';
// Synthetic verifier: these tests do not prove Windows execution authority.
function testApproval(resolveCoreApproval){
 const out=[],test=(name,f)=>{try{f();out.push({name,pass:true})}catch(e){out.push({name,pass:false,error:e.message})}},check=(x)=>{if(!x)throw Error('ASSERT')};
 const stop=(fn,code)=>{let e;try{fn()}catch(x){e=x.code}check(e===code)};
 const v1='a'.repeat(40),v2='b'.repeat(40),running={source:v1,runId:'run1',lane:'core',owner:'owner1',fence:2,canonicalRoot:'canonical-release-1',closureSha256:'c'.repeat(64),executionConfigSha256:'d'.repeat(64)};
 const liveConfig={source:v2,enabled:true,collectionTarget:'pc'};
 const verified={...running,approvedSource:v1,authorizedNow:true,scopeVerified:true};
 const call=(over={},e=verified)=>resolveCoreApproval({mode:'versioned',liveConfig,running,readVerifiedExecution:()=>e,...over});
 test('legacy uses live approval unchanged',()=>check(call({mode:'legacy'}).approvedSource===v2));
 test('compatible active pointer advance preserves authenticated old run source',()=>check(call().approvedSource===v1));
 test('new version gets own verified source',()=>{const v={...running,source:v2,canonicalRoot:'canonical-release-2',runId:'run2',fence:3};check(call({running:v},{...verified,...v,approvedSource:v2}).approvedSource===v2)});
 test('disabled live policy rejects old run',()=>stop(()=>call({liveConfig:{...liveConfig,enabled:false}}),'LOCAL_PUBLICATION_NOT_APPROVED'));
 test('non-PC collection policy rejects',()=>stop(()=>call({liveConfig:{...liveConfig,collectionTarget:'cloud'}}),'LOCAL_PUBLICATION_NOT_APPROVED'));
 test('missing live approval rejects',()=>stop(()=>call({liveConfig:{...liveConfig,source:null}}),'SOURCE_APPROVAL_MISSING'));
 test('missing trusted verifier rejects',()=>stop(()=>call({readVerifiedExecution:undefined}),'CORE_EXECUTION_AUTHORITY_UNVERIFIED'));
 test('revoked old release rejects',()=>stop(()=>call({}, {...verified,authorizedNow:false}),'CORE_EXECUTION_AUTHORITY_UNVERIFIED'));
 test('unverified scope rejects',()=>stop(()=>call({}, {...verified,scopeVerified:false}),'CORE_EXECUTION_AUTHORITY_UNVERIFIED'));
 for(const [field,value] of [['owner','other'],['lane','korea'],['runId','run2'],['fence',3],['source',v2],['canonicalRoot','other'],['closureSha256','e'.repeat(64)],['executionConfigSha256','f'.repeat(64)]])test('mismatched '+field+' rejects',()=>stop(()=>call({}, {...verified,[field]:value}),'CORE_EXECUTION_IDENTITY_MISMATCH'));
 test('approval does not equal pinned source rejects',()=>stop(()=>call({}, {...verified,approvedSource:v2}),'CORE_EXECUTION_SOURCE_MISMATCH'));
 test('invalid mode rejects',()=>stop(()=>call({mode:'auto'}),'CORE_EXECUTION_AUTHORITY_UNVERIFIED'));
 return out;
}
for(const r of testApproval(resolveCoreApproval))test(r.name,()=>assert.equal(r.pass,true,r.error));
