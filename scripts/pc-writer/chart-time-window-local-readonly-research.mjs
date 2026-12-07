import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';

const SNAPSHOT_KEYS=Object.freeze(['current','detail:credit-risk:v1','detail:supply-shock:v1','detail:earnings-recession:v1']);
const DOMAIN_IDS=Object.freeze(['credit','growth','earnings','liquidity','fundFlows']);
const finite=value=>typeof value==='number'&&Number.isFinite(value);
const validDate=value=>typeof value==='string'&&/^\\d{4}-\\d{2}-\\d{2}$/.test(value)
 &&Number.isFinite(Date.parse(value+'T00:00:00Z'))
 &&new Date(value+'T00:00:00Z').toISOString().slice(0,10)===value;
const safeComparisons=value=>value&&typeof value==='object'&&!Array.isArray(value)
 ?Object.fromEntries(['week','month','threeMonth','sixMonth','year'].map(k=>[k,value[k]===null||finite(value[k])?value[k]:null]))
 :null;

function summarizeTrend(value){
 const rows=Array.isArray(value)?value:[];
 const first=rows[0]??null,last=rows.at(-1)??null;
 const dateOf=row=>validDate(row?.date)?row.date:validDate(row?.label)?row.label:null;
 const scoreOf=row=>finite(row?.score)?row.score:finite(row?.value)?row.value:null;
 return {count:rows.length,firstDate:dateOf(first),lastDate:dateOf(last),lastScore:scoreOf(last)};
}
function summarizeDomain(domain){
 return {
  id:typeof domain?.id==='string'?domain.id:null,
  status:typeof domain?.status==='string'?domain.status:'UNKNOWN',
  score:finite(domain?.score)?domain.score:null,
  asOfDate:validDate(domain?.asOfDate)?domain.asOfDate:null,
  observationDate:validDate(domain?.observationDate)?domain.observationDate:null,
  methodologyVersion:typeof domain?.methodologyVersion==='string'?domain.methodologyVersion:null,
  modelVersion:typeof domain?.modelVersion==='string'?domain.modelVersion:null,
  freshness:typeof domain?.freshness==='string'?domain.freshness:null,
  trend:summarizeTrend(domain?.trend),
  scoreComparisons:safeComparisons(domain?.scoreComparisons),
  indicators:Array.isArray(domain?.indicators)?domain.indicators.map(row=>({
   id:typeof row?.id==='string'?row.id:null,
   status:typeof row?.status==='string'?row.status:null,
   observationDate:validDate(row?.observationDate)?row.observationDate:null,
   trendCount:Array.isArray(row?.trend)?row.trend.length:0,
   trend:summarizeTrend(row?.trend),
  })):[],
 };
}
function summarizeDetail(payload){
 const trend=Array.isArray(payload?.trend)?payload.trend:Array.isArray(payload?.history)?payload.history:[];
 const factors=Array.isArray(payload?.components)?payload.components:Array.isArray(payload?.indicators)?payload.indicators:[];
 const supplementals=Array.isArray(payload?.supplementals)?payload.supplementals:[];
 return {
  status:typeof payload?.status==='string'?payload.status:'UNKNOWN',
  score:finite(payload?.score)?payload.score:null,
  asOfDate:validDate(payload?.asOfDate)?payload.asOfDate:null,
  observationDate:validDate(payload?.observationDate)?payload.observationDate:null,
  scoreObservationMonth:typeof payload?.scoreObservationMonth==='string'?payload.scoreObservationMonth:null,
  methodologyVersion:typeof payload?.methodologyVersion==='string'?payload.methodologyVersion:null,
  historyMode:typeof payload?.historyMode==='string'?payload.historyMode:null,
  freshness:typeof payload?.freshness==='string'?payload.freshness:null,
  trend:summarizeTrend(trend),
  scoreComparisons:safeComparisons(payload?.scoreComparisons),
  factors:factors.map(row=>({
   id:typeof row?.id==='string'?row.id:null,
   status:typeof row?.status==='string'?row.status:null,
   observationDate:validDate(row?.observationDate)?row.observationDate:null,
   trendCount:Array.isArray(row?.trend)?row.trend.length:0,
   trend:summarizeTrend(row?.trend),
  })),
  supplementals:supplementals.map(row=>({
   id:typeof row?.id==='string'?row.id:null,
   status:typeof row?.status==='string'?row.status:null,
   observationDate:validDate(row?.observationDate)?row.observationDate:null,
   trendCount:Array.isArray(row?.trend)?row.trend.length:0,
  })),
 };
}

export function inspectChartLocalStoredProjections(dataRoot){
 if(typeof dataRoot!=='string'||!path.isAbsolute(dataRoot))throw Error('CHART_READBACK_DATA_ROOT_INVALID');
 const dbPath=path.join(dataRoot,'storage','core.sqlite');
 if(!fs.existsSync(dbPath))return {state:'DB_MISSING',rows:SNAPSHOT_KEYS.map(snapshotKey=>({snapshotKey,state:'DB_MISSING'}))};
 const stat=fs.statSync(dbPath);
 let db;
 try{
  db=new DatabaseSync(dbPath,{readOnly:true});
  const table=db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name=?").get('market_public_snapshots_v1');
  if(!table)return {state:'TABLE_MISSING',rows:SNAPSHOT_KEYS.map(snapshotKey=>({snapshotKey,state:'TABLE_MISSING',dbBytes:stat.size}))};
  const read=db.prepare('SELECT body,stored_at FROM market_public_snapshots_v1 WHERE snapshot_key=?');
  const rows=SNAPSHOT_KEYS.map(snapshotKey=>{
   const row=read.get(snapshotKey);
   if(!row)return {snapshotKey,state:'SNAPSHOT_MISSING'};
   if(typeof row.body!=='string')return {snapshotKey,state:'BODY_INVALID',storedAt:finite(row.stored_at)?row.stored_at:null};
   const body=JSON.parse(row.body);
   const storedAt=finite(row.stored_at)?row.stored_at:null;
   const bodySha256=createHash('sha256').update(row.body).digest('hex');
   if(snapshotKey==='current'){
    const domains=Array.isArray(body?.domains)?body.domains:[];
    return {snapshotKey,state:'LOCAL_STORED_SNAPSHOT_READ',storedAt,bodySha256,
     snapshotStatus:typeof body?.status==='string'?body.status:'UNKNOWN',
     asOfDate:validDate(body?.asOfDate)?body.asOfDate:null,
     domains:DOMAIN_IDS.map(id=>summarizeDomain(domains.find(d=>d?.id===id)??null))};
   }
   const projection=body?.projection,payload=body?.payload;
   const metadata=projection&&typeof projection==='object'&&!Array.isArray(projection)?{
    status:typeof projection.status==='string'?projection.status:'UNKNOWN',
    sourceVersion:typeof projection.sourceVersion==='string'?projection.sourceVersion:null,
    sourceStoredAt:finite(projection.sourceStoredAt)?projection.sourceStoredAt:null,
    expectedSourceVersion:typeof projection.expectedSourceVersion==='string'?projection.expectedSourceVersion:null,
    expectedSourceStoredAt:finite(projection.expectedSourceStoredAt)?projection.expectedSourceStoredAt:null,
    builtAt:finite(projection.builtAt)?projection.builtAt:null,
    asOf:validDate(projection.asOf)?projection.asOf:null,
    validUntil:finite(projection.validUntil)?projection.validUntil:null,
   }:null;
   return {snapshotKey,state:'LOCAL_STORED_SNAPSHOT_READ',storedAt,bodySha256,projectionMetadata:metadata,
    payload:payload&&typeof payload==='object'&&!Array.isArray(payload)?summarizeDetail(payload):{state:'PAYLOAD_MISSING'}};
  });
  return {state:'LOCAL_STORED_READ_COMPLETE',dbBytes:stat.size,rows};
 }finally{db?.close();}
}


const DATE_FIELD_NAMES=new Set(['date','label','observationDate','asOfDate','updatedAt','availableAt','retrievedAt','publishedAt','publicationDate','period','month','quarter','periodEnd','financialPeriodEnd','scoreObservationMonth']);
function dateFieldShape(value){
 if(!value||typeof value!=='object'||Array.isArray(value))return null;
 const fields={};
 for(const [key,item] of Object.entries(value)){
  if(DATE_FIELD_NAMES.has(key)&&typeof item==='string')fields[key]=item.slice(0,40);
 }
 return {keys:Object.keys(value).sort(),dateFields:fields};
}
function trendShape(value){
 const rows=Array.isArray(value)?value:[];
 return {count:rows.length,first:dateFieldShape(rows[0]),last:dateFieldShape(rows.at(-1))};
}
function domainShape(domain){
 return {
  id:typeof domain?.id==='string'?domain.id:null,
  dateFields:dateFieldShape(domain),
  trend:trendShape(domain?.trend),
  indicatorShapes:Array.isArray(domain?.indicators)?domain.indicators.map(row=>({
   id:typeof row?.id==='string'?row.id:null,dateFields:dateFieldShape(row),trend:trendShape(row?.trend)
  })):[],
 };
}
function detailShape(payload){
 return {
  dateFields:dateFieldShape(payload),
  trend:trendShape(payload?.trend??payload?.history),
  factorShapes:Array.isArray(payload?.factors)?payload.factors.map(row=>({
   id:typeof row?.id==='string'?row.id:null,dateFields:dateFieldShape(row),trend:trendShape(row?.trend)
  })):[],
  indicatorShapes:Array.isArray(payload?.indicators)?payload.indicators.map(row=>({
   id:typeof row?.id==='string'?row.id:null,dateFields:dateFieldShape(row),trend:trendShape(row?.trend)
  })):[],
 };
}

export function inspectChartStoredTrendShapes(dataRoot){
 if(typeof dataRoot!=='string'||!path.isAbsolute(dataRoot))throw Error('CHART_READBACK_DATA_ROOT_INVALID');
 const dbPath=path.join(dataRoot,'storage','core.sqlite');
 if(!fs.existsSync(dbPath))return {state:'DB_MISSING'};
 let db;
 try{
  db=new DatabaseSync(dbPath,{readOnly:true});
  const read=db.prepare('SELECT body FROM market_public_snapshots_v1 WHERE snapshot_key=?');
  const rows=SNAPSHOT_KEYS.map(snapshotKey=>{
   const row=read.get(snapshotKey);if(!row||typeof row.body!=='string')return {snapshotKey,state:'SNAPSHOT_MISSING'};
   const body=JSON.parse(row.body);
   if(snapshotKey==='current'){
    const domains=Array.isArray(body?.domains)?body.domains:[];
    return {snapshotKey,state:'LOCAL_STORED_SHAPE_READ',domains:DOMAIN_IDS.map(id=>domainShape(domains.find(d=>d?.id===id)??null))};
   }
   const payload=body?.payload;
   return {snapshotKey,state:'LOCAL_STORED_SHAPE_READ',payload:payload&&typeof payload==='object'?detailShape(payload):{state:'PAYLOAD_MISSING'}};
  });
  return {state:'LOCAL_STORED_SHAPE_READ_COMPLETE',rows};
 }finally{db?.close();}
}
