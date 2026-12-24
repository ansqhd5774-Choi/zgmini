import {REGIME_DATES,REGIME_PREFIX,projectRegimeReconstruction} from '../../lib/market-score/regime-reconstruction-r1.mjs';
export async function publishRegimeReconstruction(local,remote,core,{approved=false}={}){
 if(!approved)throw Error('RECONSTRUCTION_APPROVAL_REQUIRED');
 const pending=[],expected=[];
 for(const date of REGIME_DATES){
  const key=REGIME_PREFIX+date;
  const row=await local.prepare('SELECT body,stored_at FROM market_public_snapshots_v1 WHERE snapshot_key=?').bind(key).first();
  if(!row||!Number.isSafeInteger(row.stored_at))throw Error('RECONSTRUCTION_MISSING');
  projectRegimeReconstruction(key,JSON.parse(row.body));
  const params=[key,row.body,row.stored_at];expected.push(params);
  const old=(await remote.query(core,'SELECT body,stored_at FROM market_public_snapshots_v1 WHERE snapshot_key=?',[key])).results[0];
  if(old){if(old.body!==row.body||old.stored_at!==row.stored_at)throw Error('RECONSTRUCTION_CONFLICT');continue;}
  pending.push({sql:'INSERT INTO market_public_snapshots_v1 (snapshot_key,body,stored_at) VALUES (?,?,?) ON CONFLICT(snapshot_key) DO NOTHING',params});
 }
 if(pending.length)await remote.request(core,pending);
 for(const [key,body,at] of expected){
  const row=(await remote.query(core,'SELECT body,stored_at FROM market_public_snapshots_v1 WHERE snapshot_key=?',[key])).results[0];
  if(row?.body!==body||row?.stored_at!==at)throw Error('RECONSTRUCTION_READBACK_FAILED');
 }
 return {verified:expected.length,submitted:pending.length};
}
