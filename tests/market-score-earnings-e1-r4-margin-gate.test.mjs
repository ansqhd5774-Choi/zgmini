import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {buildEarningsE1R4,E1_R4_LIMITS} from "../lib/market-score/earnings-e1-r4.mjs";

function rows({n=500,marginN=319,epsN=500,revenueN=500}={}){
  return Array.from({length:n},(_,i)=>({
    cik:String(1000000+i).padStart(10,"0"),
    epsGrowth:i<epsN?.08+(i%7)*.002:null,
    revenueGrowth:i<revenueN?.05+(i%5)*.002:null,
    operatingMargin:i<marginN?.12+(i%11)*.001:null,
  }));
}

test("E1-R4 enables real-time single-pipeline scoring from 1+ filings without the 80% coverage wall",async()=>{
  assert.equal(Object.prototype.hasOwnProperty.call(E1_R4_LIMITS,"marginCoverage"),false);
  assert.equal(E1_R4_LIMITS.epsCoverage,0);
  assert.equal(E1_R4_LIMITS.revenueCoverage,0);
  assert.equal(E1_R4_LIMITS.breadthCoverage,0);
  assert.equal(E1_R4_LIMITS.minObservedCount,1);

  const partialRealtime=buildEarningsE1R4({
    asOfDate:"2026-10-20",
    financialPeriodEnd:"2026-09-30",
    issuerRows:rows({epsN:50,revenueN:50,marginN:40}),
    universeMeta:{securityCount:500,uniqueIssuerCount:500},
    retrievedAt:"2026-10-20T00:00:00Z",
  });
  assert.equal(partialRealtime.status,"READY");
  assert.equal(partialRealtime.methodologyVersion,"E1-R4");
  assert.equal(partialRealtime.financialMode,"LATEST_REALTIME_CALENDAR_QUARTER");
  assert.equal(partialRealtime.quality.epsCoverage,50/500);
  assert.deepEqual(partialRealtime.quality.observedCounts,{eps:50,revenue:50,margin:40});
  assert.equal(partialRealtime.components.margin.weight,.25);
  assert.equal(partialRealtime.components.epsGrowth.weight,.35);
  assert.equal(partialRealtime.components.revenueGrowth.weight,.20);
  assert.equal(partialRealtime.components.earningsGrowthBreadth.weight,.20);
});

test("E1-R4 blocks only when zero issuers have filed for a metric",()=>{
  const result=buildEarningsE1R4({
    asOfDate:"2026-10-20",
    financialPeriodEnd:"2026-09-30",
    issuerRows:rows({epsN:0,revenueN:50,marginN:50}),
    universeMeta:{securityCount:500,uniqueIssuerCount:500},
  });
  assert.equal(result.status,"PARTIAL");
  assert.equal(result.missing[0],"LOW_EPS_COUNT_COVERAGE");
});

test("E1-R4 source removes 80% coverage wait while keeping four-factor weights",async()=>{
  const source=await readFile(new URL("../lib/market-score/earnings-e1-r4.mjs",import.meta.url),"utf8");
  assert.doesNotMatch(source,/marginCoverage\s*:\s*0\.65/);
  assert.doesNotMatch(source,/epsCoverage\s*:\s*0\.80/);
  assert.doesNotMatch(source,/LOW_MARGIN_COUNT_COVERAGE/);
  assert.match(source,/0\.35\*scores\.eps/);
  assert.match(source,/0\.25\*scores\.margin/);
  assert.match(source,/0\.20\*scores\.revenue/);
  assert.match(source,/0\.20\*scores\.epsBreadth/);
});
