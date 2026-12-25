import {collectCommoditiesFred,readCommoditiesPreciousInputs} from './commodities-v11-collector.mjs';
// Invoked only by an approved host runner supplying its existing quota wrapper.
// No CLI credentials, raw price output, SQLite writes or publication.
export async function runCommoditiesIsolatedProbe({base,quotaFetch,fredApiKey,asOf=new Date().toISOString().slice(0,10),readPrecious=readCommoditiesPreciousInputs,collectFred=collectCommoditiesFred}={}){
 if(typeof base!=='string'||!base.trim()||typeof quotaFetch!=='function'||!fredApiKey)throw Error('COMMODITIES_PROBE_CONTEXT');
 let precious={status:'FAILED'},fred={status:'FAILED'};
 try{
  const r=await readPrecious(base,{end:asOf});
  precious={status:'READ',source:r.source,priceMode:r.priceMode,storedFileCount:r.storedFileCount,referenceSessionCount:r.referenceSessionCount,referenceCoverage:r.referenceCoverage,coverage:r.coverage};
 }catch{}
 try{
  const r=await collectFred({quotaFetch,fredApiKey,asOf});
  fred={status:r.verifiedFreshCount===23?'FRESH':'PARTIAL',verifiedFreshCount:r.verifiedFreshCount,coverage:r.coverage};
 }catch{}
 return {schema:'COMMODITIES_V11_PROBE_R1',asOf,precious,fred,operationalWrites:0,publicationAllowed:false};
}
