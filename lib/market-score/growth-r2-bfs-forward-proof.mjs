// Pure read-only release proof shared by storage and Native diagnostics.
// No schema initialization, network access or operational writes.
export async function readGrowthR2VerifiedBfsForwardMonth(db,{asOf}={}){
 if(!db?.prepare||typeof asOf!=='string'||!/^20\d{2}-\d{2}-\d{2}$/.test(asOf)||
  !Number.isFinite(Date.parse(asOf+'T00:00:00Z')))
  return {status:'UNVERIFIED',latestMonth:null};
 const query="SELECT candidate_id, MAX(observation_date) AS last_date "+
  "FROM growth_r2_feature_history_v1 WHERE pit_eligible=1 "+
  "AND provider='Census BFS' AND feature_revision='G12_HARMONIZED_FEATURE_R1' "+
  "AND candidate_id IN('G060','G061','G062') "+
  "AND substr(available_at,1,10)<=? GROUP BY candidate_id";
 const rows=(await db.prepare(query).bind(asOf).all())?.results??[];
 if(rows.length!==3)return {status:'UNVERIFIED',latestMonth:null};
 const seen=new Map();
 for(const row of rows){
  if(!['G060','G061','G062'].includes(row.candidate_id)||seen.has(row.candidate_id)||
   typeof row.last_date!=='string'||!/^20\d{2}-(?:0[1-9]|1[0-2])-01$/.test(row.last_date))
   return {status:'UNVERIFIED',latestMonth:null};
  seen.set(row.candidate_id,row.last_date);
 }
 if(seen.size!==3||new Set(seen.values()).size!==1)
  return {status:'UNVERIFIED',latestMonth:null};
 const latestMonth=seen.get('G060');
 const currentMonth=asOf.slice(0,7)+'-01';
 return latestMonth<currentMonth?{status:'VERIFIED_STORED_FORWARD',latestMonth}:
  {status:'UNVERIFIED',latestMonth:null};
}
