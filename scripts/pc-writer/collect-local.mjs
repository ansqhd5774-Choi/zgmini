import path from 'node:path';
import {observeCommunicationFetch as observeLocalCommunicationFetch,appendProviderEndpointEvent as appendLocalCommunicationEvent} from './provider-endpoint-fingerprint.mjs';
import {refreshCommunicationAlerts as refreshLocalCommunicationAlerts} from './local-data-alert.mjs';
// Compatibility overlay: observe the raw fetch captured by the existing quota factory.
const collectLocalCommunicationOriginal=collectLocal;
function flushLocalCommunicationObservation(base,communication,lane){
 try{if(Object.keys(communication.paths).length)appendLocalCommunicationEvent(base,{at:new Date().toISOString(),communicationPaths:communication.paths});}catch{console.warn('LOCAL_COMMUNICATION_RECEIPT_FAILED');}
 if(lane!=='cnn-minute')try{refreshLocalCommunicationAlerts(base);}catch{console.warn('LOCAL_DATA_ALERT_RECORD_FAILED');}
}
collectLocal=async function(base,options){
 const rawFetch=globalThis.fetch;
 const communication=observeLocalCommunicationFetch(rawFetch);
 globalThis.fetch=communication.fetch;
 try{return await collectLocalCommunicationOriginal.call(this,base,options);}
 finally{
  globalThis.fetch=rawFetch;
  if(!options?.importOnly)flushLocalCommunicationObservation(base,communication,options?.lane??'core');
 }
};
import {coreCycleIdFromEnv} from './core-cycle-id.mjs';
import os from 'node:os';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {localDatabase} from './local-db.mjs';
import {loadLocalProviders,installLocalRuntime} from './local-env.mjs';
import {save} from './d1.mjs';
import {read} from './d1.mjs';
import {createQuotaFetch} from './quota-fetch.mjs';
import {resolveBlsCoreActivation} from './bls-core-activation.mjs';
import {recordCollectionChecks} from './collection-checks.mjs';
import {appendCollectionEvent,appendProviderFailure} from './collection-events.mjs';
import {providerEndpointFingerprint,PROVIDER_ENDPOINTS_PER_HOST_MAX,appendProviderEndpointEvent} from './provider-endpoint-fingerprint.mjs';
import {safeMacroDiagnostic} from '../../worker/macro-result-contract-r61.mjs';
import {safeCollectionFailure} from '../../worker/collection-failure-diagnostic.mjs';
import {alertCollectionReport,dueCollectionRecovery} from './local-data-alert.mjs';
import {collectConsumptionR5} from './consumption-r5.mjs';
import {overdueRateJob} from './rate-refresh-priority.mjs';
import {collectSectorFearGreedR3EtfIncremental} from './sector-fear-greed-r3-etf-incremental.mjs';
import {collectReleaseCalendar} from './release-calendar.mjs';
import {collectPinnedDeltaOnce} from './market-calendar-deltascreener-input.mjs';
import {publicFeedStore} from '../../worker/public-feed-store.mjs';

// Shared unregistered BLS reservations require an explicit trusted B host
// option or an independently sealed CLI grant; no env toggle activates it.
export async function collectLocal(base,{lane='core',importOnly=false,job=null,blsUnregistered=undefined}={}){
 const {attachSecSharedPermitToQuota}=await import('./sec-legacy-quota-bridge.mjs');
 const {secGuardOptionsFromEnv}=await import('./sec-guard-runtime-config.mjs');
 const {inspectSecGuardRuntimeContext}=await import('./sec-guard-runtime-config.mjs');
 const secGuardOptions=secGuardOptionsFromEnv();
 const secGuardRuntime=lane==='core'?inspectSecGuardRuntimeContext():null;
 const core=localDatabase(path.join(base,'storage','core.sqlite'));
 const history=localDatabase(path.join(base,'storage','history.sqlite'));
 const env={...loadLocalProviders(base),DB:core,DB_CORE:core,DB_HISTORY:history,ZGMINI_COMPUTE_TARGET:'pc'};
 const hooks=installLocalRuntime(env);
 const originalFetch=globalThis.fetch,providers={};
 let providerDiagnosticWriteFailures=0;
 const recordProviderFailure=(input,event)=>{try{appendProviderFailure(base,input,event);}catch{providerDiagnosticWriteFailures++;}};
 const quota=createQuotaFetch({base,originalFetch,blsUnregistered});
 attachSecSharedPermitToQuota(quota,secGuardOptions);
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
  const {Rev7D1Store}=await import('../../worker/korea-rev7-d1.mjs');
  if(importOnly)return {status:'LOCAL_IMPORT_PASS'};
  let result,releaseCalendar={status:'SKIPPED_KOREA_LANE',providerRequests:0},sectorFearGreedEtf={status:'SKIPPED_KOREA_LANE',providerRequests:0};
  if(lane==='core')sectorFearGreedEtf={status:'RETIRED_LEGACY_ALPACA',providerRequests:0};
  let deltaScreener={status:'SKIPPED_KOREA_LANE',providerRequests:0};
  let employmentR6Collection={status:'DISABLED',providerRequests:0};
  let ionqSubmissions={status:'SKIPPED_NON_CORE',providerRequests:0};
  if(lane==='korea')result=await refreshKoreaRev7({env:{...env,DB:history},store:new Rev7D1Store(history,{leaseMs:600000}),now:new Date(),maxDates:1,deferCalculation:true});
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
      db:core,env,fetchImpl:globalThis.fetch,now:()=>new Date(),
     });
    }
   }catch(error){
    const code=String(error?.code??error?.message??'');
    employmentR6Collection={status:'FAILED_PRESERVE_EXISTING',providerRequests:0,
     code:/^EMPLOYMENT_R6_[A-Z_]+$/.test(code)?code:'EMPLOYMENT_R6_COLLECTION_FAILED'};
   }
   // Independent calendar failures cannot block market collection/publication.
   try{releaseCalendar=await collectReleaseCalendar(core,{fetchImpl:globalThis.fetch});}catch{releaseCalendar={status:'FAILED_PRESERVE_EXISTING',providerRequests:0};}
   // Immutable one-shot dated source is isolated from live Core collection.
   try{deltaScreener=await collectPinnedDeltaOnce({store:publicFeedStore(core),fetchImpl:globalThis.fetch,now:Date.now()});}
   catch{deltaScreener={status:'FAILED_PREVIOUS_INPUT_PRESERVED',providerRequests:0};}
   try{
    if (false) // Retired Alpaca ETF fetch; preserve existing paid stored inputs.
    sectorFearGreedEtf=await collectSectorFearGreedR3EtfIncremental(base,{fetchImpl:globalThis.fetch,fetchAlreadyQuotaProtected:true,now:Date.now()});
   }catch(error){
    sectorFearGreedEtf={status:'FAILED_PRESERVE_EXISTING',providerRequests:0,code:/^[A-Z0-9_:.-]+$/.test(error?.code??error?.message??'')?(error.code??error.message):'SECTOR_FEAR_GREED_R3_ETF_COLLECTION_FAILED'};
   }
   const collectors={consumption:()=>collectConsumptionR5({db:core,fetchImpl:globalThis.fetch})};
   const now=Date.now();
   job??=await overdueRateJob(core,now);
   job??=dueCollectionRecovery(base,now);
   if(job)result=await runMarketOperationalRefresh({env,job,now,fetchImpl:globalThis.fetch,collectors,calculate:async()=>({calculation:'PC_PENDING'})});
   else{
    const feed=await runPublicFeeds({env,maxFeedsPerRun:1});
    result=feed.attempted>0||feed.status!=='COMPLETE'?{...feed,lane:'public-feed'}:await runMarketOperationalRefresh({env,now:Date.now(),fetchImpl:globalThis.fetch,collectors,calculate:async()=>({calculation:'PC_PENDING'})});
   }
  }
  // IONQ initial intake runs only after the normal Core job; no failure changes its result.
  if(lane==='core'){
   try{
    const {collectIonqSubmissionsOnce}=await import('./ionq-submissions-intake.mjs');
    ionqSubmissions=await collectIonqSubmissionsOnce({base,fetchImpl:globalThis.fetch,secSharedGuard:secGuardOptions.secSharedGuard});
   }catch{ionqSubmissions={status:'FAILED_PRESERVE_EXISTING',providerRequests:0};}
  }
  // Reports contain statuses only; provider URLs, credentials, and exception messages are excluded.
  const report={at:new Date().toISOString(),lane,status:result.status,job:result.job??null,attempted:result.attempted??null,feeds:result.feeds?.map(({key,status})=>({key,status})),sectorFearGreedEtf:{status:sectorFearGreedEtf.status,providerRequests:sectorFearGreedEtf.providerRequests??0,commonLatest:sectorFearGreedEtf.commonLatest??null,code:sectorFearGreedEtf.code??sectorFearGreedEtf.error??null},providers,quota:quota.summary()};
  report.coreCycleId=coreCycleIdFromEnv();
  report.employmentR6Collection=employmentR6Collection;
  report.ionqSubmissions=ionqSubmissions;
  if(secGuardRuntime)report.secGuardRuntime=secGuardRuntime;
  for(const key of ['phase','reason','sourceStatus'])if(typeof result?.[key]==='string'&&/^[A-Za-z0-9_.:-]{1,120}$/.test(result[key]))report[key]=result[key];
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
  ((report)=>{
  appendCollectionEvent(base,report);
  })({...report,feeds:result.feeds});
  save(path.join(base,'local-collection-last-run.json'),report);
  recordCollectionChecks(base,report);
  try{alertCollectionReport(base,report);}catch{console.warn('LOCAL_DATA_ALERT_RECORD_FAILED');}
  return report;
 }finally{globalThis.fetch=originalFetch;hooks.deregister();core.close();history.close();}
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{
  // Explicit W06 CLI lane: leave legacy Core/BLS/SEC code and reports intact.
  if(process.argv.includes('--cnn-minute')){
   const {writeSync,existsSync}=await import('node:fs');
   const receipt={at:new Date().toISOString(),lane:'cnn-minute',status:'FAILED'};
   let core,hooks;
   const cnnRawFetch=globalThis.fetch;
   const cnnCommunication=observeLocalCommunicationFetch(cnnRawFetch);
   globalThis.fetch=cnnCommunication.fetch;
   const originalFetch=globalThis.fetch;
   try{
    if(process.argv.slice(2).length!==1)throw Error('CNN_MINUTE_SCOPE_STOP');
    const base=process.env.ZGMINI_PC_HOME??path.join(os.homedir(),'.zgmini','pc-writer');
    const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
    const config=read(path.join(base,'config.json'));
    const source=execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8',windowsHide:true}).trim();
    if(config.enabled!==true||config.collectionTarget!=='pc'||!/^[0-9a-f]{40}$/.test(source)||config.source!==source)
     throw Error('CNN_MINUTE_SOURCE_NOT_APPROVED');
    if(execFileSync('git',['status','--porcelain','--untracked-files=all','--','lib','worker','scripts/pc-writer'],{cwd:root,encoding:'utf8',windowsHide:true}).trim())
     throw Error('CNN_MINUTE_SOURCE_NOT_APPROVED');
    const dbFile=path.join(base,'storage','core.sqlite');
    if(!existsSync(dbFile))throw Error('CNN_MINUTE_CORE_DB_MISSING');
    core=localDatabase(dbFile);
    const env={DB:core,DB_CORE:core,ZGMINI_COMPUTE_TARGET:'pc'};
    hooks=installLocalRuntime(env);
    const quota=createQuotaFetch({base,originalFetch});
    globalThis.fetch=quota.fetch;
    const {collect}=await import('../../worker/feed-collectors/fear-greed.ts');
    const {refreshPublicFeeds,observeCnnCollector}=await import('../../worker/public-feed-refresh.mjs');
    const result=await refreshPublicFeeds({env,maxFeedsPerRun:1,cnnMinuteOnly:true,collectors:{'fear-greed':observeCnnCollector(collect)}});
    Object.assign(receipt,{status:result.status,attempted:result.attempted??0,feeds:result.feeds?.map(({key,status})=>({key,status}))});
   }catch(error){
    receipt.reason=/^CNN_MINUTE_[A-Z_]+$/.test(error?.message??'')?error.message:'CNN_MINUTE_COLLECTION_FAILED';
   }finally{
    globalThis.fetch=originalFetch;
    globalThis.fetch=cnnRawFetch;
    flushLocalCommunicationObservation(process.env.ZGMINI_PC_HOME??path.join(os.homedir(),'.zgmini','pc-writer'),cnnCommunication,'cnn-minute');
    try{hooks?.deregister();}finally{core?.close();}
   }
   writeSync(1,JSON.stringify(receipt)+'\n');
   process.exit(['COMPLETE','PARTIAL','ALREADY_RUNNING'].includes(receipt.status)?0:1);
  }
  const jobArg=process.argv.find(arg=>arg.startsWith('--job='));
  const job=jobArg?jobArg.slice('--job='.length):null;
  const base=process.env.ZGMINI_PC_HOME??path.join(os.homedir(),'.zgmini','pc-writer');
  const blsUnregistered=process.argv.includes('--import-only')?undefined:resolveBlsCoreActivation(base);
  console.log(JSON.stringify(await collectLocal(base,{lane:process.argv.includes('--korea')?'korea':'core',importOnly:process.argv.includes('--import-only'),job,blsUnregistered})));
 }
 catch(error){const report={at:new Date().toISOString(),lane:process.argv.includes('--korea')?'korea':'core',status:'FAILED',reason:'LOCAL_COLLECTION_FAILED',failureDiagnostic:safeCollectionFailure(error)};try{appendCollectionEvent(process.env.ZGMINI_PC_HOME??path.join(os.homedir(),'.zgmini','pc-writer'),report);}catch{}console.log(JSON.stringify({...report,...(process.argv.includes('--import-only')?{importError:error.message}:{})}));process.exitCode=1;}
}
