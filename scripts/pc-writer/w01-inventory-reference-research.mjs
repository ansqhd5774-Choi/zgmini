// #1832: read-only research of the exact V2 inventory factor using existing readers.
import fs from 'node:fs';
import {projectInflationCandidate7Row} from './inflation-causal-candidates-public-7-preview-r1.mjs';
import {INFLATION_CANDIDATES_7} from '../../lib/inflation-causal-candidates-public-7-catalog.mjs';
import {normalizeInflation30InputsV2} from '../../lib/market-score/inflation30-inputs-v2.mjs';
import {normalizeInflation30Inputs} from '../../lib/market-score/inflation30-inputs-v1.mjs';

export function evaluateStoredInventory28(inventoryFile,productionFile,deflatorFile){
 const now=Date.now(),asOf=new Date(now).toISOString().slice(0,10),sources={};
 const files={'28':inventoryFile,'29':productionFile,'24':deflatorFile};
 const availableInputs=[];
 for(const id of ['28','29','24']){
  const meta=INFLATION_CANDIDATES_7.find(row=>row.id===id);
  const doc=JSON.parse(fs.readFileSync(files[id],'utf8'));
  const projected=projectInflationCandidate7Row(meta,doc,{now,captureHistory:row=>{sources[id]=row;}});
  if(projected.status==='READY')availableInputs.push({id,count:sources[id].observations.length,observationDate:projected.observationDate});
 }
 const original=normalizeInflation30Inputs({sources,asOf,now});
 const improved=normalizeInflation30InputsV2({sources,asOf,now});
 const prior=original.result.indicators.find(row=>row.id==='28');
 const factor=improved.result.indicators.find(row=>row.id==='28');
 const row=improved.rows['28'];
 const scores=Number.isFinite(factor?.score)?[{score:factor.score,referenceCount:row.referenceYoy.length}]:[];
 return {status:scores.length===1?'READY':'PARTIAL',availableInputs,scores,
  previousScore:prior?.score??null,previousReason:original.reasons['28']??null,
  improvedReason:improved.reasons['28']??null,observationDate:row?.observationDate??null,
  referenceCount:row?.referenceYoy?.length??0,asOf};
}
