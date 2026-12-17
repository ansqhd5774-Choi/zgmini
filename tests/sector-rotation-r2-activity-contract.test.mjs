import test from 'node:test';
import assert from 'node:assert/strict';
import {buildRotationActivityCandidatePayload} from '../scripts/pc-writer/sector-rotation-r2-activity-contract-readonly.mjs';
import {blendRotationActivity} from '../scripts/pc-writer/sector-rotation-r2-activity-blend-readonly.mjs';
test('candidate contract preserves null history and strips raw fields',()=>{
 const rows=Array.from({length:41},(_,i)=>({date:new Date(Date.UTC(2026,0,i+1)).toISOString().slice(0,10),score:i===40?80:20}));
 const p=buildRotationActivityCandidatePayload(blendRotationActivity(rows,.15));
 assert.equal(p.score,83);assert.equal(p.history[39].score,null);assert.equal(p.publicationAllowed,false);
 assert.deepEqual(Object.keys(p.history[40]),['date','score','status']);
});
test('reject invalid dates, ordering, scores and status',()=>{
 const r={date:'2026-01-01',score:50,status:'READY'};
 for(const rows of [[],[r,r],[{...r,date:'2026-02-30'}],[{...r,score:101}],[{...r,score:NaN}],[{...r,status:'INSUFFICIENT_HISTORY'}],[{...r,status:'UNKNOWN'}]])assert.throws(()=>buildRotationActivityCandidatePayload(rows));
});
