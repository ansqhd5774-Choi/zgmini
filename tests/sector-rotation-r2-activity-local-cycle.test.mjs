import test from 'node:test';
import assert from 'node:assert/strict';
import {stageLatestRotationActivity as run} from '../scripts/pc-writer/sector-rotation-r2-activity-local-cycle.mjs';
import {buildRotationActivityCandidatePayload as payload} from '../scripts/pc-writer/sector-rotation-r2-activity-contract-readonly.mjs';
const a={date:'2026-12-14',score:60,status:'READY'},b={date:'2026-12-15',score:61,status:'READY'};
const now=Date.parse('2026-12-16T00:00:00Z');
function fixture(){
 let saved={body:payload([a]),storedAt:now-86400000},writes=0,calls=0;
 const store={async readOutput(){return saved},async writeOutput(key,body,storedAt){assert.equal(key,'sector-rotation-index-r2-candidate');writes++;saved={body,storedAt}}};
 const opts={base:'fixture',store,now,dates:()=>['2026-12-17',b.date,a.date],generate:async(base,{throughDate})=>{calls++;assert.equal(throughDate,b.date);return {status:'COMPLETE',payload:payload([a,b])}}};
 return {opts,get saved(){return saved},get writes(){return writes},get calls(){return calls}};
}
test('new session appends and same session skips generation',async()=>{
 const f=fixture();
 assert.equal((await run(f.opts)).status,'STAGED');
 assert.deepEqual(f.saved.body.history,[a,b]);
 assert.equal((await run(f.opts)).status,'UNCHANGED');
 assert.equal(f.calls,1);assert.equal(f.writes,1);
});
test('history conflict cannot overwrite stored candidate',async()=>{
 const f=fixture(),old=f.saved;
 await assert.rejects(run({...f.opts,generate:async()=>({status:'COMPLETE',payload:payload([{...a,score:59},b])})}),/ROTATION_HISTORY_CONFLICT/);
 assert.deepEqual(f.saved,old);assert.equal(f.writes,0);
});
test('blocked calculation and empty calendar preserve previous candidate',async()=>{
 const f=fixture(),old=f.saved;
 assert.equal((await run({...f.opts,generate:async()=>({status:'DIAGNOSTIC_BLOCKED'})})).status,'BLOCKED');
 assert.equal((await run({...f.opts,dates:()=>[]})).code,'ROTATION_NO_SESSION');
 await assert.rejects(run({...f.opts,dates:()=>['2026-12-13']}),/ROTATION_CANDIDATE_REGRESSION/);
 assert.deepEqual(f.saved,old);assert.equal(f.writes,0);
});
