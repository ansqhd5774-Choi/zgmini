// Display only: never recalculate or replace an accepted score or raw observation.
import {enrichLiquidityDisplayRows} from './liquidity-stored-history.mjs';
const finite=v=>typeof v==='number'&&Number.isFinite(v);
const validDate=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
export function creditAnchoredHistory(indicator,rows,asOf,kind='RAW'){
 const empty={historyStatus:'NOT_CONNECTED',historyKind:kind,previousValue:null,previousObservationDate:null,trend:[]};
 if(!Array.isArray(rows)||!rows.length)return empty;
 const expected=kind==='SCORE'?indicator?.score:indicator?.value;
 const date=indicator?.observationDate;
 const mismatch={...empty,historyStatus:'SOURCE_MISMATCH'};
 if(!validDate(date)||!validDate(asOf)||date>asOf||!finite(expected))return mismatch;
 const values=new Map();
 for(const row of rows){
  const d=row?.observationDate,v=kind==='SCORE'?row?.score:row?.value;
  if(!validDate(d)||d>date||!finite(v))continue;
  if(kind==='SCORE'&&(v<0||v>100))return mismatch;
  if(values.has(d)&&values.get(d)!==v)return mismatch;
  values.set(d,v);
 }
 if(!values.has(date)||Math.abs(values.get(date)-expected)>1e-8)return mismatch;
 const normalized=[...values].map(([observationDate,value])=>({observationDate,value}));
 const display=enrichLiquidityDisplayRows([indicator],[[normalized,r=>r.value]],asOf)[0];
 return {historyStatus:'READY',historyKind:kind,previousValue:display.previousValue,previousObservationDate:display.previousObservationDate,trend:display.trend};
}
