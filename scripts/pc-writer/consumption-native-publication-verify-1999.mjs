// #1999: observe actual persisted results, not a second calculation or publication.
import fs from 'node:fs';
import path from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import {verifiedConsumptionGapDisplay,verifiedEconomicConsumptionChart,verifiedEconomicConsumptionScore,consumptionGapGuides} from '../../lib/economic-consumption-stored-display-r4.mjs';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const read=(base,p)=>{try{return JSON.parse(fs.readFileSync(path.join(base,p),'utf8').replace(/^\uFEFF/,''))}catch{return null}};
export function inspectNativeConsumptionPublication(base,expectedSource){
 const db=new DatabaseSync(path.join(base,'storage','core.sqlite'),{readOnly:true});
 let current,day;
 try{
  db.exec('PRAGMA query_only=ON; BEGIN');
  const stmt=db.prepare('SELECT body,stored_at FROM market_public_snapshots_v1 WHERE snapshot_key=? LIMIT 2');
  const one=k=>{const rows=stmt.all(k);return rows.length===1?rows[0]:null};
  current=one('current');day=current?one(new Date(current.stored_at).toISOString().slice(0,10)):null;
 }finally{db.close()}
 const ledger=read(base,'local-market-ledger.json'),writer=read(base,'local-writer-last-run.json'),completed=read(base,'local-core-completed-last-run.json');
 const b=current?JSON.parse(current.body):null,d=b?.domains?.find(x=>x.id==='consumption');
 const gap=verifiedConsumptionGapDisplay(d,b?.asOfDate),chart=verifiedEconomicConsumptionChart(d,b?.asOfDate,null),guides=consumptionGapGuides(chart);
 const dayMatch=!!current&&!!day&&current.stored_at===day.stored_at&&hash(JSON.parse(current.body))===hash(JSON.parse(day.body));
 const ledgerMatch=!!current&&ledger?.status==='VERIFIED'&&ledger.storedAt===current.stored_at&&ledger.bodyHash===hash(b);
 const displayReady=!!gap?.lastAccepted&&!!gap.boundary&&chart.length===14&&chart.filter(p=>Number.isFinite(p.score)).length===12&&chart[1].score===null&&chart.at(-1).score===null&&guides.length===1&&guides[0].from.date==='2025-09-01'&&guides[0].to.date==='2025-11-01'&&d.score===null&&verifiedEconomicConsumptionScore(d,b.asOfDate)===null&&b.overall?.score===null;
 return {asOfDate:b?.asOfDate??null,storedAt:current?.stored_at??null,displayReady,lastAccepted:gap?.lastAccepted??null,boundary:gap?.boundary??null,chartPoints:chart.length,validPoints:chart.filter(p=>Number.isFinite(p.score)).length,guides:guides.map(g=>({from:g.from.date,to:g.to.date})),latestScore:d?.score??null,dayMatch,ledgerMatch,writer:{source:writer?.source??null,sourceMatches:writer?.source===expectedSource,at:writer?.at??null,coreCycleId:writer?.coreCycleId??null,marketStatus:writer?.market?.status??null,marketStoredAt:writer?.market?.storedAt??null},completed:{source:completed?.coreCheckoutSourceSha??null,at:completed?.at??null,status:completed?.status??null,coreCycleId:completed?.coreCycleId??null,publicationExit:completed?.publicationExit??null},checks:displayReady&&dayMatch&&ledgerMatch?[1]:[],operationalWrites:0};
}
