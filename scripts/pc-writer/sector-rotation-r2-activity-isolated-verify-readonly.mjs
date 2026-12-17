import {runIsolatedRotationActivityCycle} from './sector-rotation-r2-activity-isolated-cycle.mjs';
export async function verifyIsolatedRotationActivity(base){
 let saved=null,writes=0;
 const store={async readOutput(key){if(key!=='sector-rotation-index-r2-candidate')throw Error('UNEXPECTED_KEY');return saved},async writeOutput(key,body,storedAt){if(key!=='sector-rotation-index-r2-candidate')throw Error('UNEXPECTED_KEY');writes++;saved={body,storedAt}}};
 const opts={base,store,throughDate:'2026-12-15',now:Date.parse('2026-12-16T00:00:00Z')};
 const first=await runIsolatedRotationActivityCycle(opts);
 if(first.status!=='STAGED')return {status:'BLOCKED',diagnostic:first.diagnostic,operationalWrites:0,publicationAllowed:false};
 const second=await runIsolatedRotationActivityCycle(opts);
 if(second.status!=='UNCHANGED'||writes!==1||saved.body.history.length!==713||saved.body.history.filter(x=>x.status==='READY').length!==673)throw Error('ISOLATED_REPLAY_MISMATCH');
 return {status:'COMPLETE',checks:[{writes,history:saved.body.history.length,ready:673,score:saved.body.score}],operationalWrites:0,publicationAllowed:false};
}
