// Validation-only #1999: existing SELECT adapter, exact PR code, no provider or write.
import {DatabaseSync} from 'node:sqlite';
import path from 'node:path';
import {loadStoredConsumptionR5} from '../../worker/consumption-r5-reader.mjs';
import {verifiedConsumptionGapDisplay,verifiedEconomicConsumptionScore,verifiedEconomicConsumptionChart,consumptionGapDisplayIndicators,consumptionGapGuides} from '../../lib/economic-consumption-stored-display-r4.mjs';
import {marketDetailRows} from '../../lib/market-score/detail-catalog.mjs';
const sqlExpected='SELECT body,stored_at FROM market_input_batches_v1 WHERE batch_key LIKE ? ORDER BY stored_at DESC LIMIT 1';
export async function inspectConsumptionGapDisplay(file,asOf){
 if(path.basename(file)!=='core.sqlite'||!/^\d{4}-\d{2}-\d{2}$/.test(asOf))throw Error('READ_SCOPE');
 const native=new DatabaseSync(file,{readOnly:true});let reads=0;
 try{
  native.exec('BEGIN');
  const db={prepare(sql){if(sql!==sqlExpected)throw Error('QUERY_SCOPE');return {bind(key){if(!['consumption-r5:%','consumption-r5-pending:%'].includes(key))throw Error('KEY_SCOPE');return {first:async()=>{reads++;return native.prepare(sql).get(key)??null;}};}};}};
  const result=await loadStoredConsumptionR5(db,{asOf});
  const domain={...result,id:'consumption',asOfDate:asOf,freshness:result.freshness??null};
  const x=verifiedConsumptionGapDisplay(domain,asOf);
  const chart=verifiedEconomicConsumptionChart(domain,asOf,null);
  const factors=consumptionGapDisplayIndicators(domain,asOf);
  const reps=marketDetailRows('consumption',factors??[],'CONSUMPTION_R5');
  return {asOf,reads,status:result.status,scoreNull:result.score===null,missingFactors:result.missingFactors,displayVerified:!!x,
   factors:factors?.map(f=>({id:f.id,status:f.status,observationDate:f.observationDate,availableAt:f.availableAt,scoreFinite:typeof f.score==='number'&&Number.isFinite(f.score)}))??[],
   trend:chart.map(p=>({date:p.date,scoreFinite:typeof p.score==='number'&&Number.isFinite(p.score),null:p.score===null})),
   gapGuides:consumptionGapGuides(chart).map(g=>({from:g.from.date,to:g.to.date})),
   representatives:reps.map(row=>({label:row.label,scoreFinite:typeof row.score==='number'&&Number.isFinite(row.score)})),
   checks:x&&reads===2&&verifiedEconomicConsumptionScore(domain,asOf)===null&&factors.filter(f=>f.status==='READY').length===11&&chart.at(-1)?.score===null&&reps.filter(r=>typeof r.score==='number'&&Number.isFinite(r.score)).length===3?[1]:[],operationalWrites:0};
 }finally{native.close();}
}
