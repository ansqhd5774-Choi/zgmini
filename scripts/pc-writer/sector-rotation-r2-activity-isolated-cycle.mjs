import {generatePaidRotationActivity} from './sector-rotation-r2-activity-paid-readonly.mjs';
import {stageRotationActivityCandidate} from './sector-rotation-r2-activity-stage.mjs';
// Explicit invocation only. No production scheduler or public store binding.
export async function runIsolatedRotationActivityCycle({base,store,throughDate,now,generate=generatePaidRotationActivity}){
 if(typeof throughDate!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(throughDate)||!Number.isSafeInteger(now)||!Number.isFinite(Date.parse(throughDate+'T00:00:00Z'))||Date.parse(throughDate+'T00:00:00Z')>now)throw Error('ROTATION_CYCLE_CUTOFF_INVALID');
 const result=await generate(base,{throughDate});
 if(result.status!=='COMPLETE')return {status:'BLOCKED',diagnostic:result.diagnostic,publicationAllowed:false};
 if(result.payload?.observationDate!==throughDate)return {status:'BLOCKED',diagnostic:[{code:'ROTATION_CUTOFF_MISSING'}],publicationAllowed:false};
 return stageRotationActivityCandidate(store,result.payload,now);
}
