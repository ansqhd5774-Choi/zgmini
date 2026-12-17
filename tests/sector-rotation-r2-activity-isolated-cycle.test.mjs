import test from 'node:test';
import assert from 'node:assert/strict';
import {runIsolatedRotationActivityCycle as run} from '../scripts/pc-writer/sector-rotation-r2-activity-isolated-cycle.mjs';
import {buildRotationActivityCandidatePayload} from '../scripts/pc-writer/sector-rotation-r2-activity-contract-readonly.mjs';
const date='2026-12-15',now=Date.parse('2026-12-16T00:00:00Z');
const payload=(d=date)=>buildRotationActivityCandidatePayload([{date:d,score:61,status:'READY'}]);
function fixture(){
 let saved=null,writes=0;
 const store={async readOutput(k){assert.equal(k,'sector-rotation-index-r2-candidate');return saved},async writeOutput(k,body,storedAt){assert.equal(k,'sector-rotation-index-r2-candidate');writes++;saved={body,storedAt}}};
 return {store,get writes(){return writes}};
}
test('isolated cycle stages and replays without extra writes',async()=>{
 const f=fixture(),opts={base:'fixture',store:f.store,throughDate:date,now,generate:async(base,options)=>{assert.equal(base,'fixture');assert.equal(options.throughDate,date);return {status:'COMPLETE',payload:payload()}}};
 assert.deepEqual(await run(opts),{status:'STAGED',publicationAllowed:false});
 assert.equal((await run(opts)).status,'UNCHANGED');assert.equal(f.writes,1);
});
test('blocked calculation and missing cutoff never write',async()=>{
 const f=fixture(),opts={store:f.store,throughDate:date,now};
 assert.equal((await run({...opts,generate:async()=>({status:'DIAGNOSTIC_BLOCKED',diagnostic:[{code:'TEST'}]})})).status,'BLOCKED');
 assert.equal((await run({...opts,generate:async()=>({status:'COMPLETE',payload:payload('2026-12-14')})})).diagnostic[0].code,'ROTATION_CUTOFF_MISSING');
 assert.equal(f.writes,0);
});
test('future cutoff and invalid candidate cannot write',async()=>{
 const f=fixture(),opts={store:f.store,throughDate:date,now};
 await assert.rejects(run({...opts,throughDate:'2026-12-17',generate:async()=>{throw Error('MUST_NOT_RUN')}}),/CUTOFF_INVALID/);
 await assert.rejects(run({...opts,generate:async()=>({status:'COMPLETE',payload:{...payload(),publicationAllowed:true}})}),/CANDIDATE_INVALID/);
 assert.equal(f.writes,0);
});
