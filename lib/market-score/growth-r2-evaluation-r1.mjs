// #2237: unchanged G16 production evaluation extracted for reuse without provider dependencies.
import {GROWTH_R2_FEATURE_IDS,GROWTH_R2_METHOD,GROWTH_R2_WEIGHTS} from './growth-r2-contract.mjs';
const finite=v=>typeof v==="number"&&Number.isFinite(v);
const clamp=v=>Math.max(0,Math.min(100,v));
function addMonths(iso,n){const d=new Date(iso);if(Number.isNaN(d.getTime()))return null;const y=d.getUTCFullYear(),m=d.getUTCMonth()+n;return new Date(Date.UTC(y+Math.floor(m/12),((m%12)+12)%12,d.getUTCDate(),23,59,59,999)).toISOString();}
function latestHistory(rows,id,asOf){const by=new Map();for(const r of rows){if(r.candidateId!==id||r.pitEligible!==true||r.availableAt>asOf||!finite(r.harmonizedValue))continue;const p=by.get(r.observationDate);if(!p||r.availableAt>p.availableAt)by.set(r.observationDate,r);}return [...by.values()].sort((a,b)=>a.observationDate.localeCompare(b.observationDate));}
function percentile(rows){const out=[];const h=[];for(const r of rows){const x=r.harmonizedValue;h.push(x);if(h.length<GROWTH_R2_METHOD.minHistory)continue;const less=h.filter(v=>v<x).length,eq=h.filter(v=>v===x).length;out.push({...r,featureScore:clamp(100*(less+0.5*(eq-1))/(h.length-1)),validHistory:h.length});}return out;}
export async function hashIdentity(v){const d=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(JSON.stringify(v)));return [...new Uint8Array(d)].map(x=>x.toString(16).padStart(2,"0")).join("");}

export function evaluateStoredGrowthAt(rows,asOf){
  const factors={},missingFactors=[],staleFactors=[],identity=[],cutoff=`${asOf}T23:59:59.999Z`;
  for(const id of GROWTH_R2_FEATURE_IDS){
    const scored=percentile(latestHistory(rows,id,cutoff)),r=scored.at(-1);
    if(!r){missingFactors.push(id);continue;}
    const deadline=addMonths(r.availableAt,2);
    if(!deadline||cutoff>deadline){staleFactors.push(id);continue;}
    factors[id]={score:r.featureScore,observationDate:r.observationDate,availableAt:r.availableAt,validHistory:r.validHistory};
    identity.push([id,r.observationDate,r.availableAt,r.harmonizedValue,r.sourceHash]);
  }
  const coverage=Object.keys(factors).length;
  if(missingFactors.length||staleFactors.length||coverage!==24)return {status:"NOT_READY",score:null,coverage,missingFactors,staleFactors,factors,identity};
  let score=0;for(const id of GROWTH_R2_FEATURE_IDS)score+=factors[id].score*GROWTH_R2_WEIGHTS[id];
  return {status:"READY",score:clamp(score),coverage,missingFactors:[],staleFactors:[],factors,identity};
}
