import {ROTATION_ACTIVITY_CANDIDATE_KEY,validateRotationActivityCandidate} from './sector-rotation-r2-activity-stage.mjs';
import {ROTATION_ACTIVITY_CANDIDATE_VERSION} from './sector-rotation-r2-activity-contract-readonly.mjs';
export const ROTATION_ACTIVITY_PUBLIC_KEY='sector-rotation-index-r2';
// Pure projection only. No remote writes or publication authorization.
export async function prepareRotationActivityPublication(store,{now=Date.now()}={}){
 const row=await store.readOutput(ROTATION_ACTIVITY_CANDIDATE_KEY);
 if(!row||!validateRotationActivityCandidate(row.body)||row.body.status!=='READY'||!Number.isSafeInteger(row.storedAt)||row.storedAt>now||Date.parse(row.body.observationDate+'T00:00:00Z')>now)return {status:'BLOCKED',code:'ROTATION_CANDIDATE_UNAVAILABLE'};
 const {observationDate,score,history}=row.body;
 return {status:'PREPARED',key:ROTATION_ACTIVITY_PUBLIC_KEY,storedAt:row.storedAt,body:{version:ROTATION_ACTIVITY_CANDIDATE_VERSION,status:'READY',observationDate,score,history:history.map(({date,score,status})=>({date,score,status}))}};
}
