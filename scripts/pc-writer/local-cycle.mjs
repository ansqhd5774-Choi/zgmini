import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {newCoreCycleId} from './core-cycle-id.mjs';
import {captureCoreOriginAtStart} from './core-origin-runtime.mjs';
import {acceptPinnedCycleLock,pinnedCycleMetadata,markPinnedCycleOrigin,cycleOwnerAlive,coreCompletionLineage} from './core-release-native.mjs';
import path from 'node:path';
import os from 'node:os';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {save,read} from './d1.mjs';
import {collectSupplyR10} from './supply-r10.mjs';
import {refreshSp500ShadowIfDue} from './asset-r10-sp500-refresh.mjs';
import {dispatchEarningsRiskProvisionalR23} from './earnings-risk-provisional-r23-hook.mjs';
import {collectionPublicationPolicy,runCnnMinuteCycle,currentCollectionReceipt} from './collection-publication-policy.mjs';
import {progressivePublication,auxiliaryInputCheckpoint,projectWriterChildOutcome} from './progressive-publication.mjs';
import {updateDataAlert} from './local-data-alert.mjs';

const here=path.dirname(fileURLToPath(import.meta.url));
// Every child must resolve relative files from the running checkout, not a launcher cwd.
const checkoutRoot=path.resolve(here,'../..');
const base=process.env.ZGMINI_PC_HOME??path.join(os.homedir(),'.zgmini','pc-writer');
// Explicit CNN scope uses the existing collection and publication entries.
// No new scheduler, global Core lock, provider loop or Core checkpoint writes.
if(process.argv.includes('--cnn-minute')){
 if(process.argv.slice(2).length!==2||!process.argv.includes('--publish'))
  throw Error('CNN_MINUTE_CYCLE_SCOPE_STOP');
 const runChild=(name,args)=>{
  const child=spawnSync(process.execPath,[path.join(here,name),...args],
   {cwd:checkoutRoot,windowsHide:true,stdio:['ignore','pipe','pipe'],encoding:'utf8',timeout:5*60000});
  if(child.error||child.signal||!Number.isInteger(child.status))throw Error('CNN_MINUTE_CHILD_OUTCOME_UNKNOWN');
  let receipt;try{receipt=JSON.parse(child.stdout.trim().split(/\r?\n/).at(-1));}catch{throw Error('CNN_MINUTE_CHILD_RECEIPT_UNKNOWN');}
  if(child.status!==0&&receipt?.status!=='FAILED'&&receipt?.status!=='PARTIAL')
   throw Error('CNN_MINUTE_CHILD_OUTCOME_UNKNOWN');
  return receipt;
 };
 const report=await runCnnMinuteCycle({
  collect:()=>runChild('collect-local.mjs',['--cnn-minute']),
  publish:()=>runChild('run-local.mjs',['--cnn-minute','--publish']),
 });
 console.log(JSON.stringify(report));
 if(!['COMPLETE','COMPLETE_WITH_COLLECTION_GAPS','SKIPPED_ACTIVE_COLLECTION'].includes(report.status))process.exitCode=1;
}else{
const file=path.join(base,'local-cycle.lock');
const pinnedCycle=acceptPinnedCycleLock();
if(fs.existsSync(file)){
 let alive=cycleOwnerAlive(read(file));
 if(alive){console.log('LOCAL_CYCLE_RUNNING');process.exit(0);}
 fs.renameSync(file,file+'.interrupted-'+Date.now());
}
fs.writeFileSync(file,JSON.stringify({...pinnedCycleMetadata(),pid:process.pid,at:Date.now()}),{flag:'wx'});
const cycleStartedAt=Date.now(),coreCycleId=newCoreCycleId();
process.env.ZGMINI_CORE_CYCLE_ID=coreCycleId;
const coreOrigin=process.argv.includes('--publish')&&!process.argv.includes('--korea')?
 captureCoreOriginAtStart({startedAt:cycleStartedAt}):
 {status:'UNVERIFIED',code:'CORE_ORIGIN_OUTSIDE_APPROVED_LANE',ownerCreatedAtMs:null};
const checkoutSourceAtStart=(()=>{
 try{const p=spawnSync('git',['rev-parse','HEAD'],{cwd:path.resolve(here,'../..'),encoding:'utf8',windowsHide:true,timeout:4000});
 const s=typeof p?.stdout==='string'?p.stdout.trim():'';
 return p?.status===0&&/^[a-f0-9]{40}$/.test(s)?s:null;}catch{return null;}
})();
const fileHash=n=>{
 try{const p=path.join(here,n),st=fs.lstatSync(p);
 if(!st.isFile()||st.isSymbolicLink()||st.size<1||st.size>100000)return null;
 const b=fs.readFileSync(p);return b.length===st.size?createHash('sha256').update(b).digest('hex'):null;}catch{return null;}
};
const entrypointSha256=(()=>{
 try{return createHash('sha256').update(fs.readFileSync(fileURLToPath(import.meta.url))).digest('hex');}
 catch{return null;}
})();
const coreProofFileSha256=Object.fromEntries([
 'core-cycle-id.mjs','core-origin-runtime.mjs','core-origin-wmi.mjs'
].map(n=>[n,fileHash(n)]));
try{
 if(pinnedCycle)markPinnedCycleOrigin(coreOrigin);
 const lane=process.argv.includes('--korea')?'korea':'core';
 // Paid sector/theme inputs share one stored archive; no extra Task or publisher.
 let paidCurrentResult=null;
 let nasdaqOutcome={nonBlocking:true,status:lane!=='core'?'SKIPPED_KOREA_LANE':
  process.argv.includes('--publish')?'NASDAQ_ETF_OUTCOME_UNVERIFIED':'SKIPPED_READONLY_LANE'};
  let dowOutcome={nonBlocking:true,status:lane!=='core'?'SKIPPED_KOREA_LANE':
   process.argv.includes('--publish')?'DOW_ETF_OUTCOME_UNVERIFIED':'SKIPPED_READONLY_LANE'};
 let russellOutcome={nonBlocking:true,status:lane!=='core'?'SKIPPED_KOREA_LANE':
  process.argv.includes('--publish')?'RUSSELL_ETF_OUTCOME_UNVERIFIED':'SKIPPED_READONLY_LANE'};
 if(lane==='core'){
  try{const {collectPaidCurrent}=await import('./marketparquet-paid-store.mjs');
   paidCurrentResult=await collectPaidCurrent(base);
   console.log('MARKETPARQUET_PAID '+JSON.stringify(paidCurrentResult));
  }catch(e){console.warn('MARKETPARQUET_PAID '+JSON.stringify({status:'FAILED_PREVIOUS_INPUTS_PRESERVED',code:/^MP_PAID_[A-Z0-9_]+$/.test(e.code??'')?e.code:'MP_PAID_COLLECTION_FAILED'}));}
 }
 // Independent registered-theme lane; a source wait never blocks Core or sector updates.
 if(lane==='core'){
  try{const {runPaidThemeCycle}=await import('./theme-paid-cycle.mjs');
   console.log('THEME_PAID '+JSON.stringify(await runPaidThemeCycle(base,{publish:process.argv.includes('--publish')})));
  }catch(e){const report={status:'FAILED_PREVIOUS_DATA_PRESERVED',code:/^PAID_[A-Z0-9_]+$/.test(e.code??'')?e.code:'PAID_THEME_RUNTIME_FAILED',d1Outcome:'CHECK_STORED_RESULT_BEFORE_RETRY'};console.warn('THEME_PAID '+JSON.stringify(report));try{save(path.join(base,'marketparquet-paid','theme-last-run.json'),report);}catch{}}
 }
 // Paid breadth uses the existing Core and approved B1-R5 formula only.
 if(lane==='core'){
  try{const {runPaidBreadthCycle}=await import('./breadth-paid-cycle.mjs');
   console.log('BREADTH_PAID '+JSON.stringify(await runPaidBreadthCycle(base,{publish:process.argv.includes('--publish')})));
  }catch(e){const report={status:'FAILED_PREVIOUS_DATA_PRESERVED',code:/^BREADTH_PAID_[A-Z0-9_]+$/.test(e.code??'')?e.code:'BREADTH_PAID_RUNTIME_FAILED',d1Outcome:'CHECK_STORED_RESULT_BEFORE_RETRY'};console.warn('BREADTH_PAID '+JSON.stringify(report));try{save(path.join(base,'marketparquet-paid','breadth-last-run.json'),report);}catch{}}
 }
 // Reuse the existing Core publish lane and shared paid daily collector.
 // Current stock/ETF refresh has priority; stock-only historical backfill uses
 // at most the remaining portion of the same 40-file Core-cycle budget.
 if(lane==='core'&&process.argv.includes('--publish')){
  try{
   const {checkApprovedPcRuntime}=await import('./us-breadth-paid-r2-cycle.mjs');
   const approved=checkApprovedPcRuntime(base);
   if(!approved.ok){
    console.log('US_BREADTH_PAID_R2_BACKFILL '+JSON.stringify({status:approved.status,downloaded:0}));
   }else if(!paidCurrentResult||!['STORED_READBACK_VERIFIED','RUNNING','PARTIAL'].includes(paidCurrentResult.status)
       ||!Number.isSafeInteger(paidCurrentResult.downloaded)
       ||paidCurrentResult.downloaded<0||paidCurrentResult.downloaded>40){
    console.log('US_BREADTH_PAID_R2_BACKFILL '+JSON.stringify({status:'PAID_R2_CURRENT_COLLECTION_UNVERIFIED',downloaded:0}));
   }else{
    const budget=40-paidCurrentResult.downloaded;
    const {planStoredPaidUsR2Backfill}=await import('./us-breadth-paid-r2-stored.mjs');
    const plan=await planStoredPaidUsR2Backfill(base);
    if(plan.prepared!==true){
     console.log('US_BREADTH_PAID_R2_BACKFILL '+JSON.stringify({status:plan.status,downloaded:0}));
    }else if(plan.missingCount===0||budget===0){
     console.log('US_BREADTH_PAID_R2_BACKFILL '+JSON.stringify({
      status:plan.missingCount===0?plan.status:'PAID_R2_BACKFILL_BUDGET_EXHAUSTED',
      missingCount:plan.missingCount,downloaded:0,
     }));
    }else{
     const {collectPaidDaily}=await import('./marketparquet-paid-store.mjs');
     const collection=await collectPaidDaily(base,{
      start:plan.firstDate,end:plan.lastDate,maxFiles:budget,
      assetTypes:['stock_daily'],
     });
     console.log('US_BREADTH_PAID_R2_BACKFILL '+JSON.stringify({
      status:collection.status,firstDate:plan.firstDate,lastDate:plan.lastDate,
      missingBefore:plan.missingCount,downloaded:collection.downloaded,
      remaining:collection.remaining,providerCalls:collection.apiRequests,
      d1Writes:collection.d1Writes,
     }));
    }
   }
  }catch(e){
   console.warn('US_BREADTH_PAID_R2_BACKFILL '+JSON.stringify({
    status:'FAILED_PREVIOUS_INPUTS_PRESERVED',
    code:/^(?:US_PAID_R2_|PAID_R2_|MP_PAID_)[A-Z0-9_]+$/.test(String(e?.code??''))
     ?e.code:'PAID_R2_BACKFILL_FAILED',
   }));
  }
 }
 // Paid US full-market R2 reuses the same Core lock and previously
 // authenticated stock_daily storage. No new Task, provider GET or legacy R1.
 // Never run on the Korea lane or on a read-only Core invocation.
 if(lane==='core'&&process.argv.includes('--publish')){
  try{
   const {runPaidUsR2StoredCycle}=await import('./us-breadth-paid-r2-cycle.mjs');
   console.log('US_BREADTH_PAID_R2 '+JSON.stringify(
    await runPaidUsR2StoredCycle(base,{publish:true,onNasdaqOutcome:outcome=>{nasdaqOutcome=outcome;},onDowOutcome:outcome=>{dowOutcome=outcome;},onRussellOutcome:outcome=>{russellOutcome=outcome;}})));
  }catch(e){
   const code=/^(?:US_PAID_R2_|PAID_R2_)[A-Z0-9_]+$/.test(String(e?.code??''))
    ?e.code:'US_PAID_R2_RUNTIME_FAILED';
   console.warn('US_BREADTH_PAID_R2 '+JSON.stringify({
    status:'FAILED_PREVIOUS_DATA_PRESERVED',code,
    d1Outcome:'CHECK_STORED_RESULT_BEFORE_RETRY',
   }));
  }
 }
 const collectionStartedAt=Date.now();
 const collection=spawnSync(process.execPath,[path.join(here,'collect-local.mjs'),...(lane==='korea'?['--korea']:[])],{cwd:checkoutRoot,windowsHide:true,stdio:['ignore','pipe','pipe'],timeout:30*60000});
 try{updateDataAlert(base,{key:'collection',failed:collection.status!==0});}catch{console.warn('LOCAL_DATA_ALERT_RECORD_FAILED');}
 // A provider failure retains stored good data; publication still reads local storage.
 const collectionReport=currentCollectionReceipt(collection,{cycleId:coreCycleId,lane,startedAt:collectionStartedAt,finishedAt:Date.now()});
 const quotaGuarded=process.env.ZGMINI_QUOTA_MODE==='enforce'&&(collectionReport?.quota?.guarded??0)>0;
 const publishRequested=process.argv.includes('--publish');
 const publicationPolicy=collectionPublicationPolicy({requested:publishRequested,collectionExit:collection.status,collectionStatus:collectionReport?.status,quotaGuarded});
 const publishAllowed=publicationPolicy.publishAllowed;
 const publishSkipped=null;
 // Optional 19-input research collection uses the existing Core lock and
 // occurs before the early Writer publication pass. Off by default.
 // An unrelated collect-local exit must not prevent separately approved
 // inflation collection; its own release, quota, credential and checkpoint
 // gates remain enforced inside runInflation19RecurringFromCore.
 let inflationRecurring={status:lane==='core'?'DISABLED':'SKIPPED_KOREA_LANE',providerRequests:0};
 if(lane==='core'){
  try{
   const {runInflation19RecurringFromCore}=await import('./inflation-causal-recurring-r1.mjs');
   inflationRecurring=await runInflation19RecurringFromCore(base);
  }catch{
   inflationRecurring={status:'FAILED_PREVIOUS_INPUTS_PRESERVED',providerRequests:null};
  }
 }
 // Candidate research inputs share the existing Core lock and run before
 // the early Writer pass; their own approved provider gate is default-off.
 // CPI candidates are independent of other provider collection exits;
 // retain the existing Core lock, approved provider flags and quota gates.
 let inflationCandidates={status:lane==='core'?'DISABLED':'SKIPPED_KOREA_LANE',providerRequests:0};
 if(lane==='core'){
  try{
   const {runInflationCandidatesFromCore}=await import('./inflation-causal-candidate-core-bridge.mjs');
   inflationCandidates=await runInflationCandidatesFromCore(base);
  }catch{
   inflationCandidates={status:'FAILED_PREVIOUS_INPUTS_PRESERVED',providerRequests:null};
  }
 }
 // R10 Alpaca-only job is retired; unrelated registered providers are not disabled.
 let supplyR10=null,alpacaIncremental={status:'EXCLUDED_BY_USER',runRequests:0},sp500Shadow=null,sectorFearGreedR3=null,sectorFearGreedR3Report=null;
 const {publication,progressive}=await progressivePublication({
  enabled:lane==='core'&&publishAllowed,
  publish:async({early})=>{
   const publication=spawnSync(process.execPath,[path.join(here,'run-local.mjs'),...(publishAllowed?['--publish',...((early||publicationPolicy.collectionDegraded)?['--collection-degraded']:[])]:[])],{cwd:checkoutRoot,windowsHide:true,stdio:['ignore','pipe','pipe'],timeout:30*60000});
   const writerOutcome=projectWriterChildOutcome(publication,{
    expectedSource:checkoutSourceAtStart,expectedCoreCycleId:coreCycleId,
   });
   return {...publication,writerOutcome};
  },
  checkpoint:()=>auxiliaryInputCheckpoint(base),
  collectAuxiliary:async()=>{
  supplyR10=lane==='core'?await collectSupplyR10(base):{status:'SKIPPED_KOREA_LANE'};
 if(lane==='core'){
  // Refresh R10's saved benchmark input on its own bounded cadence.
  // A source failure cannot interrupt the existing Core publication lane.
  try{
   const result=await refreshSp500ShadowIfDue(base);
   sp500Shadow={status:result.status,providerRequests:result.providerRequests===null?null:result.providerRequests??0,observationDate:result.observationDate??null};
  }catch{
   sp500Shadow={status:'FAILED_PREVIOUS_INPUTS_PRESERVED',providerRequests:null};
  }
 }

 if(lane==='core'){
  // Retire the independent Alpaca provisional fetch. The approved paid feed
  // supplies observed dates; a missing intraday paid bar stays unavailable.
  // Retain existing provisional rows and the separate confirmed publication.
  sectorFearGreedR3=spawnSync(process.execPath,[path.join(here,'sector-fear-greed-r3-local-cycle.mjs'),'--write-local'],{cwd:checkoutRoot,windowsHide:true,stdio:['ignore','pipe','pipe'],timeout:5*60000});
  const sectorFearGreedR3File=path.join(base,'local-sector-fear-greed-r3-last-run.json');
  sectorFearGreedR3Report=fs.existsSync(sectorFearGreedR3File)?read(sectorFearGreedR3File):null;
  // Independent rotation candidate: never publish from this calculation lane.
  if(publishAllowed){
   try{
    const {runLocalRotationActivity}=await import('./sector-rotation-r2-activity-local-cycle.mjs');
    const rotation=await runLocalRotationActivity(base);
    console.log('SECTOR_ROTATION_ACTIVITY '+JSON.stringify(rotation));
   }catch(error){
    console.warn('SECTOR_ROTATION_ACTIVITY '+JSON.stringify({status:'FAILED_PREVIOUS_INPUTS_PRESERVED',code:/^[A-Z_]+$/.test(String(error?.message))?error.message:'ROTATION_LOCAL_FAILED'}));
   }
  }
 }

  },
 });
 let researchEarningsRiskProvisionalR23={status:'SKIPPED_KOREA_LANE'};
 let prospective=null,prospectiveReport=null,fundFlowProspective=null,fundFlowProspectiveReport=null,breadthProspective=null,breadthProspectiveReport=null,earningsR5OfficialRefresh=null,earningsR5OfficialRefreshReport=null,earningsR5Prospective=null,earningsR5ProspectiveReport=null,earningsR5ProspectiveReportStale=false;
 if(lane==='core'){
  prospective=spawnSync(process.execPath,[path.join(here,'dollar-prospective-forward-r1.mjs')],{cwd:checkoutRoot,windowsHide:true,stdio:['ignore','pipe','pipe'],timeout:5*60000});
  const prospectiveFile=path.join(base,'local-dollar-prospective-last-run.json');
  prospectiveReport=fs.existsSync(prospectiveFile)?read(prospectiveFile):null;
  fundFlowProspective=spawnSync(process.execPath,[path.join(here,'fund-flow-index-prospective-r1.mjs')],{cwd:checkoutRoot,windowsHide:true,stdio:['ignore','pipe','pipe'],timeout:5*60000});
  const fundFlowProspectiveFile=path.join(base,'local-fund-flow-index-prospective-last-run.json');
  fundFlowProspectiveReport=fs.existsSync(fundFlowProspectiveFile)?read(fundFlowProspectiveFile):null;
  breadthProspective=spawnSync(process.execPath,[path.join(here,'breadth-r7-prospective-r1.mjs')],{cwd:checkoutRoot,windowsHide:true,stdio:['ignore','pipe','pipe'],timeout:10*60000});
  const breadthProspectiveFile=path.join(base,'local-breadth-r7-prospective-last-run.json');
  breadthProspectiveReport=fs.existsSync(breadthProspectiveFile)?read(breadthProspectiveFile):null;
  earningsR5OfficialRefresh=spawnSync(process.execPath,[path.join(here,'earnings-r5-official-refresh-cycle-r1.mjs')],{cwd:checkoutRoot,windowsHide:true,stdio:['ignore','pipe','pipe'],timeout:30*60000});
  const earningsR5OfficialRefreshFile=path.join(base,'local-earnings-r5-official-refresh-cycle-last-run.json');
  earningsR5OfficialRefreshReport=fs.existsSync(earningsR5OfficialRefreshFile)?read(earningsR5OfficialRefreshFile):null;
  // Research-only sidecar: independently observes changed local SEC inputs.
  // Detached dispatch cannot block the existing Core score/publication lane.
  researchEarningsRiskProvisionalR23=dispatchEarningsRiskProvisionalR23({base,here});
  const earningsR5ProspectiveStartedAt=Date.now();
  earningsR5Prospective=spawnSync(process.execPath,[path.join(here,'earnings-r5-forward-prospective-cycle-r1.mjs')],{cwd:checkoutRoot,windowsHide:true,stdio:['ignore','pipe','pipe'],timeout:5*60000});
  const earningsR5ProspectiveFile=path.join(base,'local-earnings-r5-forward-prospective-last-run.json');
  if(fs.existsSync(earningsR5ProspectiveFile)){
   const candidate=read(earningsR5ProspectiveFile);
   const candidateAt=Date.parse(candidate?.at??'');
   const fresh=Number.isFinite(candidateAt)&&candidateAt>=earningsR5ProspectiveStartedAt-1000;
   earningsR5ProspectiveReport=fresh?candidate:null;
   earningsR5ProspectiveReportStale=!fresh;
  }
 }
 let breadthV9ShadowRun=null,breadthV9ShadowReport=null,breadthV9ShadowFresh=false;
 const breadthV9OptIn=false; // MarketParquet-derived automatic lane removed 2026-11-16.
 // Removed MarketParquet-derived automatic shadow dispatch.
 const researchProspective=lane==='core'?{
  nonBlocking:true,
  exit:prospective?.status??null,
  status:prospectiveReport?.status??(prospective?.status===0?'REPORT_MISSING':'EXECUTION_FAILED'),
  recorded:prospectiveReport?.recorded??null,
  signalDate:prospectiveReport?.signalDate??null,
  totalSignals:prospectiveReport?.totalSignals??null,
  eligible1m:prospectiveReport?.eligible1m??null,
  eligible3m:prospectiveReport?.eligible3m??null,
  error:prospectiveReport?.error??(prospective?.error?.code??null),
 }:{nonBlocking:true,status:'SKIPPED_KOREA_LANE'};
 const researchFundFlowProspective=lane==='core'?{
  nonBlocking:true,
  exit:fundFlowProspective?.status??null,
  status:fundFlowProspectiveReport?.status??(fundFlowProspective?.status===0?'REPORT_MISSING':'EXECUTION_FAILED'),
  initialized:fundFlowProspectiveReport?.initialized??null,
  recorded:fundFlowProspectiveReport?.recorded??null,
  observedReleaseDate:fundFlowProspectiveReport?.observedReleaseDate??null,
  totalSignals:fundFlowProspectiveReport?.totalSignals??null,
  eligible1m:fundFlowProspectiveReport?.eligible1m??null,
  eligible3m:fundFlowProspectiveReport?.eligible3m??null,
  error:fundFlowProspectiveReport?.error??(fundFlowProspective?.error?.code??null),
 }:{nonBlocking:true,status:'SKIPPED_KOREA_LANE'};
 const researchBreadthProspective=lane==='core'?{
  nonBlocking:true,
  exit:breadthProspective?.status??null,
  status:breadthProspectiveReport?.status??(breadthProspective?.status===0?'REPORT_MISSING':'EXECUTION_FAILED'),
  pitRefreshed:breadthProspectiveReport?.pitRefreshed??null,
  initialized:breadthProspectiveReport?.initialized??null,
  recorded:breadthProspectiveReport?.recorded??null,
  signalDate:breadthProspectiveReport?.signalDate??null,
  totalSignals:breadthProspectiveReport?.totalSignals??null,
  eligible1m:breadthProspectiveReport?.eligible1m??null,
  eligible3m:breadthProspectiveReport?.eligible3m??null,
  error:breadthProspectiveReport?.error??breadthProspectiveReport?.reason??(breadthProspective?.error?.code??null),
 }:{nonBlocking:true,status:'SKIPPED_KOREA_LANE'};
 const researchEarningsR5OfficialRefresh=lane==='core'?{
  nonBlocking:true,
  exit:earningsR5OfficialRefresh?.status??null,
  status:earningsR5OfficialRefreshReport?.status??(earningsR5OfficialRefresh?.status===0?'REPORT_MISSING':'EXECUTION_FAILED'),
  kstDate:earningsR5OfficialRefreshReport?.kstDate??null,
  kstHour:earningsR5OfficialRefreshReport?.kstHour??null,
  lastAttemptKstDate:earningsR5OfficialRefreshReport?.lastAttemptKstDate??null,
  updatedSources:earningsR5OfficialRefreshReport?.updatedSources??[],
  officialNetworkCalls:earningsR5OfficialRefreshReport?.officialNetworkCalls??null,
  error:earningsR5OfficialRefreshReport?.code??(earningsR5OfficialRefresh?.error?.code??null),
 }:{nonBlocking:true,status:'SKIPPED_KOREA_LANE'};
 const researchEarningsR5Prospective=lane==='core'?{
  nonBlocking:true,
  exit:earningsR5Prospective?.status??null,
  status:earningsR5ProspectiveReport?.status??(earningsR5Prospective?.status===0?'REPORT_MISSING':'EXECUTION_FAILED'),
  snapshotStatus:earningsR5ProspectiveReport?.snapshotStatus??null,
  snapshotDate:earningsR5ProspectiveReport?.snapshotDate??null,
  snapshotCount:earningsR5ProspectiveReport?.snapshotCount??null,
  decision:earningsR5ProspectiveReport?.decision??null,
  staleReportIgnored:earningsR5ProspectiveReportStale,
  error:earningsR5ProspectiveReport?.code??(earningsR5Prospective?.error?.code??null),
 }:{nonBlocking:true,status:'SKIPPED_KOREA_LANE'};
 const researchBreadthR10V9Shadow=lane!=='core'?{nonBlocking:true,status:'SKIPPED_KOREA_LANE'}:
  !breadthV9OptIn?{nonBlocking:true,status:'DISABLED'}:{
  nonBlocking:true,
  enabled:true,
  status:breadthV9ShadowFresh?breadthV9ShadowReport?.status??'REPORT_MISSING':breadthV9ShadowRun?.status===0?'REPORT_MISSING':'EXECUTION_FAILED',
  observationDate:breadthV9ShadowReport?.display?.observationDate??null,
  asOf:breadthV9ShadowReport?.asOf??null,
  latestStored:breadthV9ShadowReport?.latestStored??null,
  error:breadthV9ShadowRun?.error?.code??null,
 };
 const sectorFearGreed=lane==='core'?{
  nonBlocking:true,
  exit:sectorFearGreedR3?.status??null,
  status:sectorFearGreedR3Report?.status??(sectorFearGreedR3?.status===0?'REPORT_MISSING':'EXECUTION_FAILED'),
  observationDate:sectorFearGreedR3Report?.observationDate??null,
  historyPoints:sectorFearGreedR3Report?.historyPoints??null,
  sectors:sectorFearGreedR3Report?.sectors??null,
  error:sectorFearGreedR3Report?.error??(sectorFearGreedR3?.error?.code??null),
 }:{nonBlocking:true,status:'SKIPPED_KOREA_LANE'};
 const report={at:new Date().toISOString(),lane,collectionExit:collection.status,collectionStatus:collectionReport?.status??null,inflationRecurring,inflationCandidates,supplyR10,alpacaIncremental,sp500Shadow,sectorFearGreed,researchBreadthR10V9Shadow,publicationExit:publication.status,publishRequested,publishSkipped,publicationPolicy,progressive,researchProspective,researchFundFlowProspective,researchBreadthProspective,researchEarningsR5OfficialRefresh,researchEarningsRiskProvisionalR23,researchEarningsR5Prospective,status:publication.status===0?(publicationPolicy.collectionDegraded?'COMPLETE_WITH_COLLECTION_GAPS':'COMPLETE'):'PUBLICATION_NOT_VERIFIED'};
 report.nasdaq=nasdaqOutcome;
 report.dow=dowOutcome;
 report.russell=russellOutcome;
 report.coreCycleId=coreCycleId;
 report.coreCycleStartedAt=new Date(cycleStartedAt).toISOString();
 report.coreCheckoutSourceSha=checkoutSourceAtStart;
 report.coreEntrypointSha256=entrypointSha256;
 report.coreProofFileSha256=coreProofFileSha256;
 report.coreProcessPid=process.pid;report.coreParentPid=process.ppid;
 report.coreOriginEvidence=coreOrigin.status==='PASS'?'TASK_ENGINE_WMI_CAPTURED_AT_START':'START_ONLY_UNVERIFIED';
 report.coreOriginCode=coreOrigin.code;report.coreNodeCreatedAtMs=coreOrigin.ownerCreatedAtMs;
 if(lane==='core'&&pinnedCycle)try{
  const pin=pinnedCycleMetadata();
  report.coreReleaseExecution={schema:'ZGMINI_CORE_RELEASE_EXECUTION_V1',...pin};
  report.coreResultLineage=coreCompletionLineage(collection.stdout,publication.stdout,coreCycleId,checkoutSourceAtStart);
  save(path.join(base,'local-core-completed-last-run.json'),report);
 }catch{console.warn('CORE_COMPLETION_RECEIPT_UNAVAILABLE');}
 save(path.join(base,'local-cycle-last-run.json'),report);console.log(JSON.stringify(report));
 if(publishRequested)try{updateDataAlert(base,{key:'publication',failed:publication.status!==0});}catch{console.warn('LOCAL_DATA_ALERT_RECORD_FAILED');}
 if(publication.status!==0)process.exitCode=1;
}finally{fs.unlinkSync(file);}

}
