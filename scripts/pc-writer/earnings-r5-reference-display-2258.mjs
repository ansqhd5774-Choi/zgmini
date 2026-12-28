// Writer-side, read-only E1-R5 reference display adapter. Never calculates or publishes.
import fs from 'node:fs';
import path from 'node:path';
import {readVerifiedEarningsReferenceCache} from './earnings-r5-reference-cache-store.mjs';
import {EARNINGS_REFERENCE_CACHE_VERSION} from './earnings-r5-reference-cache.mjs';
import {inspectReferenceConsumerInput2258} from './earnings-r5-reference-refresh-2258.mjs';
import {mergeEarningsReferenceDisplay,verifyEarningsReferenceHistory,EARNINGS_REFERENCE_MODE} from '../../lib/market-score/earnings-e1-r5-reference-history.mjs';
import {verifiedEconomicEarningsScore,verifiedEconomicEarningsReferenceChart} from '../../lib/economic-earnings-stored-display-r4.mjs';
import {sameVerifiedLineage} from './market-snapshot-comparisons.mjs';
const referenceCacheDirectory2258=base=>path.join(base,'earnings-reference-2258');
const validDate=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x+'T00:00:00Z'))&&new Date(x+'T00:00:00Z').toISOString().slice(0,10)===x;
const validScore=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0&&x<=100;
const storedAtMatches=(value,date)=>Number.isSafeInteger(value)&&value>=946684800000&&new Date(value).toISOString().slice(0,10)===date;
const dayBefore=(date,days)=>new Date(Date.parse(date+'T00:00:00Z')-days*86400000).toISOString().slice(0,10);
const unavailable=status=>({status,mode:EARNINGS_REFERENCE_MODE,cacheHit:false,points:0,productionWrites:0,publication:false});
export function readCarryoverEarningsReferenceCache({directory,currentDate,maxAgeDays=14}={}){
 const deny=()=>({status:'REFERENCE_CARRYOVER_UNAVAILABLE',reference:null});
 if(typeof directory!=='string'||!directory||!validDate(currentDate)||!Number.isSafeInteger(maxAgeDays)||maxAgeDays<1)return deny();
 try{
  const root=fs.realpathSync.native(directory);
  const file=path.join(root,'earnings-reference-cache-r1.json');
  const stat=fs.lstatSync(file);
  if(!stat.isFile()||stat.isSymbolicLink()||!Number.isSafeInteger(stat.size)||stat.size<2||stat.size>32*1024*1024)return deny();
  const real=fs.realpathSync.native(file),relative=path.relative(root,real);
  if(!relative||relative==='..'||relative.startsWith('..'+path.sep)||path.isAbsolute(relative))return deny();
  const cache=JSON.parse(fs.readFileSync(real,'utf8'));
  if(cache?.version!==EARNINGS_REFERENCE_CACHE_VERSION||typeof cache.sourceFingerprint!=='string')return deny();
  const verified=verifyEarningsReferenceHistory(cache.reference,{asOf:cache.reference?.asOf,sourceFingerprint:cache.sourceFingerprint});
  if(!verified||!validDate(verified.asOf)||verified.asOf>=currentDate||verified.asOf<dayBefore(currentDate,maxAgeDays))return deny();
  return {status:'READY_CARRYOVER',reference:verified};
 }catch{return deny();}
}
function collectVerifiedActualRows({current,currentDate,storedHistory}){
 const earliest=dayBefore(currentDate,366),actualByDate=new Map(),conflicts=new Set();
 for(const snapshot of storedHistory){
  const date=snapshot?.date;
  if(!validDate(date)||date<earliest||date>=currentDate||snapshot?.body?.status!=='SUCCESS'||
   snapshot.body.asOfDate!==date||!storedAtMatches(snapshot.storedAt,date))continue;
  const prior=snapshot.body.domains?.find(x=>x?.id==='earnings');
  if(!sameVerifiedLineage(current,prior)||verifiedEconomicEarningsScore(prior,date)===null)continue;
  const value=prior.score;
  if(actualByDate.has(date)&&actualByDate.get(date)!==value){conflicts.add(date);actualByDate.delete(date);}
  else if(!conflicts.has(date))actualByDate.set(date,value);
 }
 const actual=[...actualByDate].map(([date,score])=>({date,score}));
 actual.push({date:currentDate,score:current.score});
 return {actual,conflicts};
}
export async function readEarningsReferenceDisplay2258({
 base,body,storedHistory=[],inspect=inspectReferenceConsumerInput2258,
 readCache=readVerifiedEarningsReferenceCache,
 readCarryover=readCache===readVerifiedEarningsReferenceCache?readCarryoverEarningsReferenceCache:null,
}={}){
 const current=body?.domains?.find(x=>x?.id==='earnings');
 const currentDate=current?.indicators?.[0]?.asOfDate;
 if(!current||current.methodologyVersion!=='E1-R5'||!validDate(currentDate)||!Array.isArray(storedHistory))return unavailable('EARNINGS_CURRENT_NOT_VERIFIED');
 if(verifiedEconomicEarningsScore(current,currentDate)!==current.score)return unavailable('EARNINGS_CURRENT_SCORE_MISMATCH');
 let initial;
 try{initial=await inspect({base});}catch{return unavailable('REFERENCE_INPUT_UNVERIFIED');}
 if(initial?.input?.asOf!==currentDate||typeof initial?.candidateSha256!=='string')return unavailable('REFERENCE_CURRENT_DATE_MISMATCH');
 let lookup;
 try{
  lookup=await readCache({
   directory:referenceCacheDirectory2258(base),input:initial.input,
   recheck:async()=>{
    const fresh=await inspect({base});
    return fresh?.candidateSha256===initial.candidateSha256?(fresh.input??{}):{};
   },
  });
 }catch{return unavailable('REFERENCE_CACHE_READ_UNVERIFIED');}
 if(lookup?.status==='READY'&&lookup.reference){
  const {actual,conflicts}=collectVerifiedActualRows({current,currentDate,storedHistory});
  const points=mergeEarningsReferenceDisplay({
   reference:lookup.reference,actual,asOf:currentDate,sourceFingerprint:initial.input.sourceFingerprint,
  });
  if(!points)return unavailable('REFERENCE_DISPLAY_MERGE_REJECTED');
  const display={
   mode:EARNINGS_REFERENCE_MODE,universeMode:'CURRENT_UNIVERSE',methodologyVersion:'E1-R5',
   asOf:currentDate,sourceFingerprint:initial.input.sourceFingerprint,
   actualHistoryMode:'VERIFIED_STORED_E1_R5_SNAPSHOTS',
   points,
  };
  current.earningsReferenceHistory=display;
  return {
   status:'READY',mode:EARNINGS_REFERENCE_MODE,cacheHit:true,
   points:points.length,actualPoints:actual.length,
   referencePoints:points.filter(p=>p.kind===EARNINGS_REFERENCE_MODE).length,
   conflictedActualDates:conflicts.size,productionWrites:0,publication:false,
  };
 }
 if(['REFERENCE_CACHE_INVALID','REFERENCE_CACHE_BUSY'].includes(lookup?.status)&&typeof readCarryover==='function'){
  let carryover;
  try{carryover=await readCarryover({directory:referenceCacheDirectory2258(base),currentDate});}
  catch{carryover=null;}
  if(carryover?.status==='READY_CARRYOVER'&&carryover.reference){
   const {actual,conflicts}=collectVerifiedActualRows({current,currentDate,storedHistory});
   const windowStart=dayBefore(currentDate,365),byDate=new Map();
   for(const p of carryover.reference.points){
    if(p.date>=windowStart&&p.date<currentDate)byDate.set(p.date,{date:p.date,score:p.score,kind:EARNINGS_REFERENCE_MODE});
   }
   for(const a of actual)byDate.set(a.date,{date:a.date,score:a.score,kind:'VERIFIED_ACTUAL'});
   // Calendar coverage is explicit even when no actual observation was stored
   // between the verified cache and current assessment. Never invent scores.
   for(let date=windowStart;date<currentDate;date=dayBefore(date,-1)){
    if(!byDate.has(date))byDate.set(date,{date,score:null,kind:EARNINGS_REFERENCE_MODE});
   }
   const points=[...byDate.values()].sort((a,b)=>a.date.localeCompare(b.date));
   const display={
    mode:EARNINGS_REFERENCE_MODE,universeMode:'CURRENT_UNIVERSE',methodologyVersion:'E1-R5',
    asOf:currentDate,sourceFingerprint:carryover.reference.sourceFingerprint,
    actualHistoryMode:'VERIFIED_STORED_E1_R5_SNAPSHOTS',
    points,
   };
   const verifiedChart=verifiedEconomicEarningsReferenceChart({...current,earningsReferenceHistory:display},currentDate,current.score);
   if(verifiedChart.length>=365){
    current.earningsReferenceHistory=display;
    return {
     status:'READY_CARRYOVER',mode:EARNINGS_REFERENCE_MODE,cacheHit:true,
     carryoverFromAsOf:carryover.reference.asOf,
     points:points.length,actualPoints:actual.length,
     referencePoints:points.filter(p=>p.kind===EARNINGS_REFERENCE_MODE).length,
     conflictedActualDates:conflicts.size,productionWrites:0,publication:false,
    };
   }
  }
 }
 return unavailable(lookup?.status??'REFERENCE_CACHE_READ_UNVERIFIED');
}


// Read-only audit of the existing Writer output and the already-persisted
// reference cache. It never refreshes, calculates, publishes, or writes data.
const EVIDENCE_FILES=Object.freeze({
 writer:'local-writer-last-run.json',
 market:'local-market-result.json',
});
function readEvidenceJson(base,name,{fileSystem=fs,maxBytes=32*1024*1024}={}){
 const root=fileSystem.realpathSync.native(base);
 const file=path.join(root,name);
 const stat=fileSystem.lstatSync(file);
 if(!stat.isFile()||stat.isSymbolicLink()||!Number.isSafeInteger(stat.size)||stat.size<2||stat.size>maxBytes)
  throw Error('EARNINGS_EVIDENCE_FILE_UNSAFE');
 const real=fileSystem.realpathSync.native(file),relative=path.relative(root,real);
 if(!relative||relative==='..'||relative.startsWith('..'+path.sep)||path.isAbsolute(relative))
  throw Error('EARNINGS_EVIDENCE_PATH_UNSAFE');
 const bytes=fileSystem.readFileSync(real);
 if(bytes.length!==stat.size)throw Error('EARNINGS_EVIDENCE_FILE_CHANGED');
 const value=JSON.parse(bytes.toString('utf8'));
 if(!value||typeof value!=='object'||Array.isArray(value))throw Error('EARNINGS_EVIDENCE_JSON_INVALID');
 return value;
}
const countReferenceKind=(points,kind)=>points.filter(point=>point?.kind===kind).length;
export async function inspectEarningsReferenceRuntimeEvidence2258({
 base,inspect=inspectReferenceConsumerInput2258,readCache=readVerifiedEarningsReferenceCache,
 fileSystem=fs,
}={}){
 const unknown=code=>({status:'STATE_UNKNOWN',code,productionWrites:0,providerCalls:0,d1Writes:0,publicApiVerified:false});
 if(typeof base!=='string'||!base)return unknown('EARNINGS_EVIDENCE_BASE_INVALID');
 let writer,body;
 try{
  writer=readEvidenceJson(base,EVIDENCE_FILES.writer,{fileSystem});
  body=readEvidenceJson(base,EVIDENCE_FILES.market,{fileSystem});
 }catch{return unknown('EARNINGS_LOCAL_RESULT_OR_WRITER_REPORT_UNAVAILABLE');}
 const matches=Array.isArray(body.domains)?body.domains.filter(row=>row?.id==='earnings'):[];
 const domain=matches.length===1?matches[0]:null;
 const currentDate=domain?.indicators?.[0]?.asOfDate;
 const currentScoreVerified=Boolean(body.status==='SUCCESS'&&domain?.methodologyVersion==='E1-R5'&&
  validDate(body.asOfDate)&&validDate(currentDate)&&
  verifiedEconomicEarningsScore(domain,body.asOfDate)===domain.score);
 if(!currentScoreVerified)return unknown('EARNINGS_LOCAL_CURRENT_SCORE_UNVERIFIED');
 let identity;
 try{identity=await inspect({base});}catch{return unknown('EARNINGS_REFERENCE_INPUT_UNVERIFIED');}
 if(identity?.input?.asOf!==currentDate||typeof identity?.candidateSha256!=='string')
  return unknown('EARNINGS_REFERENCE_CURRENT_CANDIDATE_MISMATCH');
 let lookup;
 try{
  lookup=await readCache({
   directory:referenceCacheDirectory2258(base),input:identity.input,
   recheck:async()=>{
    const fresh=await inspect({base});
    return fresh?.candidateSha256===identity.candidateSha256?(fresh.input??{}):{};
   },
  });
 }catch{return {
  status:'PARTIAL',code:'EARNINGS_REFERENCE_CACHE_READ_UNVERIFIED',
  writerAt:typeof writer.at==='string'?writer.at:null,currentDate,
  currentScoreVerified:true,candidateIdentityVerified:true,cacheHit:false,
  cacheReferencePoints:0,actualPoints:0,displayPoints:0,
  productionWrites:0,providerCalls:0,d1Writes:0,publicApiVerified:false,
 };}
 if(lookup?.status!=='READY'||!lookup.reference)
  return {
   status:'PARTIAL',code:lookup?.status??'EARNINGS_REFERENCE_CACHE_UNVERIFIED',
   writerAt:typeof writer.at==='string'?writer.at:null,currentDate,
   currentScoreVerified:true,cacheHit:false,referencePoints:0,actualPoints:0,displayPoints:0,
   productionWrites:0,providerCalls:0,d1Writes:0,publicApiVerified:false,
  };
 const history=domain.earningsReferenceHistory,points=Array.isArray(history?.points)?history.points:[];
 const chart=verifiedEconomicEarningsReferenceChart(domain,body.asOfDate,domain.score);
 const actualPoints=countReferenceKind(points,'VERIFIED_ACTUAL');
 const referencePoints=countReferenceKind(points,EARNINGS_REFERENCE_MODE);
 const last=points.at(-1),writerEvidence=writer.earningsReference;
 const cacheDates=lookup.reference.points.map(point=>point.date);
 const displayReferenceDates=points.filter(point=>point.kind===EARNINGS_REFERENCE_MODE).map(point=>point.date);
 const referenceDatesMatch=JSON.stringify(displayReferenceDates)===JSON.stringify(
  cacheDates.filter(date=>!points.some(point=>point.date===date&&point.kind==='VERIFIED_ACTUAL'))
 );
 const gates={
  writerCompleted:['VERIFIED','VERIFIED_WITH_GAPS'].includes(writer.status)&&writer.mode==='PUBLISH',
  writerReferenceReady:writerEvidence?.status==='READY'&&writerEvidence.mode===EARNINGS_REFERENCE_MODE,
  writerCacheHit:writerEvidence?.cacheHit===true,
  writerCountsMatch:writerEvidence?.points===points.length&&
   writerEvidence?.actualPoints===actualPoints&&writerEvidence?.referencePoints===referencePoints,
  displayProvenance:history?.mode===EARNINGS_REFERENCE_MODE&&
   history?.universeMode==='CURRENT_UNIVERSE'&&history?.methodologyVersion==='E1-R5'&&
   history?.actualHistoryMode==='VERIFIED_STORED_E1_R5_SNAPSHOTS'&&
   history?.asOf===currentDate&&history?.sourceFingerprint===identity.input.sourceFingerprint,
  displayDatesValid:chart.length===points.length&&points.length>=365&&points.length<=400,
  displayLastPoint:last?.date===currentDate&&last?.kind==='VERIFIED_ACTUAL'&&last?.score===domain.score,
  cacheDatesMatched:referenceDatesMatch,
 };
 const passed=Object.values(gates).every(Boolean);
 return {
  status:passed?'PASS':'PARTIAL',
  code:passed?'EARNINGS_R5_REFERENCE_WRITER_CACHE_DISPLAY_VERIFIED':'EARNINGS_R5_REFERENCE_WRITER_DISPLAY_PARTIAL',
  writerAt:typeof writer.at==='string'?writer.at:null,
  writerSource:typeof writer.source==='string'&&/^[a-f0-9]{40}$/.test(writer.source)?writer.source:null,
  currentDate,currentScoreVerified:true,cacheHit:lookup.cacheHit===true,
  cacheReferencePoints:cacheDates.length,displayPoints:points.length,
  actualPoints,referencePoints,conflictedActualDates:writerEvidence?.conflictedActualDates??null,
  verifiedChartPoints:chart.length,gates,
  productionWrites:0,providerCalls:0,d1Writes:0,publicApiVerified:false,
 };
}
