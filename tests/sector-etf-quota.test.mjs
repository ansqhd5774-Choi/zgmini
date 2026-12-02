import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createQuotaFetch} from '../scripts/pc-writer/quota-fetch.mjs';
import {collectSectorFearGreedR3EtfIncremental} from '../scripts/pc-writer/sector-fear-greed-r3-etf-incremental.mjs';
import {SECTOR_FEAR_GREED_R3_BENCHMARKS as tickers} from '../lib/market-score/sector-fear-greed-r3-rolling.mjs';

const now=Date.parse('2026-10-17T04:00:00Z');
const url='https://data.alpaca.markets/v2/stocks/bars?symbols=SPY';
const rawName='local-sector-fear-greed-r3-etf-incremental.json';
const bars=Object.fromEntries(tickers.map(ticker=>[ticker,[
 {t:'2026-10-09T04:00:00Z',c:100,v:10},
 {t:'2026-10-16T04:00:00Z',c:102,v:20},
]]));

function withFixture(fn){
 const base=fs.mkdtempSync(path.join(os.tmpdir(),'zgmini-sector-etf-quota-'));
 fs.writeFileSync(path.join(base,'providers.env'),'APCA_API_KEY_ID=MOCK_ONLY\nAPCA_API_SECRET_KEY=MOCK_ONLY\n');
 fs.writeFileSync(path.join(base,'local-sector-fear-greed-r1-iex-price-history.json'),JSON.stringify({
  series:Object.fromEntries(tickers.map(t=>[t,[{date:'2026-10-09',close:100,volume:10}]])),
 }));
 const previous='{"verified":"previous-raw"}';
 fs.writeFileSync(path.join(base,rawName),previous);
 return Promise.resolve().then(()=>fn(base,previous)).finally(()=>fs.rmSync(base,{recursive:true,force:true}));
}

for(const protectedFetch of [false,true])test('retired ETF collector denies even injected fetch: '+protectedFetch,()=>withFixture(async(base,previous)=>{
 let calls=0;
 const before=fs.readdirSync(base).sort();
 const result=await collectSectorFearGreedR3EtfIncremental(base,{fetchImpl:async()=>{calls++;throw Error('unexpected network');},fetchAlreadyQuotaProtected:protectedFetch,now});
 assert.equal(result.status,'EXCLUDED_BY_USER');
 assert.equal(result.providerRequests,0);assert.equal(calls,0);
 assert.equal(fs.readFileSync(path.join(base,rawName),'utf8'),previous);
 assert.deepEqual(fs.readdirSync(base).sort(),before);
}));
