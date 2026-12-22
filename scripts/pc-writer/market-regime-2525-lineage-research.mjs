import {DatabaseSync} from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
const ids=['rates','credit','liquidity','fundFlows','breadth','dollarFx','inflation','employment','growth','consumption','earnings','commodities'];
const metadata=o=>Object.fromEntries(Object.entries(o??{}).filter(([k,v])=>/^(asOfDate|observationDate|releaseDate|releasedAt|publishedAt|calculatedAt|methodologyVersion|modelVersion|source|pointKind|date|storedAt)$/.test(k)&&(typeof v==='string'||typeof v==='number')));
export function inspectRegimeLineage(base){
 const db=new DatabaseSync(path.join(base,'storage','core.sqlite'),{readOnly:true});
 try{
 const rows=db.prepare("SELECT snapshot_key,body,stored_at FROM market_public_snapshots_v1 WHERE snapshot_key GLOB '????-??-??' ORDER BY snapshot_key DESC LIMIT 370").all().reverse();
 const snapshots=rows.map(r=>{const b=JSON.parse(r.body);return {date:r.snapshot_key,storedAt:r.stored_at,domains:(b.domains??[]).filter(d=>ids.includes(d.id)).map(d=>({id:d.id,meta:metadata(d),keys:Object.keys(d),event:metadata(d.lastCalculationEvent),indicators:(d.indicators??[]).map(i=>({id:i.id,meta:metadata(i),keys:Object.keys(i)}))}))}});
 const batches=db.prepare("SELECT substr(batch_key,1,instr(batch_key,':')-1) AS prefix,count(*) AS count,min(stored_at) AS first,max(stored_at) AS last FROM market_input_batches_v1 GROUP BY prefix").all();
 let ledger={status:'ABSENT',events:[]};
 const file=path.join(base,'score-lineage','d05-composite-events-v1.jsonl');
 if(fs.existsSync(file)){
 const stat=fs.statSync(file);if(stat.size>64*1024*1024)throw Error('LEDGER_TOO_LARGE');
 const raw=fs.readFileSync(file,'utf8');if(raw&&!raw.endsWith('\n'))throw Error('LEDGER_PARTIAL');
 ledger={status:'PRESENT_UNAUTHENTICATED',events:raw.trim().split('\n').filter(Boolean).map(s=>{const e=JSON.parse(s);return {calculatedAt:e.calculatedAt,recordedAt:e.recordedAt,asOfDate:e.asOfDate,approvedSourceSha:e.approvedSourceSha,runtimeSourceSha:e.runtimeSourceSha,inputScope:e.inputScope,effectiveUseVerified:e.effectiveUseVerified,completeD05InputLineage:e.completeD05InputLineage,sources:(e.sources??[]).map(x=>({sourceKey:x.sourceKey,storedAt:x.storedAt,selectionWitness:x.selectionWitness}))}})};
 }
 return {snapshots,batches,ledger,operationalWrites:0,providerCalls:0};
 }finally{db.close()}
}
