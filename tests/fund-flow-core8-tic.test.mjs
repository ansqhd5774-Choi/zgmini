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
import {parseCore8Fred} from '../scripts/pc-writer/fund-flow-core8-storage.mjs';
import {validMarketInput} from '../worker/market-input-validation.mjs';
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

test('acquisition retains pre-2020 history while each calculation keeps its five-year window',()=>{
 const full=Array.from({length:156},(_,i)=>({date:new Date(Date.UTC(2014,i,1)).toISOString().slice(0,10),value:String(100+i)}));
 const all=parseMonthlyTic({observations:full},asOf);
 assert.equal(all.length,156);assert.equal(all[0].observationDate,'2014-01-01');
 assert.equal(parseCore8Fred({observations:full},asOf)[0].observationDate,'2022-01-01','weekly collector default is unchanged');
 const make=series=>({method:'FUND_FLOW_CORE8_R1',frequency:'monthly',unit:'USD_M',series:Object.fromEntries(TIC_FRED_IDS.map(id=>[id,series]))});
 const batch=make(all);
 assert.equal(validMarketInput(CORE8_TIC_BATCH,batch),true);
 const old=scoreTicCore8(batch,{asOf:'2020-03-31'});
 assert.equal(old.C6_TIC_TOTAL_FLOW.observation_date,'2020-03-01');
 assert.equal(old.C6_TIC_TOTAL_FLOW.raw_value,174);
 assert.ok(Number.isFinite(buildCore8(old,{asOf:'2020-03-31',mode:'core'}).rows.C6_TIC_TOTAL_FLOW.score));
 assert.deepEqual(scoreTicCore8(batch,{asOf}),scoreTicCore8(make(all.slice(-60)),{asOf}),'current scoring must not change');
 const tooLong=Array.from({length:1201},(_,i)=>({date:new Date(Date.UTC(1900,i,1)).toISOString().slice(0,10),value:'1'}));
 assert.throws(()=>parseMonthlyTic({observations:tooLong},asOf),/CORE8_TIC_HISTORY_LIMIT/);
 assert.equal(validMarketInput(CORE8_TIC_BATCH,make(tooLong.map(r=>({observationDate:r.date,value:1})))),false);
});

test('conflicting duplicate dates in old history cannot be silently retained',()=>{
 assert.throws(()=>parseMonthlyTic({observations:[{date:'2015-01-01',value:'1'},{date:'2015-01-01',value:'2'},{date:'2026-01-01',value:'3'}]},asOf),/CORE8_CONFLICTING_OBSERVATION/);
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
