import test from 'node:test';
import assert from 'node:assert/strict';
import {assertCore8Url} from '../scripts/pc-writer/fund-flow-core8-provider.mjs';
import {probeCore8Funding} from '../scripts/pc-writer/fund-flow-core8-isolated-probe.mjs';
const now=Date.parse('2026-12-22T00:00:00Z'),d='2026-12-18';
const op=(operationId,releaseTime)=>({operationId,releaseTime,operationDate:d,operationType:'Repo',operationMethod:'Full Allotment',term:'Overnight',auctionStatus:'Results',totalAmtSubmitted:1000000});
function fixture(failAt=0){
 const calls=[];
 return {calls,fetchImpl:async(url,init)=>{
  calls.push(url);assert.equal(init.redirect,'error');assert.ok(init.signal);
  const u=new URL(url);
  const payload=u.pathname.includes('/sofr/')?{refRates:[{effectiveDate:d,percentRate:4}]}:u.pathname==='/api/rp/results/search.json'?{repo:{operations:[op('a','08:15'),op('b','13:30')]}}:[[d,2]];
  return {ok:calls.length!==failAt,status:calls.length===failAt?503:200,json:async()=>payload};
 }};
}
test('isolated funding probe collects four fixtures and verifies reopened SQLite',async()=>{
 const f=fixture();const r=await probeCore8Funding({now,fetchImpl:f.fetchImpl});
 assert.equal(r.status,'PASS');assert.equal(r.operationalWrites,0);assert.equal(r.publicationAllowed,false);
 assert.equal(r.result.sqliteReopened,true);assert.equal(f.calls.length,4);
 assert.match(r.result.batchSha256,/^[a-f0-9]{64}$/);
 assert.deepEqual(Object.values(r.result.series).map(x=>x.count),[1,1,1,1]);
});
test('isolated funding probe fails closed on provider error',async()=>{
 const f=fixture(2);await assert.rejects(probeCore8Funding({now,fetchImpl:f.fetchImpl}),/CORE8_PROVIDER_HTTP_503/);
 assert.equal(f.calls.length,2);
});

for(const [i,provider,seriesId] of [[1,'NY_FED','SOFR'],[2,'NY_FED','SRF'],[3,'OFR','REPO-DVP_OV_LE30-P'],[4,'OFR','REPO-DVP_OV_G30-P']]){
 test('HTTP 400 identifies '+seriesId,async()=>{
  const f=fixture();let calls=0;
  await assert.rejects(probeCore8Funding({now,fetchImpl:async(url,init)=>{
   const response=await f.fetchImpl(url,init);return ++calls===i?{ok:false,status:400}:response;
  }}),e=>e.code==='CORE8_PROVIDER_HTTP_400'&&e.provider===provider&&e.seriesId===seriesId&&e.httpStatus===400&&e.providerCalls===i);
  assert.equal(calls,i);
 });
}

test('funding endpoints preserve SOFR and OFR and use SRF date search',async()=>{
 const f=fixture();await probeCore8Funding({now,fetchImpl:f.fetchImpl});
 const urls=f.calls.map(x=>new URL(x));
 assert.deepEqual(urls.map(u=>u.pathname),['/api/rates/secured/sofr/search.json','/api/rp/results/search.json','/v1/series/timeseries','/v1/series/timeseries']);
 assert.equal(urls[1].search,urls[0].search);
 assert.equal(urls[1].searchParams.get('endDate'),'2026-12-22');
 assert.deepEqual(urls.slice(2).map(u=>u.searchParams.get('mnemonic')),['REPO-DVP_OV_LE30-P','REPO-DVP_OV_G30-P']);
 assert.throws(()=>assertCore8Url(urls[1].href.replace('/rp/results/','/rp/repo/all/results/')),/CORE8_NYFED_PATH_DENIED/);
});
