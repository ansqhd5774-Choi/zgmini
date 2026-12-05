// #1999 exact candidate, existing read-only SQLite adapter.
import {DatabaseSync} from 'node:sqlite';
import path from 'node:path';
import {loadStoredConsumptionR5} from '../../worker/consumption-r5-reader.mjs';
import {verifiedConsumptionGapDisplay,verifiedEconomicConsumptionChart,verifiedEconomicConsumptionScore,consumptionGapGuides} from '../../lib/economic-consumption-stored-display-r4.mjs';
const sql='SELECT body,stored_at FROM market_input_batches_v1 WHERE batch_key LIKE ? ORDER BY stored_at DESC LIMIT 1';
export async function inspectBoundaryDisplay(file,asOf){
 if(path.basename(file)!=='core.sqlite')throw Error('SCOPE');
 const native=new DatabaseSync(file,{readOnly:true});let reads=0;
 try{
  native.exec('PRAGMA query_only=ON; BEGIN');
  const db={prepare(q){if(q!==sql)throw Error('QUERY_SCOPE');return {bind(key){if(!['consumption-r5:%','consumption-r5-pending:%'].includes(key))throw Error('KEY_SCOPE');return {first:async()=>{reads++;return native.prepare(q).get(key)??null;}};}};}};
  const result=await loadStoredConsumptionR5(db,{asOf});
  const domain={...result,id:'consumption',asOfDate:asOf,freshness:result.freshness??null};
  const x=verifiedConsumptionGapDisplay(domain,asOf),chart=verifiedEconomicConsumptionChart(domain,asOf,null),guides=consumptionGapGuides(chart);
  const ready=!!x?.lastAccepted&&!!x.boundary&&chart.length===14&&chart[1].score===null&&chart.at(-1).score===null&&guides.length===1&&guides[0].from.date==='2025-09-01'&&guides[0].to.date==='2025-11-01'&&verifiedEconomicConsumptionScore(domain,asOf)===null&&reads===2;
  return {lastAccepted:x?.lastAccepted??null,boundary:x?.boundary??null,chartPoints:chart.length,validPoints:chart.filter(p=>Number.isFinite(p.score)).length,nullDates:chart.filter(p=>p.score===null).map(p=>p.date),guides:guides.map(g=>({from:g.from.date,to:g.to.date})),latestScore:result.score,reads,checks:ready?[1]:[],operationalWrites:0};
 }finally{native.close();}
}
