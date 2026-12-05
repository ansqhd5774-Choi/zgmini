import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {requestGrowthCensusJson} from '../lib/market-score/growth-r2-census-request.mjs';
import {requestGrowthBls} from '../lib/market-score/growth-r2-bls-request.mjs';
import {observeCommunicationFetch,providerEndpointFingerprint,appendProviderEndpointEvent,safeCommunicationPaths,effectiveCommunicationCounts} from '../scripts/pc-writer/provider-endpoint-fingerprint.mjs';
import {classifyCommunication,refreshCommunicationAlerts} from '../scripts/pc-writer/local-data-alert.mjs';
const u='https://api.census.gov/data/timeseries/eits/m3?category_code=MDM&time=2026&key=fixture-private',v=u.replace('MDM','MTM');
const marker=Symbol.for('zgmini.communication.retry-attempt.v1');
const timeout=()=>new DOMException('fixture-private','TimeoutError');
const ok=()=>Response.json([['cell_value'],['123']]);
const wait=async()=>{};
function fixture(sequence){
 let n=0,at=1800000000000;
 const observer=observeCommunicationFetch(async(input,init)=>{
  assert.equal(init?.[marker],undefined,'private marker never reaches network');
  const x=sequence[n++];if(x instanceof Error)throw x;return typeof x==='function'?x():x;
 },{now:()=>++at});
 const fetchImpl=(input,init)=>observer.fetch(input,{...init,signal:AbortSignal.timeout(20000)});
 const row=(url=u,method='GET')=>{const f=providerEndpointFingerprint(url,{method});return observer.finalize()[f.host][f.id];};
 return {observer,fetchImpl,row,get calls(){return n},get at(){return at}};
}
test('Census actual retry recovery retains raw timeout, no additional provider requests or warnings',async()=>{
 const f=fixture([timeout(),ok]);const result=await requestGrowthCensusJson(f.fetchImpl,u,{}, {wait});
 assert.equal(result.requestCount,2);assert.equal(f.calls,2);
 const row=f.row();assert.deepEqual(row.statuses,{'200':1,TIMEOUT:1});
 assert.equal(classifyCommunication(row),'OK');assert.deepEqual(effectiveCommunicationCounts(row),{requests:1,statuses:{'200':1}});
 assert.equal(JSON.stringify(f.observer.finalize()).includes('fixture-private'),false);
 const base=fs.mkdtempSync(path.join(os.tmpdir(),'zg-retry-evidence-'));
 try{
  appendProviderEndpointEvent(base,{at:new Date(f.at).toISOString(),communicationPaths:f.observer.paths});
  let warnings=0;const notify=()=>{warnings++;return {status:'TEST_ONLY'}};
  assert.equal(refreshCommunicationAlerts(base,{now:f.at,notify}).active,0);assert.equal(warnings,0);
  const log=JSON.parse(fs.readFileSync(path.join(base,'provider-endpoint-events.jsonl'),'utf8').trim());
  const fp=providerEndpointFingerprint(u);
  assert.deepEqual(log.communicationPaths[fp.host][fp.id].statuses,{'200':1,TIMEOUT:1});
  assert.equal(classifyCommunication(log.communicationPaths[fp.host][fp.id]),'OK');
 }finally{fs.rmSync(base,{recursive:true,force:true});}
});
test('same endpoint different logical query failure is not cleared by another query success',async()=>{
 const f=fixture([timeout(),timeout(),ok]);
 await assert.rejects(requestGrowthCensusJson(f.fetchImpl,u,{}, {wait}));
 await requestGrowthCensusJson(f.fetchImpl,v,{}, {wait});
 assert.equal(f.calls,3);assert.equal(classifyCommunication(f.row()),'FAILED');
});
test('persistent timeout remains failed, no extra retry',async()=>{
 const f=fixture([timeout(),timeout()]);
 await assert.rejects(requestGrowthCensusJson(f.fetchImpl,u,{}, {wait}));
 assert.equal(f.calls,2);assert.equal(classifyCommunication(f.row()),'FAILED');
});
test('body timeout after HTTP header 200 stays transport failure when retry fails',async()=>{
 const bodyFailure=()=>({status:200,ok:true,text:async()=>{throw timeout();}});
 const f=fixture([bodyFailure,bodyFailure]);
 await assert.rejects(requestGrowthCensusJson(f.fetchImpl,u,{}, {wait}));
 assert.deepEqual(f.row().statuses,{'200':2});
 assert.equal(classifyCommunication(f.row()),'FAILED');assert.equal(effectiveCommunicationCounts(f.row()).statuses.TIMEOUT,1);
});
test('body timeout then full body success recovers',async()=>{
 const bodyFailure=()=>({status:200,ok:true,text:async()=>{throw timeout();}});
 const f=fixture([bodyFailure,ok]);
 await requestGrowthCensusJson(f.fetchImpl,u,{}, {wait});
 assert.equal(f.calls,2);assert.equal(classifyCommunication(f.row()),'OK');
});
test('quota rejection outside transport observer cannot falsely complete retry chain',async()=>{
 const f=fixture([timeout()]);let calls=0;
 const fetchImpl=(input,init)=>++calls===1?f.fetchImpl(input,init):Promise.reject(Object.assign(Error('quota'),{code:'PROVIDER_QUOTA_GUARD'}));
 await assert.rejects(requestGrowthCensusJson(fetchImpl,u,{}, {wait}),e=>e.code==='PROVIDER_QUOTA_GUARD');
 assert.equal(f.calls,1);assert.equal(f.row().retryChains,undefined);assert.equal(classifyCommunication(f.row()),'FAILED');
});
test('BLS existing POST retry evidence with actual body retains raw 503',async()=>{
 const f=fixture([()=>new Response('{}',{status:503}),()=>Response.json({status:'REQUEST_SUCCEEDED',Results:{series:[{seriesID:'TEST',data:[{period:'M01',year:'2026',value:'1'}]}]}})]);
 const result=await requestGrowthBls({ids:['TEST'],startYear:2026,endYear:2026,fetchImpl:f.fetchImpl,wait});
 assert.equal(result.requestCount,2);assert.equal(f.calls,2);
 const row=f.row('https://api.bls.gov/publicAPI/v2/timeseries/data/','POST');
 assert.deepEqual(row.statuses,{'200':1,'503':1});assert.equal(classifyCommunication(row),'OK');
});
test('legacy mixed raw receipt remains failed, cannot invent past recovery',()=>{
 assert.equal(classifyCommunication({requests:2,statuses:{'200':1,TIMEOUT:1}}),'FAILED');
});
test('overlapping or malformed retry proof cannot consume same raw attempt twice',()=>{
 const row={requests:2,statuses:{'200':1,TIMEOUT:1},retryChains:[[{status:'TIMEOUT',body:'NOT_READ'},{status:'200',body:'OK'}],[{status:'200',body:'OK'}]]};
 assert.equal(classifyCommunication(row),'FAILED');
 const bad={...row,retryChains:[[{status:'TIMEOUT',body:'NOT_READ',private:'fixture-private'},{status:'200',body:'OK'}]],observedAt:1800000000000};
 const fp=providerEndpointFingerprint(u);const safe=safeCommunicationPaths({[fp.host]:{[fp.id]:bad}});
 assert.equal(safe[fp.host][fp.id].retryChains,undefined);assert(!JSON.stringify(safe).includes('fixture-private'));
});
test('state read failure never overwrites corrupt or missing established state',()=>{
 const base=fs.mkdtempSync(path.join(os.tmpdir(),'zg-state-read-'));
 try{
  const state=path.join(base,'data-alert-state.json'),status=path.join(base,'data-alert-status.txt');
  fs.writeFileSync(state,'{invalid');fs.writeFileSync(status,'prior active');
  assert.throws(()=>refreshCommunicationAlerts(base),/COMMUNICATION_STATE_READ_FAILED/);
  assert.equal(fs.readFileSync(state,'utf8'),'{invalid');
  assert.equal(fs.readFileSync(status,'utf8'),'prior active');
  fs.unlinkSync(state);assert.throws(()=>refreshCommunicationAlerts(base),/COMMUNICATION_STATE_MISSING/);
  assert.equal(fs.existsSync(state),false);
 }finally{fs.rmSync(base,{recursive:true,force:true});}
});

test('body failure survives a quota-rejected retry with no second transport',async()=>{
 const bodyFailure=()=>({status:200,ok:true,text:async()=>{throw timeout();}});
 const f=fixture([bodyFailure]);let calls=0;
 const fetchImpl=(input,init)=>++calls===1?f.fetchImpl(input,init):Promise.reject(Object.assign(Error('quota'),{code:'PROVIDER_QUOTA_GUARD'}));
 await assert.rejects(requestGrowthCensusJson(fetchImpl,u,{}, {wait}),e=>e.code==='PROVIDER_QUOTA_GUARD');
 assert.equal(f.calls,1);assert.deepEqual(f.row().statuses,{'200':1});
 assert.equal(classifyCommunication(f.row()),'FAILED');
});
test('incomplete proof cannot make raw normal appear verified, confirmed failure still dominates',()=>{
 assert.equal(classifyCommunication({requests:1,statuses:{'200':1},retryEvidenceIncomplete:true}),'UNKNOWN');
 assert.equal(classifyCommunication({requests:1,statuses:{TIMEOUT:1},retryEvidenceIncomplete:true}),'FAILED');
});
