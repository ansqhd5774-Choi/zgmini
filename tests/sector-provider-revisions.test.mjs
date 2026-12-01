import test from 'node:test';import assert from 'node:assert/strict';
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
import {mergeSectorFearGreedR3StockRows,SECTOR_FEAR_GREED_R3_BENCHMARKS as tickers} from '../lib/market-score/sector-fear-greed-r3-rolling.mjs';
import {collectSectorFearGreedR3EtfIncremental} from '../scripts/pc-writer/sector-fear-greed-r3-etf-incremental.mjs';
const bar=(date,volume)=>({ticker:'AAL',tradeDate:date,currentClose:12.29,currentVolume:volume,source:'ALPACA',feed:'iex',adjustmentStatus:'split'});
test('later official stock batches accept corrected volume and advance to the next session',()=>{
 const first=[bar('2026-10-15',2370556)],next=[bar('2026-10-15',2893589),bar('2026-10-16',3000000)];
 const merged=mergeSectorFearGreedR3StockRows([first,next],{allowProviderRevisions:true});
 assert.equal(merged.length,2);assert.equal(merged[0].currentVolume,2893589);assert.equal(first[0].currentVolume,2370556);
 assert.throws(()=>mergeSectorFearGreedR3StockRows([first,next]),/STOCK_CONFLICT/);
 assert.throws(()=>mergeSectorFearGreedR3StockRows([[...first,next[0]]],{allowProviderRevisions:true}),/STOCK_CONFLICT/);
 assert.throws(()=>mergeSectorFearGreedR3StockRows([first,[{...next[0],feed:'sip'}]],{allowProviderRevisions:true}),/STOCK_CONFLICT/);
});
test('three successive stock revisions advance without losing earlier sessions',()=>{
 const sets=[['2026-10-14',10],['2026-10-15',20],['2026-10-16',30]].map(([date,volume],i)=>[bar('2026-10-13',100+i),bar(date,volume)]);
 const out=mergeSectorFearGreedR3StockRows(sets,{allowProviderRevisions:true});
 assert.deepEqual(out.map(r=>r.tradeDate),['2026-10-13','2026-10-14','2026-10-15','2026-10-16']);assert.equal(out[0].currentVolume,102);
});
test('retired ETF collector preserves historical raw and revision archives',async t=>{
 const base=fs.mkdtempSync(path.join(os.tmpdir(),'sector-revisions-'));t.after(()=>fs.rmSync(base,{recursive:true,force:true}));
 const file='local-sector-fear-greed-r3-etf-incremental.json',archive=path.join(base,'sector-etf-revisions');
 fs.mkdirSync(archive);fs.writeFileSync(path.join(archive,'historical.json'),'{"old":true}');
 fs.writeFileSync(path.join(base,file),JSON.stringify({source:'ALPACA_IEX',series:{SPY:[{date:'2026-10-15',close:101,volume:12}]}}));
 const before=fs.readFileSync(path.join(base,file),'utf8');
 let calls=0;
 for(const now of [Date.parse('2026-10-17T04:00:00Z'),Date.parse('2026-10-18T04:00:00Z')]){
  const out=await collectSectorFearGreedR3EtfIncremental(base,{now,fetchImpl:async()=>{calls++;throw Error('unexpected fetch');}});
  assert.equal(out.status,'EXCLUDED_BY_USER');assert.equal(out.providerRequests,0);
 }
 assert.equal(calls,0);assert.equal(fs.readFileSync(path.join(base,file),'utf8'),before);
 assert.deepEqual(fs.readdirSync(archive),['historical.json']);
 assert.equal(fs.readFileSync(path.join(archive,'historical.json'),'utf8'),'{"old":true}');
});
