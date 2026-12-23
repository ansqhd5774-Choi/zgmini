import {DatabaseSync} from 'node:sqlite';
import path from 'node:path';
export function inspectHistorySchema(base){
 const db=new DatabaseSync(path.join(base,'storage','history.sqlite'),{readOnly:true});
 try{
 const tables=db.prepare("SELECT name,sql FROM sqlite_schema WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all();
 return {tables,operationalWrites:0,providerCalls:0};
 }finally{db.close();}
}

export function inspectCoreCoverage(base,fromDay,toDay){
 const db=new DatabaseSync(path.join(base,'storage','core.sqlite'),{readOnly:true});
 const ids=['rates','credit','liquidity','fundFlows','breadth','dollarFx','inflation','employment','growth','consumption','earnings','commodities'];
 try{
 const tables=db.prepare("SELECT name,sql FROM sqlite_schema WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all();
 const rows=db.prepare("SELECT snapshot_key,body,stored_at FROM market_public_snapshots_v1 WHERE snapshot_key BETWEEN ? AND ? ORDER BY snapshot_key").all(fromDay,toDay);
 const current=db.prepare("SELECT body FROM market_public_snapshots_v1 WHERE snapshot_key='current'").get();
 const valid=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0&&x<=100;
 const gaps=Array.from({length:6},(_,i)=>'2026-12-0'+(i+2)).map(date=>{
 const row=rows.find(r=>r.snapshot_key===date);if(!row)return {date,reason:'SNAPSHOT_ABSENT'};
 const b=JSON.parse(row.body);return {date,status:b.status,asOfDate:b.asOfDate,overallStatus:b.overall?.status,domains:ids.map(id=>{const d=b.domains?.find(x=>x.id===id);return {id,status:d?.status??null,valid:valid(d?.score)}})};
 });
 const b=current?JSON.parse(current.body):null;
 const trends=ids.map(id=>{const d=b?.domains?.find(x=>x.id===id);const t=Array.isArray(d?.trend)?d.trend:[];return {id,count:t.length,fields:Object.keys(t[0]??{}),points:t.map(p=>({label:p.label??p.date??null,value:p.value??p.score??null}))};});
 return {tables,gaps,trends,snapshotCount:rows.length,operationalWrites:0,providerCalls:0};
 }finally{db.close();}
}

export function inspectAdditionalDomainHistory(base,fromDay,toDay){
 const db=new DatabaseSync(path.join(base,'storage','core.sqlite'),{readOnly:true});
 try{
 const liquidity=db.prepare('SELECT methodology_version,COUNT(*) AS count,MIN(as_of_date) AS first,MAX(as_of_date) AS last FROM market_liquidity_active_history_v1 GROUP BY methodology_version').all();
 const candidates=db.prepare('SELECT revision,candidate_id,COUNT(*) AS count,MIN(score_date) AS first,MAX(score_date) AS last FROM c1_r3_candidate_scores_v1 GROUP BY revision,candidate_id').all();
 const datasets=db.prepare('SELECT provider,dataset,COUNT(*) AS count,MIN(first_observation_date) AS first,MAX(last_observation_date) AS last,SUM(row_count) AS rows FROM api_history_chunks_v1 GROUP BY provider,dataset').all();
 const rows=db.prepare("SELECT snapshot_key,body FROM market_public_snapshots_v1 WHERE snapshot_key BETWEEN ? AND ? ORDER BY snapshot_key").all(fromDay,toDay);
 const domains={};
 for(const row of rows){const b=JSON.parse(row.body);for(const d of b.domains??[]){if(!d.id)continue;const m=domains[d.id]??={};for(const p of d.trend??[]){const date=p.label??p.date;if(typeof date!=='string'||!/^\\d{4}-\\d{2}-\\d{2}$/.test(date)||date>row.snapshot_key||!Number.isFinite(p.value)||p.value<0||p.value>100)continue; m[date]={value:p.value,snapshotDate:row.snapshot_key};}}}
 return {liquidity,candidates,datasets,domains,operationalWrites:0,providerCalls:0};
 }finally{db.close();}
}

export async function inspectReferenceProjection(base){
 const {projectMarketRegime,referenceChartSeries}=await import('../../lib/market-score/market-regime-2525.mjs');
 const db=new DatabaseSync(path.join(base,'storage','core.sqlite'),{readOnly:true});
 try{
 const current=db.prepare("SELECT body,stored_at FROM market_public_snapshots_v1 WHERE snapshot_key='current'").get();
 if(!current)throw new Error('CURRENT_SNAPSHOT_ABSENT');
 const body=JSON.parse(current.body),now=Number(current.stored_at),end=body.asOfDate;
 if(!Number.isSafeInteger(now)||!end)throw new Error('INVALID_CURRENT_SNAPSHOT');
 const start=new Date(Date.parse(end)-364*86400000).toISOString().slice(0,10);
 const rows=db.prepare("SELECT snapshot_key,body,stored_at FROM market_public_snapshots_v1 WHERE snapshot_key BETWEEN ? AND ? ORDER BY snapshot_key").all(start,end).map(r=>({date:r.snapshot_key,body:JSON.parse(r.body),storedAt:Number(r.stored_at)}));
 const result=projectMarketRegime(rows,body,now),points=result.points.filter(p=>p.date>=start&&p.date<=end);
 const actual=points.filter(p=>p.sourceMode==='ACTUAL'),reference=points.filter(p=>p.sourceMode==='REFERENCE_NOT_PIT');
 const ids=['rates','credit','liquidity','fundFlows','breadth','dollarFx','inflation','employment','growth','consumption','earnings','commodities'];
 const chartSeries=referenceChartSeries(body).map((series,i)=>({id:ids[i],points:series.map(p=>({date:p.date??p.label,value:p.value??p.score??null}))}));
 const compositeDates=[...new Set((body.overall?.trend??[]).filter(p=>Number.isFinite(p.value??p.score)).map(p=>(p.label??p.date)?.slice(0,10)).filter(d=>d>=start&&d<=end))].sort();
 const regimeDates=new Set(points.map(p=>p.date));
 const gaps=points.slice(1).map((p,i)=>(Date.parse(p.date)-Date.parse(points[i].date))/86400000);
 return {chartSeries,compositeDates,compositeMatched:compositeDates.filter(d=>regimeDates.has(d)).length,compositeUnmatched:compositeDates.filter(d=>!regimeDates.has(d)),nonDailyIntervals:gaps.filter(g=>g!==1).length,elevenDayWindows:points.filter((p,i)=>i>=10&&gaps.slice(i-10,i).every(g=>g===1)).length,start,end,status:result.status,actual:actual.length,reference:reference.length,missing:365-points.length,actualClassified:actual.filter(p=>p.displayState!==null).length,referenceClassified:reference.filter(p=>p.displayState!==null).length,points,operationalWrites:0,providerCalls:0};
 }finally{db.close();}
}
