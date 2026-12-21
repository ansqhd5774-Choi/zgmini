import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {localDatabase} from '../scripts/pc-writer/local-db.mjs';
import {marketOperationalStore} from '../worker/market-operational-store.mjs';
import {saveCore8FredCandidate,inspectCore8SavedInputs,CORE8_BATCH} from '../scripts/pc-writer/fund-flow-core8-storage.mjs';
test('Core8 independent SQLite roundtrip preserves prior valid batch',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'core8-'));const db=localDatabase(join(dir,'core.sqlite'));
 try{
 const store=marketOperationalStore(db);
 const now=Date.parse('2026-12-22T00:00:00Z');
 const payload={units:'lin',observations:[{date:'2026-12-16',value:'123.5'}]};
 await saveCore8FredCandidate(store,{WRMFNS:payload,DPSACBW027SBOG:payload},now);
 const saved=await store.readInput(CORE8_BATCH);
 assert.equal(saved.body.series.WRMFNS[0].value,123.5);
 assert.equal(saved.storedAt,now);
 await assert.rejects(store.writeInput(CORE8_BATCH,{method:'FUND_FLOW_CORE8_R1',series:{}},now),/INPUT_NOT_VALID/);
 assert.deepEqual(await store.readInput(CORE8_BATCH),saved);
 const inputs=await inspectCore8SavedInputs(store);
 assert.equal(inputs.series.WRMFNS[0].value,123.5);
 assert.deepEqual(inputs.evidence.WALCL,{count:0,storedAt:null});
 }finally{db.close();rmSync(dir,{recursive:true,force:true});}
});
