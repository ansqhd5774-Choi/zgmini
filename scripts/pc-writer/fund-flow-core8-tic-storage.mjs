import {TIC_FRED_IDS} from './fund-flow-core8-provider.mjs';
import {parseCore8Fred} from './fund-flow-core8-storage.mjs';
export const CORE8_TIC_BATCH='fundFlowCore8Tic';
export function parseMonthlyTic(payload,asOf){
 // The five-year rolling window belongs to the calculation as-of date.
 // Truncating acquired history here makes the 2020 stress window unreachable.
 const rows=parseCore8Fred(payload,asOf,{retainHistory:true});
 if(rows.length>1200)throw Error('CORE8_TIC_HISTORY_LIMIT');
 const months=new Set();
 for(const row of rows){const month=row.observationDate.slice(0,7);if(months.has(month))throw Error('CORE8_TIC_DUPLICATE_MONTH');months.add(month);}
 return rows;
}
export async function saveCore8Tic(store,payloads,now){
 const asOf=new Date(now).toISOString().slice(0,10);
 const series=Object.fromEntries(TIC_FRED_IDS.map(id=>[id,parseMonthlyTic(payloads[id],asOf)]));
 const previous=await store.readInput(CORE8_TIC_BATCH);
 for(const [id,rows] of Object.entries(series)){
 const last=previous?.body?.series?.[id]?.at(-1)?.observationDate;
 if(last&&rows.at(-1).observationDate<last)throw Error('CORE8_TIC_REGRESSION');
 }
 await store.writeInput(CORE8_TIC_BATCH,{method:'FUND_FLOW_CORE8_R1',frequency:'monthly',unit:'USD_M',series},now);
 return {status:'STORED',seriesCounts:Object.fromEntries(Object.entries(series).map(([id,rows])=>[id,rows.length]))};
}
