import {compareRotationActivityWindows} from './sector-rotation-r2-window-comparison-readonly.mjs';
import {evaluateRetainedActivityBlend15} from './sector-rotation-r2-activity-blend-readonly.mjs';
import {buildRotationActivityCandidatePayload} from './sector-rotation-r2-activity-contract-readonly.mjs';
// Isolated end-to-end research adapter; never publishes or writes.
export async function generateRotationActivityCandidate(basePath,{historyStart='2026-05-01'}={}){
 const result=await compareRotationActivityWindows(basePath,{activityOnly:true,historyStart});
 if(result.status!=='COMPLETE')return {status:'DIAGNOSTIC_BLOCKED',diagnostic:result.diagnostic,operationalWrites:0,publicationAllowed:false};
 try{
  const blend=evaluateRetainedActivityBlend15(result);
  const payload=buildRotationActivityCandidatePayload(blend.rows);
  return {status:'COMPLETE',payload,diagnostic:[{stage:'COMPLETED',code:'NONE'}],operationalWrites:0,publicationAllowed:false};
 }catch(error){
  return {status:'DIAGNOSTIC_BLOCKED',diagnostic:[{stage:'BUILD_ACTIVITY_PAYLOAD',code:'UNEXPECTED_ERROR',errorName:String(error?.name??'Error')}],operationalWrites:0,publicationAllowed:false};
 }
}
