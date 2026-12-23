import {diagnosticNumberValue} from '../../lib/diagnostic-layer/official-macro-adapters.mjs';
import {rollingSamples} from '../../lib/market-score/fund-flow-core8-r1.mjs';
export const CORE8_BATCH='fundFlowCore8';
const ids=['WALCL','WTREGEN','RRPONTSYD','WRMFNS','DPSACBW027SBOG'];
const validDate=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
export async function inspectCore8SavedInputs(store){
 const macro=await store.readInput('macro');
 const sec=await store.readInput('fundFlows');
 const independent=await store.readInput(CORE8_BATCH);
 const series={...macro?.body?.series,...(Array.isArray(macro?.body?.series?.WALCL)&&macro.body.series.WALCL.length?{}:{WALCL:independent?.body?.series?.WALCL}),...Object.fromEntries(['WRMFNS','DPSACBW027SBOG'].filter(id=>Array.isArray(independent?.body?.series?.[id])).map(id=>[id,independent.body.series[id]]))};
 return {series:Object.fromEntries(ids.map(id=>[id,Array.isArray(series[id])?series[id]:[]])),
 evidence:Object.fromEntries(ids.map(id=>[id,{count:Array.isArray(series[id])?series[id].length:0,storedAt:!series[id]?.length?null:independent?.body?.series?.[id]===series[id]?independent.storedAt??null:macro?.body?.seriesStoredAt?.[id]??macro?.storedAt??null}])),
 secRows:sec?.body?.external?.registeredFundFlowRows??[],secSummary:sec?.body?.providerSummary?.secFundFlows??null};
}
export function parseCore8Fred(payload,asOf,{retainHistory=false}={}){
 if(!validDate(asOf)||!Array.isArray(payload?.observations)||payload.error_code|| (payload.units!==undefined&&payload.units!=='lin'))throw Error('CORE8_FRED_SCHEMA');
 if(Number(payload.offset??0)!==0||Number(payload.count??payload.observations.length)!==payload.observations.length)throw Error('CORE8_FRED_INCOMPLETE');
 const rows=[];
 for(const r of payload.observations){
  if(!validDate(r.date)||r.date>asOf)throw Error('CORE8_FRED_DATE');
  if(r.value==='.')continue;
  const value=diagnosticNumberValue(r.value);
  if(value===null)throw Error('CORE8_FRED_VALUE');
  rows.push({observationDate:r.date,value,releaseDate:null});
 }
 let normalized;
 if(retainHistory){
  const dates=new Map();
  for(const row of rows){
   if(dates.has(row.observationDate)&&dates.get(row.observationDate)!==row.value)throw Error('CORE8_CONFLICTING_OBSERVATION');
   dates.set(row.observationDate,row.value);
  }
  normalized=[...dates].sort(([a],[b])=>a.localeCompare(b)).map(([observationDate,value])=>({observationDate,value}));
 }else normalized=rollingSamples(rows,asOf,'weekly');
 if(!normalized.length)throw Error('CORE8_FRED_EMPTY');
 return normalized.map(r=>({...r,releaseDate:null}));
}
// Independent batch only; caller must own the existing collection lane.
// Do not replace last-good data on a partial or regressing response.
export async function saveCore8FredCandidate(store,payloads,now){
 const asOf=new Date(now).toISOString().slice(0,10);
 const series=Object.fromEntries(['WRMFNS','DPSACBW027SBOG'].map(id=>[id,parseCore8Fred(payloads[id],asOf,{retainHistory:true})]));
 if(payloads.WALCL)series.WALCL=parseCore8Fred(payloads.WALCL,asOf,{retainHistory:true});
 const previous=await store.readInput(CORE8_BATCH);
 if(!series.WALCL&&previous?.body?.series?.WALCL)series.WALCL=previous.body.series.WALCL;
 for(const [id,rows] of Object.entries(series)){
  const last=previous?.body?.series?.[id]?.at(-1)?.observationDate;
  if(last&&rows.at(-1).observationDate<last)throw Error('CORE8_FRED_REGRESSION');
 }
 await store.writeInput(CORE8_BATCH,{method:'FUND_FLOW_CORE8_R1',series},now);
 return {status:'STORED',seriesCounts:Object.fromEntries(Object.entries(series).map(([id,rows])=>[id,rows.length]))};
}
