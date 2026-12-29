import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {summarizeStoredReplay,replayStoredCompanyV4} from '../scripts/research/company-v4-stored-replay.mjs';
const fixture=()=>({symbol:'IONQ',cik:'0001824920',asOfDay:'2026-12-28',evaluation:{status:'PARTIAL',finalScore:46.01},targetPrice:{target_price:22.79},snapshot:{sec_public_facts_json:JSON.stringify({cash:279.5,ocf:-120,capex:0})},marketSource:'FIXTURE',peerUniverseCount:40,quarterSeriesCount:8,quarterTargetCount:8,financialPeriodCounts:{Q:8,Y:4},form4:{status:'MISSING'},sql:'INSERT INTO company_scores_v4 (final_score) VALUES (46.01);'});
test('stored replay projects only public summary and computes existing runway and band',()=>{
 const out=summarizeStoredReplay(fixture());
 assert.equal(out.finalScore,46.01);assert.equal(out.targetPrice,22.79);
 assert.equal(out.fcfRunwayMonths,27.95);assert.equal(out.forbiddenCount,0);
 assert.equal(out.publicationAllowed,false);assert.equal(out.form4Status,'MISSING');
 assert.equal(Object.hasOwn(out,'sql'),false);assert.equal(Object.hasOwn(out,'snapshot'),false);
});
test('stored replay rejects forbidden public keys in facts, target and SQL',()=>{
 for(const mutate of [x=>x.snapshot.sec_public_facts_json='{"market_cap":1}',x=>x.targetPrice.upside=1,x=>x.sql='INSERT INTO t (ev_to_sales) VALUES (1);']){
  const x=fixture();mutate(x);assert.throws(()=>summarizeStoredReplay(x),/V4_PUBLIC_FORBIDDEN_KEYS/);
 }
});
test('missing stored root or data fails closed without network fallback',async t=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'v4-replay-'));
 const original=globalThis.fetch;let calls=0;
 globalThis.fetch=async()=>{calls++;throw Error('NETWORK_FORBIDDEN');};
 t.after(()=>{globalThis.fetch=original;fs.rmSync(root,{recursive:true,force:true});});
 await assert.rejects(replayStoredCompanyV4(null),/V4_STORED_ROOT_REQUIRED/);
 await assert.rejects(replayStoredCompanyV4(root,'IONQ'),/ENOENT/);
 assert.equal(calls,0);
});
