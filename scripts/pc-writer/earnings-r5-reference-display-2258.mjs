// Writer-side, read-only E1-R5 reference display adapter. Never calculates or publishes.
import {readVerifiedEarningsReferenceCache} from './earnings-r5-reference-cache-store.mjs';
import {referenceCacheDirectory2258} from './earnings-r5-reference-cycle-2258.mjs';
import {inspectReferenceConsumerInput2258} from './earnings-r5-reference-refresh-2258.mjs';
import {mergeEarningsReferenceDisplay,EARNINGS_REFERENCE_MODE} from '../../lib/market-score/earnings-e1-r5-reference-history.mjs';
import {verifiedEconomicEarningsScore,verifiedEconomicEarningsReferenceChart} from '../../lib/economic-earnings-stored-display-r4.mjs';
import {sameVerifiedLineage} from './market-snapshot-comparisons.mjs';
const validDate=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x+'T00:00:00Z'))&&new Date(x+'T00:00:00Z').toISOString().slice(0,10)===x;
const validScore=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0&&x<=100;
const storedAtMatches=(value,date)=>Number.isSafeInteger(value)&&value>=946684800000&&new Date(value).toISOString().slice(0,10)===date;
const dayBefore=(date,days)=>new Date(Date.parse(date+'T00:00:00Z')-days*86400000).toISOString().slice(0,10);
const unavailable=status=>({status,mode:EARNINGS_REFERENCE_MODE,cacheHit:false,points:0,productionWrites:0,publication:false});
export async function readEarningsReferenceDisplay2258({
 base,body,storedHistory=[],inspect=inspectReferenceConsumerInput2258,
 readCache=readVerifiedEarningsReferenceCache,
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
 if(lookup?.status!=='READY'||!lookup.reference)return unavailable(lookup?.status??'REFERENCE_CACHE_READ_UNVERIFIED');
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


// Independent read-only evidence for the existing Writer consumer.
// This inspects the already-saved local result/report and the same cache identity;
// it never starts a refresh, recalculates, publishes, or opens D1.
const EVIDENCE_FILES=Object.freeze({
 writer:'local-writer-last-run.json',
 market:'local-market-result.json',
});
function readEvidenceJson(base,name,{fileSystem=fs,maxBytes=32*1024*1024}={}){
 const root=fileSystem.realpathSync.native(base);
 const file=path.join(root,name);
 const st=fileSystem.lstatSync(file);
 if(!st.isFile()||st.isSymbolicLink()||!Number.isSafeInteger(st.size)||st.size<2||st.size>maxBytes)
  throw Error('EARNINGS_EVIDENCE_FILE_UNSAFE');
 const real=fileSystem.realpathSync.native(file),relative=path.relative(root,real);
 if(!relative||relative==='..'||relative.startsWith('..'+path.sep)||path.isAbsolute(relative))
  throw Error('EARNINGS_EVIDENCE_PATH_UNSAFE');
 const bytes=fileSystem.readFileSync(real);
 if(bytes.length!==st.size)throw Error('EARNINGS_EVIDENCE_FILE_CHANGED');
 const value=JSON.parse(bytes.toString('utf8'));
 if(!value||typeof value!=='object'||Array.isArray(value))throw Error('EARNINGS_EVIDENCE_JSON_INVALID');
 return value;
}
const countKind=(points,kind)=>points.filter(point=>point?.kind===kind).length;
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
 const domainRows=Array.isArray(body.domains)?body.domains.filter(row=>row?.id==='earnings'):[];
 const domain=domainRows.length===1?domainRows[0]:null;
 const currentDate=domain?.indicators?.[0]?.asOfDate;
 const scoreVerified=Boolean(body.status==='SUCCESS'&&domain?.methodologyVersion==='E1-R5'&&
  validDate(body.asOfDate)&&validDate(currentDate)&&
  verifiedEconomicEarningsScore(domain,body.asOfDate)===domain.score);
 if(!scoreVerified)return unknown('EARNINGS_LOCAL_CURRENT_SCORE_UNVERIFIED');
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
 }catch{return unknown('EARNINGS_REFERENCE_CACHE_READ_UNVERIFIED');}
 if(lookup?.status!=='READY'||!lookup.reference)
  return {status:'PARTIAL',code:lookup?.status??'EARNINGS_REFERENCE_CACHE_UNVERIFIED',
   writerAt:writer.at??null,writerSource:writer.source??null,currentDate,
   currentScoreVerified:true,cacheHit:false,referencePoints:0,actualPoints:0,
   displayPoints:0,productionWrites:0,providerCalls:0,d1Writes:0,publicApiVerified:false};
 const history=domain.earningsReferenceHistory;
 const rows=Array.isArray(history?.points)?history.points:[];
 const chart=verifiedEconomicEarningsReferenceChart(domain,body.asOfDate,domain.score);
 const actualPoints=countKind(rows,'VERIFIED_ACTUAL');
 const referencePoints=countKind(rows,EARNINGS_REFERENCE_MODE);
 const last=rows.at(-1);
 const writerEvidence=writer.earningsReference;
 const cacheDates=lookup.reference.points.map(point=>point.date);
 const renderedReferenceDates=rows.filter(point=>point.kind===EARNINGS_REFERENCE_MODE).map(point=>point.date);
 const referenceDatesMatch=JSON.stringify(renderedReferenceDates)===JSON.stringify(cacheDates.filter(date=>{
  const actual=rows.find(point=>point.date===date&&point.kind==='VERIFIED_ACTUAL');
  return !actual;
 }));
 const gates={
  writerCompleted:['VERIFIED','VERIFIED_WITH_GAPS'].includes(writer.status)&&writer.mode==='PUBLISH',
  writerReferenceReady:writerEvidence?.status==='READY'&&writerEvidence.mode===EARNINGS_REFERENCE_MODE,
  writerCacheHit:writerEvidence?.cacheHit===true,
  writerCountsMatch:writerEvidence?.points===rows.length&&
   writerEvidence?.actualPoints===actualPoints&&writerEvidence?.referencePoints===referencePoints,
  displayProvenance:history?.mode===EARNINGS_REFERENCE_MODE&&
   history?.universeMode==='CURRENT_UNIVERSE'&&history?.methodologyVersion==='E1-R5'&&
   history?.actualHistoryMode==='VERIFIED_STORED_E1_R5_SNAPSHOTS'&&
   history?.asOf===currentDate&&history?.sourceFingerprint===identity.input.sourceFingerprint,
  displayDatesValid:chart.length===rows.length&&rows.length>=365&&rows.length<=400,
  displayLastPoint:last?.date===currentDate&&last?.kind==='VERIFIED_ACTUAL'&&
   last?.score===domain.score,
  cacheDatesMatched:referenceDatesMatch,
 };
 const passed=Object.values(gates).every(Boolean);
 return {
  status:passed?'PASS':'PARTIAL',
  code:passed?'EARNINGS_R5_REFERENCE_WRITER_CACHE_DISPLAY_VERIFIED':'EARNINGS_R5_REFERENCE_WRITER_DISPLAY_PARTIAL',
  writerAt:typeof writer.at==='string'?writer.at:null,
  writerSource:typeof writer.source==='string'&&/^[a-f0-9]{40}$/.test(writer.source)?writer.source:null,
  currentDate,scoreVerified:true,cacheHit:lookup.cacheHit===true,
  cacheReferencePoints:cacheDates.length,displayPoints:rows.length,
  actualPoints,referencePoints,conflictedActualDates:writerEvidence?.conflictedActualDates??null,
  chartVerifiedPoints:chart.length,
  gates,
  productionWrites:0,providerCalls:0,d1Writes:0,publicApiVerified:false,
 };
}
