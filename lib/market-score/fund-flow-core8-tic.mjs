import {rollingSamples,percentile} from './fund-flow-core8-r1.mjs';
const ids=['FORLTEQTYPOS99996','FORTREASPOS99990','FORTREASPOS99991'];
const finite=Number.isFinite;
export function monthlyTicChanges(rows,asOf){
 const series=rollingSamples(rows,asOf,'monthly');
 const month=d=>Number(d.slice(0,4))*12+Number(d.slice(5,7))-1;
 const byMonth=new Map();
 for(const r of series){const m=month(r.observationDate);if(byMonth.has(m))throw Error('CORE8_TIC_DUPLICATE_MONTH');byMonth.set(m,r.value);}
 return series.map(r=>{
  const m=month(r.observationDate);
  const change=n=>{const base=byMonth.get(m-n);return finite(base)&&base!==0?(r.value/base-1)*100:null;};
  return {...r,previous_raw:byMonth.get(m-1)??null,change1m:change(1),change3m:change(3)};
 });
}
export function scoreTicCore8(batch,{asOf}){
 if(batch?.frequency!=='monthly'||batch.unit!=='USD_M'||batch.method!=='FUND_FLOW_CORE8_R1')return {};
 const s=batch.series??{};
 const publicRows=rollingSamples(s[ids[1]],asOf,'monthly');
 const privateMap=new Map(rollingSamples(s[ids[2]],asOf,'monthly').map(r=>[r.observationDate,r.value]));
 const treasury=publicRows.filter(r=>privateMap.has(r.observationDate)).map(r=>({...r,value:r.value+privateMap.get(r.observationDate)}));
 const make=(rows,id)=>{
  const changes=monthlyTicChanges(rows,asOf),last=changes.at(-1);
  if(!last)return {};
  return {raw_value:last.value,previous_raw:last.previous_raw,score_value:last.change3m,samples:changes.map(r=>r.change3m),frequency:'monthly',observation_date:last.observationDate,release_date:null,unit:'USD_M',source_url:'https://fred.stlouisfed.org/series/'+id,tier:'CORE_8'};
 };
 return {C6_TIC_TOTAL_FLOW:make(s[ids[0]],ids[0]),C7_TIC_MFH:make(treasury,ids[1])};
}
