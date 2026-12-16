// Isolated candidate storage adapter. No scheduler, public route or production activation.
import {buildRotationActivityCandidatePayload,ROTATION_ACTIVITY_CANDIDATE_VERSION} from './sector-rotation-r2-activity-contract-readonly.mjs';
export const ROTATION_ACTIVITY_CANDIDATE_KEY='sector-rotation-index-r2-candidate';
export function validateRotationActivityCandidate(body){
 try{
  const canonical=buildRotationActivityCandidatePayload(body.history);
  return body.version===ROTATION_ACTIVITY_CANDIDATE_VERSION&&JSON.stringify(body)===JSON.stringify(canonical);
 }catch{return false;}
}
// Inject an isolated store only. Research candidates must not enter public feeds.
export async function stageRotationActivityCandidate(store,body,now){
 if(!validateRotationActivityCandidate(body)||body.status!=='READY'||!Number.isSafeInteger(now)||now<=0||Date.parse(body.observationDate+'T00:00:00Z')>now)throw Error('ROTATION_CANDIDATE_INVALID');
 if(!store||typeof store.readOutput!=='function'||typeof store.writeOutput!=='function')throw Error('ROTATION_CANDIDATE_STORE_REQUIRED');
 const old=await store.readOutput(ROTATION_ACTIVITY_CANDIDATE_KEY);
 if(old&&(old.storedAt>now||!validateRotationActivityCandidate(old.body)||old.body.observationDate>body.observationDate))throw Error('ROTATION_CANDIDATE_REGRESSION');
 if(old&&JSON.stringify(old.body)===JSON.stringify(body))return {status:'UNCHANGED',publicationAllowed:false};
 if(old&&old.body.observationDate===body.observationDate)throw Error('ROTATION_CANDIDATE_SAME_DAY_CONFLICT');
 await store.writeOutput(ROTATION_ACTIVITY_CANDIDATE_KEY,body,now);
 const saved=await store.readOutput(ROTATION_ACTIVITY_CANDIDATE_KEY);
 if(saved?.storedAt!==now||JSON.stringify(saved.body)!==JSON.stringify(body))throw Error('ROTATION_CANDIDATE_READBACK_FAILED');
 return {status:'STAGED',publicationAllowed:false};
}
