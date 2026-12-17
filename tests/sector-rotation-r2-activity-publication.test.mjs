import test from 'node:test';
import assert from 'node:assert/strict';
import {prepareRotationActivityPublication as prepare} from '../scripts/pc-writer/sector-rotation-r2-activity-publication.mjs';
import {buildRotationActivityCandidatePayload as payload} from '../scripts/pc-writer/sector-rotation-r2-activity-contract-readonly.mjs';
const now=Date.parse('2026-12-16T00:00:00Z');
const body=payload([{date:'2026-12-15',score:61,status:'READY'}]);
const store=row=>({async readOutput(key){assert.equal(key,'sector-rotation-index-r2-candidate');return row}});
test('publication projection exposes only derived score history',async()=>{
 const result=await prepare(store({body,storedAt:now}),{now});
 assert.deepEqual(result,{status:'PREPARED',key:'sector-rotation-index-r2',storedAt:now,body:{version:body.version,status:'READY',observationDate:body.observationDate,score:61,history:body.history}});
});
test('missing, future, modified or incomplete candidate cannot be prepared',async()=>{
 for(const row of [null,{body,storedAt:now+1},{body:{...body,rawPrices:[1]},storedAt:now},{body:{...body,publicationAllowed:true},storedAt:now},{body:payload([{date:'2026-12-15',score:null,status:'INSUFFICIENT_HISTORY'}]),storedAt:now}]){
  assert.equal((await prepare(store(row),{now})).status,'BLOCKED');
 }
});
