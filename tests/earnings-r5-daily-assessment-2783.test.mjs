import test from 'node:test';
import assert from 'node:assert/strict';
import {canReuseEarningsR5ProductionCandidate} from '../scripts/pc-writer/earnings-r5-production-cycle-r1.mjs';

const fingerprint='a'.repeat(64);
const prior={status:'READY',methodologyVersion:'E1-R5',asOfDate:'2026-12-24',inputFingerprint:fingerprint,score:74.5};
test('unchanged stored files cannot indefinitely reuse a previous assessment day',()=>{
 assert.equal(canReuseEarningsR5ProductionCandidate(prior,{fingerprint,now:'2026-12-28T04:33:49Z'}),false);
 assert.equal(prior.asOfDate,'2026-12-24');
 assert.equal(prior.score,74.5);
});
test('same KST day reuses the calculated candidate without a repeated heavy calculation',()=>{
 assert.equal(canReuseEarningsR5ProductionCandidate(prior,{fingerprint,now:'2026-12-24T14:59:59Z'}),true);
 assert.equal(canReuseEarningsR5ProductionCandidate(prior,{fingerprint,now:'2026-12-24T15:00:00Z'}),false);
 assert.equal(canReuseEarningsR5ProductionCandidate({...prior,asOfDate:'2026-12-25'},{fingerprint,now:'2026-12-24T15:00:00Z'}),true);
});
test('changed input, incomplete candidate and wrong methodology still require calculation',()=>{
 const context={fingerprint,now:'2026-12-24T04:00:00Z'};
 for(const candidate of [null,{...prior,inputFingerprint:'b'.repeat(64)},{...prior,status:'PARTIAL'},{...prior,methodologyVersion:'E1-R4'},{...prior,asOfDate:undefined},{...prior,asOfDate:'2026-12-25'}]){
  assert.equal(canReuseEarningsR5ProductionCandidate(candidate,context),false);
 }
});
