import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
import {collectAlpacaIncremental} from '../scripts/pc-writer/alpaca-incremental.mjs';
import {collectSectorFearGreedR3EtfIncremental} from '../scripts/pc-writer/sector-fear-greed-r3-etf-incremental.mjs';
import {SECTOR_FEAR_GREED_R3_BENCHMARKS} from '../lib/market-score/sector-fear-greed-r3-rolling.mjs';
const now=Date.parse('2026-10-16T08:00:00Z'),checkedAt='2026-10-15T16:30:00Z';
const write=(base,name,value)=>fs.writeFileSync(path.join(base,name),JSON.stringify(value));
function fixture(t){const base=fs.mkdtempSync(path.join(os.tmpdir(),'sector-cache-'));t.after(()=>fs.rmSync(base,{recursive:true,force:true}));fs.writeFileSync(path.join(base,'providers.env'),'APCA_API_KEY_ID=fixture\nAPCA_API_SECRET_KEY=fixture\n');return base;}
test('retired R10 stock collector never fetches new target dates or changes its saved state',async t=>{
 const base=fixture(t),dir=path.join(base,'asset-r10-alpaca');fs.mkdirSync(dir);
 write(dir,'group-1.json',[{ticker:'ABC'}]);
 write(dir,'incremental-checkpoint.json',{through:'2026-10-14'});
 write(base,'local-asset-bubble-r10-alpaca-collection.json',{checkedAt,storageVerified:true});
 const beforeCheckpoint=fs.readFileSync(path.join(dir,'incremental-checkpoint.json'),'utf8');
 const beforeSaved=fs.readFileSync(path.join(base,'local-asset-bubble-r10-alpaca-collection.json'),'utf8');
 let calls=0;
 const fetchImpl=async()=>{calls++;throw Error('R10_ALPACA_PROVIDER_CALLED');};
 const first=await collectAlpacaIncremental(base,{now,fetchImpl});
 const second=await collectAlpacaIncremental(base,{now:now+1000,fetchImpl});
 assert.deepEqual(first,{status:'EXCLUDED_BY_USER',runRequests:0});
 assert.deepEqual(second,{status:'EXCLUDED_BY_USER',runRequests:0});
 assert.equal(calls,0);
 assert.equal(fs.readFileSync(path.join(dir,'incremental-checkpoint.json'),'utf8'),beforeCheckpoint);
 assert.equal(fs.readFileSync(path.join(base,'local-asset-bubble-r10-alpaca-collection.json'),'utf8'),beforeSaved);
 assert.deepEqual(fs.readdirSync(dir).sort(),['group-1.json','incremental-checkpoint.json']);
 assert.equal(fs.existsSync(path.join(base,'alpaca-quota-ledger.json')),false);
});
test('retired ETF collector never refreshes or retries an expired cache',async t=>{
 const base=fixture(t),name='local-sector-fear-greed-r3-etf-incremental-last-run.json';
 write(base,name,{checkedAt,storageVerified:true,requestEnd:'2026-10-14'});
 const before=fs.readFileSync(path.join(base,name),'utf8');
 let calls=0;const fetchImpl=async()=>{calls++;throw Error('unexpected provider call');};
 for(const at of [now,now+1000,now+21*3600000]){
  const out=await collectSectorFearGreedR3EtfIncremental(base,{now:at,fetchImpl});
  assert.equal(out.status,'EXCLUDED_BY_USER');assert.equal(out.providerRequests,0);
 }
 assert.equal(calls,0);assert.equal(fs.readFileSync(path.join(base,name),'utf8'),before);
 assert.equal(fs.existsSync(path.join(base,'alpaca-quota-ledger.json')),false);
});
test('retired R10 stock collector preserves prior failure without a retry',async t=>{
 const base=fixture(t);fs.mkdirSync(path.join(base,'asset-r10-alpaca'));
 const previous={checkedAt:new Date(now-60000).toISOString(),storageVerified:false};
 write(base,'local-asset-bubble-r10-alpaca-collection.json',previous);
 const stored=fs.readFileSync(path.join(base,'local-asset-bubble-r10-alpaca-collection.json'),'utf8');
 let calls=0;
 const out=await collectAlpacaIncremental(base,{now,fetchImpl:async()=>{calls++;throw Error('R10_ALPACA_PROVIDER_CALLED');}});
 assert.deepEqual(out,{status:'EXCLUDED_BY_USER',runRequests:0});
 assert.equal(calls,0);
 assert.equal(fs.readFileSync(path.join(base,'local-asset-bubble-r10-alpaca-collection.json'),'utf8'),stored);
 assert.deepEqual(fs.readdirSync(path.join(base,'asset-r10-alpaca')),[]);
 assert.equal(fs.existsSync(path.join(base,'alpaca-quota-ledger.json')),false);
});
