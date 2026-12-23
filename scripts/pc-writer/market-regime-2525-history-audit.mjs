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
