import {collectDiagnosticLiveInputs,fetchBisBulkDataset} from './diagnostic-v1-canary.mjs';
import {bisInputField,validBisInput} from './bis-input-policy.mjs';
import {validCreditInput} from './credit-input-policy.mjs';
import {groupedInputValid,hasObservations} from './collection-input-safety.mjs';
import {assertCompleteMarket} from './market-publication-validation.mjs';
import {collectionDisposition} from './collection-result-contract.mjs';
import {fetchDiagnosticFredSeries} from '../lib/diagnostic-layer/official-macro-adapters.mjs';
import {collectRateR2Inputs,RATE_R2_PROVIDER_CONTRACT} from '../lib/market-score/rate-r2-provider.mjs';
import {retiredBreadthPublicDomain} from './market-retired-breadth-domain.mjs';
import {collectInflationR2StoreOnly} from './inflation-r2-collector.mjs';
import {collectEarningsE1R4ToStore} from '../lib/market-score/sec-earnings-e1-r4-provider.mjs';
import {runEmploymentR4ShadowRuntimeStep} from '../lib/market-score/employment-r4-runtime-trigger.mjs';
import {runConsumptionR3OperationalRefresh} from './consumption-r3-operational-refresh.mjs';
import {collectGrowthR2StoreOnlyR1} from '../lib/market-score/growth-r2-worker-domain-r1.mjs';
import {createMarketScoreR1Handler} from './market-score-r1.mjs';
import {buildStoredDiagnostic} from './stored-diagnostic-r61.mjs';
import {marketOperationalStore,readStoredMarketInputs} from './market-operational-store.mjs';
import {writeProjectionMacroSlices} from './projection-input-writer-r60.mjs';
import {macroCollectionReadiness,mergeSuccessfulMacroCredit,safeMacroDiagnostic} from './macro-result-contract-r61.mjs';
import {mergeStoredCompositeTrend,oneYearHistoryStart} from './composite-history.mjs';

import {MARKET_COLLECTION_JOBS} from './market-collection-jobs.mjs';
export {MARKET_COLLECTION_JOBS};
const SOURCE_GROUPS={macro:['fetchFred'],credit:['fetchOfr','fetchCmdi'],supply:['fetchGscpi','fetchCopper'],fundFlows:['fetchFundFlows']};
const EXTERNAL_KEYS={macro:['publicDomainScores'],credit:['dvpRepoRows','triPartyRepoRows','cmdiRows'],supply:['gscpiRows','copperRows'],fundFlows:['registeredFundFlowRows']};
async function collectGroup(args,group){
 const adapters=Object.fromEntries(['fetchFred','fetchOfr','fetchCmdi','fetchGscpi','fetchCopper','fetchFundFlows','fetchBis'].filter(key=>!SOURCE_GROUPS[group].includes(key)).map(key=>[key,async()=>({status:'SKIPPED_JOB'})]));
 const out=await collectDiagnosticLiveInputs({...args,requestCap:48,adapters});
 const providerSummary=group==='macro'
  ?{fred:out.providerSummary?.fred}
  :group==='fundFlows'
   ?{secFundFlows:out.providerSummary?.secFundFlows}
   :undefined;
 return {
  ...(group==='macro'?{series:out.series,inputSettled:out.inputSettled}:{}),
  ...(providerSummary?{providerSummary}:{}),
  external:Object.fromEntries(EXTERNAL_KEYS[group].map(key=>[key,out.external[key]])),
 };
}
const unavailableFetch=async()=>{throw Error('SCORE_CALCULATION_NETWORK_FORBIDDEN')};
export async function calculateStoredMarketScore(env,store,now){
 const handler=createMarketScoreR1Handler({env,fetchImpl:unavailableFetch,
  collectInputs:()=>readStoredMarketInputs(store,now),orchestrate:buildStoredDiagnostic,
  collectBreadthDomain:retiredBreadthPublicDomain,now:()=>new Date(now)});
 const response=await handler(new Request('https://zgmini.kr/api/market-score'));
 if(!response.ok)throw Error('STORED_CALCULATION_FAILED');
 const body=await response.json();
 if(body.status!=='SUCCESS'||body.domains?.length!==12)throw Error('SCORE_CONTRACT_FAILED');
 if(body?.overall?.status==='READY'&&typeof store.readScoreHistory==='function'){
  const storedHistory=await store.readScoreHistory({sinceDate:oneYearHistoryStart(now),limit:370});
  body.overall.trend=mergeStoredCompositeTrend({
   legacyTrend:body.overall.trend,
   storedSnapshots:storedHistory,
   currentScore:body.overall.score,
   currentDate:body.asOfDate??new Date(now).toISOString().slice(0,10),
  });
 }
 // Consumption daily history is independent of overall readiness. Only actual
 // dated snapshots with the new evaluation contract are used; old monthly
 // reconstructions are retained separately and never relabeled as daily.
 const consumption=body.domains.find(d=>d.id==='consumption');
 if(consumption?.methodologyVersion==='CONSUMPTION_R65'&&consumption.status==='READY'&&typeof store.readScoreHistory==='function'){
  const day=new Date(now).toISOString().slice(0,10);
  const history=await store.readScoreHistory({sinceDate:oneYearHistoryStart(now),limit:370});
  const points=new Map();
  for(const snapshot of history){
   const date=snapshot.date;
   const d=snapshot.body?.domains?.find(x=>x.id==='consumption');
   if(typeof date!=='string'||date>=day||!Number.isFinite(snapshot.storedAt)||new Date(snapshot.storedAt).toISOString().slice(0,10)!==date||
      d?.historyMode!=='STORED_DAILY_R65'||d.updatedAt!==date||d.status!=='READY'||d.methodologyVersion!=='CONSUMPTION_R65'||
      !Number.isFinite(d.score)||d.score<0||d.score>100)continue;
   points.set(date,{date,value:d.score,status:'READY'});
  }
  points.set(day,{date:day,value:consumption.score,status:'READY'});
  consumption.monthlyTrend=consumption.trend;
  consumption.trend=[...points.values()].sort((a,b)=>a.date.localeCompare(b.date));
  consumption.updatedAt=day;
  consumption.historyMode='STORED_DAILY_R65';
 }
 assertCompleteMarket(body);
 await store.writeScore(body,now);
 return {readyDomains:body.dataQuality?.readyDomains??body.domains.filter(x=>x.status==='READY').length};
}
/** @param {{env?:import('./runtime-contracts').DataEnv,store?:ReturnType<typeof marketOperationalStore>,now?:number}} [options] @returns {Promise<import('./runtime-contracts').OperationalResult>} */
export async function refreshStoredMarketScoreSnapshot({env,store,now=Date.now()}={}){
 if(!env?.DB&&!store)return {status:'CONFIGURATION_MISSING'};
 store??=marketOperationalStore(env.DB);
 try{
  const result=await calculateStoredMarketScore(env,store,now);
  return {status:'COMPLETE',providerRequests:0,...result};
 }catch(error){
  const reason=['STORED_CALCULATION_FAILED','SCORE_CONTRACT_FAILED','MARKET_REQUIRED_SCORE_MISSING','MARKET_REQUIRED_TREND_MISSING','MACRO_CREDIT_OBSERVATION_REGRESSION'].includes(error?.message)?error.message:'STORED_PRECOMPUTE_FAILED';
  return {status:'ERROR',providerRequests:0,reason};
 }
}
function boundedFetch(fetchImpl){return async(input,init={})=>{
 const timeout=AbortSignal.timeout(20000);
 const signal=init.signal?AbortSignal.any([init.signal,timeout]):timeout;
 return Reflect.apply(fetchImpl,globalThis,[input,{...init,signal}]);
};}
/** @param {{env?:import('./runtime-contracts').DataEnv,job?:string,store?:ReturnType<typeof marketOperationalStore>,now?:number,fetchImpl?:typeof fetch,collectors?:Record<string,(args:{env:import('./runtime-contracts').DataEnv,asOf:string,fetchImpl:typeof fetch})=>Promise<unknown>>,calculate?:typeof calculateStoredMarketScore}} [options] @returns {Promise<import('./runtime-contracts').OperationalResult>} */
export async function runMarketOperationalRefresh({env,job,store,now=Date.now(),fetchImpl=globalThis.fetch,collectors={},calculate=calculateStoredMarketScore}={}){
 if(!env?.DB&&!store)return {status:'CONFIGURATION_MISSING'};
 if(job&&!MARKET_COLLECTION_JOBS.includes(job))return {status:'INVALID_JOB'};
 store??=marketOperationalStore(env.DB);
 const lease=await store.claim('pipeline',now);
 if(!lease)return {status:'ALREADY_RUNNING'};
 let selected,jobLease,phase='SELECT';
 try{
  selected=job??await store.next(MARKET_COLLECTION_JOBS);
  const profile=phase=>console.log('R61_MARKET_PHASE',JSON.stringify({job:selected,phase}));
  profile('selected');
  jobLease=await store.claim(selected,now);
  if(!jobLease)return {status:'ALREADY_RUNNING',job:selected};
  const asOf=new Date(now).toISOString().slice(0,10),requestFetch=boundedFetch(fetchImpl);
  const args={env,asOf,fetchImpl:requestFetch};
  const jobs={
   macroCredit:async()=>{const r=await fetchDiagnosticFredSeries('NFCICREDIT',{key:env.FRED_API_KEY,asOf,fetchImpl:requestFetch,timeoutMs:8000});return {status:r.status,series:{NFCICREDIT:r.rows??[]}}},
   macro:()=>collectGroup(args,'macro'),
   credit:()=>collectGroup(args,'credit'),
   supply:()=>collectGroup(args,'supply'),
   fundFlows:()=>collectGroup(args,'fundFlows'),
   bisDsr:async()=>{const r=await fetchBisBulkDataset('WS_DSR',{fetchImpl:requestFetch,country:'US'});return {status:r.status,diagnostic:r.diagnostic,external:{bisDsrParsed:r.parsed}}},
   bisTc:async()=>{const r=await fetchBisBulkDataset('WS_TC',{fetchImpl:requestFetch,country:'US'});return {status:r.status,diagnostic:r.diagnostic,external:{bisDebtGdpParsed:r.parsed}}},
   rates:()=>collectRateR2Inputs(args),
   earnings:()=>collectEarningsE1R4ToStore({...args,db:env.DB}),
   consumption:()=>runConsumptionR3OperationalRefresh({...args,maxSourcesPerRun:1}),
   inflation:()=>collectInflationR2StoreOnly(args),
   employment:()=>runEmploymentR4ShadowRuntimeStep(args),
   growth:()=>collectGrowthR2StoreOnlyR1(args),
   ...collectors,
  };
  phase='COLLECT';profile('collect-start');const collected=await jobs[selected]();
  profile('collect-complete');
  const macroReadiness=selected==='macro'?macroCollectionReadiness(collected):null;
  if(macroReadiness&&!macroReadiness.complete){
   const fred=collected?.providerSummary?.fred;
   const failures={};
   for(const item of fred?.failed??[]){const status=/^[A-Z0-9_]{1,64}$/.test(item?.status??'')?item.status:'UNKNOWN';failures[status]=(failures[status]??0)+1;}
   console.warn('R60_MACRO_SOURCE_FAILED',JSON.stringify({...macroReadiness,failures}));
   await store.finish(selected,jobLease,now,'SOURCE_FAILED');
   return {status:'SOURCE_FAILED',job:selected,reason:macroReadiness.reason,sourceDiagnostic:safeMacroDiagnostic({provider:'FRED',...macroReadiness,failed:fred?.failed??[]})};
  }
  const collectedStatus=collected?.status??collected?.rateR2?.status;
  if(!groupedInputValid(selected,collected)){
   await store.finish(selected,jobLease,now,'SOURCE_FAILED');
   return {status:'SOURCE_FAILED',job:selected,reason:'REQUIRED_INPUT_EMPTY_OR_INVALID'};
  }
  if(selected==='credit'&&!validCreditInput(collected)){
   await store.finish(selected,jobLease,now,'SOURCE_FAILED');
   return {status:'SOURCE_FAILED',job:selected,reason:'CREDIT_INPUT_NOT_VALID'};
  }
  if(selected==='rates'&&(collected?.rateR2?.status!=='READY'||RATE_R2_PROVIDER_CONTRACT.requiredSeries.some(id=>!collected?.rateR2?.series?.[id]?.some(row=>typeof row?.value==='number'&&Number.isFinite(row.value)&&typeof row?.observationDate==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(row.observationDate)&&row.observationDate<=asOf)))){
   await store.finish(selected,jobLease,now,'SOURCE_FAILED');
   return {status:'SOURCE_FAILED',job:selected,sourceStatus:collectedStatus,reason:'RATES_INPUT_NOT_READY'};
  }
  if(bisInputField(selected)&&(collectedStatus!=='READY_CURRENT_VINTAGE_RAW'||!validBisInput(selected,collected))){
   await store.finish(selected,jobLease,now,'SOURCE_FAILED');
   return {status:'SOURCE_FAILED',job:selected,sourceStatus:collectedStatus,reason:'BIS_INPUT_NOT_VALID',diagnostic:collected?.diagnostic};
  }
  if(selected==='macroCredit'&&(collectedStatus!=='READY_CURRENT_VINTAGE'||!hasObservations(collected?.series?.NFCICREDIT))){
   await store.finish(selected,jobLease,now,'SOURCE_FAILED');
   return {status:'SOURCE_FAILED',job:selected,reason:'MACRO_CREDIT_NOT_READY'};
  }
  if(/^(FAIL|FAILED|ERROR|CONFIGURATION_MISSING|UNAVAILABLE)$/.test(collectedStatus??'')){
   await store.finish(selected,jobLease,now,'SOURCE_FAILED');
   const d=collected?.sourceDiagnostic;
   const sourceDiagnostic=selected==='earnings'&&collected?.failureCode==='WIKIPEDIA_UNIVERSE_REQUEST_FAILED'&&d?.provider==='WIKIPEDIA'&&d.stage==='UNIVERSE_REQUEST'&&Number.isInteger(d.httpStatus)&&d.httpStatus>=100&&d.httpStatus<=599
    ?{provider:'WIKIPEDIA',stage:'UNIVERSE_REQUEST',httpStatus:d.httpStatus}:null;
   // R5's fixed source group and failure code survive the existing local reason field.
   // Never forward arbitrary provider strings or private source payloads.
   const r5Reasons=new Set(['R5_PROVIDER_HTTP','R5_FRED_SCHEMA','R5_BEA_SCHEMA','R5_BEA_DATE','R5_BEA_VALUE_OR_RELEASE','R5_FRED_RELEASE_MISSING','R5_FRED_VALUE','R5_STAGE_INPUT_INVALID','R5_READBACK','R5_INPUT_INCOMPLETE','R5_PROVIDER_CONFIGURATION_MISSING','R5_COLLECTION_FAILED']);
   const r5Groups=new Set(['release','pce','income','employmentRatio','privateEmployment','weeklyEarnings','cpi','consumerDebtService','consumerDelinquency']);
   const first=Array.isArray(collected?.failedGroups)?collected.failedGroups[0]:null;
   const reason=selected==='consumption'&&r5Reasons.has(collected?.reason)
    ?(r5Groups.has(first?.id)&&first.reason===collected.reason?'R5_GROUP_'+first.id.toUpperCase()+'_'+collected.reason.slice(3):collected.reason):null;
   return {status:'SOURCE_FAILED',job:selected,sourceStatus:collectedStatus,...(reason?{reason}:{}),...(sourceDiagnostic?{sourceDiagnostic}:{})};
  }
  const disposition=collectionDisposition(selected,collectedStatus);
  if(disposition!=='COMPLETE'){
   await store.finish(selected,jobLease,now,disposition);
   return {status:disposition,job:selected,sourceStatus:collectedStatus??'UNKNOWN',
    ...(selected==='consumption'&&disposition==='PARTIAL'&&collectedStatus==='PARTIAL'&&collected?.reason==='R5_INPUT_INCOMPLETE'
      ?{reason:'R5_INPUT_INCOMPLETE',phase:'CALCULATE'}:{})};
  }
  if(['macroCredit','macro','rates','credit','supply','fundFlows','bisDsr','bisTc'].includes(selected)){
   phase='STORE';
   // Keep normalized observations, not URLs, request logs or credentials.
   const {series,external,inputSettled,rateR2,providerSummary}=collected;
   let input={...(series?{series}:{}),...(external?{external}:{}),...(inputSettled?{inputSettled}:{}),...(rateR2?{rateR2}:{}),providerSummary};
   if(selected==='macroCredit')input=mergeSuccessfulMacroCredit(await store.readInput('macro'),collected,now);
   await store.writeInput(selected==='macroCredit'?'macro':selected,input,now);
   profile('input-stored');
   if(['macro','macroCredit'].includes(selected)&&env.DB)await writeProjectionMacroSlices({db:env.DB,store,storedAt:now});
   if(selected==='macro')profile('slices-stored');
  }
  phase='CALCULATE';profile('calculate-start');const result=await calculate(env,store,now);profile('calculate-complete');
  const sourceStatus=collected?.status??collected?.rateR2?.status??'COLLECTED';
  const failed=/^(FAIL|FAILED|ERROR)$/.test(sourceStatus);
  const finalStatus=failed?'SOURCE_FAILED':'COMPLETE';
  await store.finish(selected,jobLease,now,finalStatus);
  return {status:finalStatus,job:selected,sourceStatus,...result};
 }catch(error){
  if(jobLease)await store.finish(selected,jobLease,now,`${phase}_FAILED`).catch(()=>{});
  const reason=['INPUT_STORAGE_LIMIT','INPUT_NOT_VALID','MACRO_CREDIT_OBSERVATION_REGRESSION','STORED_CALCULATION_FAILED','SCORE_CONTRACT_FAILED','MARKET_REQUIRED_SCORE_MISSING','MARKET_REQUIRED_TREND_MISSING'].includes(error?.message)?error.message:(String(error?.message??'').match(/^GROWTH_R2_[A-Z0-9_]+/)?.[0]??null);
  const source=error?.sourceDiagnostic;
  const sourceDiagnostic=source?.provider==='BLS'&&Number.isInteger(source.attempts)&&source.attempts>=1&&source.attempts<=2
   ?{provider:'BLS',httpStatus:Number.isInteger(source.httpStatus)?source.httpStatus:null,attempts:source.attempts,registered:source.registered===true}:null;
  return {status:'ERROR',job:selected,phase,...(reason?{reason}:{}),failureDiagnostic:safeCollectionFailure(error),...(sourceDiagnostic?{sourceDiagnostic}:{})};
 }finally{await store.finish('pipeline',lease,now,'IDLE')}
}
import {safeCollectionFailure} from './collection-failure-diagnostic.mjs';
