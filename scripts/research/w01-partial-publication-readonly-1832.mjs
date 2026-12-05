// Scope-only evidence: actual saved W01 chart, writer and publication ledger.
import {readFileSync} from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {verifiedInflationBackcast,inflationChartDisplay} from '../../lib/economic-inflation-stored-display-r4.mjs';
import {liquidityStoredScoreComparisons} from '../../worker/projection-builders/liquidity-stored-history.mjs';
const hash=x=>createHash('sha256').update(x).digest('hex');
const read=(base,name)=>JSON.parse(readFileSync(path.join(base,name),'utf8'));
export function observeW01PartialPublication(base){
 const observedAt=new Date().toISOString(),db=new DatabaseSync(path.join(base,'storage','core.sqlite'),{readOnly:true,timeout:1000});
 let current,day;
 try{
  db.exec('PRAGMA query_only=ON; BEGIN');
  const q=db.prepare('SELECT body,stored_at FROM market_public_snapshots_v1 WHERE snapshot_key=?');
  current=q.get('current');day=current?q.get(new Date(current.stored_at).toISOString().slice(0,10)):null;
 }finally{db.close();}
 const w=read(base,'local-writer-last-run.json'),ledger=read(base,'local-market-ledger.json'),cycle=read(base,'local-cycle-last-run.json');
 const bytes=readFileSync(path.join(base,'local-market-result.json')),body=JSON.parse(current.body),d=body.domains.find(x=>x.id==='inflation');
 const b=verifiedInflationBackcast(d,body.asOfDate),chart=inflationChartDisplay(d,body.asOfDate,d.score).points;
 const coverage={};for(const p of b?.points??[])coverage[p.coverage]=(coverage[p.coverage]??0)+1;
 const bodyHash=hash(current.body),semanticHash=hash(JSON.stringify(body));
 return {observedAt,writer:{at:w.at,source:w.source,status:w.status,mode:w.mode,market:w.market?.status,storedAt:w.market?.storedAt??null,errors:(w.failures??[]).filter(x=>x.id==='market-publication'||x.id==='market').map(x=>({id:x.id,reason:x.reason}))},cycle:{at:cycle.at??cycle.finishedAt??cycle.startedAt,status:cycle.status},local:{storedAt:current.stored_at,dayStoredAt:day?.stored_at??null,resultMatches:hash(bytes)===bodyHash,dayMatches:day?.body===current.body,bodyHash,semanticHash,score:d.score,asOf:d.asOfDate,policy:b?.policy??null,calculatedAt:b?.calculatedAt??null,coverage,pitCount:d.trend.filter(p=>Number.isFinite(p.value??p.score)).length,chartCount:chart.length,validCount:chart.filter(p=>Number.isFinite(p.score)).length,chartHash:hash(JSON.stringify(chart)),periods:liquidityStoredScoreComparisons(chart.map(p=>({label:p.date,value:p.score})),d.asOfDate,d.score)},ledger:{status:ledger.status,storedAt:ledger.storedAt,hashMatches:ledger.bodyHash===bodyHash||ledger.bodyHash===semanticHash},checks:[1],operationalWrites:0};
}
