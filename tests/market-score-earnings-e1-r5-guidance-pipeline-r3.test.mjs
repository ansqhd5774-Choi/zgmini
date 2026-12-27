import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {buildGuidancePipelineR3} from "../lib/market-score/earnings-e1-r5-guidance-pipeline-r3.mjs";
const doc=(day,value,extra={})=>{
 const text="Guidance FY2026 GAAP EPS (USD/SHARE): "+value;
 return {cik:"0000000001",accession:"0000000001-26-"+String(day).padStart(6,"0"),document:"ex99.htm",form:"8-K",acceptedAt:"2026-01-"+String(day).padStart(2,"0")+"T00:00:00Z",text,sourceHash:createHash("sha256").update(text).digest("hex"),...extra};
};
const run=docs=>buildGuidancePipelineR3(docs,"2026-01-20T00:00:00Z");
test("range to point, duplicate and future",()=>{const r=run([doc(2,"4"),doc(1,"2 to 3"),doc(2,"4"),doc(21,"9")]);assert.equal(r.comparisons.length,1);assert.equal(r.comparisons[0].previousMid,2.5);assert.equal(r.comparisons[0].direction,"UP");assert.equal(r.duplicates.length,1);assert.equal(r.extractionUnresolved[0].reason,"PIT_FUTURE");assert.equal(r.productionActivation,false);});
test("withdrawal breaks continuity",()=>{const r=run([doc(1,"2"),doc(2,"withdrawn"),doc(3,"4"),doc(4,"5")]);assert.equal(r.comparisons.length,1);assert.equal(r.comparisons[0].current.low,5);});
test("unresolved extraction and tampered digest block issuer",()=>{for(const bad of [doc(2,"unknown"),doc(2,"3",{sourceHash:"a".repeat(64)})]){const r=run([doc(1,"2"),bad,doc(3,"4")]);assert.equal(r.comparisons.length,0);assert.ok(r.extractionUnresolved.length);assert.ok(r.unresolved.some(x=>x.reason==="EXTRACTION_UNRESOLVED_BARRIER"));}});
test("same-time conflicting filings do not bridge",()=>{const r=run([doc(1,"2"),doc(2,"3"),doc(2,"4"),doc(3,"5"),doc(4,"6")]);assert.equal(r.comparisons.length,1);assert.equal(r.comparisons[0].current.low,6);});
