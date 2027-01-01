import test from 'node:test';
import assert from 'node:assert/strict';
import {collectEarningsApiLocal,collectEarningsApiForwardLocal,replayCachedEarningsDisplay} from '../scripts/pc-writer/earnings-api-local.mjs';
import {refreshSavedER1MonthlyOutputs} from '../scripts/pc-writer/market-calendar-er1-auto-output.mjs';
for(const fn of [collectEarningsApiLocal,collectEarningsApiForwardLocal,replayCachedEarningsDisplay,refreshSavedER1MonthlyOutputs]){
 test(fn.name+' does not fetch or access stored vendor data',async()=>{
  const forbidden=()=>{throw Error('retired dependency accessed');};
  const store=new Proxy({}, {get:forbidden});
  const result=await fn({store,db:store,locks:store,apiKey:'fixture-only',fetchImpl:forbidden});
  assert.equal(result.status,'SKIPPED_PROVIDER_RETIRED');
  assert.equal(result.providerRequests,0);
 });
}
