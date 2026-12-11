// #2237: current-vintage observation-period reference, never a historical PIT score.
import {GROWTH_R2_FEATURE_IDS,GROWTH_R2_METHOD} from './growth-r2-contract.mjs';
import {GROWTH_R2_SEED_ROWS} from './growth-r2-seed-r1.mjs';
import {evaluateStoredGrowthAt} from './growth-r2-evaluation-r1.mjs';
export const GROWTH_BACKCAST_MODE='CURRENT_VINTAGE_OBSERVATION_PERIOD_NOT_PIT';
export const GROWTH_BACKCAST_POLICY='GROWTH_R2_DAILY_OBSERVATION_REFERENCE_V1';
const validDay=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+'T00:00:00Z'))&&new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d;
const validScore=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=100;
// Historical seed uses UTC second precision; operational records use milliseconds.
// Accept only the two canonical UTC forms, validating the exact calendar instant.
const iso=t=>typeof t==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(t)&&Number.isFinite(Date.parse(t))&&new Date(t).toISOString()===(t.length===20?t.slice(0,-1)+'.000Z':t);
export function growthReferenceStart(asOf){
 if(!validDay(asOf))return null;
 const d=new Date(asOf+'T00:00:00Z'),y=d.getUTCFullYear()-1,m=d.getUTCMonth();
 return new Date(Date.UTC(y,m,Math.min(d.getUTCDate(),new Date(Date.UTC(y,m+1,0)).getUTCDate()))).toISOString().slice(0,10);
}
// Keep original timestamps while choosing revisions. Never turn a tie between
// different values into an arbitrary first-row selection. No date inference.
export function selectGrowthReferenceRows(rows,chartRows,asOf){
 if(!validDay(asOf)||!Array.isArray(rows)||!Array.isArray(chartRows))return null;
 const cutoff=Date.parse(asOf+'T23:59:59.999Z'),ids=new Set(GROWTH_R2_FEATURE_IDS),by=new Map(),bad=new Set();
 for(const r of [...GROWTH_R2_SEED_ROWS,...chartRows,...rows]){
  if(!ids.has(r?.candidateId)||!validDay(r.observationDate)||!iso(r.availableAt)||!Number.isFinite(r.harmonizedValue))return null;
  const stamp=Date.parse(r.availableAt);
  if(r.observationDate>asOf||stamp>cutoff)continue;
  const k=r.candidateId+'|'+r.observationDate,p=by.get(k);
  if(!p||stamp>Date.parse(p.availableAt)){by.set(k,r);bad.delete(k);}
  else if(stamp===Date.parse(p.availableAt)&&r.harmonizedValue!==p.harmonizedValue)bad.add(k);
 }
 // Conflicted newest revision means the optional reference is unverified.
 // Leave the approved current score untouched.
 if(bad.size)return null;
 return [...by.values()].sort((a,b)=>a.candidateId.localeCompare(b.candidateId)||a.observationDate.localeCompare(b.observationDate));
}
export function calculateGrowthReference(rows,chartRows,{asOf,currentScore,inputSnapshotId}={}){
 const start=growthReferenceStart(asOf);
 if(!start||!validScore(currentScore)||!(/^[a-f0-9]{64}$/.test(inputSnapshotId??'')))return null;
 if(evaluateStoredGrowthAt(rows,asOf).score!==currentScore)return null;
 const chosen=selectGrowthReferenceRows(rows,chartRows,asOf);if(!chosen)return null;
 const points=[];let lastMonth='',value=null;
 // This is the existing approved expanding percentile and weight function.
 // The evaluation clock below is deliberately the CURRENT vintage clock:
 // it neutralizes the live freshness test for this observation-period reference.
 // No historical release date or historical availability is asserted.
 for(let t=Date.parse(start);t<Date.parse(asOf);t+=86400000){
  const date=new Date(t).toISOString().slice(0,10),month=date.slice(0,7);
  if(month!==lastMonth){
   lastMonth=month;
   const result=evaluateStoredGrowthAt(chosen.filter(r=>r.observationDate<=date).map(r=>({...r,pitEligible:true,availableAt:asOf+'T12:00:00.000Z'})),asOf);
   value=result.status==='READY'&&result.coverage===24&&validScore(result.score)?result.score:null;
  }
  points.push({date,value,status:value===null?'PARTIAL':'READY'});
 }
 return {historyMode:GROWTH_BACKCAST_MODE,policy:GROWTH_BACKCAST_POLICY,lookAheadSafe:false,methodologyVersion:GROWTH_R2_METHOD.methodologyVersion,asOfDate:asOf,inputSnapshotId,points};
}
