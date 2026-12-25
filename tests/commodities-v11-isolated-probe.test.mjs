import test from 'node:test';
import assert from 'node:assert/strict';
import {runCommoditiesIsolatedProbe} from '../scripts/pc-writer/commodities-v11-isolated-probe.mjs';
const context={base:'fixture',quotaFetch:async()=>assert.fail('unexpected fetch'),fredApiKey:'fixture-secret',asOf:'2026-12-25'};
test('isolated probe returns metadata only, never raw price series or credentials',async()=>{
 const result=await runCommoditiesIsolatedProbe({...context,readPrecious:async(base,options)=>{
  assert.equal(base,'fixture');assert.equal(options.end,context.asOf);
  return {source:'MARKETPARQUET_PAID',priceMode:'SPLIT_ADJUSTED_DAILY_CLOSE',storedFileCount:1,referenceSessionCount:1,referenceCoverage:'STORED_SPY_ONLY',coverage:{P1:{validCount:1}},series:{P1:[{date:'2026-12-22',value:987654.321}]}};
 },collectFred:async args=>{
  assert.equal(args.fredApiKey,context.fredApiKey);assert.equal(args.quotaFetch,context.quotaFetch);
  return {verifiedFreshCount:23,coverage:{DCOILWTICO:{lastDate:'2026-12-22'}},series:{DCOILWTICO:[{value:987654.321}]}};
 }});
 assert.equal(result.precious.status,'READ');assert.equal(result.fred.status,'FRESH');
 assert.equal(result.operationalWrites,0);assert.equal(result.publicationAllowed,false);
 assert.equal(JSON.stringify(result).includes('987654.321'),false);assert.equal(JSON.stringify(result).includes(context.fredApiKey),false);
});
test('isolated probe preserves independent source failure evidence without exception leakage',async()=>{
 const result=await runCommoditiesIsolatedProbe({...context,readPrecious:async()=>{throw Error(context.fredApiKey);},collectFred:async()=>({verifiedFreshCount:22,coverage:{}})});
 assert.deepEqual(result.precious,{status:'FAILED'});assert.equal(result.fred.status,'PARTIAL');assert.equal(JSON.stringify(result).includes(context.fredApiKey),false);
});
test('isolated probe rejects missing host context before reading sources',async()=>{
 await assert.rejects(runCommoditiesIsolatedProbe({...context,fredApiKey:'',readPrecious:async()=>assert.fail('unexpected read')}),/COMMODITIES_PROBE_CONTEXT/);
});
