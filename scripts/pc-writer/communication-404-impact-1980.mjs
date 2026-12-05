// #1980 read-only failure impact audit, no provider calls, no publication.
import path from 'node:path';
import {DatabaseSync} from 'node:sqlite';
export function auditFailureImpact(base){
 const db=new DatabaseSync(path.join(base,'storage','core.sqlite'),{readOnly:true});
 try {
  db.exec('PRAGMA query_only=ON; BEGIN');
  const sourceNames=['market_score_earnings_e1_r3_runs_v1','market_score_earnings_e1_r3_current_v1','public_feed_snapshots_v1'];
  const tables=db.prepare("SELECT name FROM sqlite_schema WHERE type='table' AND name IN (?,?,?)").all(...sourceNames).map(r=>r.name);
  const fed=tables.includes('public_feed_snapshots_v1')?(()=>{
   const row=db.prepare("SELECT body,stored_at FROM public_feed_snapshots_v1 WHERE kind='output' AND feed_key='release-calendar' AND snapshot_key='current'").get();
   if(!row)return null;
   const body=JSON.parse(row.body),s=body.sources?.fed_calendar??null;
   const events=(body.events??[]).filter(x=>x.source==='fed_calendar');
   const monthCounts={};for(const e of events){const m=e.date?.slice(0,7);if(['2026-12','2027-01','2027-02'].includes(m))monthCounts[m]=(monthCounts[m]??0)+1;}
   const inputs=db.prepare("SELECT feed_key,stored_at,length(body) AS bytes FROM public_feed_snapshots_v1 WHERE kind='input' AND snapshot_key='current' AND feed_key IN (?,?,?)").all('release-calendar:fed_calendar:2026-12','release-calendar:fed_calendar:2027-01','release-calendar:fed_calendar:2027-02');
   return {storedAt:row.stored_at,updatedAt:body.updatedAt,overallStatus:body.status,source:s?{status:s.status,checkedAt:s.checkedAt,attemptedAt:s.attemptedAt,coveredMonths:s.coveredMonths,missingMonths:s.missingMonths}:null,monthCounts,inputs};
  })():null;
  const sec=tables.includes('market_score_earnings_e1_r3_runs_v1')&&tables.includes('market_score_earnings_e1_r3_current_v1')?(()=>{
   const period='2026-06-30';
   const runs=db.prepare("SELECT status,started_at,completed_at,universe_count,provider_requests,eps_count,revenue_count,margin_count,current_rows,failure_code FROM market_score_earnings_e1_r3_runs_v1 WHERE period_end=? AND completed_at BETWEEN ? AND ? ORDER BY completed_at DESC LIMIT 10").all(period,'2026-12-04T18:45:00.000Z','2026-12-04T19:20:00.000Z');
   const latest=db.prepare("SELECT status,started_at,completed_at,universe_count,provider_requests,eps_count,revenue_count,margin_count,current_rows,failure_code FROM market_score_earnings_e1_r3_runs_v1 WHERE period_end=? ORDER BY completed_at DESC LIMIT 1").get(period)??null;
   const rows=db.prepare("SELECT metric,provenance_json,retrieved_at FROM market_score_earnings_e1_r3_current_v1 WHERE period_end=? AND metric IN ('revenueGrowth','operatingMargin','epsGrowth')").all(period);
   const counts={};let invalidProvenance=0;
   for(const row of rows){let p;try{p=JSON.parse(row.provenance_json)}catch{invalidProvenance++;continue;}const tag=row.metric==='epsGrowth'?p.tag:row.metric==='revenueGrowth'?p.tag:p.revenueTag;const allowed=['RevenueFromContractWithCustomerExcludingAssessedTax','Revenues','SalesRevenueNet','EarningsPerShareDiluted'];const name=allowed.includes(tag)?tag:'OTHER_OR_MISSING';const k=row.metric+'|'+name;const n=counts[k]??{metric:row.metric,tag:name,total:0,priorToFailureRun:0,atOrAfterFailureRun:0};n.total++;if(row.retrieved_at<'2026-12-04T18:45:00.000Z')n.priorToFailureRun++;else n.atOrAfterFailureRun++;counts[k]=n;}
   return {period,runs,latest,tagCounts:Object.values(counts),invalidProvenance};
  })():null;
  db.exec('ROLLBACK');
  return {observedAt:new Date().toISOString(),tables,fed,sec,checks:[{id:'stored-impact-readback',ok:true}]};
 }finally{db.close();}
}
