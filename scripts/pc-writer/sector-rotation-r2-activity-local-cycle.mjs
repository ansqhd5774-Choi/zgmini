import path from 'node:path';
import {localDatabase} from './local-db.mjs';
import {publicFeedStore} from '../../worker/public-feed-store.mjs';
import {paidDates} from './marketparquet-paid-store.mjs';
import {generatePaidRotationActivity} from './sector-rotation-r2-activity-paid-readonly.mjs';
import {ROTATION_ACTIVITY_CANDIDATE_KEY,validateRotationActivityCandidate,stageRotationActivityCandidate} from './sector-rotation-r2-activity-stage.mjs';

// Explicit single Core writer invocation only; no D1 or scheduler binding.
export async function stageLatestRotationActivity({base,store,now=Date.now(),dates=paidDates,generate=generatePaidRotationActivity}){
 const today=new Date(now).toISOString().slice(0,10);
 const throughDate=dates(base,'etf_daily').filter(d=>d<=today).sort().at(-1);
 if(!throughDate)return {status:'BLOCKED',code:'ROTATION_NO_SESSION',publicationAllowed:false};
 const old=await store.readOutput(ROTATION_ACTIVITY_CANDIDATE_KEY);
 if(old&&(!validateRotationActivityCandidate(old.body)||old.storedAt>now||old.body.observationDate>throughDate))throw Error('ROTATION_CANDIDATE_REGRESSION');
 if(old?.body.observationDate===throughDate)return {status:'UNCHANGED',publicationAllowed:false};
 const result=await generate(base,{throughDate});
 if(result.status!=='COMPLETE')return {status:'BLOCKED',diagnostic:result.diagnostic,publicationAllowed:false};
 const body=result.payload;
 if(!validateRotationActivityCandidate(body)||body.observationDate!==throughDate)throw Error('ROTATION_CANDIDATE_INVALID');
 if(old){
  const next=new Map(body.history.map(row=>[row.date,row]));
  if(old.body.history.some(row=>JSON.stringify(next.get(row.date))!==JSON.stringify(row)))throw Error('ROTATION_HISTORY_CONFLICT');
 }
 return stageRotationActivityCandidate(store,body,now);
}
export async function runLocalRotationActivity(base,{now=Date.now()}={}){
 const db=localDatabase(path.join(base,'storage','core.sqlite'));
 try{
  const store=publicFeedStore(db);
  return await stageLatestRotationActivity({base,store,now});
 }finally{db.close()}
}
