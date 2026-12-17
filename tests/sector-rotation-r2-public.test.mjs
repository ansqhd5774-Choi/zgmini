import test from 'node:test';
import assert from 'node:assert/strict';
import {readSectorRotationR2 as read} from '../worker/sector-rotation-r2-public.mjs';
const now=Date.parse('2026-12-16T00:00:00Z');
const body={version:'SECTOR-ROTATION-R2-ACTIVITY-7-85-15',status:'READY',observationDate:'2026-12-15',score:61,history:[{date:'2026-12-15',score:61,status:'READY',rawPrice:123}],rawPrices:[123]};
const run=(row,t=now)=>read(null,{now:t,store:{async readOutput(key){assert.equal(key,'sector-rotation-index-r2');return row}}});
test('stored score API strips non-display fields',async()=>{
 const response=await run({body,storedAt:now});
 assert.equal(response.status,200);
 assert.deepEqual(await response.json(),{version:body.version,status:'READY',observationDate:body.observationDate,score:61,history:[{date:'2026-12-15',score:61,status:'READY'}]});
});
test('missing, future, inconsistent and stale snapshots fail closed',async()=>{
 for(const row of [null,{body,storedAt:now+1},{body:{...body,score:62},storedAt:now},{body:{...body,history:[...body.history,...body.history]},storedAt:now}]){
  assert.equal((await run(row)).status,503);
 }
 assert.equal((await run({body,storedAt:now},now+30*86400000)).status,503);
});
