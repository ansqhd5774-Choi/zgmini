import fs from 'node:fs';
import path from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import {summarizeApiConnectionHealth,publicApiConnectionSummary} from '../../worker/api-connection-health.mjs';

export function readRuntimeHealth(base){
 const readJson=name=>{try{return JSON.parse(fs.readFileSync(path.join(base,name),'utf8').replace(/^\ufeff/,''));}catch{return null;}};
 const report=readJson('local-writer-last-run.json'),ledger=readJson('local-publication-ledger.json');
 const db=new DatabaseSync(path.join(base,'storage','core.sqlite'),{readOnly:true});
 let row;try{db.exec('PRAGMA query_only=ON');row=db.prepare("SELECT body,stored_at FROM public_feed_snapshots_v1 WHERE kind='output' AND feed_key=? AND snapshot_key='current'").get('api-connection-health');}finally{db.close();}
 const body=row?JSON.parse(row.body):null;
 const summary=publicApiConnectionSummary(summarizeApiConnectionHealth(body,Date.now()));
 const actual=report?.apiConnectionHealth;
 const countsMatch=(a,b)=>['normal','failed','unknown','total'].every(k=>a?.[k]===b?.[k]);
 const projectionMatchesReport=Boolean(body&&actual&&body.source===actual.communicationSource&&body.observedAt===actual.observedAt&&countsMatch(body.api,actual.api)&&countsMatch(body.http,actual.http));
 const reportSourceMatches=report?.source==='7ad71c1dd3413c16d00b6ec95ef39c6fbf0be37e';
 const ledgerMatchesRun=Boolean(ledger&&report&&ledger.source===report.source&&Number.isFinite(ledger.at)&&ledger.at>=Date.parse(report.at));
 return {observedAt:new Date().toISOString(),snapshot:body?{source:body.source,storedAt:row.stored_at,bodySha256:createHash('sha256').update(row.body).digest('hex'),observedAt:body.observedAt,status:body.status,api:body.api,http:body.http,monitored:body.monitored}:null,expectedPublic:summary,writer:report?{source:report.source,at:report.at,mode:report.mode,status:report.status,projectionSource:actual?.communicationSource??null,projectionAt:actual?.observedAt??null,healthFailures:(report.failures??[]).filter(x=>JSON.stringify(x).includes('api-connection-health')).length}:null,ledger:ledger?{source:ledger.source,at:ledger.at,status:ledger.status}:null,projectionMatchesReport,reportSourceMatches,ledgerMatchesRun,checks:[{id:'read-only-snapshot-readback',ok:true}]};
}
