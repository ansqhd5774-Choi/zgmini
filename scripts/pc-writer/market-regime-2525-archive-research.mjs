import {DatabaseSync} from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
export function inspectArchiveIdentity(base){
 const db=new DatabaseSync(path.join(base,'storage','core.sqlite'),{readOnly:true});
 try{
 const rows=db.prepare("SELECT snapshot_key,body,stored_at FROM market_public_snapshots_v1 WHERE snapshot_key GLOB '????-??-??' ORDER BY snapshot_key").all();
 const archives=db.prepare("SELECT snapshot_key,body FROM market_public_snapshots_v1 WHERE snapshot_key LIKE 'composite-observed:%'").all();
 const map=new Map(archives.map(r=>[r.snapshot_key,JSON.parse(r.body).points??[]]));
 const file=path.join(base,'score-lineage','d05-composite-events-v1.jsonl');
 const events=fs.existsSync(file)?fs.readFileSync(file,'utf8').trim().split('\n').filter(Boolean).map(JSON.parse):[];
 const matched=events.filter(e=>(map.get(e.archiveKey)??[]).filter(p=>p.calculatedAt===e.calculatedAt&&p.signature===e.outputSignature&&p.score===e.score&&p.asOfDate===e.asOfDate).length===1);
 const snapshots=rows.map(r=>{const b=JSON.parse(r.body);const at=b.updatedAt;const candidates=matched.filter(e=>e.calculatedAt===at&&e.score===b.overall?.score&&e.asOfDate===b.asOfDate);return {date:r.snapshot_key,storedAt:r.stored_at,calculatedAt:at,archiveMatches:candidates.length,runtimeSourceSha:candidates.length===1?candidates[0].runtimeSourceSha:null,domains:(b.domains??[]).map(d=>({id:d.id,method:d.methodologyVersion??d.modelVersion??null,indicators:(d.indicators??[]).map(i=>({id:i.id??i.componentId??i.name,availableAt:i.availableAt??null,observationDate:i.observationDate??i.asOfDate??null}))}))}});
 return {archiveDays:archives.length,events:events.length,matched:matched.length,snapshots,operationalWrites:0};
 }finally{db.close()}
}
