import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {localDatabase} from '../scripts/pc-writer/local-db.mjs';
import {marketOperationalStore} from '../worker/market-operational-store.mjs';
import {saveFundingBatch,FUNDING_BATCH} from '../scripts/pc-writer/fund-flow-core8-funding-storage.mjs';
test('funding batch survives SQLite reopen and malformed replacement',async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'core8-funding-'));
 const file=path.join(dir,'core.sqlite'),d='2026-12-18',now=Date.parse('2026-12-22T00:00:00Z');
 const op=(id,time)=>({operationId:id,operationDate:d,operationType:'Repo',operationMethod:'Full Allotment',term:'Overnight',auctionStatus:'Results',releaseTime:time,totalAmtSubmitted:1000000});
 const payloads={SOFR:{refRates:[{effectiveDate:d,percentRate:4}]},SRF:{repo:{operations:[op('a','08:15'),op('b','13:30')]}},'REPO-DVP_OV_LE30-P':[[d,1]],'REPO-DVP_OV_G30-P':[[d,2]]};
 const options={now,expectedSessions:()=>['08:15','13:30']};
 let db=localDatabase(file);
 try{
  await saveFundingBatch(marketOperationalStore(db),payloads,options);
  db.close();db=localDatabase(file);
  const store=marketOperationalStore(db),before=await store.readInput(FUNDING_BATCH);
  assert.equal(before.storedAt,now);assert.equal(before.body.series.SRF[0].value,.002);
  await assert.rejects(saveFundingBatch(store,{...payloads,SOFR:{refRates:[]}},{...options,now:now+1000}));
  assert.deepEqual(await store.readInput(FUNDING_BATCH),before);
 }finally{db.close();fs.rmSync(dir,{recursive:true,force:true});}
});

import {collectCore8SecUsd,CORE8_SEC_USD_BATCH} from '../scripts/pc-writer/fund-flow-core8-provider.mjs';
import {scoreSecUsdCore8} from '../lib/market-score/fund-flow-core8-sec-score.mjs';
import {readSavedCore8Score} from '../scripts/pc-writer/fund-flow-core8-funding-storage.mjs';
test('SEC USD batch survives SQLite reopen, failed vintage and Writer calculation',async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'core8-sec-'));
 const file=path.join(dir,'core.sqlite'),now=Date.parse('2026-12-22T00:00:00Z');
 const sourceUrl='https://www.sec.gov/files/2026-12/Flows_12-03-2026.json';
 const payload={'Section.3_Flows_Table.3.1':{metadata:{title:'Aggregate Inflows, Outflows, and Net Flows of Index and Non-Index Funds (USD)'},data:{'all-data':[{name:'All - Net',data:[{name:'2026-10',y:-2000000000},{name:'2026-11',y:3500000000}]}]}}};
 let db=localDatabase(file);
 try{
  const args={store:marketOperationalStore(db),sourceUrl,now,env:{SEC_CONTACT_EMAIL:'test@example.com'},quotaFetch:async()=>({ok:true,json:async()=>payload})};
  await collectCore8SecUsd(args);
  db.close();db=localDatabase(file);
  const store=marketOperationalStore(db),before=await store.readInput(CORE8_SEC_USD_BATCH);
  assert.equal(before.body.rows.at(-1).value,3.5);
  assert.equal(scoreSecUsdCore8(before.body,{asOf:'2026-12-22'}).mom,5.5);
  await assert.rejects(collectCore8SecUsd({...args,store,sourceUrl:'https://www.sec.gov/files/2026-12/Flows_12-04-2026.json',quotaFetch:async()=>({ok:true,json:async()=>({})})}));
  assert.deepEqual(await store.readInput(CORE8_SEC_USD_BATCH),before);
  const result=await readSavedCore8Score(store,{asOf:'2026-12-22',mode:'phase1'});
  assert.equal(result.rows.C4_FUND_NET_FLOW.raw_value,3.5);
  assert.equal(result.rows.C4_FUND_NET_FLOW.previous_raw,-2);
  assert.equal(result.rows.C4_FUND_NET_FLOW.unit,'USD_B');
  assert.equal(result.rows.C4_FUND_NET_FLOW.weight_effective,0);
 }finally{db.close();fs.rmSync(dir,{recursive:true,force:true});}
});
