import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {compareMarketRegimeAnnualD1} from '../scripts/pc-writer/market-regime-2525-readback.mjs';
test('annual comparison bounds, partition and empty read-only results',async()=>{
 const base=mkdtempSync(path.join(tmpdir(),'regime-d1-'));
 try{mkdirSync(path.join(base,'storage'));const db=new DatabaseSync(path.join(base,'storage','core.sqlite'));db.exec('CREATE TABLE market_public_snapshots_v1(snapshot_key TEXT PRIMARY KEY,body TEXT,stored_at INTEGER)');db.close();
 const calls=[];const remote={async query(core,sql,params){assert.equal(core,'core');assert.match(sql,/^SELECT /);calls.push(params);return {results:[]};}};
 const result=await compareMarketRegimeAnnualD1(base,remote,'core','2026-01-01','2026-01-10');
 assert.deepEqual(calls,[['2026-01-01','2026-01-07'],['2026-01-08','2026-01-10']]);assert.equal(result.localCount,0);assert.equal(result.d1Count,0);assert.equal(result.d1Writes,0);
 await assert.rejects(compareMarketRegimeAnnualD1(base,remote,'core','2024-01-01','2026-01-01'),/INVALID_COVERAGE_RANGE/);
 await assert.rejects(compareMarketRegimeAnnualD1(base,{query:async()=>({})},'core','2026-01-01','2026-01-01'),/D1_RESULTS_MISSING/);
 }finally{rmSync(base,{recursive:true,force:true});}
});
