// Reference-only cycle. Explicit caller admission; no implicit scheduler or production writes.
import path from 'node:path';
import {refreshEarningsReference2258} from './earnings-r5-reference-refresh-2258.mjs';
import {createReferenceExecutor2258} from './earnings-r5-reference-executor-2258.mjs';
export function referenceCacheDirectory2258(base){
 if(typeof base!=='string'||!base)throw Error('REFERENCE_BASE_INVALID');
 return path.join(base,'earnings-reference-2258');
}
export async function runReferenceCycle2258({base,approved=false,timeoutMs,signal,admit,refresh=refreshEarningsReference2258,makeExecutor=createReferenceExecutor2258}={}){
 const report=(status,extra={})=>({status,cacheHit:false,productionWrites:0,publication:false,...extra});
 if(approved!==true)return report('REFERENCE_CYCLE_NOT_APPROVED');
 if(typeof base!=='string'||!base||!Number.isSafeInteger(timeoutMs)||timeoutMs<1||timeoutMs>2147483647||typeof admit!=='function')return report('REFERENCE_CYCLE_ARGUMENT_INVALID');
 if(signal?.aborted)return report('REFERENCE_CYCLE_ABORTED');
 try{
  const deadline=performance.now()+timeoutMs;
  const remaining=()=>Math.floor(deadline-performance.now());
  const execute=request=>{
   const budget=remaining();
   if(signal?.aborted||budget<1)throw Error('REFERENCE_CYCLE_BUDGET_EXHAUSTED');
   return makeExecutor({timeoutMs:budget,signal})(request);
  };
  const result=await refresh({base,directory:referenceCacheDirectory2258(base),admit:async context=>{
   if(signal?.aborted||remaining()<1)return false;
   let allowed;
   try{allowed=await admit(context);}catch{return false;}
   return !signal?.aborted&&remaining()>0&&allowed===true;
  },execute});
  return report(result.status,{cacheHit:result.cacheHit===true,referencePoints:result.status==='READY'?result.reference?.points?.length??0:0});
 }catch{return report('REFERENCE_CYCLE_FAILED');}
}
