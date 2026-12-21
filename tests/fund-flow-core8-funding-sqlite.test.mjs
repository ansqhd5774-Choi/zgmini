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
