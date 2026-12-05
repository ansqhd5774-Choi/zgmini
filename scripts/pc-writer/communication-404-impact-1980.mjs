// #1980 read-only failure impact audit, no provider calls, no publication.
import path from 'node:path';
import fs from 'node:fs';
import {providerEndpointFingerprint} from './provider-endpoint-fingerprint.mjs';
import {assessCollectorReadback} from './communication-role-assessment-design-1980.mjs';
import {parseFedMonthlyCalendar} from '../../lib/release-calendar.mjs';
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

/** Additional exact-run proof check. Never turn time proximity alone into a batch ID. */
export function auditSameRunRoleProof(base){
 const db=new DatabaseSync(path.join(base,'storage','core.sqlite'),{readOnly:true});
 const target={fed:'2026-12-04T22:01:35.040Z',sec:'2026-12-04T19:02:34.249Z'};
 const exactRows={};
 for(const name of ['collection-events.jsonl','provider-endpoint-events.jsonl']){
  const file=path.join(base,name),st=fs.lstatSync(file);
  if(!st.isFile()||st.isSymbolicLink()||st.size>8*1024*1024||st.size<1)throw Error('INPUT_LEAF_INVALID');
  const fd=fs.openSync(file,'r');try{
   const a=fs.fstatSync(fd),bytes=Buffer.alloc(a.size);let n=0;
   while(n<bytes.length){const k=fs.readSync(fd,bytes,n,bytes.length-n,n);if(!k)throw Error('INPUT_SHORT');n+=k;}
   const z=fs.fstatSync(fd);if(a.size!==st.size||z.size!==a.size||z.mtimeMs!==a.mtimeMs)throw Error('INPUT_CHANGED');
   exactRows[name]=bytes.toString('utf8').split('\n').filter(l=>l.includes(target.fed)||l.includes(target.sec)).map(l=>JSON.parse(l)).filter(x=>Object.values(target).includes(x.at));
  }finally{fs.closeSync(fd);}
 }
 const finite=x=>typeof x==='number'&&Number.isFinite(x);
 const countsEqual=(a,b)=>!!a&&!!b&&Object.keys({...a,...b}).every(k=>(a[k]??0)===(b[k]??0));
 const targetReceipts=(at,host,specs,scope)=>{
  const cs=exactRows['collection-events.jsonl'].filter(x=>x.at===at&&x.providers?.[host]);
  const es=exactRows['provider-endpoint-events.jsonl'].filter(x=>x.at===at&&x.endpointPaths?.[host]);
  if(cs.length!==1||es.length!==1)return {linked:false,rows:[],reason:'NONUNIQUE_REPORT'};
  const hostRow=cs[0].providers[host],routeMap=es[0].endpointPaths[host];
  const statusTotals={},sum=Object.values(routeMap).reduce((n,r)=>{
   if(!Number.isSafeInteger(r.requests)||r.requests<1||!r.statuses||Object.values(r.statuses).some(x=>!Number.isSafeInteger(x)||x<0)||Object.values(r.statuses).reduce((a,b)=>a+b,0)!==r.requests)return NaN;
   for(const [k,v] of Object.entries(r.statuses))statusTotals[k]=(statusTotals[k]??0)+v;
   return n+r.requests;
  },0);
  if(sum!==hostRow.requests||!countsEqual(statusTotals,hostRow.statuses)||es[0].endpointTrackingOmitted!==0)return {linked:false,rows:[],reason:'STATUS_ACCOUNTING'};
  const rows=specs.flatMap(s=>{
   const fp=providerEndpointFingerprint(s.url),v=routeMap[fp?.id];if(!v)return [];
   const codes=Object.keys(v.statuses).filter(k=>v.statuses[k]>0);if(codes.length!==1)return [];
   const status=Number(codes[0]);return [{id:fp.id,scope,batchId:at,verified:true,status:Number.isInteger(status)?status:codes[0],role:s.role,period:s.period,...(s.tag?{tag:s.tag}:{})}];
  });
  return {linked:true,rows,matched:rows.length,job:cs[0].job??null,lane:cs[0].lane??null,hostRequests:hostRow.requests};
 };
 try{
  db.exec('PRAGMA query_only=ON; BEGIN');
  const fedSpecs=['2026-12','2027-01','2027-02'].map((period,i)=>({period,role:i?'fed_future_month':'fed_current_month',url:'https://www.federalreserve.gov/newsevents/'+period.slice(0,4)+'-'+['december','january','february'][i]+'.htm?view=calendar'}));
  const fed=targetReceipts(target.fed,'www.federalreserve.gov',fedSpecs,'fed_calendar');
  const snapshot=db.prepare("SELECT body,stored_at FROM public_feed_snapshots_v1 WHERE kind='output' AND feed_key='release-calendar' AND snapshot_key='2026-12-04'").get();
  const input=db.prepare("SELECT body,stored_at FROM public_feed_snapshots_v1 WHERE kind='input' AND feed_key='release-calendar:fed_calendar:2026-12' AND snapshot_key='2026-12-04'").get();
  let fedProof=null;
  if(snapshot&&input){
   const output=JSON.parse(snapshot.body),src=output.sources?.fed_calendar,raw=JSON.parse(input.body);
   const events=(output.events??[]).filter(x=>x.source==='fed_calendar'&&x.date?.startsWith('2026-12'));
   let parseCount=null,matchingEvents=false;try{const parsed=parseFedMonthlyCalendar(raw.text,'2026-12',{sourceUrl:fedSpecs[0].url});parseCount=parsed.length;const keys=x=>x.map(e=>e.id+':'+e.date).sort();matchingEvents=JSON.stringify(keys(parsed))===JSON.stringify(keys(events));}catch{}
   // Legacy report stores no authenticated shared run id linking the calendar
   // snapshot to the transport batch. Even exact vintage + raw reparse does not
   // establish a missing run identifier. Preserve that limitation.
   fedProof={storedAt:snapshot.stored_at,inputStoredAt:input.stored_at,matchingInputOutputTime:snapshot.stored_at===input.stored_at,parseCount,eventCount:events.length,matchingEvents,sourceStatus:src?.status??null,coveredMonths:src?.coveredMonths??[],missingMonths:src?.missingMonths??[],linkage:'LEGACY_NO_EXACT_RUN_ID'};
  }
  const fedResult=assessCollectorReadback({scope:'fed_calendar',batchId:target.fed,requestRows:fed.rows,readback:fedProof?{scope:'fed_calendar',batchId:target.fed,verified:false,linkage:fedProof.linkage,currentMonth:'2026-12',status:fedProof.sourceStatus,coveredMonths:fedProof.coveredMonths,currentEventCount:fedProof.eventCount}:null});
  const tags=['RevenueFromContractWithCustomerExcludingAssessedTax','Revenues','SalesRevenueNet'];
  const secSpecs=[];
  for(const tag of [...tags,'EarningsPerShareDiluted','OperatingIncomeLoss']){
   for(const period of tag==='OperatingIncomeLoss'?['CY2026Q2']:['CY2026Q2','CY2025Q2']){
    secSpecs.push({period,tag,role:tag==='SalesRevenueNet'?'sec_revenue_fallback':tags.includes(tag)?'sec_revenue_candidate':'sec_required_metric',url:'https://data.sec.gov/api/xbrl/frames/us-gaap/'+tag+'/'+(tag==='EarningsPerShareDiluted'?'USD-per-shares':'USD')+'/'+period+'.json'});
   }
  }
  const sec=targetReceipts(target.sec,'data.sec.gov',secSpecs,'sec_earnings');
  const runs=db.prepare("SELECT status,started_at,completed_at,universe_count,provider_requests,eps_count,revenue_count,margin_count FROM market_score_earnings_e1_r3_runs_v1 WHERE period_end='2026-06-30' AND started_at='2026-12-04T19:02:30.708Z' AND completed_at='2026-12-04T19:02:34.208Z'").all();
  let secProof=null;
  if(runs.length===1){
   const run=runs[0];
   const rows=db.prepare("SELECT metric,provenance_json,retrieved_at FROM market_score_earnings_e1_r3_current_v1 WHERE period_end='2026-06-30' AND retrieved_at>=? AND retrieved_at<=?").all(run.started_at,run.completed_at);
   const byMetric={epsGrowth:0,revenueGrowth:0,operatingMargin:0},byTag={};let invalid=0;
   for(const row of rows){let p;try{p=JSON.parse(row.provenance_json)}catch{invalid++;continue;}
    if(!Object.hasOwn(byMetric,row.metric)){invalid++;continue;}byMetric[row.metric]++;
    const tag=row.metric==='operatingMargin'?p.revenueTag:p.tag;
    const safeTag=[...tags,'EarningsPerShareDiluted'].includes(tag)?tag:'OTHER';
    const k=row.metric+'|'+safeTag;byTag[k]=(byTag[k]??0)+1;
   }
   // Counts in the locked run interval corroborate saved results but lack
   // the authenticated run-id/issuer membership and exact request linkage.
   secProof={run,byMetric,byTag,invalid,countsMatch:byMetric.epsGrowth===run.eps_count&&byMetric.revenueGrowth===run.revenue_count&&byMetric.operatingMargin===run.margin_count,linkage:'LEGACY_NO_EXACT_RUN_ID'};
  }
  const secResult=assessCollectorReadback({scope:'sec_earnings',batchId:target.sec,requestRows:sec.rows,readback:secProof?{scope:'sec_earnings',batchId:target.sec,verified:false,linkage:secProof.linkage,frames:['CY2026Q2','CY2025Q2'],status:secProof.run.status}:null});
  db.exec('ROLLBACK');
  return {observedAt:new Date().toISOString(),fed:{receiptLinked:fed.linked,matched:fed.matched??0,sourceProof:fedProof,result:fedResult},sec:{receiptLinked:sec.linked,matched:sec.matched??0,sourceProof:secProof,result:secResult},checks:[{id:'raw-failure-preserved',ok:fedResult.rawVerdict==='failed'&&secResult.rawVerdict==='failed'},{id:'legacy-no-false-optional',ok:fedResult.optional===0&&secResult.optional===0}]};
 }finally{db.close();}
}
