import {loadLocalProviders} from './local-env.mjs';
import {probeFsc,probeIndexHistory,probeEquities,probeOptionContinuity,probeKonexContinuity,summarizeKonexIndices} from './fsc-2535-probe.mjs';
// Explicit isolated invocation only. Never scheduled or published.
export async function probeLocalFsc(base,date,history=[],extended={}){
 const env=loadLocalProviders(base);
 if(extended.longOptions){
  const {begin,end,maxRequests}=extended.longOptions;
  return {continuity:await probeOptionContinuity(env,begin,end,{maxDates:1030,maxRequests}),publicationAllowed:false};
 }
 const snapshot=await probeFsc(env,date);
 const coverage=[];
 for(const {kind,idxNm,beginBasDt,endBasDt} of history)
  coverage.push(await probeIndexHistory(env,kind,idxNm,beginBasDt,endBasDt));
 const result={snapshot,coverage,publicationAllowed:false};
 if(extended.equities){
  result.equities=await probeEquities(env,date);
  result.konexIndex=summarizeKonexIndices(snapshot.stock.indices);
 }
 if(extended.continuity){
  result.continuity=await probeOptionContinuity(env,extended.continuity.begin,extended.continuity.end);
  if(extended.equities)result.konexContinuity=await probeKonexContinuity(env,extended.continuity.begin,extended.continuity.end);
 }
 return result;
}
