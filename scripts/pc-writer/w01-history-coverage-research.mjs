// Read only: distinguish public null slots from recoverable saved vintages.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
const ROOT_FILES=[
 ['ppi8','inflation-causal-r1/bls-ppi8.json'],['gas','inflation-causal-r1/gas-dhhngsp.json'],['electric','inflation-causal-r1/electricity-industrial-eia.json'],
 ['gscpi','supply-r10/gscpi.json'],['realPce','supply-r10/DPCERA3M086SBEA.json'],['supplyManifest','supply-r10/extra-manifest.json'],['sce','inflation-causal/sce31/latest.json'],
 ['bls3','inflation-causal-candidates-r1/bls-cpi-ppi3.json'],['treasury','inflation-causal-candidates-r1/treasury-mts-customs-duties.json'],['g17','inflation-causal-candidates-r1/fed-g17-manufacturing-ip.json'],['gasWeekly','inflation-causal-candidates-r1/eia-us-regular-gasoline-weekly.json'],['m3','inflation-causal-candidates-r1/census-m3-manufacturing-inventories.json']
];
const sha=b=>createHash('sha256').update(b).digest('hex');
const stamp=x=>typeof x==='string'&&Number.isFinite(Date.parse(x))?new Date(x).toISOString():null;
function read(root,rel){
 const p=path.join(root,...rel.split('/')),s=fs.lstatSync(p);
 if(!s.isFile()||s.isSymbolicLink()||s.size<1||s.size>32000000)throw Error('INVALID_FILE');
 const bytes=fs.readFileSync(p);
 if(bytes.length!==s.size)throw Error('DRIFT');
 return {doc:JSON.parse(bytes.toString('utf8')),digest:sha(bytes)};
}
const dates=doc=>Object.fromEntries(Object.entries(doc?.seriesSourceStoredAt??{}).map(([k,v])=>[k,stamp(v)]));
function meta(root,rel){
 try{const {doc}=read(root,rel);return {state:'READABLE',storedAt:stamp(doc.sourceStoredAt??doc.storedAt??doc.fetchedAt),perSeries:dates(doc),observationCount:Array.isArray(doc.observations)?doc.observations.length:Array.isArray(doc.rows)?doc.rows.length:Array.isArray(doc)?doc.length:null,seriesCounts:Object.fromEntries(Object.entries(doc.series??{}).filter(([,v])=>Array.isArray(v)).map(([k,v])=>[k,v.length])),manifestEntries:Array.isArray(doc)&&rel.endsWith('manifest.json')?doc.filter(x=>['gscpi','DPCERA3M086SBEA'].includes(x.id)).map(x=>({id:x.id,status:x.status,storedAt:stamp(x.storedAt)})):undefined};}
 catch{return {state:'UNREADABLE'};}
}
function backups(root,dir){
 try{const list=fs.readdirSync(path.join(root,...dir.split('/')),{withFileTypes:true});
  const groups={};let omitted=0,invalid=0;
  for(const f of list.slice(0,2000)){
   if(!f.isFile()||f.isSymbolicLink())continue;
   const match=f.name.match(/^([a-z0-9-]+)-([a-f0-9]{64})\.json$/);
   if(!match){omitted++;continue;}
   try{const v=read(root,dir+'/'+f.name);if(v.digest!==match[2]){invalid++;continue;}
    const t=stamp(v.doc.sourceStoredAt);if(!t){invalid++;continue;}
    const g=groups[match[1]]??={count:0,timestamps:[]};g.count++;g.timestamps.push(t);
   }catch{invalid++;}
  }
  return {state:'READABLE',entries:list.length,scanned:Math.min(list.length,2000),omitted,invalid,groups:Object.fromEntries(Object.entries(groups).map(([k,g])=>[k,{count:g.count,earliest:g.timestamps.sort()[0],latest:g.timestamps.at(-1),distinctTimes:new Set(g.timestamps).size}]))};
 }catch{return {state:'ABSENT_OR_UNREADABLE'};}
}
function rawIndex(root,dir){
 try{const list=fs.readdirSync(path.join(root,...dir.split('/')),{withFileTypes:true});return {state:'READABLE',entries:list.filter(f=>f.isFile()&&!f.isSymbolicLink()).length};}catch{return {state:'ABSENT_OR_UNREADABLE'};}
}
export function inspectW01History(root){
 const db=new DatabaseSync(path.join(root,'storage','core.sqlite'),{readOnly:true});
 try{
  db.exec('BEGIN');
  const current=db.prepare("SELECT body,stored_at FROM market_public_snapshots_v1 WHERE snapshot_key='current'").get();
  const d=JSON.parse(current.body).domains.find(x=>x.id==='inflation');
  const trend=d.trend??[],valid=trend.filter(p=>typeof(p.value??p.score)==='number'&&Number.isFinite(p.value??p.score));
  const datasets=['MCOILWTICO','CES0500000003','ECIALLCIV','PRS85006111','IREXFUELS','PCEPILFE','CPILFESL','CPIAUCSL','EXPINF5YR','PCEPI'];
  const q=db.prepare("SELECT history_mode,COUNT(*) AS count,MIN(retrieved_at) AS earliest,MAX(retrieved_at) AS latest FROM api_history_snapshots_v1 WHERE provider='FRED' AND dataset=? GROUP BY history_mode");
  const vintages=Object.fromEntries(datasets.map(id=>[id,q.all(id)]));
  const macro=db.prepare("SELECT COUNT(*) AS count,MIN(stored_at) AS earliest,MAX(stored_at) AS latest FROM market_input_batches_v1 WHERE batch_key LIKE 'macro:%'").get();
  const savedDays=db.prepare("SELECT snapshot_key,body FROM market_public_snapshots_v1 WHERE snapshot_key>=? AND snapshot_key<=? ORDER BY snapshot_key LIMIT 370").all('2025-12-04','2026-12-05');
  const versions={};for(const row of savedDays){if(!/^\d{4}-\d{2}-\d{2}$/.test(row.snapshot_key))continue;try{const x=JSON.parse(row.body).domains.find(z=>z.id==='inflation');const v=x?.methodologyVersion??'unknown';const k=versions[v]??={days:0,valid:0,first:row.snapshot_key,last:row.snapshot_key};k.days++;k.last=row.snapshot_key;if(x.status==='READY'&&typeof x.score==='number'&&Number.isFinite(x.score))k.valid++;}catch{}}
  return {publicTrend:{method:d.methodologyVersion,asOf:d.asOfDate,slots:trend.length,valid:valid.length,nulls:trend.length-valid.length,firstValid:valid[0]?.label??null,lastValid:valid.at(-1)?.label??null},vintages,macro,versions,sources:Object.fromEntries(ROOT_FILES.map(([id,rel])=>[id,meta(root,rel)])),backups:{candidate:backups(root,'inflation-causal-candidates-r1/backups'),original:backups(root,'inflation-causal-r1/backups')},archives:{candidate:rawIndex(root,'inflation-causal-candidates-r1/raw'),original:rawIndex(root,'inflation-causal-r1/raw'),sce:rawIndex(root,'inflation-causal/sce31')},checks:[1],operationalWrites:0};
 }finally{db.close();}
}
