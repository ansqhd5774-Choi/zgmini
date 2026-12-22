import {loadLocalProviders} from './local-env.mjs';
import {probeFsc,probeIndexHistory} from './fsc-2535-probe.mjs';
// Explicit isolated invocation only. Never scheduled or published.
export async function probeLocalFsc(base,date,history=[]){
 const env=loadLocalProviders(base);
 const snapshot=await probeFsc(env,date);
 const coverage=[];
 for(const {kind,idxNm,beginBasDt,endBasDt} of history)
  coverage.push(await probeIndexHistory(env,kind,idxNm,beginBasDt,endBasDt));
 return {snapshot,coverage,publicationAllowed:false};
}
