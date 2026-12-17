import fs from 'node:fs';
import path from 'node:path';
import {paidDates,readPaidProjection} from './marketparquet-paid-store.mjs';
import {SECTOR_FEAR_GREED_R3_BENCHMARKS as symbols} from '../../lib/market-score/sector-fear-greed-r3-rolling.mjs';
import {buildRelativeRanks,buildR2} from './sector-rotation-r2-frozen-validation-readonly.mjs';
import {blendRotationActivity} from './sector-rotation-r2-activity-blend-readonly.mjs';
import {buildRotationActivityCandidatePayload} from './sector-rotation-r2-activity-contract-readonly.mjs';
// Research only; reuse the paid projection path verified by #7905.
export async function generatePaidRotationActivity(base,{throughDate='2026-12-15'}={}){
 let stage='CONNECTION',date=null;
 try{
  if(JSON.parse(fs.readFileSync(path.join(base,'marketparquet-paid','connection.json'),'utf8')).plan!=='full')throw Error('FULL_CONNECTION_REQUIRED');
  stage='CALENDAR';
  const dates=paidDates(base,'etf_daily').filter(d=>d<=throughDate);
  const maps=Object.fromEntries(symbols.map(t=>[t,new Map()]));
  stage='READ_PAID_PROJECTION';
  for(const d of dates){
   date=d;
   for(const row of readPaidProjection(base,'etf_daily',d)){
    if(!maps[row.symbol])continue;
    const close=Number(row.close);
    if(!Number.isFinite(close)||close<=0)throw Error('INVALID_CLOSE');
    if(maps[row.symbol].has(d)&&maps[row.symbol].get(d)!==close)throw Error('DUPLICATE_CONFLICT');
    maps[row.symbol].set(d,close);
   }
   if(!symbols.every(t=>maps[t].has(d)))throw Error('INCOMPLETE_SESSION');
  }
  date=null;stage='CALCULATE_ACTIVITY';
  const ready=buildR2(buildRelativeRanks(maps,dates,1),{roll:7}).filter(x=>x.status==='READY');
  if(ready.length!==dates.length-50)throw Error('UNEXPECTED_HISTORY_GAP');
  const rows=ready.map(x=>({date:x.date,score:.6*Math.min(100,x.E*Math.log(11)/Math.log(7))+.2*x.T+.15*x.D+.05*x.P}));
  const payload=buildRotationActivityCandidatePayload(blendRotationActivity(rows,.15));
  return {status:'COMPLETE',payload,coverage:[{sessions:dates.length,ready:ready.length}],diagnostic:[{stage:'COMPLETED',code:'NONE'}],operationalWrites:0,publicationAllowed:false};
 }catch(error){
  return {status:'DIAGNOSTIC_BLOCKED',diagnostic:[{stage,date,code:/^[A-Z_]+$/.test(String(error.message))?error.message:'UNEXPECTED_ERROR',errorName:error.name}],operationalWrites:0,publicationAllowed:false};
 }
}
