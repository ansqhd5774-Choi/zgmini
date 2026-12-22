import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {localDatabase} from '../scripts/pc-writer/local-db.mjs';
import {marketOperationalStore} from '../worker/market-operational-store.mjs';
import {collectCore8Tic,TIC_FRED_IDS} from '../scripts/pc-writer/fund-flow-core8-provider.mjs';
import {parseMonthlyTic,CORE8_TIC_BATCH} from '../scripts/pc-writer/fund-flow-core8-tic-storage.mjs';
import {monthlyTicChanges,scoreTicCore8} from '../lib/market-score/fund-flow-core8-tic.mjs';
import {buildCore8} from '../lib/market-score/fund-flow-core8-r1.mjs';
const asOf='2026-12-22',now=Date.parse(asOf);
const rows=Array.from({length:36},(_,i)=>({observationDate:new Date(Date.UTC(2023,i,1)).toISOString().slice(0,10),value:100+i}));
const payload={observations:rows.map(r=>({date:r.observationDate,value:String(r.value)}))};
test('exact monthly changes, missing month and zero denominator',()=>{
 const a=monthlyTicChanges([{observationDate:'2026-01-01',value:100},{observationDate:'2026-03-01',value:0},{observationDate:'2026-04-01',value:120}],asOf).at(-1);
 assert.equal(a.change1m,null);assert.ok(Math.abs(a.change3m-20)<1e-9);
 assert.equal(monthlyTicChanges([{observationDate:'2026-01-01',value:100},{observationDate:'2026-03-01',value:120}],asOf).at(-1).previous_raw,null);
});
test('duplicate observation month rejected',()=>{
 assert.throws(()=>parseMonthlyTic({observations:[{date:'2026-01-01',value:'1'},{date:'2026-01-02',value:'2'}]},asOf),/CORE8_TIC_DUPLICATE_MONTH/);
});
test('TIC score uses exact matching treasury dates, USD_M and phase1 zero weights',()=>{
 const batch={method:'FUND_FLOW_CORE8_R1',frequency:'monthly',unit:'USD_M',series:Object.fromEntries(TIC_FRED_IDS.map(id=>[id,rows]))};
 const inputs=scoreTicCore8(batch,{asOf});
 assert.equal(inputs.C7_TIC_MFH.raw_value,270);
 assert.deepEqual(scoreTicCore8({...batch,unit:'USD_B'},{asOf}),{});
 const result=buildCore8(inputs,{asOf,mode:'phase1'});
 assert.ok(Number.isFinite(result.rows.C6_TIC_TOTAL_FLOW.score));
 assert.equal(result.rows.C6_TIC_TOTAL_FLOW.weight_effective,0);
 assert.equal(result.rows.C7_TIC_MFH.weight_effective,0);
});
test('TIC SQLite reopen, refresh suppression, partial HTTP failure and invalid unit preserve last good',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'core8-tic-'));const file=join(dir,'core.sqlite');let db=localDatabase(file);
 try{
 let store=marketOperationalStore(db),calls=0;
 const quotaFetch=async()=>{calls++;return {ok:true,json:async()=>payload};};
 assert.equal((await collectCore8Tic({store,quotaFetch,fredApiKey:'fixture',now})).status,'STORED');
 db.close();db=localDatabase(file);store=marketOperationalStore(db);
 const saved=await store.readInput(CORE8_TIC_BATCH);
 assert.equal(saved.body.unit,'USD_M');assert.equal(saved.storedAt,now);
 assert.equal((await collectCore8Tic({store,quotaFetch,fredApiKey:'fixture',now:now+86400000})).status,'SKIPPED_RECENT_BATCH');assert.equal(calls,3);
 let attempts=0;
 await assert.rejects(collectCore8Tic({store,fredApiKey:'fixture',now:now+8*86400000,quotaFetch:async()=>++attempts===1?{ok:true,json:async()=>payload}:{ok:false,status:503}}),/CORE8_PROVIDER_HTTP_503/);
 await assert.rejects(store.writeInput(CORE8_TIC_BATCH,{...saved.body,unit:'USD_B'},now+1000),/INPUT_NOT_VALID/);
 assert.deepEqual(await store.readInput(CORE8_TIC_BATCH),saved);
 }finally{db.close();rmSync(dir,{recursive:true,force:true});}
});
