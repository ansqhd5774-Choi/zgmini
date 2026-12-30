import path from 'node:path';
import {coreCycleIdFromEnv} from './core-cycle-id.mjs';
import os from 'node:os';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {localDatabase} from './local-db.mjs';
import {loadLocalProviders,installLocalRuntime} from './local-env.mjs';
import {save} from './d1.mjs';
import {read} from './d1.mjs';
import {createCompatibleSecQuotaFetch} from './sec-legacy-quota-bridge.mjs';
import {secGuardOptionsFromEnv,inspectSecGuardRuntimeContext} from './sec-guard-runtime-config.mjs';
import {recordCollectionChecks} from './collection-checks.mjs';
import {appendCollectionEvent,appendProviderFailure,marketJobProviderDelta} from './collection-events.mjs';
import {providerEndpointFingerprint,PROVIDER_ENDPOINTS_PER_HOST_MAX,appendProviderEndpointEvent} from './provider-endpoint-fingerprint.mjs';
import {observeCommunicationFetch} from './provider-endpoint-fingerprint.mjs';
import {safeMacroDiagnostic} from '../../worker/macro-result-contract-r61.mjs';
import {safeCollectionFailure} from '../../worker/collection-failure-diagnostic.mjs';
import {alertCollectionReport,dueCollectionRecovery} from './local-data-alert.mjs';
import {refreshCommunicationAlerts} from './local-data-alert.mjs';
import {collectConsumptionR5,overdueConsumptionPromotionJob} from './consumption-r5.mjs';
import {overdueRateJob} from './rate-refresh-priority.mjs';
import {collectReleaseCalendar} from './release-calendar.mjs';
import {collectPinnedDeltaOnce} from './market-calendar-deltascreener-input.mjs';
import {publicFeedStore} from '../../worker/public-feed-store.mjs';
import {safeResourceAssessment} from '../../lib/collection-resource-assessment.mjs';

export const CORE_MARKET_JOBS_PER_CYCLE=6;
export async function runCoreMarketJobBatch({maxJobs=CORE_MARKET_JOBS_PER_CYCLE,resolvePriorityJob,runJob}){
 const limit=Math.max(1,Math.min(14,Number(maxJobs)||CORE_MARKET_JOBS_PER_CYCLE));
 const seenJobs=new Set(),runs=[];
 for(let i=0;i<limit;i++){
  const candidate=await resolvePriorityJob(seenJobs);
  const priority=candidate?.job&&seenJobs.has(candidate.job)?{job:null,storedPromotionOnly:false}:{job:candidate?.job??null,storedPromotionOnly:Boolean(candidate?.storedPromotionOnly)};
  const step=await runJob(priority);
  if(!step?.job||seenJobs.has(step.job)){if(runs.length===0)runs.push(step);break;}
  seenJobs.add(step.job);
  runs.push(step);
  if(['ALREADY_RUNNING','CONFIGURATION_MISSING'].includes(step.status))break;
 }
 const primary=runs.find(r=>['ERROR','FAILED','SOURCE_FAILED','CONFIGURATION_MISSING'].includes(r?.status))??runs[runs.length-1]??{status:'NOOP'};
 return {runs,primary};
}

// Explicit CNN-only entry for the approved PC runner. No schedule is installed here.
export async function collectLocal(base,{lane='core',importOnly=false,job=null,maxMarketJobs=CORE_MARKET_JOBS_PER_CYCLE}={}){
 const cnnOnly=lane==='cnn-minute';
 if(cnnOnly){
  if(importOnly||job!==null)throw Object.assign(Error('CNN_MINUTE_SCOPE_STOP'),{code:'CNN_MINUTE_SCOPE_STOP'});
  try{
   const config=read(path.join(base,'config.json'));
   const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
   const runningSource=execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8',windowsHide:true}).trim();
   if(config.enabled!==true||config.collectionTarget!=='pc'||!/^[0-9a-f]{40}$/.test(runningSource)||config.source!==runningSource)throw Error('SOURCE_MISMATCH');
   const dirty=execFileSync('git',['status','--porcelain','--untracked-files=all','--','lib','worker','scripts/pc-writer'],{cwd:root,encoding:'utf8',windowsHide:true}).trim();
   if(dirty)throw Error('SOURCE_DIRTY');
  }catch{throw Object.assign(Error('CNN_MINUTE_SOURCE_NOT_APPROVED'),{code:'CNN_MINUTE_SOURCE_NOT_APPROVED'});}
 }
 const secGuardOptions=secGuardOptionsFromEnv(); // fail before opening SQLite
 const secGuardRuntime=lane==='core'?inspectSecGuardRuntimeContext():null;
 const core=localDatabase(path.join(base,'storage','core.sqlite'));
 const history=cnnOnly?null:localDatabase(path.join(base,'storage','history.sqlite'));
 const env={...loadLocalProviders(base),DB:core,DB_CORE:core,DB_HISTORY:history,ZGMINI_COMPUTE_TARGET:'pc'};
 const hooks=installLocalRuntime(env);
 const originalFetch=globalThis.fetch,providers={};
 let providerDiagnosticWriteFailures=0;
 const recordProviderFailure=(input,event)=>{try{appendProviderFailure(base,input,event);}catch{providerDiagnosticWriteFailures++;}};
 const communication=observeCommunicationFetch(originalFetch);
 const quota=createCompatibleSecQuotaFetch({base,originalFetch:communication.fetch,...secGuardOptions});
 globalThis.fetch=async(input,init)=>{
  const host=new URL(typeof input==='string'||input instanceof URL?input:input.url).hostname;
  const item=providers[host]??={requests:0,statuses:{}};item.requests++;
  try{const response=await quota.fetch(input,init);item.statuses[response.status]=(item.statuses[response.status]??0)+1;if(!response.ok)recordProviderFailure(input,{phase:'HTTP',httpStatus:response.status});return response;}
  catch(error){recordProviderFailure(input,{phase:'FETCH',error});const status=error?.code==='PROVIDER_QUOTA_GUARD'?'PROVIDER_QUOTA_GUARD':'NETWORK_ERROR';item.statuses[status]=(item.statuses[status]??0)+1;if(error?.code==='PROVIDER_QUOTA_GUARD')throw error;const failure=Error('LOCAL_PROVIDER_NETWORK_ERROR');failure.code='LOCAL_PROVIDER_NETWORK_ERROR';throw failure;}
 };
 try{
  // Observe the real HTTP fetch wrapper without changing its quota/response behavior.
  // The single-child collector log remains append-only and never stores URLs.
  const endpointPaths={};let endpointTrackingOmitted=0;
  const previousCollectorFetch=globalThis.fetch;
  globalThis.fetch=async(input,init)=>{
   const route=providerEndpointFingerprint(input,init);
   const bucket=route?(endpointPaths[route.host]??={}):null;
   const entry=bucket&&(bucket[route.id]??(Object.keys(bucket).length<PROVIDER_ENDPOINTS_PER_HOST_MAX?
    (bucket[route.id]={requests:0,statuses:{}}):null));
   if(!entry)endpointTrackingOmitted++;
   const count=status=>{if(entry){entry.requests++;entry.statuses[status]=(entry.statuses[status]??0)+1;}};
   try{const response=await previousCollectorFetch(input,init);count(response.status);return response;}
   catch(error){count(error?.code==='PROVIDER_QUOTA_GUARD'?'PROVIDER_QUOTA_GUARD':'NETWORK_ERROR');throw error;}
  };
  const {runPublicFeeds}=await import('../../worker/public-feed-collectors.ts');
  const {runMarketOperationalRefresh}=await import('../../worker/market-operational-refresh.mjs');
  const {refreshKoreaRev7}=await import('../../worker/korea-rev7-refresh.mjs');
  const {Rev7FscStore}=await import('../../worker/korea-rev7-fsc-store.mjs');
  if(importOnly)return {status:'LOCAL_IMPORT_PASS'};
  if(cnnOnly){
   const {collect}=await import('../../worker/feed-collectors/fear-greed.ts');
   const {refreshPublicFeeds,observeCnnCollector}=await import('../../worker/public-feed-refresh.mjs');
   const result=await refreshPublicFeeds({env,maxFeedsPerRun:1,cnnMinuteOnly:true,collectors:{'fear-greed':observeCnnCollector(collect)}});
   // HTTP checks and quota reservations are already durable; never replace Core checkpoints.
   return {at:new Date().toISOString(),lane,status:result.status,attempted:result.attempted??0,feeds:result.feeds?.map(({key,status})=>({key,status})),providers,providerDiagnosticWriteFailures};
  }
  const resourceAssessments=Object.create(null);
  const observeResource=value=>{const v=safeResourceAssessment(value);if(v)resourceAssessments[v.scope]=v;};
  let marketJobEvidence=null;
  const runObservedMarket=async options=>{
   const jobStartedAt=options.now,before=JSON.parse(JSON.stringify(providers));
   const result=await runMarketOperationalRefresh(options);
   if(result.job){
    marketJobEvidence={jobStartedAt,jobProviders:marketJobProviderDelta(before,providers)};
   }
   return result;
  };
  let result,releaseCalendar={status:'SKIPPED_KOREA_LANE',providerRequests:0},sectorFearGreedEtf={status:lane==='core'?'RETIRED_LEGACY_ALPACA':'SKIPPED_KOREA_LANE',providerRequests:0};
  let deltaScreener={status:'SKIPPED_KOREA_LANE',providerRequests:0};
  let employmentR6Collection={status:'DISABLED',providerRequests:0};
  let creditMacro={status:'SKIPPED_NON_CORE',providerRequests:0};
  let ionqSubmissions={status:'SKIPPED_NON_CORE',providerRequests:0};
  let ionqSubmissionsRefresh={status:'SKIPPED_NON_CORE',providerRequests:0};
  let marketBatchRuns=[];
  const collectKorea=async()=>{
   const store=new Rev7FscStore(core,{leaseMs:600000});
   let result=await refreshKoreaRev7({env:{...env,DB:history},store,now:new Date(),maxDates:1,deferCalculation:true});
   if((result.status==='HISTORY_NOT_READY'||(await store.getBackfillProgress()).successfulTradingDates<955)&&env.FSC_API_KEY){
    const {runRev7Backfill}=await import('../../worker/korea-rev7-backfill.mjs');
    result=await runRev7Backfill({store,fscKey:env.FSC_API_KEY,bokKey:env.BOK_API_KEY||env.ECOS_API_KEY||env.BOK_ECOS_API_KEY,targetAdditionalDates:16,hourlyCollector:true,maxRequests:40,maxRunMs:180000,deferCalculation:true});
   }
   if(env.FSC_API_KEY){
    const fields=['crdTrFingScrs','crdTrFingKosdaq','invrDpsgAmt','ucolMnyVsOppsTrdRlImpt'];
    let missing=0,checked=0;
    for(const date of (await store.dates()).reverse()){
     if((await store.getDate(date))?.status!=='SUCCESS')continue;
     checked++;
     const row=await store.getKofiaDate(date);
     if(!fields.every(f=>Number.isFinite(row?.[f])&&row[f]>=0))missing++;
     if(checked===955)break;
    }
    if(missing){
     try{
      const {backfillRev7Kofia}=await import('../../worker/korea-rev7-kofia.mjs');
      result={...result,kofia:await backfillRev7Kofia(store,{fscKey:env.FSC_API_KEY})};
     }catch{result={...result,kofia:{status:'FAILED_PRESERVE_EXISTING',tradingDates:checked,missing}};}
    }else result={...result,kofia:{status:checked?'PASS':'HISTORY_NOT_READY',tradingDates:checked,missing:0}};
   }
   return result;
  };
  let koreaRev7={status:'SKIPPED_NON_CORE'};
  if(lane==='korea')result={status:'RETIRED_LEGACY_KOREA_LANE'};
  else{
   // This side lane is inert unless the installed PC config explicitly opts in
   // and approves the exact source SHA. Existing market collection is isolated.
   try{
    const config=read(path.join(base,'config.json'));
    if(config.enabled===true&&config.collectionTarget==='pc'
      &&config.employmentR6AutoCollection===true){
     const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
     const runningSource=execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8',windowsHide:true}).trim();
     execFileSync('git',['diff','--quiet','HEAD','--','lib','worker','scripts/pc-writer'],
      {cwd:root,stdio:'pipe',windowsHide:true});
     const {runEmploymentR6AutoCollection}=await import('./employment-r6-auto-collection.mjs');
     employmentR6Collection=await runEmploymentR6AutoCollection({
      enabled:true,approvedSource:config.source,runningSource,
      db:core,fetchImpl:globalThis.fetch,now:()=>new Date(),
     });
    }
   }catch(error){
    const code=String(error?.code??error?.message??'');
    employmentR6Collection={status:'FAILED_PRESERVE_EXISTING',providerRequests:0,
     code:/^EMPLOYMENT_R6_[A-Z_]+$/.test(code)?code:'EMPLOYMENT_R6_COLLECTION_FAILED'};
   }
   // #2307 supplementary observations, isolated from the existing Credit score.
   try{
    const {collectCreditMacro}=await import('./credit-macro-collector.mjs');
    creditMacro=await collectCreditMacro({db:core,env,fetchImpl:globalThis.fetch});
   }catch{creditMacro={status:'FAILED_PRESERVE_EXISTING',providerRequests:null};}
   // Independent calendar failures cannot block market collection/publication.
   try{releaseCalendar=await collectReleaseCalendar(core,{fetchImpl:globalThis.fetch,onResourceAssessment:observeResource});}catch{releaseCalendar={status:'FAILED_PRESERVE_EXISTING',providerRequests:0};}
   // Immutable dated market-cap source: one request ever, private input only.
   // Its absence or invalidity must not stop the existing Core collection.
   try{deltaScreener=await collectPinnedDeltaOnce({store:publicFeedStore(core),fetchImpl:globalThis.fetch,now:Date.now()});}
   catch{deltaScreener={status:'FAILED_PREVIOUS_INPUT_PRESERVED',providerRequests:0};}
   // Historical Alpaca ETF bars stay stored. New paid ETF daily rows are
   // collected once by local-cycle and reused by the Sector rolling reader.
   // Never fall back to the retired independent Alpaca fetch.
   const explicitJob=job!==null;
   let storedPromotionOnly=false;
    const collectors={consumption:()=>collectConsumptionR5({db:core,fetchImpl:globalThis.fetch,storedOnly:storedPromotionOnly}),
    earnings:async args=>{const {collectEarningsE1R4ToStore}=await import('../../lib/market-score/sec-earnings-e1-r4-provider.mjs');return collectEarningsE1R4ToStore({...args,db:args.env.DB,onResourceAssessment:observeResource});}};
   const now=Date.now();
   job??=await overdueRateJob(core,now);
   job??=dueCollectionRecovery(base,now);
   if(!job){
    job=await overdueConsumptionPromotionJob(core,now);
    storedPromotionOnly=job==='consumption';
   }
   const initialPriority={job,storedPromotionOnly};
   const resolvePriorityJob=async seen=>{
    if(seen.size===0&&initialPriority.job)return initialPriority;
    let nextJob=await overdueRateJob(core,now);
    if(nextJob&&!seen.has(nextJob))return {job:nextJob,storedPromotionOnly:false};
    nextJob=dueCollectionRecovery(base,now);
    if(nextJob&&!seen.has(nextJob))return {job:nextJob,storedPromotionOnly:false};
    nextJob=await overdueConsumptionPromotionJob(core,now);
    if(nextJob&&!seen.has(nextJob))return {job:nextJob,storedPromotionOnly:nextJob==='consumption'};
    return {job:null,storedPromotionOnly:false};
   };
   const runObservedBatchJob=async priority=>{
    storedPromotionOnly=Boolean(priority?.storedPromotionOnly);
    const stepNow=Date.now(),before=JSON.parse(JSON.stringify(providers));
    const step=await runObservedMarket({env,...(priority?.job?{job:priority.job}:{}),now:stepNow,fetchImpl:globalThis.fetch,collectors,calculate:async()=>({calculation:'PC_PENDING'})});
    return {...step,jobStartedAt:stepNow,jobProviders:step?.job?marketJobProviderDelta(before,providers):{}};
   };
   const executeMarketBatch=async()=>{
    const batch=await runCoreMarketJobBatch({maxJobs:maxMarketJobs,resolvePriorityJob,runJob:runObservedBatchJob});
    marketBatchRuns=batch.runs.filter(r=>r?.job);
    if(batch.primary?.job)marketJobEvidence={jobStartedAt:batch.primary.jobStartedAt,jobProviders:batch.primary.jobProviders};
    return batch.primary;
   };
   if(explicitJob){
    if(job)result=await runObservedMarket({env,job,now,fetchImpl:globalThis.fetch,collectors,calculate:async()=>({calculation:'PC_PENDING'})});
   }else if(job)result=await executeMarketBatch();
   else{
    const feed=await runPublicFeeds({env,maxFeedsPerRun:1});
    result=feed.attempted>0||feed.status!=='COMPLETE'?{...feed,lane:'public-feed'}:await executeMarketBatch();
   }
  }
  const ranMacroComplete=lane==='core'&&((result.job==='macro'&&result.status==='COMPLETE')||marketBatchRuns.some(r=>r.job==='macro'&&r.status==='COMPLETE'));
  let core8Funding={status:'SKIPPED_NON_MACRO'};
  if(ranMacroComplete){
   try{
    const {marketOperationalStore}=await import('../../worker/market-operational-store.mjs');
    const {collectCore8Funding}=await import('./fund-flow-core8-provider.mjs');
    core8Funding=await collectCore8Funding({store:marketOperationalStore(core),quotaFetch:globalThis.fetch});
   }catch{core8Funding={status:'FAILED_PRESERVE_EXISTING'};}
  }
  let core8Fred={status:'SKIPPED_NON_MACRO'};
  if(ranMacroComplete){
   try{
    const {marketOperationalStore}=await import('../../worker/market-operational-store.mjs');
    const {collectCore8Fred}=await import('./fund-flow-core8-provider.mjs');
    core8Fred=await collectCore8Fred({store:marketOperationalStore(core),quotaFetch:globalThis.fetch,fredApiKey:env.FRED_API_KEY});
   }catch{core8Fred={status:'FAILED_PRESERVE_EXISTING'};}
  }
  let commoditiesV11={status:'SKIPPED_NON_MACRO'};
  if(ranMacroComplete){
   try{
    const {marketOperationalStore}=await import('../../worker/market-operational-store.mjs');
    const {collectAndStoreCommodities}=await import('./commodities-v11-storage.mjs');
    commoditiesV11=await collectAndStoreCommodities({store:marketOperationalStore(core),base,quotaFetch:globalThis.fetch,fredApiKey:env.FRED_API_KEY});
   }catch{commoditiesV11={status:'FAILED_PRESERVE_EXISTING'};}
  }
  let core8Tic={status:'SKIPPED_NON_MACRO'};
  if(ranMacroComplete){
   try{
    const {marketOperationalStore}=await import('../../worker/market-operational-store.mjs');
    const {collectCore8Tic}=await import('./fund-flow-core8-provider.mjs');
    core8Tic=await collectCore8Tic({store:marketOperationalStore(core),quotaFetch:globalThis.fetch,fredApiKey:env.FRED_API_KEY});
   }catch{core8Tic={status:'FAILED_PRESERVE_EXISTING'};}
  }
  // Core8 reuses stored SEC evidence only; never retry SEC HTTP from this lane.
  const ranFundFlowsComplete=lane==='core'&&((result.job==='fundFlows'&&result.status==='COMPLETE')||marketBatchRuns.some(r=>r.job==='fundFlows'&&r.status==='COMPLETE'));
  let core8SecUsd={status:'SKIPPED_NON_FUND_FLOW'};
  if(ranFundFlowsComplete){
   try{
    const {marketOperationalStore}=await import('../../worker/market-operational-store.mjs');
    const saved=await marketOperationalStore(core).readInput('fundFlowCore8SecUsd');
    core8SecUsd={status:saved?.body?.rows?.length?'REUSED_STORED':'SKIPPED_SEC_STORED_UNAVAILABLE'};
   }catch{core8SecUsd={status:'FAILED_PRESERVE_EXISTING'};}
  }
  if(lane==='core'&&!explicitJob){
   try{const k=await collectKorea();koreaRev7={status:k.status,providerRequests:k.providerRequests??null};}
   catch{koreaRev7={status:'FAILED_PRESERVE_EXISTING'};}
  }
  // D247: registered issuer intake and refresh use the existing guarded Core lane.
  let companySubmissions=[];
  if(lane==='core'){
   try{
    const {collectCompanySubmissionsCycle,loadApprovedCoreCollectionScope}=await import('./company-submissions-core-bridge.mjs');
    const scope=await loadApprovedCoreCollectionScope({base});
    companySubmissions=await collectCompanySubmissionsCycle({base,...scope,secSharedGuard:secGuardOptions.secSharedGuard,guard:inspectSecGuardRuntimeContext(),fetchImpl:globalThis.fetch});
    const legacy=companySubmissions.find(x=>x.securityKey==='NYSE|IONQ');
    if(legacy){ionqSubmissions=legacy.initial;ionqSubmissionsRefresh=legacy.refresh;}
   }catch{
    ionqSubmissions={status:'FAILED_PRESERVE_EXISTING',providerRequests:0};
    ionqSubmissionsRefresh={status:'SUBMISSIONS_REFRESH_UNVERIFIED',providerRequests:null};
   }
  }
  // Reports contain statuses only; provider URLs, credentials, and exception messages are excluded.
  const report={at:new Date().toISOString(),lane,status:result.status,job:result.job??null,attempted:result.attempted??null,feeds:result.feeds?.map(({key,status})=>({key,status})),sectorFearGreedEtf:{status:sectorFearGreedEtf.status,providerRequests:sectorFearGreedEtf.providerRequests??0,commonLatest:sectorFearGreedEtf.commonLatest??null,code:sectorFearGreedEtf.code??sectorFearGreedEtf.error??null},providers,quota:quota.summary()};
  if(marketJobEvidence)Object.assign(report,marketJobEvidence);
  if(marketBatchRuns.length)report.marketBatchJobs=marketBatchRuns.map(({job:j,status:s})=>({job:j,status:s}));
  report.coreCycleId=coreCycleIdFromEnv();
  report.employmentR6Collection=employmentR6Collection;
  report.creditMacro=creditMacro;
  report.ionqSubmissions=ionqSubmissions;
  report.ionqSubmissionsRefresh=ionqSubmissionsRefresh;
  report.companySubmissions=companySubmissions;
  if(secGuardRuntime)report.secGuardRuntime=secGuardRuntime;
  for(const key of ['phase','reason','sourceStatus'])if(typeof result?.[key]==='string'&&/^[A-Za-z0-9_.:-]{1,120}$/.test(result[key]))report[key]=result[key];
  report.koreaRev7=koreaRev7;
  report.core8Fred=core8Fred;
  report.commoditiesV11=commoditiesV11;
  report.core8Tic=core8Tic;
  report.core8Funding=core8Funding;
  report.core8SecUsd=core8SecUsd;
  report.releaseCalendar=releaseCalendar;
  report.deltaScreener=deltaScreener;
  if(result.failureDiagnostic)report.failureDiagnostic=result.failureDiagnostic;
  if(result?.sourceDiagnostic?.provider==='BLS')report.sourceDiagnostic=result.sourceDiagnostic;
  if(result?.sourceDiagnostic?.provider==='FRED')report.sourceDiagnostic=safeMacroDiagnostic(result.sourceDiagnostic);
  if(result.job==='earnings'&&result?.sourceDiagnostic?.provider==='WIKIPEDIA'&&result.sourceDiagnostic.stage==='UNIVERSE_REQUEST'&&Number.isInteger(result.sourceDiagnostic.httpStatus))
   report.sourceDiagnostic={provider:'WIKIPEDIA',stage:'UNIVERSE_REQUEST',httpStatus:result.sourceDiagnostic.httpStatus};
  report.providerDiagnosticWriteFailures=providerDiagnosticWriteFailures;
  report.endpointPaths=endpointPaths;report.endpointTrackingOmitted=endpointTrackingOmitted;
  try{appendProviderEndpointEvent(base,report);}catch{report.endpointDiagnosticWriteFailures=1;}
  // Preserve diagnostics only in the existing sanitized local event projection.
  // The public/process report remains status-only; the event writer allowlists details.
  appendCollectionEvent(base,{...report,feeds:result.feeds,resourceAssessments:Object.values(resourceAssessments)});
  save(path.join(base,'local-collection-last-run.json'),report);
  if(marketBatchRuns.length){
   for(const step of marketBatchRuns)recordCollectionChecks(base,{at:report.at,lane:report.lane,job:step.job,status:step.status,providers:step.jobProviders});
  }else recordCollectionChecks(base,report);
  try{alertCollectionReport(base,report);}catch{console.warn('LOCAL_DATA_ALERT_RECORD_FAILED');}
  return report;
 }finally{
  globalThis.fetch=originalFetch;
  // Keep communication observations even when parsing/calculation/storage fails.
  if(!importOnly){
   try{if(Object.keys(communication.paths).length)appendProviderEndpointEvent(base,{at:new Date().toISOString(),coreCycleId:coreCycleIdFromEnv(),communicationPaths:communication.paths});}catch{console.warn('LOCAL_COMMUNICATION_RECEIPT_FAILED');}
   if(!cnnOnly)try{refreshCommunicationAlerts(base);}catch{console.warn('LOCAL_DATA_ALERT_RECORD_FAILED');}
  }
  hooks.deregister();core.close();history?.close();
 }
}
import {runFscProbeOnly} from './fsc-2535-cli.mjs';
export {runFscProbeOnly};
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 if(process.argv.includes('--fsc-probe')){
  try{console.log(JSON.stringify(await runFscProbeOnly(process.env.ZGMINI_PC_HOME??path.join(os.homedir(),'.zgmini','pc-writer'),process.argv.slice(2))));}
  catch{console.log(JSON.stringify({status:'FAIL',code:'FSC_PROBE_FAILED',publicationAllowed:false}));process.exitCode=1;}
 }else{
 try{
  const jobArg=process.argv.find(arg=>arg.startsWith('--job='));
  const job=jobArg?jobArg.slice('--job='.length):null;
  const cnnOnly=process.argv.includes('--cnn-minute');
  if(cnnOnly&&process.argv.includes('--korea'))throw Object.assign(Error('CNN_MINUTE_SCOPE_STOP'),{code:'CNN_MINUTE_SCOPE_STOP'});
  console.log(JSON.stringify(await collectLocal(process.env.ZGMINI_PC_HOME??path.join(os.homedir(),'.zgmini','pc-writer'),{lane:cnnOnly?'cnn-minute':process.argv.includes('--korea')?'korea':'core',importOnly:process.argv.includes('--import-only'),job})));
 }
 catch(error){const cnnOnly=process.argv.includes('--cnn-minute');const reason=cnnOnly&&['CNN_MINUTE_SCOPE_STOP','CNN_MINUTE_SOURCE_NOT_APPROVED'].includes(error?.code)?error.code:'LOCAL_COLLECTION_FAILED';const report={at:new Date().toISOString(),lane:cnnOnly?'cnn-minute':process.argv.includes('--korea')?'korea':'core',status:'FAILED',coreCycleId:coreCycleIdFromEnv(),reason,failureDiagnostic:safeCollectionFailure(error)};if(!cnnOnly){try{appendCollectionEvent(process.env.ZGMINI_PC_HOME??path.join(os.homedir(),'.zgmini','pc-writer'),report);}catch{}}console.log(JSON.stringify({...report,...(!cnnOnly&&process.argv.includes('--import-only')?{importError:error.message}:{})}));process.exitCode=1;}
}
}
