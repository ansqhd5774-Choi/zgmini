import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';

const SNAPSHOT_KEY='detail:recession:v1';
const finite=value=>typeof value==='number'&&Number.isFinite(value);
const validDate=value=>typeof value==='string'&&/^\\d{4}-\\d{2}-\\d{2}$/.test(value)
 &&Number.isFinite(Date.parse(value+'T00:00:00Z'))
 &&new Date(value+'T00:00:00Z').toISOString().slice(0,10)===value;

function summarizeProjection(projection){
 const trend=Array.isArray(projection?.trend)?projection.trend:[];
 const last=trend.at(-1)??null;
 const comparisons=projection?.scoreComparisons&&typeof projection.scoreComparisons==='object'
  ?Object.fromEntries(['week','month','threeMonth','sixMonth','year'].map(key=>[
    key,projection.scoreComparisons[key]===null||finite(projection.scoreComparisons[key])
     ?projection.scoreComparisons[key]:null
   ])):null;
 const components=Array.isArray(projection?.components)?projection.components:[];
 const supplementals=Array.isArray(projection?.supplementals)?projection.supplementals:[];
 return {
  status:typeof projection?.status==='string'?projection.status:'UNKNOWN',
  score:finite(projection?.score)?projection.score:null,
  asOfDate:validDate(projection?.asOfDate)?projection.asOfDate:null,
  methodologyVersion:typeof projection?.methodologyVersion==='string'?projection.methodologyVersion:null,
  historyMode:typeof projection?.historyMode==='string'?projection.historyMode:null,
  sourceVersion:typeof projection?.sourceVersion==='string'?projection.sourceVersion:null,
  sourceStoredAt:finite(projection?.sourceStoredAt)?projection.sourceStoredAt:null,
  trend:{count:trend.length,firstDate:validDate(trend[0]?.label)?trend[0].label:null,
   lastDate:validDate(last?.label)?last.label:null,lastScore:finite(last?.value)?last.value:null},
  scoreComparisons:comparisons,
  components:{count:components.length,ids:components.map(row=>typeof row?.id==='string'?row.id:null).filter(Boolean),
   observations:components.map(row=>({id:typeof row?.id==='string'?row.id:null,
    observationDate:validDate(row?.observationDate)?row.observationDate:null,
    trendCount:Array.isArray(row?.trend)?row.trend.length:0}))},
  supplementals:{count:supplementals.length,rows:supplementals.map(row=>({id:typeof row?.id==='string'?row.id:null,
   status:typeof row?.status==='string'?row.status:null,
   observationDate:validDate(row?.observationDate)?row.observationDate:null,
   trendCount:Array.isArray(row?.trend)?row.trend.length:0}))},
 };
}

/**
 * Read only the already-saved local R13 publication envelope.
 * This does not read providers, call D1, write SQLite, or invoke a projection builder.
 */
export function inspectRecessionStoredProjection(dataRoot,snapshotKey=SNAPSHOT_KEY){
 if(snapshotKey!==SNAPSHOT_KEY)throw Error('R13_SNAPSHOT_KEY_OUT_OF_SCOPE');
 if(typeof dataRoot!=='string'||!path.isAbsolute(dataRoot))throw Error('R13_DATA_ROOT_INVALID');
 const dbPath=path.join(dataRoot,'storage','core.sqlite');
 if(!fs.existsSync(dbPath))return {state:'DB_MISSING',rows:[{snapshotKey}]};
 const dbStat=fs.statSync(dbPath);
 let db;
 try{
  db=new DatabaseSync(dbPath,{readOnly:true});
  const table=db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name=?")
   .get('market_public_snapshots_v1');
  if(!table)return {state:'TABLE_MISSING',rows:[{snapshotKey,dbBytes:dbStat.size}]};
  const row=db.prepare('SELECT body,stored_at FROM market_public_snapshots_v1 WHERE snapshot_key=?')
   .get(snapshotKey);
  if(!row)return {state:'SNAPSHOT_MISSING',rows:[{snapshotKey,dbBytes:dbStat.size}]};
  if(typeof row.body!=='string')return {state:'BODY_INVALID',rows:[{snapshotKey,storedAt:finite(row.stored_at)?row.stored_at:null}]};
  const body=JSON.parse(row.body);
  const projection=body?.projection;
  if(!projection||typeof projection!=='object'||Array.isArray(projection))
   return {state:'PROJECTION_MISSING',rows:[{snapshotKey,storedAt:finite(row.stored_at)?row.stored_at:null,
    bodySha256:createHash('sha256').update(row.body).digest('hex')}]};
  return {state:'LOCAL_STORED_SNAPSHOT_READ',rows:[{
   snapshotKey,storedAt:finite(row.stored_at)?row.stored_at:null,dbBytes:dbStat.size,
   bodySha256:createHash('sha256').update(row.body).digest('hex'),
   projection:summarizeProjection(projection),
  }]};
 }finally{db?.close();}
}
