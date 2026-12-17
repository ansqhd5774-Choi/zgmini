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

export async function publishRotationActivity(store,remote,coreDb,{now=Date.now()}={}){
 const prepared=await prepareRotationActivityPublication(store,{now});
 if(prepared.status!=='PREPARED')return prepared;
 const {key,body,storedAt}=prepared;
 const encoded=JSON.stringify(body);
 const sql="SELECT body,stored_at FROM public_feed_snapshots_v1 WHERE kind='output' AND feed_key=? AND snapshot_key='current'";
 const previous=(await remote.query(coreDb,sql,[key])).results[0];
 if(previous){
  const prior=JSON.parse(previous.body);
  if(previous.stored_at>storedAt||prior.observationDate>body.observationDate)return {status:'REMOTE_NEWER_PRESERVED'};
  if(prior.observationDate===body.observationDate){
   if(JSON.stringify(prior)!==encoded)throw Error('ROTATION_PUBLIC_SAME_DAY_CONFLICT');
   return {status:'UNCHANGED'};
  }
 }
 const db=remote.adapter(coreDb,{allowWrites:true});
 await db.prepare("INSERT INTO public_feed_snapshots_v1(kind,feed_key,snapshot_key,body,stored_at) VALUES('output',?,'current',?,?) ON CONFLICT(kind,feed_key,snapshot_key) DO UPDATE SET body=excluded.body,stored_at=excluded.stored_at WHERE excluded.stored_at>public_feed_snapshots_v1.stored_at AND json_extract(excluded.body,'$.observationDate')>json_extract(public_feed_snapshots_v1.body,'$.observationDate')").bind(key,encoded,storedAt).run();
 const saved=(await remote.query(coreDb,sql,[key])).results[0];
 if(saved?.stored_at!==storedAt||saved.body!==encoded)throw Error('ROTATION_PUBLIC_READBACK_FAILED');
 return {status:'VERIFIED',observationDate:body.observationDate,historyPoints:body.history.length};
}
