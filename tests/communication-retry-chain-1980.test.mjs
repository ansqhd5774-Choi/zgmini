import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {requestGrowthCensusJson} from '../lib/market-score/growth-r2-census-request.mjs';
import {requestGrowthBls} from '../lib/market-score/growth-r2-bls-request.mjs';
import {observeCommunicationFetch,providerEndpointFingerprint,appendProviderEndpointEvent,safeCommunicationPaths,effectiveCommunicationCounts,logicalCommunicationIdentity} from '../scripts/pc-writer/provider-endpoint-fingerprint.mjs';
import {classifyCommunication,refreshCommunicationAlerts,warningWindowLaunchSpec} from '../scripts/pc-writer/local-data-alert.mjs';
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

test('credential-independent logical identity distinguishes exact public selector and period',()=>{
 const id=logicalCommunicationIdentity(u,{});
 assert.match(id,/^[a-f0-9]{32}$/);
 assert.equal(id,logicalCommunicationIdentity(u.replace('fixture-private','different-private'),{}));
 assert.notEqual(id,logicalCommunicationIdentity(v,{}));
 assert.notEqual(id,logicalCommunicationIdentity(u.replace('2026','2025'),{}));
 assert.equal(logicalCommunicationIdentity(u+'&unapproved=private',{}),null);
 const bls='https://api.bls.gov/publicAPI/v2/timeseries/data/';
 const opts={method:'POST',body:JSON.stringify({seriesid:['TEST2','TEST1'],startyear:'2025',endyear:'2026',registrationkey:'private'})};
 const other={...opts,body:JSON.stringify({seriesid:['TEST1','TEST2'],startyear:'2025',endyear:'2026',registrationkey:'changed'})};
 assert.equal(logicalCommunicationIdentity(bls,opts),logicalCommunicationIdentity(bls,other));
});
test('different logical requests across separate real collector runs cannot clear prior fault',async()=>{
 const base=fs.mkdtempSync(path.join(os.tmpdir(),'zg-cross-run-'));
 try{
  let cursor=1800000000000,warnings=0;
  const notify=()=>{warnings++;return {status:'TEST_ONLY'}};
  const run=async(url,seq)=>{
   let n=0;
   const obs=observeCommunicationFetch(async()=>{const x=seq[n++];if(x instanceof Error)throw x;return x();},{now:()=>++cursor});
   try{await requestGrowthCensusJson(obs.fetch,url,{}, {wait});}catch(e){assert.equal(e.code,'GROWTH_CENSUS_TRANSPORT_FAILED');}
   appendProviderEndpointEvent(base,{at:new Date(cursor).toISOString(),communicationPaths:obs.finalize()});
   return refreshCommunicationAlerts(base,{now:cursor,notify});
  };
  assert.equal((await run(u,[timeout(),timeout()])).active,1);
  assert.equal((await run(v,[ok])).active,1);
  assert.equal(warnings,1);
  assert.equal((await run(u,[ok])).active,0);
  assert.equal(warnings,1);
  const state=JSON.parse(fs.readFileSync(path.join(base,'data-alert-state.json'),'utf8'));
  assert.equal(state.events.filter(e=>e.status==='COMMUNICATION_RECOVERED').length,1);
  assert.equal(JSON.stringify(state).includes('fixture-private'),false);
 }finally{fs.rmSync(base,{recursive:true,force:true});}
});
test('legacy mixed receipt is not retroactively recovered by unrelated scoped success',async()=>{
 const base=fs.mkdtempSync(path.join(os.tmpdir(),'zg-legacy-scope-'));
 try{
  const fp=providerEndpointFingerprint(u),at=1800000000000;
  appendProviderEndpointEvent(base,{at:new Date(at).toISOString(),communicationPaths:{[fp.host]:{[fp.id]:{requests:2,statuses:{'200':1,TIMEOUT:1},observedAt:at}}}});
  const notify=()=>({status:'TEST_ONLY'});
  assert.equal(refreshCommunicationAlerts(base,{now:at,notify}).active,1);
  const f=fixture([ok]);await requestGrowthCensusJson(f.fetchImpl,v,{}, {wait});
  appendProviderEndpointEvent(base,{at:new Date(f.at).toISOString(),communicationPaths:f.observer.finalize()});
  assert.equal(refreshCommunicationAlerts(base,{now:f.at,notify}).active,1);
 }finally{fs.rmSync(base,{recursive:true,force:true});}
});

test('unrelated successful receipt does not make old fault observation look recent; replay stays idempotent',async()=>{
 const base=fs.mkdtempSync(path.join(os.tmpdir(),'zg-fault-time-'));
 try{
  const fp=providerEndpointFingerprint(u),key=fp.host+':'+fp.id,a=logicalCommunicationIdentity(u,{}),b=logicalCommunicationIdentity(v,{}),t=1800000000000;
  const append=(id,at,status,body)=>appendProviderEndpointEvent(base,{at:new Date(at).toISOString(),communicationPaths:{[fp.host]:{[fp.id]:{requests:1,statuses:{[status]:1},observedAt:at,logicalRequests:[{id,at,complete:true,attempts:[{status,body}]}]}}}});
  let warnings=0;const notify=()=>{warnings++;return {status:'TEST_ONLY'}};
  const refresh=at=>refreshCommunicationAlerts(base,{now:at,notify});
  const state=()=>JSON.parse(fs.readFileSync(path.join(base,'data-alert-state.json'),'utf8'));
  append(a,t,'TIMEOUT','NOT_READ');refresh(t);
  append(b,t+500,'200','OK');refresh(t+500);
  assert.equal(state().active[key].lastSeen,t);
  assert.equal(state().communicationSeen[key].at,t);
  const before=state();refresh(t+500);assert.deepEqual(state(),before);
  append(a,t+1000,'200','OK');refresh(t+1000);
  assert.equal(state().active[key],undefined);assert.equal(state().communicationSeen[key].at,t+1000);assert.equal(warnings,1);
 }finally{fs.rmSync(base,{recursive:true,force:true});}
});

test('warning view uses fixed installed script, scoped mutex identity and literal arguments',()=>{
 const a=warningWindowLaunchSpec(path.join(os.tmpdir(),'zg-warning-a'),{systemRoot:'fixture-system'});
 const same=warningWindowLaunchSpec(path.join(os.tmpdir(),'zg-warning-a'),{systemRoot:'fixture-system'});
 const other=warningWindowLaunchSpec(path.join(os.tmpdir(),'zg-warning-b'),{systemRoot:'fixture-system'});
 assert.deepEqual(a,same);assert.notEqual(a.args.at(-1),other.args.at(-1));
 assert.match(a.args.at(-1),/^[a-f0-9]{64}$/);
 assert.equal(a.args[4],'-File');assert.equal(path.basename(a.args[5]),'local-data-alert-window.ps1');
 assert.equal(a.args[6],'-StatePath');assert.equal(path.basename(a.args[7]),'data-alert-state.json');
 assert(!a.args.some(x=>/Bypass|EncodedCommand/i.test(x)));
 const source=fs.readFileSync(new URL('../scripts/pc-writer/local-data-alert-window.ps1',import.meta.url),'utf8');
 assert.match(source,/WaitOne\(0\)/);assert.match(source,/Get-Content -LiteralPath \$StatePath/);
 assert.match(source,/\$rows.Count -ne \$failed.Count/);assert.match(source,/\$rows.Count -eq 0\)\{\$form.Close\(\);return\}/);
 assert.doesNotMatch(source,/\b(?:Stop-Process|Invoke-WebRequest|Invoke-Expression|Set-ExecutionPolicy|Set-Content|Remove-Item)\b/);
});
