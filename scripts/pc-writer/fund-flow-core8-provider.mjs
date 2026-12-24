// Candidate collector: caller supplies the existing quota-controlled fetch.
// No scheduler, persistence, or official score registry changes.
const FRED='https://api.stlouisfed.org/fred/series/observations';
const NY='https://markets.newyorkfed.org';
const OFR='https://data.financialresearch.gov/v1/series/timeseries';
export const NEW_FRED_IDS=Object.freeze(['WRMFNS','DPSACBW027SBOG']);
export const TIC_FRED_IDS=Object.freeze(['FORLTEQTYPOS99996','FORTREASPOS99990','FORTREASPOS99991']);
export const OFR_IDS=Object.freeze(['REPO-DVP_OV_LE30-P','REPO-DVP_OV_G30-P']);
export const OFR_SPLIT_IDS=Object.freeze(['REPO-DVP_OV_B27-P','REPO-DVP_OV_B830-P']);
function validNyDate(value){
 return typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(Date.parse(value))&&new Date(value).toISOString().slice(0,10)===value;
}
function nyRange(path,n,now){
 if(!Number.isInteger(n)||n<1||n>9999||!Number.isFinite(now))throw Error('CORE8_COLLECTION_CONTEXT');
 const endDate=new Date(now).toISOString().slice(0,10);
 const startDate=new Date(now-(Math.ceil(n*7/5)+14)*86400000).toISOString().slice(0,10);
 return NY+path+'/search.json?'+new URLSearchParams({startDate,endDate});
}
export function assertCore8Url(value){
 const u=new URL(value);
 if(u.protocol!=='https:'||u.username||u.password||u.port)throw Error('CORE8_URL_DENIED');
 if(u.hostname==='data.financialresearch.gov'){
  if(u.pathname!=='/v1/series/timeseries'||![...OFR_IDS,...OFR_SPLIT_IDS].includes(u.searchParams.get('mnemonic'))||[...u.searchParams].length!==1)throw Error('CORE8_OFR_PATH_DENIED');
 }else if(u.hostname==='markets.newyorkfed.org'){
  if(!/^\/api\/(rates\/secured\/sofr|rp\/results)\/search\.json$/.test(u.pathname)||u.hash||[...u.searchParams].length!==2||!validNyDate(u.searchParams.get('startDate'))||!validNyDate(u.searchParams.get('endDate'))||u.searchParams.get('startDate')>u.searchParams.get('endDate'))throw Error('CORE8_NYFED_PATH_DENIED');
 }else if(u.hostname==='api.stlouisfed.org'){
  if(u.pathname!=='/fred/series/observations'||!['WALCL',...NEW_FRED_IDS,...TIC_FRED_IDS].includes(u.searchParams.get('series_id')))throw Error('CORE8_FRED_PATH_DENIED');
 }else if(u.hostname==='www.sec.gov'||u.hostname==='sec.gov'){
  if(u.pathname!=='/data-research/statistics-data-visualizations/registered-fund-statistics/registered-funds-flows'&&!/^\/files\/\d{4}-\d{2}\/Flows_\d{2}-\d{2}-\d{4}\.json$/.test(u.pathname)||u.search||u.hash)throw Error('CORE8_SEC_PATH_DENIED');
 }else throw Error('CORE8_URL_DENIED');
 return u.href;
}
export async function collectCore8Candidate({quotaFetch,fredApiKey,n=1300,now=Date.now()}={}){
 if(typeof quotaFetch!=='function'||!fredApiKey||!Number.isInteger(n)||n<1||n>9999)throw Error('CORE8_COLLECTION_CONTEXT');
 const requests=[
 ...NEW_FRED_IDS.map(id=>[id,FRED+'?'+new URLSearchParams({series_id:id,api_key:fredApiKey,file_type:'json'})]),
 ['SOFR',nyRange('/api/rates/secured/sofr',n,now)],
 ['SRF',nyRange('/api/rp/results',n,now)],
 ...OFR_IDS.map(id=>[id,OFR+'?'+new URLSearchParams({mnemonic:id})])];
 const result={};
 for(const [id,url] of requests){
  const response=await quotaFetch(assertCore8Url(url),{redirect:'error'});
  if(!response.ok)throw Error('CORE8_PROVIDER_HTTP_'+response.status);
  result[id]=await response.json();
 }
 return result;
}
// Existing SEC parser output, ratios retained (not dollar amounts).
export function selectStoredSecCore8(parsed){
 if(parsed?.status!=='READY_CURRENT_VINTAGE_RAW'||parsed.unit!=='PERCENT_OF_LAGGED_NET_ASSETS')return [];
 return (parsed.rows??[]).filter(r=>[r.allNetRatio,r.indexNetRatio,r.nonIndexNetRatio,r.allOutflowRatio].every(Number.isFinite)).map(r=>({
 observationDate:r.observationDate,allNet:r.allNetRatio,indexNet:r.indexNetRatio,nonIndexNet:r.nonIndexNetRatio,allOutflow:r.allOutflowRatio,unit:parsed.unit,sourceUrl:parsed.sourceUrl??null,releaseDate:parsed.sourceReleaseDate??null
 }));
}

export async function collectCore8Fred({store,quotaFetch,fredApiKey,now=Date.now()}={}){
 if(!fredApiKey)return {status:'SKIPPED_FRED_KEY_MISSING'};
 const {saveCore8FredCandidate,CORE8_BATCH}=await import('./fund-flow-core8-storage.mjs');
 const prior=await store.readInput(CORE8_BATCH);
 const macro=await store.readInput('macro');
 const hasWalcl=!!(macro?.body?.series?.WALCL?.length||prior?.body?.series?.WALCL?.length);
 if(prior&&hasWalcl&&now-prior.storedAt<7*86400000)return {status:'SKIPPED_RECENT_BATCH'};
 const payloads={};
 for(const id of [...NEW_FRED_IDS,...(macro?.body?.series?.WALCL?.length?[]:['WALCL'])]){
  const url=assertCore8Url(FRED+'?'+new URLSearchParams({series_id:id,api_key:fredApiKey,file_type:'json'}));
  const response=await quotaFetch(url,{redirect:'error',signal:AbortSignal.timeout(20000)});
  if(!response.ok)throw Error('CORE8_PROVIDER_HTTP_'+response.status);
  payloads[id]=await response.json();
 }
 return saveCore8FredCandidate(store,payloads,now);
}

export async function collectCore8Funding({store,quotaFetch,now=Date.now(),n=1300}={}){
 const {saveFundingBatch,FUNDING_BATCH}=await import('./fund-flow-core8-funding-storage.mjs');
 const {srfExpectedSessions}=await import('../../lib/market-score/fund-flow-core8-srf-calendar.mjs');
 const prior=await store.readInput(FUNDING_BATCH);
 const splitReady=OFR_SPLIT_IDS.every(id=>Array.isArray(prior?.body?.series?.[id])&&prior.body.series[id].length>0);
 if(prior&&splitReady&&now>=prior.storedAt&&now-prior.storedAt<86400000)return {status:'SKIPPED_RECENT_BATCH'};
 const requests=[['SOFR',nyRange('/api/rates/secured/sofr',n,now)],['SRF',nyRange('/api/rp/results',n,now)],...[...OFR_IDS,...OFR_SPLIT_IDS].map(id=>[id,OFR+'?'+new URLSearchParams({mnemonic:id})])];
 const payloads={};
 for(const [id,url] of requests){
  const response=await quotaFetch(assertCore8Url(url),{redirect:'error',signal:AbortSignal.timeout(20000)});
  if(!response.ok)throw Object.assign(Error('CORE8_PROVIDER_HTTP_'+response.status),{provider:[...OFR_IDS,...OFR_SPLIT_IDS].includes(id)?'OFR':'NY_FED',seriesId:id,httpStatus:response.status});
  payloads[id]=await response.json();
 }
 return saveFundingBatch(store,payloads,{now,expectedSessions:srfExpectedSessions});
}

export const CORE8_SEC_USD_BATCH='fundFlowCore8SecUsd';
export async function collectCore8SecUsd({store,quotaFetch,sourceUrl,env,now=Date.now()}={}){
 const {secRequestIdentity}=await import('../../lib/market-score/sec-request-identity.mjs');
 const {releaseDateFromSecFlowsUrl}=await import('../../lib/market-score/sec-fund-flow-r1-provider.mjs');
 const {parseSecCore8Usd}=await import('../../lib/market-score/fund-flow-core8-parsers.mjs');
 const {resolveSecFundFlowsJsonUrl,SEC_REGISTERED_FUND_FLOWS_PAGE}=await import('../../lib/market-score/sec-fund-flow-r1-provider.mjs');
 if(!sourceUrl||!/\/Flows_\d{2}-\d{2}-\d{4}\.json$/.test(sourceUrl)){
  const page=await quotaFetch(assertCore8Url(SEC_REGISTERED_FUND_FLOWS_PAGE),{redirect:'error',headers:{accept:'text/html','user-agent':secRequestIdentity(env?.SEC_CONTACT_EMAIL).userAgent},signal:AbortSignal.timeout(20000)});
  if(!page.ok)throw Error('CORE8_SEC_PAGE_HTTP_'+page.status);
  sourceUrl=resolveSecFundFlowsJsonUrl(await page.text());
  if(!sourceUrl)throw Error('CORE8_SEC_JSON_LINK');
 }
 const url=assertCore8Url(sourceUrl);
 const releaseDate=releaseDateFromSecFlowsUrl(url);
 const asOf=new Date(now).toISOString().slice(0,10);
 if(!releaseDate||releaseDate>asOf)throw Error('CORE8_SEC_RELEASE_DATE');
 const prior=await store.readInput(CORE8_SEC_USD_BATCH);
 if(prior?.body?.sourceUrl===url)return {status:'SKIPPED_SAME_VINTAGE'};
 if(prior?.body?.releaseDate>releaseDate)throw Error('CORE8_SEC_VINTAGE_REGRESSION');
 const response=await quotaFetch(url,{redirect:'error',headers:{accept:'application/json','user-agent':secRequestIdentity(env?.SEC_CONTACT_EMAIL).userAgent},signal:AbortSignal.timeout(20000)});
 if(!response.ok)throw Error('CORE8_SEC_HTTP_'+response.status);
 const rows=parseSecCore8Usd(await response.json(),asOf);
 if(prior?.body?.rows?.at(-1)?.observationDate>rows.at(-1).observationDate)throw Error('CORE8_SEC_HISTORY_REGRESSION');
 await store.writeInput(CORE8_SEC_USD_BATCH,{method:'FUND_FLOW_CORE8_R1',unit:'USD_B',sourceUrl:url,releaseDate,rows},now);
 return {status:'STORED'};
}

// Separate monthly lane; never changes the weekly batch or its refresh clock.
export async function collectCore8Tic({store,quotaFetch,fredApiKey,now=Date.now()}={}){
 if(!fredApiKey)return {status:'SKIPPED_FRED_KEY_MISSING'};
 const {saveCore8Tic,CORE8_TIC_BATCH}=await import('./fund-flow-core8-tic-storage.mjs');
 const prior=await store.readInput(CORE8_TIC_BATCH);
 if(prior&&now>=prior.storedAt&&now-prior.storedAt<7*86400000)return {status:'SKIPPED_RECENT_BATCH'};
 const payloads={};
 for(const id of TIC_FRED_IDS){
  const url=assertCore8Url(FRED+'?'+new URLSearchParams({series_id:id,api_key:fredApiKey,file_type:'json'}));
  const response=await quotaFetch(url,{redirect:'error',signal:AbortSignal.timeout(20000)});
  if(!response.ok)throw Error('CORE8_PROVIDER_HTTP_'+response.status);
  payloads[id]=await response.json();
 }
 return saveCore8Tic(store,payloads,now);
}
