import test from 'node:test';import assert from 'node:assert/strict';
import {assembleRuntimeProviderEvidence as build,buildRuntimeProviderEvidence,matchProviderTaskScope,readConfiguredGmhScope} from '../scripts/pc-writer/functional-provider-runtime.mjs';
import fs from 'node:fs';import path from 'node:path';import os from 'node:os';import {createHash} from 'node:crypto';
import scope from '../scripts/pc-writer/provider-task-scope-1980.mjs';
import {summarizeFunctionalProviders} from '../lib/diagnostic-layer/functional-provider-counts.mjs';
const tasks=scope.tasks;
const now=Date.parse('2026-12-07T01:00:00Z');

test('Breadth IEX host belongs to the HTTP roster without fabricating functional success',()=>{
 const host='bars.sophostechne.com';
 const input=build({tasks,observedHosts:[host],now});
 assert.equal(input.inventoryComplete,true);
 assert.deepEqual(input.scope.unknownHosts,[]);
 const summary=summarizeFunctionalProviders({...input,now});
 assert.equal(summary.rows.find(r=>r.host===host).state,'UNKNOWN');
 assert.equal(summary.http.total,23);
 assert.equal(summary.api.total,15);
 assert.equal(build({tasks,observedHosts:[host,'unknown.example'],now}).inventoryComplete,false);
});

test('Breadth IEX success requires the exact completed job and its own provider evidence',()=>{
 const host='bars.sophostechne.com',jobStartedAt=now-20000;
 const provider={requests:1,statuses:{200:1}};
 const event={job:'breadth',jobStartedAt,at:new Date(now-1000).toISOString(),status:'COMPLETE',providers:{[host]:provider},jobProviders:{[host]:provider}};
 const jobs={breadth:{finished_at:jobStartedAt,status:'COMPLETE'}};
 const state=(events= [event],j=jobs)=>summarizeFunctionalProviders({...build({tasks,events,jobs:j,now}),now}).rows.find(r=>r.host===host).state;
 assert.equal(state(),'NORMAL');
 assert.equal(state([event],{}),'UNKNOWN');
 assert.equal(state([event],{breadth:{...jobs.breadth,status:'FAILED'}}),'UNKNOWN');
 assert.equal(state([{...event,status:'FAILED'}]),'UNKNOWN');
 assert.equal(state([{...event,jobStartedAt:jobStartedAt-1}]),'UNKNOWN');
 assert.equal(state([{...event,jobProviders:{'api.bls.gov':provider}}]),'UNKNOWN');
 assert.equal(state([{...event,jobProviders:{[host]:{requests:1,statuses:{503:1}}}}]),'UNKNOWN');
 assert.equal(state([event,{...event}]),'UNKNOWN');
});
test('unused registration retirement removes the active denominator, preserves discovery and reverses on re-registration',()=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'gmh-lifecycle-')),home=path.join(root,'pc-writer'),dir=path.join(root,'theme-config','definitions'),retired=path.join(root,'theme-config','retired');
 fs.mkdirSync(home);fs.mkdirSync(dir,{recursive:true});fs.mkdirSync(retired);
 const definition={id:'ai-software',provider:'getmarkethistory'},bytes=Buffer.from(JSON.stringify(definition));
 const receipt={schema:'ZGMINI_UNUSED_PROVIDER_RETIREMENT_V1',host:'getmarkethistory.com',method:'API',retirementReason:'OWNER_POLICY',retiredAt:now-1000,registrationId:'ai-software',archiveFile:'ai-software-1980-20261207.json',definitionSha256:createHash('sha256').update(bytes).digest('hex'),noPublicPublication:true};
 const archive=path.join(retired,receipt.archiveFile);fs.writeFileSync(archive,bytes);fs.writeFileSync(path.join(retired,'getmarkethistory-1980.json'),JSON.stringify(receipt));
 try{
  const state=readConfiguredGmhScope(home,now);assert.equal(state.registrations.length,0);assert.equal(state.retirement.retirementVerified,true);
  const result=summarizeFunctionalProviders({...build({tasks,retirements:[state.retirement],now}),now});
  assert.equal(result.api.discovered,15);assert.equal(result.api.total,14);assert.equal(result.api.retiredOther,1);assert.equal(result.api.deletedUnrecoverable,0);assert.equal(result.api.normal,0);
  fs.writeFileSync(path.join(dir,'ai-software.json'),bytes);assert.equal(readConfiguredGmhScope(home,now).retirement,null);
  assert.equal(summarizeFunctionalProviders({...build({tasks,now}),now}).api.total,15);fs.unlinkSync(path.join(dir,'ai-software.json'));
  fs.writeFileSync(archive,Buffer.from(JSON.stringify({...definition,provider:'other'})));assert.equal(readConfiguredGmhScope(home,now).retirement,null);
  fs.writeFileSync(archive,bytes);const approvals=path.join(root,'theme-config','public-approvals');fs.mkdirSync(approvals);fs.writeFileSync(path.join(approvals,'ai-software.json'),'{}');assert.equal(readConfiguredGmhScope(home,now).retirement,null);
 }finally{assert.ok(root.startsWith(os.tmpdir()));fs.rmSync(root,{recursive:true,force:true});}
});
test('only linked persisted collector success, not transport alone, becomes role evidence',()=>{
 const event={at:new Date(now-1000).toISOString(),job:'growth',status:'COMPLETE',providers:{'api.census.gov':{requests:1,statuses:{200:1}}}};
 const input=build({tasks,events:[event],jobs:{growth:{finished_at:now-1000,status:'COMPLETE'}},now});
 assert.equal(input.inventoryComplete,true);assert.equal(input.evidence.find(x=>x.host==='api.census.gov')?.verdict,'NORMAL');
 const missing=build({tasks,events:[event],now});assert.equal(missing.evidence.some(x=>x.host==='api.census.gov'),false);
 const unrelated=build({tasks,events:[event],jobs:{growth:{finished_at:now-120000,status:'COMPLETE'}},now});
 assert.equal(unrelated.evidence.some(x=>x.host==='api.census.gov'),false);
});
test('required Task drift and unknown provider invalidate inventory; unrelated Task additions do not',()=>{
 assert.equal(matchProviderTaskScope([...tasks,{name:'ZGMINI-VSCode-AI-Router',actionsSha256:'0'.repeat(64)}]),true);
 const changed=tasks.map((x,i)=>i?x:{...x,actionsSha256:'0'.repeat(64)});assert.equal(matchProviderTaskScope(changed),false);
 assert.equal(build({tasks,observedHosts:['new.example'],now}).inventoryComplete,false);
 assert.equal(build({tasks:null,now}).inventoryComplete,false);
});
test('calendar role failure remains explicit and cannot erase another source successful role',()=>{
 const input=build({tasks,calendar:{body:{sources:{bls:{status:'READY',checkedAt:new Date(now-1000).toISOString()},nyfed:{status:'SOURCE_FAILED',attemptedAt:new Date(now-500).toISOString()}}}},now});
 const result=summarizeFunctionalProviders({...input,now});
 assert.equal(result.rows.find(x=>x.host==='www.bls.gov').state,'NORMAL');
 assert.equal(result.rows.find(x=>x.host==='www.newyorkfed.org').state,'FAILED');
 assert.equal(result.inventoryComplete,true);assert.ok(result.http.unknown>0);
});

test('required Task removal and duplicate identities cannot pass subset matching',()=>{assert.equal(matchProviderTaskScope(tasks.slice(1)),false);assert.equal(matchProviderTaskScope([...tasks,tasks[0]]),false);assert.equal(build({tasks:[...tasks,{name:'ZGMINI-VSCode-AI-Router',actionsSha256:'0'.repeat(64)}],now}).inventoryComplete,true);});

test('#6737 retired free Breadth definitions are not required active provider tasks',()=>{
 const retired=[{"name":"ZGMINI-PC-Breadth-R10V9-Publication","actionsSha256":"9bfda1172732d1ca41660dc05abf51218bdd1479a0b80de3f28870c2c6bd2a59"},{"name":"ZGMINI-PC-Breadth-R10V9-Shadow","actionsSha256":"c1a298904800aa86c07113769cc3e6c2215608d739b46d44d52a6563cfaa1041"}];
 assert.equal(tasks.length,5);
 assert.deepEqual(tasks.map(x=>x.name),['ZGMINI-PC-CNN-Minute','ZGMINI-PC-Configured-Themes','ZGMINI-PC-Local-Core','ZGMINI-PC-Local-Korea','ZGMINI-PC-US-Breadth-R1']);
 assert.equal(matchProviderTaskScope(tasks,[...retired,...tasks]),false);
 assert.equal(matchProviderTaskScope(tasks),true);
 assert.equal(build({tasks,now}).inventoryComplete,true);
 for(const required of tasks){
  assert.equal(matchProviderTaskScope(tasks.filter(x=>x.name!==required.name)),false);
  assert.equal(matchProviderTaskScope(tasks.map(x=>x===required?{...x,actionsSha256:'0'.repeat(64)}:x)),false);
 }
 assert.equal(build({tasks,observedHosts:['unregistered.example'],now}).inventoryComplete,false);
});

test('paid provider API roles accept verified changed and unchanged publication receipts without widening failure states',()=>{
 const digest='a'.repeat(64),storedAt=now-1000;
 const theme={provider:'MARKETPARQUET_PAID',expectedIds:['a','b'],readyIds:['a','b'],pendingIds:[],storedAt};
 const breadth={score:34.90031956766384,trendPoints:260,storedAt};
 const unchanged={status:'UNCHANGED_READBACK_VERIFIED',d1Writes:0,bodySha256:digest};
 const changed={status:'D1_CAS_READBACK_VERIFIED',d1Writes:1,bodySha256:digest};
 const roles=(t,b)=>build({tasks,now,paid:{theme:t,breadth:b}}).evidence.filter(e=>e.host==='marketparquet.com'&&e.method==='API').map(e=>e.role).sort();
 for(const receipt of [unchanged,changed]){
  assert.deepEqual(roles({...theme,...receipt},{...breadth,...receipt}),['paid-breadth','paid-theme']);
 }
 for(const invalid of [{status:'PRIVATE_CALCULATED',d1Writes:0,bodySha256:digest},{status:'SOURCE_FAILED',d1Writes:1,bodySha256:digest},{...changed,d1Writes:0},{...changed,d1Writes:2},{...changed,bodySha256:null},{...changed,bodySha256:'not-a-digest'}]){
  assert.deepEqual(roles({...theme,...invalid},{...breadth,...invalid}),[]);
 }
 assert.deepEqual(roles({...theme,...changed,readyIds:['a']},{...breadth,...changed}),['paid-breadth']);
 assert.deepEqual(roles({...theme,...changed,pendingIds:['b']},{...breadth,...changed}),['paid-breadth']);
 assert.deepEqual(roles({...theme,...changed,provider:'OTHER'},{...breadth,...changed}),['paid-breadth']);
 assert.deepEqual(roles({...theme,...changed},{...breadth,...changed,trendPoints:0}),['paid-theme']);
 assert.deepEqual(roles({...theme,...changed},{...breadth,...changed,score:NaN}),['paid-theme']);
 assert.deepEqual(roles({...theme,...changed,storedAt:now+1},{...breadth,...changed,storedAt:now+1}),[]);
});

import {marketJobProviderDelta,appendCollectionEvent} from '../scripts/pc-writer/collection-events.mjs';
test('R4 exact market job coordinate survives long reporting delay and excludes unrelated lane requests',()=>{
 const jobStartedAt=now-11*60000,at=new Date(now-1000).toISOString();
 const before={'api.bls.gov':{requests:1,statuses:{200:1}}};
 const after={'api.bls.gov':{requests:1,statuses:{200:1}},'api.census.gov':{requests:2,statuses:{200:2}}};
 const jobProviders=marketJobProviderDelta(before,after);
 assert.deepEqual(jobProviders,{'api.census.gov':{requests:2,statuses:{200:2}}});
 assert.equal(marketJobProviderDelta({}, {'api.census.gov':{requests:2,statuses:{200:1}}}),null);
 assert.equal(marketJobProviderDelta(before,{}),null);
 assert.equal(marketJobProviderDelta(before,{'api.bls.gov':{requests:1,statuses:{503:1}}}),null);
 const event={at,job:'growth',status:'COMPLETE',jobStartedAt,jobProviders,providers:after};
 const roles=events=>build({tasks,events,jobs:{growth:{finished_at:jobStartedAt,status:'COMPLETE'}},now}).evidence.filter(e=>e.role==='growth').map(e=>e.host);
 assert.deepEqual(roles([event]),['api.census.gov']);
 assert.deepEqual(roles([{...event,jobStartedAt:jobStartedAt-1}]),[]);
 assert.deepEqual(roles([{...event,jobProviders:{}}]),[]);
 assert.deepEqual(roles([{...event,jobProviders:null}]),[]);
 assert.deepEqual(roles([{...event,jobProviders:{'api.census.gov':{requests:2,statuses:{200:1}}}}]),[]);
 assert.deepEqual(roles([{...event,status:'SOURCE_FAILED'}]),[]);
 assert.deepEqual(roles([event,{...event}]),[]);
 const legacy={at:new Date(jobStartedAt+1000).toISOString(),job:'growth',status:'COMPLETE',providers:after};
 assert.deepEqual(roles([legacy,event]),['api.census.gov']);
 assert.deepEqual(roles([legacy]),['api.bls.gov','api.census.gov']);
 const home=fs.mkdtempSync(path.join(os.tmpdir(),'market-job-receipt-'));
 try{
  appendCollectionEvent(home,event);
  const stored=JSON.parse(fs.readFileSync(path.join(home,'collection-events.jsonl'),'utf8'));
  assert.equal(stored.jobStartedAt,jobStartedAt);
  assert.deepEqual(stored.jobProviders,jobProviders);
  assert.deepEqual(roles([stored]),['api.census.gov']);
 }finally{fs.rmSync(home,{recursive:true,force:true});}
});

const NASS_CLOCK_AUXILIARY_HOST='data.nass.usda.gov';

test('USDA NASS official clock auxiliary host does not invalidate inventory or widen provider roster',()=>{
 const baseline=build({tasks,now});
 const observed=build({
  tasks,
  observedHosts:[NASS_CLOCK_AUXILIARY_HOST],
  now
 });
 assert.equal(observed.inventoryComplete,true);
 assert.deepEqual(observed.scope.unknownHosts,[]);
 assert.deepEqual(observed.roster,baseline.roster);
 const baselineCounts=summarizeFunctionalProviders({...baseline,now});
 const observedCounts=summarizeFunctionalProviders({...observed,now});
 assert.deepEqual(observedCounts.api,baselineCounts.api);
 assert.deepEqual(observedCounts.http,baselineCounts.http);
 assert.deepEqual(observedCounts.rows,baselineCounts.rows);
});

test('USDA NASS auxiliary host exemption does not permit any other unknown observed host',()=>{
 const observed=build({
  tasks,
  observedHosts:[NASS_CLOCK_AUXILIARY_HOST,'unknown.example'],
  now
 });
 assert.equal(observed.inventoryComplete,false);
 assert.deepEqual(observed.scope.unknownHosts,['unknown.example']);
});

test('USDA NASS auxiliary host in a recent collection event is not treated as an unknown host',()=>{
 const event={
  at:new Date(now-1000).toISOString(),
  job:'release-calendar',
  status:'COMPLETE',
  providers:{
   [NASS_CLOCK_AUXILIARY_HOST]:{requests:1,statuses:{200:1}}
  }
 };
 const observed=build({tasks,events:[event],now});
 assert.equal(observed.inventoryComplete,true);
 assert.deepEqual(observed.scope.unknownHosts,[]);
 assert.deepEqual(
  observed.roster.map(row=>row.host+'|'+row.method),
  build({tasks,now}).roster.map(row=>row.host+'|'+row.method)
 );
});

function feedCoreDb(records){
 return {
  prepare(sql){
   let params=[];
   return {
    bind(...args){params=args;return this;},
    async first(){
     if(sql.includes('FROM public_feed_snapshots_v1')){
      const [kind,feedKey,snapshotKey]=params;
      if(snapshotKey!=='current')return null;
      return records.get(`${kind}:${feedKey}`)??null;
     }
     return null;
    }
   };
  }
 };
}

test('fear-greed stored proof survives concurrent cnn-minute input>output and 5-minute run-local drift while rejecting implausible future or core-pce mismatch',async()=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'fg-race-')),home=path.join(root,'pc-writer');
 fs.mkdirSync(home,{recursive:true});
 const makeFeed=(fgInTs,fgOutTs,pceInTs,pceOutTs)=>feedCoreDb(new Map([
  ['input:fear-greed',{stored_at:fgInTs,body:JSON.stringify({fear_and_greed:{score:23.1,rating:'extreme fear',timestamp:new Date(fgInTs).toISOString()},fear_and_greed_historical:{data:[{x:fgInTs,y:23.1}]}})}],
  ['output:fear-greed',{stored_at:fgOutTs,body:JSON.stringify({status:'verified',score:23.1,history:[{timestamp:new Date(fgOutTs).toISOString(),score:23.1}]})}],
  ['input:core-pce',{stored_at:pceInTs,body:JSON.stringify({f:{rows:[{date:'2026-10-01',value:2.5}]},b:{series:[{rows:[{date:'2026-10-01',value:2.5}]}]}})}],
  ['output:core-pce',{stored_at:pceOutTs,body:JSON.stringify({actual:[{date:'2026-10-01',value:2.5}]})}]
 ]));
 try{
  const stateOf=async (core,at)=>{
   const ev=await buildRuntimeProviderEvidence(core,home,at,{taskReader:()=>tasks});
   const sum=summarizeFunctionalProviders({...ev,now:at});
   return {
    cnn:sum.rows.find(x=>x.host==='production.dataviz.cnn.io')?.state,
    corePce:ev.evidence.some(x=>x.host==='apps.bea.gov'&&x.role==='core-pce'&&x.verdict==='NORMAL'),
   };
  };
  // 1) Late observation / mid-write: fear-greed input.storedAt > output.storedAt stays NORMAL; core-pce mismatch rejected
  const midWrite=await stateOf(makeFeed(now-1000,now-2000,now-1000,now-2000),now);
  assert.equal(midWrite.cnn,'NORMAL');
  assert.equal(midWrite.corePce,false);
  // 2) Concurrent 5-minute run-local.mjs cycle: cnn-minute writes at now + 5m -> clamped cleanly to now -> NORMAL; matching core-pce accepted when <= now
  const concurrent=await stateOf(makeFeed(now+5*60000,now+5*60000,now-1000,now-1000),now);
  assert.equal(concurrent.cnn,'NORMAL');
  assert.equal(concurrent.corePce,true);
  // 3) Implausible future timestamp (> 15m bound) stays rejected (UNKNOWN)
  const futureBad=await stateOf(makeFeed(now+20*60000,now+20*60000,now-1000,now-1000),now);
  assert.equal(futureBad.cnn,'UNKNOWN');
 }finally{assert.ok(root.startsWith(os.tmpdir()));fs.rmSync(root,{recursive:true,force:true});}
});

test('approved observed hosts auto-enroll and auto-retire after leaving the 14-day window while unapproved hosts remain blocked',()=>{
 const host='www.financialresearch.gov';
 // 1) Approved host observed without completion event -> auto-added as HTTP, UNKNOWN (no fake NORMAL)
 const observedOnly=build({tasks,observedHosts:[host],now});
 assert.equal(observedOnly.inventoryComplete,true);
 assert.deepEqual(observedOnly.scope.unknownHosts,[]);
 const observedSummary=summarizeFunctionalProviders({...observedOnly,now});
 assert.equal(observedSummary.rows.find(r=>r.host===host)?.method,'HTTP');
 assert.equal(observedSummary.rows.find(r=>r.host===host)?.state,'UNKNOWN');
 assert.equal(observedSummary.http.total,24);

 // 2) COMPLETE + HTTP 200 event -> NORMAL
 const okEvent={at:new Date(now-5000).toISOString(),job:'credit-macro',status:'COMPLETE',providers:{[host]:{requests:1,statuses:{200:1}}}};
 const okSummary=summarizeFunctionalProviders({...build({tasks,events:[okEvent],now}),now});
 assert.equal(okSummary.inventoryComplete,true);
 assert.equal(okSummary.rows.find(r=>r.host===host)?.state,'NORMAL');

 // 3) HTTP 503 failure event -> FAILED
 const failEvent={at:new Date(now-5000).toISOString(),job:'credit-macro',status:'FAILED',providers:{[host]:{requests:1,statuses:{503:1}}}};
 const failSummary=summarizeFunctionalProviders({...build({tasks,events:[failEvent],now}),now});
 assert.equal(failSummary.inventoryComplete,true);
 assert.equal(failSummary.rows.find(r=>r.host===host)?.state,'FAILED');

 // 4) Outside 14-day window -> auto-retired back to baseline denominator
 const oldEvent={at:new Date(now-15*86400000).toISOString(),job:'credit-macro',status:'COMPLETE',providers:{[host]:{requests:1,statuses:{200:1}}}};
 const retired=build({tasks,events:[oldEvent],now});
 const retiredSummary=summarizeFunctionalProviders({...retired,now});
 assert.equal(retiredSummary.rows.find(r=>r.host===host),undefined);
 assert.equal(retiredSummary.http.total,23);

 // 5) Newly declared collector host -> auto-added as API
 const declared='apis.data.go.kr';
 const declaredEv=build({tasks,observedHosts:[declared],declaredHosts:new Set([declared]),now});
 assert.equal(declaredEv.inventoryComplete,true);
 assert.deepEqual(declaredEv.scope.unknownHosts,[]);
 assert.equal(declaredEv.roster.find(r=>r.host===declared)?.method,'API');

 // 6) Unapproved external host stays blocked
 const bad=build({tasks,observedHosts:[host,'unknown.example'],now});
 assert.equal(bad.inventoryComplete,false);
 assert.deepEqual(bad.scope.unknownHosts,['unknown.example']);
});
