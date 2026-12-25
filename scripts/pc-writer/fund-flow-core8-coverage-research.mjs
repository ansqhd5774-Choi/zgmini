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
  const funding=await reader.readInput('fundFlowCore8Funding');
  const series=funding?.body?.series??{};
  const ids=['REPO-DVP_OV_B27-P','REPO-DVP_OV_B830-P','REPO-DVP_OV_G30-P'];
  const end=series[ids[2]]?.at(-1)?.observationDate;
  let continuity={status:'FUNDING_REFERENCE_MISSING'};
  if(end){
  const start=new Date(Date.parse(end)-365*86400000).toISOString().slice(0,10);
  const dates=Object.fromEntries(ids.map(id=>[id,(series[id]??[]).map(r=>r.observationDate).filter(d=>d>=start&&d<=end)]));
  const reference=new Set(dates[ids[2]]);
  continuity={start,end,referenceCount:reference.size,series:Object.fromEntries(ids.slice(0,2).map(id=>{const set=new Set(dates[id]);return [id,{count:set.size,duplicates:dates[id].length-set.size,missing:[...reference].filter(d=>!set.has(d)),extra:[...set].filter(d=>!reference.has(d))}]}))};
  }
  const reports={};
  for(const mode of ['phase1','core']){
   const result=await evaluateCore8Stress(reader,{mode});
   reports[mode]=result.windows.map(w=>({id:w.id,evaluations:w.evaluations.length,validScores:w.evaluations.filter(e=>Number.isFinite(e.score)).length,components:Object.fromEntries(Object.keys(w.evaluations[0].rows).map(id=>[id,{rawCount:w.evaluations.filter(e=>e.rows[id].raw_value!=null).length,scoreCount:w.evaluations.filter(e=>Number.isFinite(e.rows[id].score)).length,weightedCount:w.evaluations.filter(e=>e.rows[id].weight_effective>0).length}]))}));
  }
  return {status:'COVERAGE_INSPECTED',batches,reports,continuity,publicationAllowed:false};
 }finally{reader.close();}
}
