import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {gzipSync} from 'node:zlib';
import {openCore8SavedReader} from '../scripts/pc-writer/fund-flow-core8-saved-reader.mjs';
test('saved reader validates batches and preserves original database bytes',async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'core8-reader-'));
 const file=path.join(dir,'input.sqlite');
 try{
  const db=new DatabaseSync(file);
  db.exec('CREATE TABLE market_input_batches_v1(batch_key TEXT PRIMARY KEY,body TEXT,stored_at INTEGER)');
  const put=db.prepare('INSERT INTO market_input_batches_v1 VALUES(?,?,?)');
  const body={method:'FUND_FLOW_CORE8_R1',series:Object.fromEntries(['WRMFNS','DPSACBW027SBOG'].map(id=>[id,[{observationDate:'2022-01-05',value:10}]]))};
  put.run('fundFlowCore8:2022-01-05','gzip:'+gzipSync(JSON.stringify(body)).toString('base64'),1);
  put.run('fundFlowCore8:2022-01-06','{}',2);
  db.close();
  const before=fs.readFileSync(file);
  const reader=openCore8SavedReader(file);
  try{
   assert.deepEqual(await reader.readInput('fundFlowCore8'),{body,storedAt:1});
   for(const key of ['macro','fundFlows','fundFlowCore8SecUsd','fundFlowCore8Tic','fundFlowCore8Funding'])assert.equal(await reader.readInput(key),null);
   await assert.rejects(reader.readInput('credit'),/CORE8_BACKTEST_KEY/);
   assert.equal(reader.writeInput,undefined);
  }finally{reader.close();}
  assert.deepEqual(fs.readFileSync(file),before);
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
