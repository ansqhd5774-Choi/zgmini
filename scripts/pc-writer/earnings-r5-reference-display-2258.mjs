// Writer-side, read-only E1-R5 reference display adapter. Never calculates or publishes.
import {readVerifiedEarningsReferenceCache} from './earnings-r5-reference-cache-store.mjs';
import {referenceCacheDirectory2258} from './earnings-r5-reference-cycle-2258.mjs';
import {inspectReferenceConsumerInput2258} from './earnings-r5-reference-refresh-2258.mjs';
import {mergeEarningsReferenceDisplay,EARNINGS_REFERENCE_MODE} from '../../lib/market-score/earnings-e1-r5-reference-history.mjs';
import {verifiedEconomicEarningsScore} from '../../lib/economic-earnings-stored-display-r4.mjs';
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
