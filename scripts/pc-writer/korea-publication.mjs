const SNAPSHOT_COLUMNS=['date','methodology_version','factors_json','composite_json','history_mode','point_in_time_verified','source_observed_at','calculated_at'];
const DATE_COLUMNS=['date','status','kospi_count','valid_high_count','valid_low_count','valid_share_volume_count','rows_stored','krx_request_count','bok_request_count','fetched_at','methodology_version'];
export function koreaPublicationPlan(snapshot,checkpoint){
 if(!checkpoint||checkpoint.date!==snapshot?.date||checkpoint.status!=='COMPLETE'||checkpoint.methodology_version!==snapshot.methodology_version)throw Error('KOREA_PUBLICATION_CHECKPOINT_REQUIRED');
 for(const [row,columns] of [[checkpoint,DATE_COLUMNS],[snapshot,SNAPSHOT_COLUMNS]])if(columns.some(k=>row[k]===undefined))throw Error('KOREA_PUBLICATION_COLUMN_MISSING');
 // Only the completed-date metadata required by the snapshot FK; no provider rows.
 return [[checkpoint,DATE_COLUMNS,'kfg_rev7_market_dates'],[snapshot,SNAPSHOT_COLUMNS,'kfg_rev7_snapshots']].map(([row,columns,table])=>({sql:`INSERT INTO ${table}(${columns.join(',')}) VALUES(${columns.map(()=>'?').join(',')}) ON CONFLICT(date) DO NOTHING`,params:columns.map(k=>row[k])}));
}

// Readback evidence is independent of the common Writer exit verdict. Existing
// dates remain immutable; a mismatch is reported, never repaired by overwrite.
export async function verifyKoreaPublication({snapshot,readRemote,readCheckpoint,publish}){
 if(!snapshot)return {status:'UNVERIFIED',reason:'LOCAL_KOREA_SNAPSHOT_MISSING',date:null,action:'NONE'};
 const date=snapshot.date;
 const matches=row=>!!row&&row.date===date&&row.methodology_version===snapshot.methodology_version&&
  typeof snapshot.composite_json==='string'&&typeof snapshot.factors_json==='string'&&
  row.composite_json===snapshot.composite_json&&row.factors_json===snapshot.factors_json;
 const evidence=(row,action)=>matches(row)?{status:'VERIFIED',date,action}:{status:'UNVERIFIED',reason:'LOCAL_KOREA_PUBLICATION_MISMATCH',date,action};
 const existing=await readRemote(date);
 if(existing)return evidence(existing,'EXISTING');
 await publish(koreaPublicationPlan(snapshot,await readCheckpoint(date)));
 return evidence(await readRemote(date),'INSERT');
}
