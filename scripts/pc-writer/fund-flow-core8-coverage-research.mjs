import {openCore8SavedReader} from './fund-flow-core8-saved-reader.mjs';
import {evaluateCore8Stress} from './fund-flow-core8-backtest.mjs';
const keys=['macro','fundFlowCore8','fundFlows','fundFlowCore8SecUsd','fundFlowCore8Tic','fundFlowCore8Funding'];
export async function inspectCore8Coverage(file){
 const reader=openCore8SavedReader(file);
 try{
  const batches={};
  for(const key of keys){
   const batch=await reader.readInput(key);
   const series={};
   for(const [id,rows] of Object.entries(batch?.body?.series??{})){
    if(!Array.isArray(rows))continue;
    const dates=rows.map(r=>r.observationDate??r.date??r.observation_date).filter(d=>typeof d==='string').sort();
    series[id]={count:rows.length,dated:dates.length,first:dates[0]??null,last:dates.at(-1)??null};
   }
   batches[key]={present:!!batch,storedAt:batch?.storedAt??null,series};
  }
  const reports={};
  for(const mode of ['phase1','core8']){
   const result=await evaluateCore8Stress(reader,{mode});
   reports[mode]=result.windows.map(w=>({id:w.id,evaluations:w.evaluations.length,validScores:w.evaluations.filter(e=>Number.isFinite(e.score)).length,components:Object.fromEntries(Object.keys(w.evaluations[0].rows).map(id=>[id,{rawCount:w.evaluations.filter(e=>e.rows[id].raw_value!=null).length,scoreCount:w.evaluations.filter(e=>Number.isFinite(e.rows[id].score)).length,weightedCount:w.evaluations.filter(e=>e.rows[id].weight_effective>0).length}]))}));
  }
  return {status:'COVERAGE_INSPECTED',batches,reports,publicationAllowed:false};
 }finally{reader.close();}
}
