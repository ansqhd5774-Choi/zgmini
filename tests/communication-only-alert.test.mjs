import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {observeCommunicationFetch,appendProviderEndpointEvent,providerEndpointFingerprint,readProviderEndpointEvents} from '../scripts/pc-writer/provider-endpoint-fingerprint.mjs';
import {classifyCommunication,refreshCommunicationAlerts,alertCollectionReport,updateDataAlert} from '../scripts/pc-writer/local-data-alert.mjs';
import {appendCollectionEvent} from '../scripts/pc-writer/collection-events.mjs';
import {assessFedResource,assessFedHistoryResource,safeResourceAssessment} from '../lib/collection-resource-assessment.mjs';

const url='https://apps.bea.gov/api/data?key=fixture-private',other='https://api.stlouisfed.org/fred/series/observations';
const key=u=>{const x=providerEndpointFingerprint(u);return x.host+':'+x.id};
const time=1800000000000;
const coreCycleId='123e4567-e89b-42d3-a456-426614174000';
function fixture(){
 const base=fs.mkdtempSync(path.join(os.tmpdir(),'zgmini-comm-only-'));
 let now=time,warnings=0;
 const notify=()=>{warnings++;return {status:'TEST_ONLY'}};
 const refresh=()=>refreshCommunicationAlerts(base,{now,notify});
 const state=()=>JSON.parse(fs.readFileSync(path.join(base,'data-alert-state.json'),'utf8'));
 const record=async(u,results,at=++now)=>{
  let n=0;
  const observer=observeCommunicationFetch(async()=>{
   const x=results[n++];if(x instanceof Error)throw x;
   return {status:x};
  },{now:()=>at});
  for(const x of results){if(x instanceof Error)await assert.rejects(observer.fetch(u),e=>e===x);else assert.equal((await observer.fetch(u)).status,x);}
  appendProviderEndpointEvent(base,{at:new Date(at).toISOString(),coreCycleId,communicationPaths:observer.paths});
 };
 return {base,refresh,state,record,notify,setNow(value){now=value;},get warnings(){return warnings},close(){fs.rmSync(base,{recursive:true,force:true});}};
}
test('pure communication classifier rejects unknown and incomplete evidence',()=>{
 for(const [requests,statuses,expected] of [
  [1,{200:1},'OK'],[1,{204:1},'OK'],[1,{304:1},'OK'],[1,{302:1},'UNKNOWN'],
  [1,{401:1},'FAILED'],[1,{403:1},'FAILED'],[1,{429:1},'FAILED'],[1,{503:1},'FAILED'],
  [1,{TIMEOUT:1},'FAILED'],[1,{NETWORK_ERROR:1},'FAILED'],[1,{UNKNOWN:1},'UNKNOWN'],
  [1,{PROVIDER_QUOTA_GUARD:1},'UNKNOWN'],[0,{},'UNKNOWN'],[2,{200:1},'UNKNOWN'],
  [2,{200:1,503:1},'FAILED'],[2,{200:1,UNKNOWN:1},'UNKNOWN'],
  [1,{200:2,503:-1},'UNKNOWN']
 ])assert.equal(classifyCommunication({requests,statuses}),expected,JSON.stringify(statuses));
});
test('raw HTTP failures are record-only; no fake recovery from cache or unrelated endpoint',async()=>{
 const f=fixture();try{
  await f.record(url,[503]);f.refresh();assert.equal(f.warnings,0);assert(f.state().active[key(url)]);
  await f.record(url,[503]);f.refresh();assert.equal(f.warnings,0);
  alertCollectionReport(f.base,{job:'consumption',status:'SOURCE_FAILED',reason:'R5_INPUT_INCOMPLETE'},f.notify);
  updateDataAlert(f.base,{key:'publication',failed:true},f.notify);
  updateDataAlert(f.base,{key:'collection',failed:false},f.notify);
  await f.record(other,[200]);f.refresh();assert(f.state().active[key(url)]);
  f.refresh();assert.equal(f.warnings,0);
  await f.record(url,[200],time);f.refresh();assert(f.state().active[key(url)]);
  await f.record(url,[200]);f.refresh();assert.deepEqual(f.state().active,{});
  assert.equal(f.state().events.at(-1).status,'COMMUNICATION_RECOVERED');
  alertCollectionReport(f.base,{job:'consumption',status:'SOURCE_FAILED',reason:'R5_INPUT_INCOMPLETE'},f.notify);
  f.refresh();assert.deepEqual(f.state().active,{});assert.equal(f.warnings,0);
  await f.record(url,[429]);f.refresh();assert.equal(f.warnings,0);
  const log=fs.readFileSync(path.join(f.base,'provider-endpoint-events.jsonl'),'utf8');
  assert(!log.includes('fixture-private'));assert(!log.includes('/api/data'));
 }finally{f.close();}
});
test('network rejection evidence is explicit, unknown local error is never transport failure',async()=>{
 const f=fixture();try{
  const local=Object.assign(new Error('fixture-private'),{code:'PROVIDER_QUOTA_GUARD'});
  const cancelled=Object.assign(new Error('cancelled'),{name:'AbortError'});
  await f.record(url,[local,cancelled]);f.refresh();assert.equal(f.warnings,0);
  const dns=Object.assign(new TypeError('fixture-private'),{cause:{code:'ENOTFOUND'}});
  await f.record(url,[dns]);f.refresh();assert.equal(f.warnings,0);assert.equal(f.state().active[key(url)].detail,'NETWORK_ERROR');
  await f.record(url,[cancelled,200]);f.refresh();assert(f.state().active[key(url)]);
  await f.record(url,[200]);f.refresh();assert.deepEqual(f.state().active,{});
  const timeout=Object.assign(new Error('fixture-private'),{name:'TimeoutError'});
  await f.record(url,[timeout]);f.refresh();assert.equal(f.warnings,0);assert.equal(f.state().active[key(url)].detail,'TIMEOUT');
 }finally{f.close();}
});
test('legacy warnings are retired without invented recovery and keep operational recovery history',()=>{
 const f=fixture();try{
  const legacy={version:2,active:{consumption:{since:time-10,lastSeen:time-5,label:'소비'},publication:{since:time-10,label:'시장 점수 게시'}},pending:{},events:[{at:time-10,key:'consumption',status:'FAILED_BLOCKED'}]};
  fs.writeFileSync(path.join(f.base,'data-alert-state.json'),JSON.stringify(legacy));
  f.refresh();const s=f.state();
  assert.deepEqual(s.active,{});assert.deepEqual(s.legacyActive,legacy.active);assert(s.recoveryActive.consumption);
  assert.equal(s.events.at(-1).status,'LEGACY_SCOPE_RETIRED');assert.equal(f.warnings,0);
  assert(!s.events.some(x=>x.status==='COMMUNICATION_RECOVERED'));
 }finally{f.close();}
});
test('untyped old endpoint evidence and a concurrent/failed log read cannot change alert state',async()=>{
 const f=fixture();try{
  const fp=providerEndpointFingerprint(url);
  appendProviderEndpointEvent(f.base,{at:new Date(time).toISOString(),endpointPaths:{[fp.host]:{[fp.id]:{requests:1,statuses:{503:1}}}}});
  f.refresh();assert.deepEqual(f.state().active,{});
  await f.record(url,[503]);f.refresh();
  refreshCommunicationAlerts(f.base,{now:time+100,notify:f.notify,readLog:()=>({status:'LOG_CHANGED',lines:[]})});
  assert(f.state().active[key(url)]);assert.equal(f.warnings,0);
  assert.equal(readProviderEndpointEvents(f.base).status,'OBSERVED');
 }finally{f.close();}
});
test('transport observer stays inside quota and owner-retirement admission; both lanes append only once in finally',()=>{
 const source=fs.readFileSync(new URL('../scripts/pc-writer/collect-local.mjs',import.meta.url),'utf8');
 assert.match(source,/createCompatibleSecQuotaFetch\(\{base,originalFetch:communication\.fetch,/);
 assert.match(source,/finally\{\s*globalThis\.fetch=originalFetch;[\s\S]*communicationPaths:communication\.paths/);
 assert.match(source,/if\(!cnnOnly\)try\{refreshCommunicationAlerts\(base\)/);
});

function verifiedFedOptionalAssessment(){
 const raw=assessFedResource({
  currentMonth:'2026-12',
  attempts:[
   {month:'2026-12',status:200,inputVerified:true,eventCount:64},
   {month:'2027-01',status:404},
   {month:'2027-02',status:404},
  ],
  outputVerified:true,
  source:{status:'READY',coveredMonths:['2026-12'],missingMonths:['2027-01','2027-02']}
 });
 return safeResourceAssessment(raw);
}
test('verified same-run optional Fed 404 clears only its exact route fingerprints',async()=>{
 const f=fixture();try{
  const jan='https://www.federalreserve.gov/newsevents/2027-january.htm?view=calendar';
  const feb='https://www.federalreserve.gov/newsevents/2027-february.htm?view=calendar';
  const unrelated='https://www.federalreserve.gov/newsevents/2027-march.htm?view=calendar';
  await f.record(jan,[404]);
  await f.record(feb,[404]);
  await f.record(unrelated,[404]);
  f.refresh();
  assert.equal(Object.keys(f.state().active).length,3);
  const assessment=verifiedFedOptionalAssessment();
  assert.deepEqual(assessment.optionalUnavailableRoutes.map(x=>x.id).sort(),[key(jan).split(':')[1],key(feb).split(':')[1]].sort());
  appendCollectionEvent(f.base,{coreCycleId,at:new Date(time+3600_000).toISOString(),lane:'core',status:'COMPLETE',resourceAssessments:[assessment]});
  f.setNow(time+3600_000);f.refresh();
  assert.equal(Object.keys(f.state().active).length,1);
  assert(f.state().active[key(unrelated)]);
  assert.equal(f.state().communicationSeen[key(jan)].outcome,'OPTIONAL_UNAVAILABLE');
  assert.equal(f.state().communicationSeen[key(feb)].outcome,'OPTIONAL_UNAVAILABLE');
  assert(f.state().events.some(x=>x.status==='OPTIONAL_UNAVAILABLE_VERIFIED'&&x.scope==='fed_calendar'));
  // A new 404 after that assessment is a new event and must alert again.
  f.setNow(time+3600_100);await f.record(jan,[404]);f.refresh();
  assert(f.state().active[key(jan)]);
 }finally{f.close();}
});
test('old or unverified optional assessments never clear a newer 404',async()=>{
 const f=fixture();try{
  const jan='https://www.federalreserve.gov/newsevents/2027-january.htm?view=calendar';
  const assessment=verifiedFedOptionalAssessment();
  appendCollectionEvent(f.base,{coreCycleId,at:new Date(time).toISOString(),lane:'core',status:'COMPLETE',resourceAssessments:[assessment]});
  f.setNow(time+10);await f.record(jan,[404]);f.refresh();
  assert(f.state().active[key(jan)]);
  const unverified={...assessment,resource:'UNVERIFIED'};
  appendCollectionEvent(f.base,{coreCycleId,at:new Date(time+20).toISOString(),lane:'core',status:'COMPLETE',resourceAssessments:[unverified]});
  f.setNow(time+20);f.refresh();
  assert(f.state().active[key(jan)]);
 }finally{f.close();}
});

test('optional 404 evidence cannot retire hard or mixed HTTP transport failures',async()=>{
 const jan='https://www.federalreserve.gov/newsevents/2027-january.htm?view=calendar';
 for(const statuses of [[500],[403],[404,500],[404,403]]){
  const f=fixture();try{
   await f.record(jan,statuses);
   f.refresh();
   const current=f.state().active[key(jan)];
   assert(current,`active HTTP ${statuses.join(',')} alert must exist`);
   assert.notEqual(current.detail,'404');
   const assessment=verifiedFedOptionalAssessment();
   appendCollectionEvent(f.base,{coreCycleId,at:new Date(time+3600_000).toISOString(),lane:'core',
    status:'COMPLETE',resourceAssessments:[assessment]});
   f.setNow(time+3600_000);f.refresh();
   assert(f.state().active[key(jan)],`HTTP ${statuses.join(',')} must survive optional 404 evidence`);
   assert.notEqual(f.state().communicationSeen[key(jan)]?.outcome,'OPTIONAL_UNAVAILABLE');
   assert(!f.state().events.some(x=>x.key===key(jan)&&x.status==='OPTIONAL_UNAVAILABLE_VERIFIED'));
  }finally{f.close();}
 }
});

test('optional evidence reader refuses a multiply linked ledger without clearing an active 404',async()=>{
 const f=fixture();try{
  const jan='https://www.federalreserve.gov/newsevents/2027-january.htm?view=calendar';
  await f.record(jan,[404]);f.refresh();
  const at=time+3600_000;
  appendCollectionEvent(f.base,{coreCycleId,at:new Date(at).toISOString(),lane:'core',
   status:'COMPLETE',resourceAssessments:[verifiedFedOptionalAssessment()]});
  const ledger=path.join(f.base,'collection-events.jsonl');
  const alias=path.join(f.base,'collection-events-hardlink-fixture.jsonl');
  fs.linkSync(ledger,alias);
  f.setNow(at);f.refresh();
  assert(f.state().active[key(jan)],'hardlinked ledger must not clear an alert');
  fs.unlinkSync(alias);
  f.refresh();
  assert(!f.state().active[key(jan)],'single-link stable exact 404 evidence remains accepted');
 }finally{f.close();}
});

test('matching route with different Core cycle cannot suppress a 404 alert',async()=>{
 const f=fixture();try{
  const jan='https://www.federalreserve.gov/newsevents/2027-january.htm?view=calendar';
  await f.record(jan,[404]);f.refresh();
  const assessment=verifiedFedOptionalAssessment();
  const at=time+3600_000;
  appendCollectionEvent(f.base,{coreCycleId:'123e4567-e89b-42d3-a456-426614174001',
   at:new Date(at).toISOString(),lane:'core',status:'COMPLETE',resourceAssessments:[assessment]});
  f.setNow(at);f.refresh();
  assert(f.state().active[key(jan)],'cross-cycle assessment must not clear 404');
  appendCollectionEvent(f.base,{coreCycleId,at:new Date(at+1).toISOString(),
   lane:'core',status:'COMPLETE',resourceAssessments:[assessment]});
  f.setNow(at+1);f.refresh();
  assert(!f.state().active[key(jan)],'same-cycle bounded evidence is accepted');
 }finally{f.close();}
});

test('verified same-run fed_fomc_history 404 retires exact past-month alert and rejects invalid months or 503',async()=>{
 const april='https://www.federalreserve.gov/newsevents/2026-april.htm?view=calendar';
 assert.equal(key(april),'www.federalreserve.gov:11d13e7c560a77287ad8d8ada54af57b');
 assert.equal(safeResourceAssessment(assessFedHistoryResource({
  currentMonth:'2026-12',past404Months:['2026-12'],outputVerified:true,source:{status:'READY',coveredMonths:['2026-12']}
 })),null);
 assert.equal(safeResourceAssessment(assessFedHistoryResource({
  currentMonth:'2026-12',past404Months:['2027-01'],outputVerified:true,source:{status:'READY',coveredMonths:['2026-12']}
 })),null);
 assert.equal(safeResourceAssessment(assessFedHistoryResource({
  currentMonth:'2026-12',past404Months:['2026-01','2026-02','2026-03','2026-04'],outputVerified:true,source:{status:'READY',coveredMonths:['2026-12']}
 })),null);
 const historyAssessment=safeResourceAssessment(assessFedHistoryResource({
  currentMonth:'2026-12',past404Months:['2026-04'],outputVerified:true,source:{status:'READY',coveredMonths:['2026-12']}
 }));
 assert(historyAssessment);
 assert.deepEqual(historyAssessment.optionalUnavailableRoutes,[{host:'www.federalreserve.gov',id:'11d13e7c560a77287ad8d8ada54af57b'}]);

 // Same-run retirement works even when 3 assessments coexist in the same core event.
 const f=fixture();try{
  await f.record(april,[404]);f.refresh();
  assert(f.state().active[key(april)]);
  const at=time+3600_000;
  const future=verifiedFedOptionalAssessment();
  const sec={version:1,scope:'sec_earnings',raw:{ok:7,failed:2,unknown:0,total:9},resource:'UNVERIFIED'};
  appendCollectionEvent(f.base,{coreCycleId,at:new Date(at).toISOString(),lane:'core',status:'COMPLETE',resourceAssessments:[future,sec,historyAssessment]});
  f.setNow(at);f.refresh();
  assert(!f.state().active[key(april)],'3rd assessment (fed_fomc_history) must be preserved and retire exact 404');
  assert.equal(f.state().communicationSeen[key(april)].outcome,'OPTIONAL_UNAVAILABLE');
 }finally{f.close();}

 // Refuses to retire a 503 alert on the exact same past-month route.
 const f2=fixture();try{
  await f2.record(april,[503]);f2.refresh();
  assert(f2.state().active[key(april)]);
  const at=time+3600_000;
  appendCollectionEvent(f2.base,{coreCycleId,at:new Date(at).toISOString(),lane:'core',status:'COMPLETE',resourceAssessments:[historyAssessment]});
  f2.setNow(at);f2.refresh();
  assert(f2.state().active[key(april)],'OPTIONAL_UNAVAILABLE must never retire 503');
 }finally{f2.close();}
});
