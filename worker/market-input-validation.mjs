import {macroCollectionReadiness} from './macro-result-contract-r61.mjs';
import {validCreditInput} from './credit-input-policy.mjs';
import {bisInputField,validBisInput} from './bis-input-policy.mjs';
import {groupedInputValid,hasObservations} from './collection-input-safety.mjs';
import {RATE_R2_PROVIDER_CONTRACT} from '../lib/market-score/rate-r2-provider.mjs';
export const VALIDATED_INPUT_KEYS=Object.freeze(['macro','credit','supply','fundFlows','bisDsr','bisTc','rates','fundFlowCore8','fundFlowCore8Funding','fundFlowCore8Tic']);
export function validMarketInput(key,body){
 if(key==='fundFlowCore8Tic')return body?.method==='FUND_FLOW_CORE8_R1'&&body.frequency==='monthly'&&body.unit==='USD_M'&&['FORLTEQTYPOS99996','FORTREASPOS99990','FORTREASPOS99991'].every(id=>{
  const rows=body.series?.[id];
  return Array.isArray(rows)&&rows.length>0&&rows.length<=1200&&rows.every((r,i)=>typeof r.observationDate==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(r.observationDate)&&Number.isFinite(Date.parse(r.observationDate))&&Number.isFinite(r.value)&&(i===0||rows[i-1].observationDate.slice(0,7)<r.observationDate.slice(0,7)));
 });
 if(key==='fundFlowCore8'||key==='fundFlowCore8Funding')return body?.method==='FUND_FLOW_CORE8_R1'&&(key==='fundFlowCore8'?['WRMFNS','DPSACBW027SBOG']:['SOFR','SRF','REPO-DVP_OV_LE30-P','REPO-DVP_OV_G30-P']).every(id=>{
  const rows=body.series?.[id];
  return Array.isArray(rows)&&rows.length>0&&rows.every((row,i)=>typeof row.observationDate==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(row.observationDate)&&Number.isFinite(Date.parse(row.observationDate))&&new Date(row.observationDate).toISOString().slice(0,10)===row.observationDate&&Number.isFinite(row.value)&&(i===0||rows[i-1].observationDate<row.observationDate));
 });
 if(key==='macro')return macroCollectionReadiness(body).complete;
 if(key==='credit')return validCreditInput(body);
 if(bisInputField(key))return validBisInput(key,body);
 if(key==='rates')return body?.rateR2?.status==='READY'&&RATE_R2_PROVIDER_CONTRACT.requiredSeries.every(id=>hasObservations(body.rateR2.series?.[id]));
 if(key==='supply'||key==='fundFlows')return groupedInputValid(key,body);
 return false;
}
export function assertMarketInput(key,body){
 if(VALIDATED_INPUT_KEYS.includes(key)&&!validMarketInput(key,body))throw Error('INPUT_NOT_VALID');
}
// Existing daily history only; recovery retains the original acquisition clock.
export async function readValidatedInput(db,key,decode,{onSelection}={}){
 // Keep the standard Reader's SQL and return shape unchanged without a
 // witness. The optional read-only projection includes the selected row ID.
 const observing=typeof onSelection==='function';
 const sql=observing
  ?'SELECT batch_key,body,stored_at FROM market_input_batches_v1 WHERE batch_key LIKE ? ORDER BY stored_at DESC LIMIT 10'
  :'SELECT body,stored_at FROM market_input_batches_v1 WHERE batch_key LIKE ? ORDER BY stored_at DESC LIMIT 10';
 const rows=await db.prepare(sql).bind(key+':%').all();
 for(const row of rows.results??[]){
  try{
   const body=decode(row.body);
   if(!validMarketInput(key,body))continue;
   if(observing){
    try{await onSelection({sourceKey:key,batchKey:row.batch_key,storedAt:row.stored_at});}catch{}
   }
   return {body,storedAt:row.stored_at};
  }catch{}
 }
 return null;
}
