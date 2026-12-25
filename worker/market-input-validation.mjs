import {macroCollectionReadiness} from './macro-result-contract-r61.mjs';
import {validCreditInput} from './credit-input-policy.mjs';
import {bisInputField,validBisInput} from './bis-input-policy.mjs';
import {groupedInputValid,hasObservations} from './collection-input-safety.mjs';
import {RATE_R2_PROVIDER_CONTRACT} from '../lib/market-score/rate-r2-provider.mjs';
const COMMODITY_INPUT_KIND='commoditiesV11Private';
export const VALIDATED_INPUT_KEYS=Object.freeze(['macro','credit','supply','fundFlows','bisDsr','bisTc','rates','fundFlowCore8','fundFlowCore8Funding','fundFlowCore8Tic','commoditiesV11Private']);
const commodityIds='DCOILWTICO DCOILBRENTEU DHHNGSP PCOALAUUSDM PCOPPUSDM PALUMUSDM PIORECRUSDM PZINCUSDM PNICKUSDM PTINUSDM PLEADUSDM PWHEAMTUSDM PMAIZMTUSDM PSOYBUSDM PRICENPQUSDM PBEEFUSDM PPORKUSDM PPOULTUSDM PSUGAISAUSDM PCOFFOTMUSDM WPU081 PCOTTINDUSDM PRUBBUSDM'.split(' ');
const commodityDay=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
function commodityRows(rows,end,positive=false){
 return Array.isArray(rows)&&rows.length<=100000&&rows.every((r,i)=>r&&commodityDay(r.date)&&r.date>='2022-01-01'&&r.date<=end&&Number.isFinite(r.value)&&(!positive||r.value>0)&&(i===0||rows[i-1].date<r.date));
}
export function validMarketInput(key,body){
 if(key===COMMODITY_INPUT_KIND){
  if(body?.method!=='COMMODITIES_V11_PRIVATE_R1'||!commodityDay(body.asOf)||body.fred?.source!=='FRED'||body.fred.asOf!==body.asOf)return false;
  const f=body.fred,p=body.precious;
  if(Object.keys(f.series??{}).length!==23||Object.keys(f.coverage??{}).length!==23||!commodityIds.every(id=>commodityRows(f.series[id],body.asOf)&&f.coverage[id]?.validCount===f.series[id].length))return false;
  if(!p||!['STORED','FAILED_PRESERVE_EXISTING'].includes(p.status)||Object.keys(p.series??{}).length!==2||!['P1','P2'].every(id=>commodityRows(p.series[id],body.asOf,true)))return false;
  return p.status==='FAILED_PRESERVE_EXISTING'||(p.source==='MARKETPARQUET_PAID'&&p.priceMode==='SPLIT_ADJUSTED_DAILY_CLOSE'&&p.rawPublished===false);
 }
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
