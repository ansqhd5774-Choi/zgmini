// #1999: observe stored output after B, never calculate, publish, or fetch.
import fs from 'node:fs';
import path from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import {verifiedConsumptionGapDisplay,verifiedEconomicConsumptionChart,verifiedEconomicConsumptionScore,consumptionGapDisplayIndicators} from '../../lib/economic-consumption-stored-display-r4.mjs';
import {marketDetailRows} from '../../lib/market-score/detail-catalog.mjs';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const valid=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=100;
const read=(root,p)=>{try{return JSON.parse(fs.readFileSync(path.join(root,p),'utf8').replace(/^\uFEFF/,''))}catch{return null}};
function inspect(row){
 if(!row)return null;
 try{
  const b=JSON.parse(row.body),d=b.domains?.find(x=>x.id==='consumption'),x=verifiedConsumptionGapDisplay(d,b.asOfDate);
  const f=consumptionGapDisplayIndicators(d,b.asOfDate)??[],t=verifiedEconomicConsumptionChart(d,b.asOfDate,null),reps=marketDetailRows('consumption',f,'CONSUMPTION_R5');
  return {storedAt:row.stored_at,asOfDate:b.asOfDate,bodyHash:hash(b),status:d?.status??null,scoreNull:d?.score===null,overallNull:b.overall?.score===null,displayVerified:!!x,
   displayHash:x?hash(x):null,readyFactors:f.filter(y=>y.status==='READY'&&valid(y.score)).length,factorCount:f.length,
   nullFactors:f.filter(y=>y.score===null).map(y=>y.id),chartCount:t.length,validPoints:t.filter(y=>valid(y.score)).length,
   lastPointNull:t.length>0&&t.at(-1).score===null,representatives:reps.filter(y=>valid(y.score)).length,
   otherReady:b.domains?.filter(y=>y.id!=='consumption'&&y.status==='READY'&&valid(y.score)).length??0,
   coverage:b.dataQuality?.coverage??b.dataQuality?.coveragePercent??null,headlineNull:verifiedEconomicConsumptionScore(d,b.asOfDate)===null};
 }catch{return {invalid:true};}
}
export function inspectConsumptionPublication(root,installedSource,installedAfter){
 const db=new DatabaseSync(path.join(root,'storage','core.sqlite'),{readOnly:true});let current,day;
 try{
  db.exec('PRAGMA query_only=ON; BEGIN');
  const stmt=db.prepare('SELECT body,stored_at FROM market_public_snapshots_v1 WHERE snapshot_key=? LIMIT 2');
  const one=k=>{const rows=stmt.all(k);return rows.length===1?rows[0]:null};
  const raw=one('current');current=inspect(raw);day=raw?inspect(one(new Date(raw.stored_at).toISOString().slice(0,10))):null;
 }finally{db.close()}
 const w=read(root,'local-writer-last-run.json'),l=read(root,'local-market-ledger.json');
 const same=!!current&&!!day&&current.bodyHash===day.bodyHash&&current.storedAt===day.storedAt;
 const ledgerMatch=!!current&&l?.status==='VERIFIED'&&l.storedAt===current.storedAt&&l.bodyHash===current.bodyHash;
 const writerMatch=w?.source===installedSource&&w?.market?.storedAt===current?.storedAt&&w?.market?.status==='VERIFIED';
 const after=!!current&&current.storedAt>=Date.parse(installedAfter);
 const ready=!!current&&current.displayVerified&&current.readyFactors===11&&current.factorCount===13&&current.validPoints===11&&current.chartCount===13&&current.lastPointNull&&current.representatives===3&&current.scoreNull&&current.overallNull&&current.otherReady===11;
 return {current,dayMatch:same,ledgerMatch,writerMatch,afterInstall:after,writer:{at:w?.at??null,source:w?.source??null,status:w?.status??null,marketStatus:w?.market?.status??null,marketStoredAt:w?.market?.storedAt??null},ledger:{status:l?.status??null,storedAt:l?.storedAt??null},ready,checks:ready&&same&&ledgerMatch&&writerMatch&&after?[1]:[],operationalWrites:0};
}
