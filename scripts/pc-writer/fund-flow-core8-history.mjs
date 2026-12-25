import {readSavedCore8Score} from './fund-flow-core8-funding-storage.mjs';

// Reconstructed current-vintage history is not an observed historical publication.
export async function reconstructCore8Year(store,{asOf,holidays=[],evaluate=readSavedCore8Score}={}){
 const end=String(asOf??'').slice(0,10);
 if(!/^\d{4}-\d{2}-\d{2}$/.test(end)||!Number.isFinite(Date.parse(end))||new Date(end).toISOString().slice(0,10)!==end)throw Error('CORE8_HISTORY_DATE');
 const start=new Date(end);start.setUTCFullYear(start.getUTCFullYear()-1);
 const cache=new Map();
 const reader={readInput(key){if(!cache.has(key))cache.set(key,Promise.resolve().then(()=>store.readInput(key)));return cache.get(key);}};
 const points=[];
 for(let t=start.getTime();t<=Date.parse(end);t+=86400000){
  const d=new Date(t),date=d.toISOString().slice(0,10);
  if(date!==end&&(d.getUTCDay()===0||d.getUTCDay()===6||holidays.includes(date)))continue;
  const result=await evaluate(reader,{asOf:date,mode:'core',holidays});
  const score=result?.score;
  if(score!==null&&(!Number.isFinite(score)||score<0||score>100))throw Error('CORE8_HISTORY_SCORE');
  if(result?.mode!=='core'||Object.keys(result.rows??{}).length!==8)throw Error('CORE8_HISTORY_CONTRACT');
  const rows=Object.values(result.rows);
  if(rows.some(r=>r.observation_date>date||r.release_date>date||r.data_status==='MISSING'&&r.weight_effective!==0)||Math.abs(rows.reduce((n,r)=>n+r.weight_effective,0)-(score===null?0:1))>1e-9)throw Error('CORE8_HISTORY_LINEAGE');
  points.push({date,score});
 }
 return {method:'FUND_FLOW_CORE8_R1',mode:'core',historyMode:'CURRENT_VINTAGE_NOT_PIT',publicationAllowed:false,asOf:end,points};
}
