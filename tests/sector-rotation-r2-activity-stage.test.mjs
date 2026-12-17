import test from 'node:test';
import assert from 'node:assert/strict';
import {buildRotationActivityCandidatePayload} from '../scripts/pc-writer/sector-rotation-r2-activity-contract-readonly.mjs';
import {stageRotationActivityCandidate,validateRotationActivityCandidate,ROTATION_ACTIVITY_CANDIDATE_KEY} from '../scripts/pc-writer/sector-rotation-r2-activity-stage.mjs';
const now=Date.parse('2026-12-16T12:00:00Z');
const body=(date='2026-12-15',score=61)=>buildRotationActivityCandidatePayload([{date,score,status:'READY'}]);
function fixture(){let row=null,writes=0;return {get writes(){return writes},async readOutput(key){assert.equal(key,ROTATION_ACTIVITY_CANDIDATE_KEY);return row},async writeOutput(key,body,storedAt){assert.equal(key,ROTATION_ACTIVITY_CANDIDATE_KEY);writes++;row={body,storedAt}}}}
test('candidate stages only isolated key and identical replay is unchanged',async()=>{const s=fixture();assert.equal((await stageRotationActivityCandidate(s,body(),now)).status,'STAGED');assert.equal((await stageRotationActivityCandidate(s,body(),now+1)).status,'UNCHANGED');assert.equal(s.writes,1)});
test('rejects invalid payload, future date, older date and same-day conflict',async()=>{const s=fixture();assert.equal(validateRotationActivityCandidate({...body(),publicationAllowed:true}),false);await assert.rejects(stageRotationActivityCandidate(s,body('2026-12-17'),now),/INVALID/);await stageRotationActivityCandidate(s,body(),now);await assert.rejects(stageRotationActivityCandidate(s,body('2026-12-14'),now+1),/REGRESSION/);await assert.rejects(stageRotationActivityCandidate(s,body('2026-12-15',62),now+1),/SAME_DAY_CONFLICT/);assert.equal(s.writes,1)});
test('failed readback is not reported as staged',async()=>{const s={async readOutput(){return null},async writeOutput(){}};await assert.rejects(stageRotationActivityCandidate(s,body(),now),/READBACK_FAILED/)});
