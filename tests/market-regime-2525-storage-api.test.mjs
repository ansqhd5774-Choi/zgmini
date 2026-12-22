import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {localDatabase} from '../scripts/pc-writer/local-db.mjs';
import {marketOperationalStore,storedMarketResponse} from '../worker/market-operational-store.mjs';
import {marketOperationalStore as candidateStore,storedMarketResponse as candidateResponse} from '../worker/candidate-market-operational-store.mjs';
import {fullMarket} from './helpers/validated-market-fixtures.mjs';
import {projectMarketRegime} from '../lib/market-score/market-regime-2525.mjs';
test('existing SQLite writer and both public response paths preserve additive regime and scores',async t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'regime-2525-')),db=localDatabase(path.join(dir,'core.sqlite'));
 t.after(()=>{db.close();fs.rmSync(dir,{recursive:true,force:true});});
 const store=marketOperationalStore(db);
 const row=i=>{const now=Date.UTC(2026,0,i+1,12),date=new Date(now).toISOString().slice(0,10);return {now,body:{...fullMarket(40+i,date),updatedAt:new Date(now).toISOString()}}};
 for(let i=0;i<12;i++){const x=row(i);await store.writeScore(x.body,x.now);}
 const {now,body}=row(12),history=await store.readScoreHistory(),before=structuredClone(body);
 body.marketRegime=projectMarketRegime(history,body,now);
 assert.equal(body.marketRegime.status,'READY');
 assert.deepEqual(body.overall,before.overall);assert.deepEqual(body.domains,before.domains);
 await store.writeScore(body,now);
 assert.deepEqual((await store.readScore()).body.marketRegime,body.marketRegime);
 for(const [s,response] of [[store,storedMarketResponse],[candidateStore(db),candidateResponse]]){
  for(const accept of ['application/json','application/x-ndjson']){
   const result=await response(new Request('https://zgmini.kr/api/market-score',{headers:{accept}}),{store:s,now});
   assert.equal(result.status,200);
   const parsed=await result.json(),out=accept.includes('ndjson')?parsed.body:parsed;
   assert.deepEqual(out.marketRegime,body.marketRegime);assert.equal(out.overall.score,before.overall.score);
  }
 }
 const future=row(13);await store.writeScore(future.body,future.now);
 assert.deepEqual(projectMarketRegime(await store.readScoreHistory(),before,now),body.marketRegime);
});
