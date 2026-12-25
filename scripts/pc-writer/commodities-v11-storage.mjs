import {collectCommoditiesFred,readCommoditiesPreciousInputs,COMMODITIES_FRED_IDS} from './commodities-v11-collector.mjs';
export const COMMODITIES_BATCH='commoditiesV11Private';
const METHOD='COMMODITIES_V11_PRIVATE_R1';
export async function collectAndStoreCommodities({store,base,quotaFetch,fredApiKey,now=Date.now(),collectFred=collectCommoditiesFred,readPrecious=readCommoditiesPreciousInputs}={}){
 const asOf=new Date(now).toISOString().slice(0,10);
 const saved=await store.readInput(COMMODITIES_BATCH);
 if(saved&&saved.body?.method!==METHOD)throw Error('COMMODITIES_STORED_METHOD');
 const previous=saved?.body?.fred?.series??{};
 // At most one successful full refresh per UTC day; failed sources retry on next macro cycle.
 if(saved?.body?.asOf===asOf&&saved.body.fred?.verifiedFreshCount===23&&saved.body.precious?.status==='STORED')return {status:'REUSED_STORED',verifiedFreshCount:23};
 const fred=await collectFred({quotaFetch,fredApiKey,previous,asOf});
 for(const id of COMMODITIES_FRED_IDS){
  const old=previous[id]?.at(-1)?.date;
  if(old&&(!fred.series[id]?.length||fred.series[id].at(-1).date<old))throw Error('COMMODITIES_FRED_REGRESSION');
 }
 let precious;
 try{
  const next=await readPrecious(base,{end:asOf});
  for(const id of ['P1','P2']){
   const old=saved?.body?.precious?.series?.[id]?.at(-1)?.date;
   if(!next.series[id]?.length||(old&&next.series[id].at(-1).date<old))throw Error('COMMODITIES_PRECIOUS_REGRESSION');
  }
  precious={...next,status:'STORED'};
 }catch{precious={...(saved?.body?.precious??{series:{P1:[],P2:[]},coverage:{}}),status:'FAILED_PRESERVE_EXISTING'};}
 await store.writeInput(COMMODITIES_BATCH,{method:METHOD,asOf,fred,precious},now);
 return {status:fred.verifiedFreshCount===23&&precious.status==='STORED'?'STORED':'PARTIAL',verifiedFreshCount:fred.verifiedFreshCount,fredCoverage:fred.coverage,preciousStatus:precious.status,preciousCoverage:precious.coverage};
}
