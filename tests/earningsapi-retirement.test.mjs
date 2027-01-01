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

import {retiredEarningsCalendarResponse} from '../lib/earningsapi-retirement.mjs';
import {buildSecCalendarTaxonomy,validateSecCalendarTaxonomy} from '../lib/market-calendar-sec-taxonomy.mjs';
import {readFileSync} from 'node:fs';
test('retired public endpoint has no body and cannot cache',async()=>{
 const r=retiredEarningsCalendarResponse();
 assert.equal(r.status,204);assert.equal(await r.text(),'');assert.equal(r.headers.get('cache-control'),'no-store');
 const route=readFileSync(new URL('../app/api/earnings-calendar-display/route.ts',import.meta.url),'utf8');
 assert.doesNotMatch(route,/readOutput|publicFeedStore|readInput/);
});
test('independent SEC classification remains valid',()=>{
 const v=buildSecCalendarTaxonomy([{cik:'0000000001',document:{cik:1,tickers:['TEST'],exchanges:['NASDAQ'],sic:3571,sicDescription:'Electronic Computers'}}]);
 assert.equal(validateSecCalendarTaxonomy(v)?.classifiedCount,1);
});
