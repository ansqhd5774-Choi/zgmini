// Research-only: identify the existing consumption reader's actual blocking condition.
// No provider call, schema mutation, publication, or operational code import.
import {DatabaseSync} from 'node:sqlite';
import path from 'node:path';
import {marketOperationalStore} from '../../worker/candidate-market-operational-store.mjs';
import {loadStoredConsumptionR5} from '../../worker/consumption-r5-reader.mjs';
import {calculateConsumptionR5} from '../../lib/market-score/consumption-r5.mjs';
const sqlExpected='SELECT body,stored_at FROM market_input_batches_v1 WHERE batch_key LIKE ? ORDER BY stored_at DESC LIMIT 1';
const code=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,100}$/.test(x)?x:null;
const summary=r=>({status:code(r?.status),missingFactors:Array.isArray(r?.missingFactors)?r.missingFactors.map(code).filter(Boolean):[],observationDate:r?.updatedAt??null});
export async function inspectConsumptionDependency(file,asOf){
 if(path.basename(file)!=='core.sqlite'||!/^\d{4}-\d{2}-\d{2}$/.test(asOf))throw Error('DEPENDENCY_READ_SCOPE');
 const native=new DatabaseSync(file,{readOnly:true});
 try{
  native.exec('BEGIN');
  const db={prepare(sql){if(sql!==sqlExpected)throw Error('DEPENDENCY_QUERY_SCOPE');return {bind(key){if(!['consumption-r5:%','consumption-r5-pending:%'].includes(key))throw Error('DEPENDENCY_KEY_SCOPE');return {first:async()=>native.prepare(sql).get(key)??null};}};}};
  const store=marketOperationalStore(db);
  const effective=await loadStoredConsumptionR5(db,{asOf});
  const end=Date.parse(asOf+'T23:59:59Z');
  const batches={};
  for(const key of ['consumption-r5','consumption-r5-pending']){
   try{
    const row=await store.readInput(key);
    batches[key]=row?{present:true,storedAt:new Date(row.storedAt).toISOString(),ageDays:(end-row.storedAt)/86400000,calculation:summary(calculateConsumptionR5(row.body,{asOfDate:asOf}))}:{present:false};
   }catch{batches[key]={state:'UNREADABLE_OR_INVALID'};}
  }
  return {asOf,effective:summary(effective),batches,checks:[1],operationalWrites:0};
 }finally{native.close();}
}
