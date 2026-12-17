import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {localDatabase} from '../scripts/pc-writer/local-db.mjs';
import {publicFeedStore} from '../worker/public-feed-store.mjs';
import {verifyRotationCandidatePersistence as run} from '../scripts/pc-writer/sector-rotation-r2-activity-sqlite-verify.test-helper.mjs';
import {buildRotationActivityCandidatePayload} from '../scripts/pc-writer/sector-rotation-r2-activity-contract-readonly.mjs';
test('candidate persists across reopen without modifying unrelated feed or replay timestamp',async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'rotation-test-'));
 const file=path.join(dir,'isolated.sqlite');
 const throughDate='2026-12-15',now=Date.parse('2026-12-16T00:00:00Z');
 const payload=buildRotationActivityCandidatePayload(Array.from({length:713},(_,i)=>({date:new Date(Date.parse(throughDate+'T00:00:00Z')-(712-i)*86400000).toISOString().slice(0,10),score:i<40?null:61,status:i<40?'INSUFFICIENT_HISTORY':'READY'})));
 const opts={file,throughDate,now,generate:async()=>({status:'COMPLETE',payload})};
 const inspect=async(fn)=>{const db=localDatabase(file);try{return await fn(publicFeedStore(db),db)}finally{db.close()}};
 try{
  await inspect(async store=>{await store.initialize();await store.writeOutput('sector-fear-greed-r3',{sentinel:true},now-1)});
  assert.equal((await run(opts)).status,'STAGED');
  assert.deepEqual(await inspect(store=>store.readOutput('sector-rotation-index-r2-candidate')),{body:payload,storedAt:now});
  assert.equal((await run({...opts,now:now+86400000})).status,'UNCHANGED');
  assert.equal((await run({...opts,generate:async()=>({status:'DIAGNOSTIC_BLOCKED'})})).status,'BLOCKED');
  await inspect(async(store,db)=>{
   assert.deepEqual(await store.readOutput('sector-rotation-index-r2-candidate'),{body:payload,storedAt:now});
   assert.deepEqual(await store.readOutput('sector-fear-greed-r3'),{body:{sentinel:true},storedAt:now-1});
   assert.equal(await db.prepare("SELECT COUNT(*) AS n FROM public_feed_snapshots_v1 WHERE feed_key=?").bind('sector-rotation-index-r2-candidate').first('n'),2);
  });
 }finally{fs.rmSync(dir,{recursive:true,force:true})}
});
