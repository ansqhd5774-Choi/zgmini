import {collectCommoditiesFred,readCommoditiesPreciousInputs,COMMODITIES_FRED_IDS} from './commodities-v11-collector.mjs';
export const COMMODITIES_BATCH='commoditiesV11Private';
export const COMMODITIES_STORAGE_METHOD='COMMODITIES_V11_PRIVATE_R1';
const METHOD=COMMODITIES_STORAGE_METHOD;
function validateHistory(rows,previous,asOf){
 if(!Array.isArray(rows)||rows.some((r,i)=>typeof r.date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(r.date)||r.date>asOf||!Number.isFinite(r.value)||(i>0&&r.date<=rows[i-1].date)))throw Error('COMMODITIES_STORAGE_ROWS');
 const dates=new Set(rows.map(r=>r.date));
 if(previous.some(r=>!dates.has(r.date)))throw Error('COMMODITIES_STORAGE_HISTORY_LOSS');
}

const fredReady=c=>c?.status==='COLLECTED'&&c.httpStatus===200&&c.recentWithin90Days===true&&c.windowReady===true&&c.stale_flag===false;
function preciousReady(p,asOf){
 return p?.status==='STORED'&&['P1','P2'].every(id=>{
  const rows=p.series?.[id],c=p.coverage?.[id],last=rows?.at(-1)?.date;
  if(!last||last>asOf||rows.length<756||c?.window756Ready!==true||c.validCount!==rows.length||c.lastDate!==last||c.missingStoredSpySessions!==0||c.outsideStoredSpySessions!==0)return false;
  let age=0;
  for(let t=Date.parse(last)+86400000;t<=Date.parse(asOf);t+=86400000){const d=new Date(t).getUTCDay();if(d!==0&&d!==6)age++;if(age>5)return false;}
  return true;
 });
}
export async function collectAndStoreCommodities({store,base,quotaFetch,fredApiKey,now=Date.now(),collectFred=collectCommoditiesFred,readPrecious=readCommoditiesPreciousInputs}={}){
 const asOf=new Date(now).toISOString().slice(0,10);
 const saved=await store.readInput(COMMODITIES_BATCH);
 if(saved&&saved.body?.method!==METHOD)throw Error('COMMODITIES_STORED_METHOD');
 const previous=saved?.body?.fred?.series??{};
 // At most one successful full refresh per UTC day; failed sources retry on next macro cycle.
 const sameDay=saved?.body?.asOf===asOf;
 const priorFred=saved?.body?.fred;
 const seriesIds=COMMODITIES_FRED_IDS.filter(id=>!sameDay||!fredReady(priorFred?.coverage?.[id]));
 const reusePrecious=sameDay&&preciousReady(saved?.body?.precious,asOf);
 if(!seriesIds.length&&reusePrecious)return {status:'REUSED_STORED',verifiedFreshCount:23};
 const nextFred=seriesIds.length?await collectFred({quotaFetch,fredApiKey,previous,asOf,seriesIds}):null;
 const fred={source:'FRED',asOf,series:{...(sameDay?previous:{}),...nextFred?.series},coverage:{...(sameDay?priorFred?.coverage:{}),...nextFred?.coverage}};
 fred.verifiedFreshCount=Object.values(fred.coverage).filter(c=>c.status==='COLLECTED'&&c.recentWithin90Days).length;
 for(const id of COMMODITIES_FRED_IDS){
  validateHistory(fred.series[id],previous[id]??[],asOf);
  const old=previous[id]?.at(-1)?.date;
  if(old&&(!fred.series[id]?.length||fred.series[id].at(-1).date<old))throw Error('COMMODITIES_FRED_REGRESSION');
 }
 let precious;
 if(reusePrecious)precious=saved.body.precious;
 else try{
  const next=await readPrecious(base,{end:asOf});
  for(const id of ['P1','P2']){
   validateHistory(next.series[id],saved?.body?.precious?.series?.[id]??[],asOf);
   const old=saved?.body?.precious?.series?.[id]?.at(-1)?.date;
   if(!next.series[id]?.length||(old&&next.series[id].at(-1).date<old))throw Error('COMMODITIES_PRECIOUS_REGRESSION');
  }
  precious={...next,status:'STORED'};
  if(!preciousReady(precious,asOf))throw Error('COMMODITIES_PRECIOUS_NOT_READY');
 }catch{precious={...(saved?.body?.precious??{series:{P1:[],P2:[]},coverage:{}}),status:'FAILED_PRESERVE_EXISTING'};}
 await store.writeInput(COMMODITIES_BATCH,{method:METHOD,asOf,fred,precious},now);
 return {status:COMMODITIES_FRED_IDS.every(id=>fredReady(fred.coverage[id]))&&precious.status==='STORED'?'STORED':'PARTIAL',verifiedFreshCount:fred.verifiedFreshCount,fredCoverage:fred.coverage,preciousStatus:precious.status,preciousCoverage:precious.coverage};
}
