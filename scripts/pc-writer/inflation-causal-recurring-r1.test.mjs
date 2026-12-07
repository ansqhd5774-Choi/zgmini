import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {collectInflation19IfDue,runInflation19RecurringFromCore,
 planInflation19Due,INFL19_RECURRING_SCHEMA} from './inflation-causal-recurring-r1.mjs';

const now=new Date('2026-11-07T22:00:00.000Z');
const event=(source,id,date)=>({source,id,date,sourceUrl:'https://official.example/release'});
const releases=[event('bls','ppi','2026-11-07'),
 event('eia_epm','eia-epm','2026-11-07'),
 event('nyfed','nyfed-sce','2026-11-07')];

test('unrelated calendar expansion cannot suppress verified source releases',()=>{
 const unrelated=Array.from({length:2474},()=>event('other','other','2026-11-07'));
 const expected=planInflation19Due({enabled:true,now,events:releases});
 const actual=planInflation19Due({enabled:true,now,events:[...unrelated,...releases]});
 assert.deepEqual(actual,expected);
 const future=planInflation19Due({enabled:true,now,events:[...unrelated,event('bls','ppi','2026-11-08')]});
 assert.equal(future.due.length,0);
});

test('default is inert even if all collectors and quota providers are injected',async()=>{
 let calls=0;
 const result=await collectInflation19IfDue({approved:false,
  officialEvents:releases,quotaFetch:()=>{calls++;throw Error('NOT_ALLOWED')}});
 assert.equal(result.status,'DISABLED');assert.equal(result.providerRequests,0);
 assert.equal(calls,0);assert.equal(result.skipped.length,4);
});

test('unverified or future release never causes a monthly API request',()=>{
 const x=planInflation19Due({enabled:true,now,events:[
  event('bls','ppi','2026-11-08'),event('eia_epm','other','2026-11-07'),
  {source:'nyfed',id:'nyfed-sce',date:'2026-11-07'}],gasDailyApproved:false});
 assert.deepEqual(x.due,[]);assert.equal(x.status,'NO_VERIFIED_RELEASE_DUE');
});

test('date-only release cannot be completed before the conservative US-day cutoff',()=>{
 const early=new Date('2026-11-07T13:00:00.000Z');
 const x=planInflation19Due({enabled:true,now:early,events:releases});
 assert.deepEqual(x.due,[]);
 const late=planInflation19Due({enabled:true,now,events:releases});
 assert.equal(late.due.length,3);
});

test('exact verified release events and separately approved daily gas qualify',()=>{
 const x=planInflation19Due({enabled:true,now,events:releases,gasDailyApproved:true});
 assert.deepEqual(x.due.map(v=>v.key),['bls8','electricity','sce','gas']);
 assert.deepEqual(x.due.map(v=>v.maxRequests),[1,2,3,1]);
});

test('checkpoint suppresses already handled event and gas UTC day',()=>{
 const x=planInflation19Due({enabled:true,now,events:releases,gasDailyApproved:true,
 checkpoint:{processed:{bls8:'2026-11-07',gas:'2026-11-07'}}});
 assert.deepEqual(x.due.map(v=>v.key),['electricity','sce']);
});

test('later completed event checkpoint must never regress to an older release',()=>{
 const x=planInflation19Due({enabled:true,now,events:releases,gasDailyApproved:true,
  checkpoint:{processed:{bls8:'2026-11-08',gas:'2026-11-08'},
   attempted:{electricity:{eventKey:'2026-11-08',at:'2026-11-07T20:00:00.000Z'}}}});
 assert.deepEqual(x.due.map(v=>v.key),['sce']);
});

test('failed event is throttled for 24h, gas failure for the entire UTC day',()=>{
 const checkpoint={processed:{},attempted:{
  bls8:{eventKey:'2026-11-07',at:'2026-11-07T22:00:00.000Z'},
  gas:{eventKey:'2026-11-07',at:'2026-11-07T22:00:00.000Z'}}};
 const nowSoon=new Date('2026-11-07T23:59:00Z');
 const x=planInflation19Due({enabled:true,now:nowSoon,checkpoint,events:[releases[0]],gasDailyApproved:true});
 assert.deepEqual(x.due,[]);
 const nextDay=new Date('2026-11-08T22:01:00Z');
 const y=planInflation19Due({enabled:true,now:nextDay,checkpoint,events:[releases[0]],gasDailyApproved:true});
 assert.deepEqual(y.due.map(e=>e.key),['bls8','gas']);
});

test('real approved fetch is mandatory for enabled due and never silently falls back',async()=>{
 await assert.rejects(()=>collectInflation19IfDue({approved:true,
  now,
  checkpointIO:{file:'/none',load:()=>({schema:INFL19_RECURRING_SCHEMA,processed:{}})},
  officialEvents:releases,providerEnv:{BLS_API_KEY:'test'}}),
  /INFL19_RECURRING_APPROVED_QUOTA_FETCH_REQUIRED/);
});

test('released BLS8 is fetched once, saved and is not fetched twice',async()=>{
 const cp={schema:INFL19_RECURRING_SCHEMA,processed:{}};
 let network=0,saveCount=0;
 const deps={approved:true,base:'/staged/pc-writer',now,officialEvents:[releases[0]],
  checkpointIO:{file:'/none',load:()=>cp,save:x=>{
   saveCount++;cp.processed={...x.processed};cp.attempted={...x.attempted};}},
  providerEnv:{BLS_API_KEY:'SECRET-DO-NOT-LOG'},
  quotaFetch:async()=>{network++;return {ok:true}},
  collectors:{bls8:async({quotaFetch,blsKey})=>{
   assert.equal(blsKey,'SECRET-DO-NOT-LOG');await quotaFetch('https://api.bls.gov');
   return {status:'SAVED_READBACK',providerCalls:1};}},
 };
 const first=await collectInflation19IfDue(deps);
 assert.equal(first.status,'COMPLETE');assert.equal(first.providerRequests,1);
 assert.equal(first.updated[0].source,'bls8');assert.equal(saveCount,2);
 assert.equal(network,1);assert.equal(JSON.stringify(first).includes('SECRET'),false);
 const second=await collectInflation19IfDue(deps);
 assert.equal(second.status,'NO_VERIFIED_RELEASE_DUE');assert.equal(network,1);
});

test('one source failure keeps previous checkpoint and allows independent due source',async()=>{
 const cp={schema:INFL19_RECURRING_SCHEMA,processed:{}};
 let b=0,e=0;
 const r=await collectInflation19IfDue({approved:true,base:'/staged/pc-writer',now,
  officialEvents:releases.slice(0,2),providerEnv:{BLS_API_KEY:'k',EIA_API_KEY:'k2'},
  checkpointIO:{file:'/none',load:()=>cp,save:x=>{
   cp.processed={...x.processed};cp.attempted={...x.attempted};}},
  quotaFetch:async()=>({ok:true}),collectors:{
   bls8:async({quotaFetch})=>{await quotaFetch('https://bls.gov');b++;throw Error('unsafe credential URL: key=123');},
   electricity:async({quotaFetch})=>{await quotaFetch('https://eia.gov');await quotaFetch('https://eia.gov');e++;return {status:'UNCHANGED',providerRequests:2};},
  }});
 assert.equal(b,1);assert.equal(e,1);assert.equal(r.status,'PARTIAL_PREVIOUS_CHECKPOINT_PRESERVED');
 assert.equal(r.providerRequests,3);assert.equal(cp.processed.electricity,undefined);
 assert.deepEqual(r.unchanged,[{source:'electricity',status:'UNCHANGED_WAITING_NEXT_DUE',providerRequests:2}]);
 assert.equal(cp.processed.bls8,undefined);assert.equal(JSON.stringify(r).includes('key=123'),false);
 // The failed BLS attempt is checkpointed, so a second Core tick cannot refetch.
 const again=planInflation19Due({enabled:true,now,checkpoint:cp,events:releases.slice(0,2)});
 assert.deepEqual(again.due,[]);
});

test('collector cannot use more than its bounded approved quota calls',async()=>{
 let network=0;
 const r=await collectInflation19IfDue({approved:true,base:'/staged/pc-writer',now,
  officialEvents:[releases[0]],providerEnv:{BLS_REGISTRATION_KEY:'key'},
  checkpointIO:{file:'/none',load:()=>({schema:INFL19_RECURRING_SCHEMA,processed:{}}),save:()=>{}},
  quotaFetch:async()=>{network++;return {ok:true}},collectors:{
   bls8:async({quotaFetch})=>{await quotaFetch('first');await quotaFetch('second');return {status:'SAVED_READBACK',providerCalls:2}},
  }});
 assert.equal(network,1);assert.equal(r.providerRequests,1);
 assert.deepEqual(r.failed,[{source:'bls8',code:'INFL19_RECURRING_REQUEST_BOUND_EXCEEDED'}]);
});

test('Core adapter does not read calendar or construct quota while flag disabled',async()=>{
 let calendar=0,quota=0;
 const r=await runInflation19RecurringFromCore('/none',{now,
  envLoader:()=>({FRED_API_KEY:'key'}),
  calendarLoader:()=>{calendar++;throw Error('MUST_NOT_READ');},
  quotaFactory:()=>{quota++;throw Error('MUST_NOT_CREATE');}});
 assert.equal(r.status,'DISABLED');assert.equal(r.providerRequests,0);
 assert.equal(calendar,0);assert.equal(quota,0);
});

test('Core adapter rejects unverified calendar sources with no provider calls',async()=>{
 let quota=0;
 const r=await runInflation19RecurringFromCore('/none',{now,
  envLoader:()=>({ZGMINI_INFL19_RECURRING_APPROVED:'1',BLS_API_KEY:'key'}),
  calendarLoader:()=>({events:releases,sources:{
   bls:{status:'SOURCE_FAILED',checkedAt:'2026-11-07T20:00:00Z'},
   eia_epm:{status:'UNVERIFIED',checkedAt:'2026-11-07T20:00:00Z'},
   nyfed:{status:'READY',checkedAt:'2026-11-08T00:00:00Z'},
  }}),
  checkpointIO:{file:'/none',load:()=>({schema:INFL19_RECURRING_SCHEMA,processed:{}})},
  quotaFactory:()=>{quota++;throw Error('MUST_NOT_CREATE');},
  collectors:{bls8:()=>{throw Error('MUST_NOT_COLLECT');}}});
 assert.equal(r.status,'NO_VERIFIED_RELEASE_DUE');assert.equal(r.providerRequests,0);
 assert.equal(quota,0);
});

test('SCE source uses safe pre-existing directory and measures redirect requests',async t=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'infl19-recurring-unit-'));
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 const base=path.join(root,'pc-writer');
 fs.mkdirSync(path.join(base,'inflation-causal','sce31'),{recursive:true});
 const checkpoint={schema:INFL19_RECURRING_SCHEMA,processed:{}};
 let count=0;
 const r=await collectInflation19IfDue({approved:true,base,now,
  officialEvents:[releases[2]],
  checkpointIO:{file:'/none',load:()=>checkpoint,save:x=>{
   checkpoint.processed={...x.processed};checkpoint.attempted={...x.attempted};}},
  quotaFetch:async()=>{count++;return {ok:true}},
  collectors:{sce:async({fetcher,directory})=>{
   assert.equal(directory,path.join(base,'inflation-causal','sce31'));
   await fetcher('https://www.newyorkfed.org/first');
   await fetcher('https://www.newyorkfed.org/redirect');
   return {status:'STORED'};
  }}});
 assert.equal(r.status,'COMPLETE');assert.equal(count,2);
 assert.equal(r.providerRequests,2);assert.equal(checkpoint.processed.sce,'2026-11-07');
});

test('monthly UNCHANGED retries only after cooldown and a successful later readback',async()=>{
 const cp={schema:INFL19_RECURRING_SCHEMA,processed:{},attempted:{}};
 let attempts=0,clock=now;
 const run=()=>collectInflation19IfDue({approved:true,base:'/staged/pc-writer',now:clock,
  officialEvents:[releases[0]],providerEnv:{BLS_API_KEY:'test'},
  checkpointIO:{file:'/none',load:()=>cp,save:x=>{
   cp.processed={...x.processed};cp.attempted={...x.attempted};}},
  quotaFetch:async()=>({ok:true}),collectors:{bls8:async({quotaFetch})=>{
   await quotaFetch('https://api.bls.gov');attempts++;
   return {status:attempts===1?'UNCHANGED_VALID_INPUT_PRESERVED':'SAVED_READBACK',providerCalls:1};
  }}});
 const first=await run();
 assert.equal(first.status,'UNCHANGED_AWAITING_NEXT_DUE');
 assert.equal(first.unchanged[0].status,'UNCHANGED_WAITING_NEXT_DUE');
 assert.equal(cp.processed.bls8,undefined);assert.equal(attempts,1);
 clock=new Date('2026-11-07T22:59:00.000Z');
 const sameDay=await run();
 assert.equal(sameDay.status,'NO_VERIFIED_RELEASE_DUE');assert.equal(attempts,1);
 clock=new Date('2026-11-08T22:01:00.000Z');
 const retried=await run();
 assert.equal(retried.status,'COMPLETE');assert.equal(attempts,2);
 assert.equal(cp.processed.bls8,'2026-11-07');
});

test('gas UNCHANGED closes the day, but the next UTC day may run again',async()=>{
 const cp={schema:INFL19_RECURRING_SCHEMA,processed:{},attempted:{}};
 let network=0,clock=now;
 const run=()=>collectInflation19IfDue({approved:true,base:'/staged/pc-writer',now:clock,
  gasDailyApproved:true,providerEnv:{FRED_API_KEY:'test'},
  checkpointIO:{file:'/none',load:()=>cp,save:x=>{
   cp.processed={...x.processed};cp.attempted={...x.attempted};}},
  quotaFetch:async()=>({ok:true}),collectors:{gas:async({quotaFetch})=>{
   await quotaFetch('https://api.stlouisfed.org');network++;
   return {status:'UNCHANGED',providerRequests:1};
  }}});
 const first=await run();
 assert.equal(first.status,'UNCHANGED_AWAITING_NEXT_DUE');
 assert.equal(first.unchanged[0].source,'gas');
 assert.equal(cp.processed.gas,'2026-11-07');assert.equal(network,1);
 clock=new Date('2026-11-07T23:59:00.000Z');
 const sameDay=await run();
 assert.equal(sameDay.status,'NO_VERIFIED_RELEASE_DUE');assert.equal(network,1);
 clock=new Date('2026-11-08T22:01:00.000Z');
 const nextDay=await run();
 assert.equal(nextDay.status,'UNCHANGED_AWAITING_NEXT_DUE');
 assert.equal(cp.processed.gas,'2026-11-08');assert.equal(network,2);
});


test('W01 recurring 503 and quota guards retry within allowed Core ticks but integrity failures keep 24h',()=>{
 const doc={processed:{},attempted:{
  bls8:{eventKey:'2026-11-07',at:'2026-11-08T22:30:00.000Z',
   failureCode:'BLS_HTTP_503'},
  gas:{eventKey:'2026-11-08',at:'2026-11-08T22:30:00.000Z',
   failureCode:'PROVIDER_HTTP_503'},
 }};
 const params={enabled:true,gasDailyApproved:true,checkpoint:doc,
  events:[releases[0]]};
 const before=planInflation19Due({...params,now:new Date('2026-11-08T23:29:00Z')});
 assert.deepEqual(before.due,[]);
 const after=planInflation19Due({...params,now:new Date('2026-11-08T23:31:00Z')});
 assert.deepEqual(after.due.map(x=>x.key),['bls8','gas']);
 doc.attempted.bls8.failureCode='BLS_HTTP_429';
 doc.attempted.gas.failureCode='INFL19_RECURRING_SOURCE_FAILED';
 assert.deepEqual(planInflation19Due({...params,now:new Date('2026-11-08T23:31:00Z')}).due,[]);
 doc.attempted.gas.failureCode='INFL19_RECURRING_QUOTA_GUARD';
 assert.deepEqual(planInflation19Due({...params,now:new Date('2026-11-08T23:31:00Z')})
  .due.map(x=>x.key),['gas']);
});

test('W01 recurring outage is recorded as sanitized category then cleared by successful later readback',async()=>{
 const cp={schema:INFL19_RECURRING_SCHEMA,processed:{},attempted:{}};
 let clock=new Date('2026-11-08T22:30:00.000Z'),calls=0;
 const run=()=>collectInflation19IfDue({approved:true,base:'/staged/pc-writer',
  now:clock,officialEvents:[releases[0]],providerEnv:{BLS_API_KEY:'fixture'},
  quotaFetch:async()=>({ok:true}),
  collectors:{bls8:async({quotaFetch})=>{
   await quotaFetch('https://api.bls.gov');calls++;
   if(calls===1)throw Object.assign(Error('credentials-must-not-leak'),
    {code:'BLS_HTTP_503'});
   return {status:'SAVED_READBACK',providerCalls:1};
  }},
  checkpointIO:{file:'/never',load:()=>cp,save:x=>{
   cp.processed={...x.processed};cp.attempted={...x.attempted};
  }}});
 const first=await run();
 assert.equal(first.failed[0].code,'BLS_HTTP_503');
 assert.equal(cp.attempted.bls8.failureCode,'BLS_HTTP_503');
 assert.ok(!JSON.stringify(first).includes('credentials-must-not-leak'));
 clock=new Date('2026-11-08T23:29:00.000Z');
 assert.equal((await run()).status,'NO_VERIFIED_RELEASE_DUE');
 clock=new Date('2026-11-08T23:31:00.000Z');
 const second=await run();
 assert.equal(second.status,'COMPLETE');
 assert.equal(cp.attempted.bls8.failureCode,undefined);
 assert.equal(cp.processed.bls8,'2026-11-07');
 assert.equal(calls,2);
});


test('W01 last verified calendar events survive refresh failure only with a trusted original host',async()=>{
 const official={...releases[0],sourceUrl:'https://www.bls.gov/schedule/news_release/ppi.htm'};
 const state={bls:{status:'SOURCE_FAILED',checkedAt:'2026-11-07T18:00:00.000Z'}};
 let requests=0;
 const cp={schema:INFL19_RECURRING_SCHEMA,processed:{},attempted:{}};
 const run=(events,sources)=>runInflation19RecurringFromCore('/staged/pc-writer',{
  now,envLoader:()=>({ZGMINI_INFL19_RECURRING_APPROVED:'1',BLS_API_KEY:'test'}),
  calendarLoader:()=>({events,sources}),
  quotaFactory:()=>({fetch:async()=>{requests++;return {ok:true};}}),
  collectors:{bls8:async({quotaFetch})=>{
   await quotaFetch('https://api.bls.gov');return {status:'SAVED_READBACK',providerCalls:1};
  }},
  checkpointIO:{file:'/fake',load:()=>cp,save:x=>{
   cp.processed={...x.processed};cp.attempted={...x.attempted};
  }}
 });
 const wrong=await run([{...official,sourceUrl:'https://www.bls.gov.evil.invalid/ppi'}],state);
 assert.equal(wrong.status,'NO_VERIFIED_RELEASE_DUE');assert.equal(requests,0);
 const unknown=await run([official],{bls:{status:'SOURCE_FAILED',checkedAt:null}});
 assert.equal(unknown.status,'NO_VERIFIED_RELEASE_DUE');assert.equal(requests,0);
 const valid=await run([official],state);
 assert.equal(valid.status,'COMPLETE');
 assert.equal(valid.updated[0].source,'bls8');
 assert.equal(cp.processed.bls8,'2026-11-07');
 assert.equal(requests,1);
});


test('W01 partial BLS8 storage preserves last-good and does not mark release fully processed',async()=>{
 const cp={schema:INFL19_RECURRING_SCHEMA,processed:{},attempted:{}};
 let when=now,called=0;
 const collect=()=>collectInflation19IfDue({approved:true,base:'/staged/pc-writer',
  now:when,officialEvents:[releases[0]],providerEnv:{BLS_API_KEY:'key'},
  quotaFetch:async()=>({ok:true}),collectors:{bls8:async({quotaFetch})=>{
   await quotaFetch('https://api.bls.gov');called++;
   return {status:called===1?'PARTIAL_SAVED_LAST_GOOD':'SAVED_READBACK',providerCalls:1};
  }},
  checkpointIO:{file:'/none',load:()=>cp,save:x=>{
   cp.processed={...x.processed};cp.attempted={...x.attempted};
  }}});
 const first=await collect();
 assert.equal(first.status,'PARTIAL_LAST_GOOD_AWAITING_NEXT_DUE');
 assert.deepEqual(first.partial,[{source:'bls8',status:'PARTIAL_SAVED_LAST_GOOD',providerRequests:1}]);
 assert.equal(first.updated.length,0);
 assert.equal(cp.processed.bls8,undefined);
 const immediate=await collect();
 assert.equal(immediate.status,'NO_VERIFIED_RELEASE_DUE');
 assert.equal(called,1);
 when=new Date(now.getTime()+86_400_001);
 const recovered=await collect();
 assert.equal(recovered.status,'COMPLETE');
 assert.equal(cp.processed.bls8,'2026-11-07');
 assert.equal(called,2);
});
