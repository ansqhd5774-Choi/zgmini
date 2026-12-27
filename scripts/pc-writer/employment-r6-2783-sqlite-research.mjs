import {DatabaseSync} from 'node:sqlite';
export function inspectDolRuns(dbPath){
 const db=new DatabaseSync(dbPath,{readOnly:true,timeout:1000});
 try{
 db.exec('PRAGMA query_only=ON; BEGIN');
 const rows=db.prepare("SELECT status,completed_at,collected_rows,inserted_count,revised_count,noop_count,rejected_count,history_rows_added,detail_json FROM market_score_employment_r4_shadow_runs_v1 WHERE provider=? AND json_extract(detail_json,'$.mode')='RELEASE' ORDER BY completed_at DESC LIMIT 5").all('EMPLOYMENT_R6_DOL_UI_WEEKLY_CLAIMS');
 return {runs:rows.map(({detail_json,...row})=>({...row,detail:JSON.parse(detail_json)})),operationalWrites:0,providerCalls:0,publicationAllowed:false};
 }finally{db.close();}
}
