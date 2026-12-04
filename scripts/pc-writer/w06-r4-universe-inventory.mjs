// Only newly identified universe tables; do not repeat #5740 credit inventory.
import {DatabaseSync} from 'node:sqlite';
export function inspectR4UniverseCoverage(file){
 const db=new DatabaseSync(file,{readOnly:true,timeout:1000});
 try{
  db.exec('PRAGMA query_only=ON');
  const r2=db.prepare("SELECT universe_key AS universeKey,COUNT(*) AS count,COUNT(DISTINCT observation_date) AS dates,MIN(observation_date) AS firstDate,MAX(observation_date) AS lastDate,MIN(member_count) AS minMembers,MAX(member_count) AS maxMembers FROM market_score_breadth_r2_universe_v1 GROUP BY universe_key ORDER BY universe_key").all();
  const b1=db.prepare("SELECT COUNT(*) AS count,COUNT(DISTINCT trade_date) AS dates,MIN(trade_date) AS firstDate,MAX(trade_date) AS lastDate,MIN(member_count) AS minMembers,MAX(member_count) AS maxMembers FROM market_score_breadth_b1_r3_universe_v1").get();
  const earnings=db.prepare("SELECT COUNT(*) AS count,COUNT(DISTINCT period_end) AS dates,MIN(period_end) AS firstDate,MAX(period_end) AS lastDate FROM market_score_earnings_e1_r3_universe_v1").get();
  return {status:'CANDIDATE',scope:'IDENTIFIED_CORE_UNIVERSE_TABLES_ONLY',groups:r2,tables:[{id:'breadth-r2',count:r2.reduce((s,r)=>s+r.count,0)},{id:'breadth-b1-r3',...b1},{id:'earnings-e1-r3',...earnings}],membershipIdentityVerified:false,publicationAllowed:false,providerCalls:0,d1Writes:0};
 }finally{db.close();}
}
