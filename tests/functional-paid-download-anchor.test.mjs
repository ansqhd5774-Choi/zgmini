import test from 'node:test';import assert from 'node:assert/strict';import {verifiedPaidDownloadAnchor}from '../scripts/pc-writer/functional-provider-stored-proofs.mjs';
const now=Date.parse('2026-12-09T00:00:00Z'),theme={status:'UNCHANGED_READBACK_VERIFIED',provider:'MARKETPARQUET_PAID',sourceLatestDate:'2026-12-07',confirmedDate:'2026-12-07',storedAt:now-86400000,expectedIds:['a'],readyIds:['a'],pendingIds:[]};const opts={dates:()=>['2026-12-07'],projection:()=>[{}]};
test('verified consumed paid anchor stays connection-normal after a newer market session closes',()=>assert.equal(verifiedPaidDownloadAnchor('fixed',theme,now,opts),theme.storedAt));
test('paid receipt drift, expired time, missing bytes or failed hash verification cannot pass',()=>{for(const delta of [{confirmedDate:'2026-12-08'},{sourceLatestDate:'2026-12-08'},{storedAt:now-4*86400000},{storedAt:now+1},{readyIds:[]},{pendingIds:['b']}])assert.equal(verifiedPaidDownloadAnchor('fixed',{...theme,...delta},now,opts),null);for(const bad of [{...opts,dates:()=>['2026-12-08']},{...opts,projection:()=>[]},{...opts,projection:()=>{throw Error('hash mismatch')}}])assert.equal(verifiedPaidDownloadAnchor('fixed',theme,now,bad),null);});

test('new verified paid CAS receipt preserves exact consumed raw anchor validation',()=>{
 const receipt={...theme,status:'D1_CAS_READBACK_VERIFIED',d1Writes:1,bodySha256:'a'.repeat(64)};
 assert.equal(verifiedPaidDownloadAnchor('fixed',receipt,now,opts),receipt.storedAt);
 for(const delta of [{d1Writes:0},{d1Writes:2},{bodySha256:null},{bodySha256:'invalid'},{status:'PRIVATE_CALCULATED'},{status:'SOURCE_FAILED'},{provider:'OTHER'},{confirmedDate:'2026-12-08'},{storedAt:now-4*86400000},{readyIds:[]},{pendingIds:['b']}])assert.equal(verifiedPaidDownloadAnchor('fixed',{...receipt,...delta},now,opts),null);
 for(const bad of [{...opts,dates:()=>['2026-12-08']},{...opts,projection:()=>[]},{...opts,projection:()=>{throw Error('raw or projection hash mismatch')}}])assert.equal(verifiedPaidDownloadAnchor('fixed',receipt,now,bad),null);
});
