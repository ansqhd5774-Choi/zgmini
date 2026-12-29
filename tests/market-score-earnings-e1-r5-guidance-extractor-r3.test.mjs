import {createHash} from "node:crypto";
import test from "node:test";
import assert from "node:assert/strict";
import {extractGuidanceR3} from "../lib/market-score/earnings-e1-r5-guidance-extractor-r3.mjs";
const base={cik:"0000001234",accession:"0000001234-26-000001",document:"ex99.txt",sourceHash:"a".repeat(64),form:"8-K",acceptedAt:"2026-01-01T12:00:00Z",asOf:"2026-01-02T00:00:00Z"};
const line=(value,context="FY2026 GAAP EPS (USD/SHARE)")=>"Guidance "+context+": "+value;
const run=(text,extra={})=>extractGuidanceR3({...base,text,sourceHash:createHash("sha256").update(text,"utf8").digest("hex"),...extra});
test("explicit range and point",()=>{
 const r=run(line("-2 to -1")+"\n"+line("12","FY2026Q1 ADJUSTED REVENUE (USD MILLION)"));
 assert.deepEqual(r.records.map(x=>[x.kind,x.low,x.high]),[["RANGE",-2,-1],["POINT",12,12]]);
 assert.equal(r.unresolved.length,0);assert.equal(r.productionActivation,false);
});
test("invalid range, unit, period, missing value",()=>{
 for(const [s,reason] of [[line("2 to 1"),"RANGE_INVALID"],[line("2","FY2026 GAAP EPS (PERCENT)"),"UNIT_METRIC_MISMATCH"],[line("2","Q1 GAAP EPS (USD/SHARE)"),"EXPLICIT_CONTEXT_UNRESOLVED"],[line("unknown"),"VALUE_UNRESOLVED"]]){
 const r=run(s);assert.equal(r.records.length,0);assert.equal(r.unresolved[0].reason,reason);
 }
});
test("duplicate and conflicting same key",()=>{
 const s=line("2");let r=run(s+"\n"+s);assert.equal(r.records.length,1);assert.equal(r.duplicates.length,1);
 r=run(s+"\n"+line("3"));assert.equal(r.records.length,0);assert.equal(r.unresolved.length,2);
 r=run(s+"\n"+line("unknown"));assert.equal(r.records.length,0);
});
test("withdrawal and qualitative never become numeric",()=>{
 const r=run(line("withdrawn")+"\n"+line("qualitative: stable","FY2026Q1 GAAP REVENUE (USD)"));
 assert.deepEqual(r.records.map(x=>[x.kind,x.low,x.high]),[["WITHDRAWN",null,null],["QUALITATIVE",null,null]]);
});
test("PIT and missing provenance fail closed",()=>{
 for(const [extra,reason] of [[{asOf:"2025-12-31T00:00:00Z"},"PIT_FUTURE"],[{acceptedAt:"2026-02-30T00:00:00Z"},"PIT_TIMESTAMP_INVALID"],[{sourceHash:null},"SOURCE_METADATA_INVALID"]]){
 const r=run(line("2"),extra);assert.equal(r.records.length,0);assert.equal(r.unresolved[0].reason,reason);
 }
 assert.equal(run("").unresolved[0].reason,"DOCUMENT_TEXT_MISSING");
});
test("deterministic evidence offsets and provenance",()=>{
 const s=line("2");const text="\n"+s;const r=run(text);assert.deepEqual(r,run(text));
 assert.deepEqual(r.records[0].evidence,{start:1,end:1+s.length,text:s});assert.equal(r.records[0].sourceHash,createHash("sha256").update(text,"utf8").digest("hex"));
});

test("tampered source hash fails closed",()=>{const r=run(line("2"),{sourceHash:"a".repeat(64)});assert.equal(r.records.length,0);assert.equal(r.unresolved[0].reason,"SOURCE_HASH_MISMATCH");});

test("explicit prose and self-contained table row",()=>{
 const r=run("We expect FY2026 GAAP EPS of 1.2 to 1.5 USD/SHARE.\n| Guidance | FY2026Q1 | ADJUSTED | REVENUE | USD MILLION | 12 |");
 assert.deepEqual(r.records.map(x=>[x.periodKey,x.metric,x.low,x.high]),[["FY2026","EPS",1.2,1.5],["FY2026Q1","REVENUE",12,12]]);
 assert.equal(r.unresolved.length,0);
});
test("no inferred table headers or ambiguous prose",()=>{
 const r=run("We expect EPS of 2.\n| EPS | 2 |");assert.equal(r.records.length,0);assert.equal(r.unresolved.length,2);
});
