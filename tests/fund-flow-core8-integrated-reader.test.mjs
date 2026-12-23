import test from 'node:test';
import assert from 'node:assert/strict';
import {readSavedCore8Score} from '../scripts/pc-writer/fund-flow-core8-funding-storage.mjs';
const asOf='2026-12-22';
const storeFor=batches=>({readInput:async key=>batches[key]??null,writeInput:async()=>{throw Error('UNEXPECTED_WRITE');}});
test('integrated Core8 reader preserves missing values and zero weights',async()=>{
 const r=await readSavedCore8Score(storeFor({}),{asOf,mode:'phase1'});
 assert.equal(r.score,null);
 assert.equal(Object.keys(r.rows).length,8);
 for(const row of Object.values(r.rows)){
  assert.equal(row.data_status,'MISSING');assert.equal(row.raw_value,null);assert.equal(row.previous_raw,null);assert.equal(row.weight_effective,0);
  assert.equal(Object.keys(row).length,12);
 }
});
test('integrated Core8 reader normalizes liquidity and excludes future observations',async()=>{
 const series={WALCL:[],WTREGEN:[],RRPONTSYD:[]};
 for(let i=0;i<80;i++){
  const observationDate=new Date(Date.UTC(2026,11,16)-(79-i)*7*86400000).toISOString().slice(0,10);
  for(const [id,value] of Object.entries({WALCL:7000000+i*1000,WTREGEN:800000,RRPONTSYD:100}))series[id].push({observationDate,value});
 }
 series.WALCL.push({observationDate:'2026-12-23',value:99999999});
 const r=await readSavedCore8Score(storeFor({macro:{body:{series}}}),{asOf,mode:'phase1'});
 const c=r.rows.C1_NET_LIQ;
 assert.equal(c.raw_value,6179);assert.equal(c.previous_raw,6178);assert.equal(c.unit,'USD_B');assert.equal(c.observation_date,'2026-12-16');assert.equal(c.release_date,null);
 assert.equal(c.weight_effective,1);assert.equal(Object.values(r.rows).reduce((s,x)=>s+x.weight_effective,0),1);
 assert.equal(r.rows.C8_SHORT_FUNDING.weight_effective,0);
});


test('Core8 production SEC lane only reads stored evidence and never calls SEC HTTP',async()=>{
 const {readFile}=await import('node:fs/promises');
 const source=await readFile(new URL('../scripts/pc-writer/collect-local.mjs',import.meta.url),'utf8');
 const start=source.indexOf('  let core8SecUsd=');
 const end=source.indexOf('  // D247:',start);
 assert.ok(start>=0&&end>start);
 const block=source.slice(start,end);
 assert.doesNotMatch(block,/collectCore8SecUsd|quotaFetch|globalThis\.fetch|sourceUrl/);
 assert.match(block,/readInput\('fundFlowCore8SecUsd'\)/);
 assert.match(block,/REUSED_STORED/);
 assert.match(block,/SKIPPED_SEC_STORED_UNAVAILABLE/);
 assert.match(block,/FAILED_PRESERVE_EXISTING/);
});
