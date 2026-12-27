import test from 'node:test';import assert from 'node:assert/strict';
import fs from 'node:fs';import path from 'node:path';import os from 'node:os';
import {localDatabase} from '../scripts/pc-writer/local-db.mjs';
import {publicFeedStore} from '../worker/public-feed-store.mjs';
import {storeLocalApiConnectionHealth} from '../scripts/pc-writer/api-connection-health.mjs';
import {API_CONNECTION_SNAPSHOT_MAX_AGE_MS,readPublicApiConnectionHealth as readPublic} from '../worker/api-connection-health.mjs';
import {readOnlyDatabase} from '../worker/candidate-guard.mjs';
const readPublicApiConnectionHealth=(db,now)=>readPublic(readOnlyDatabase(db),now);
import {functionalConnectionDisplay} from '../lib/diagnostic-layer/functional-connection-display.mjs';
const now=Date.parse('2026-12-07T01:00:00Z');
const fixture=()=>({publicationEligible:true,historicalAudit:false,inventoryComplete:true,scope:{taskScopeVerified:true,unknownHosts:[]},roster:[{host:'api.example',method:'API',requiredRoles:['data'],lifecycle:'ACTIVE'},{host:'file.example',method:'HTTP',requiredRoles:['data'],lifecycle:'ACTIVE'}],evidence:[{host:'api.example',method:'API',role:'data',verdict:'NORMAL',observedAt:now-1000,validThrough:now+1000,outputVerified:true}]});
async function environment(fn){const root=fs.mkdtempSync(path.join(os.tmpdir(),'functional-publish-')),home=path.join(root,'pc-writer'),db=localDatabase(':memory:');fs.mkdirSync(home);fs.writeFileSync(path.join(home,'data-alert-state.json'),JSON.stringify({communicationVersion:1,communicationSeen:{},active:{}}));try{await publicFeedStore(db).initialize();await fn(db,home);}finally{db.close();fs.rmSync(root,{recursive:true,force:true});}}
test('actual PC snapshot creates its input then survives Worker double projection and public display',async()=>environment(async(db,home)=>{
 await storeLocalApiConnectionHealth(db,home,now,{runtimeEvidence:async()=>fixture()});
 const store=publicFeedStore(db);assert.deepEqual((await store.readInput('functional-provider-evidence-v1')).body,fixture());
 const response=await(await readPublicApiConnectionHealth(db,now)).json();
 const display=functionalConnectionDisplay(response.functional,now);
 assert.equal(display.api.normal,1);assert.equal(display.http.unknown,1);assert.equal(display.api.total,1);
 assert.equal(JSON.stringify(response).includes('api.example'),false);
}));
test('evidence adapter failure leaves transport output available and records only a bounded local diagnostic',async()=>environment(async(db,home)=>{
 await storeLocalApiConnectionHealth(db,home,now,{runtimeEvidence:async()=>{throw Error('https://private.example/?token=SECRET');}});
 const store=publicFeedStore(db),local=await store.readOutput('api-connection-health');
 assert.deepEqual(local.body.diagnostics.functional,{status:'UNAVAILABLE',code:'FUNCTIONAL_EVIDENCE_UNAVAILABLE'});
 const response=await(await readPublicApiConnectionHealth(db,now)).json();
 assert.equal(response.functional,undefined);assert.equal(JSON.stringify(local).includes('SECRET'),false);
}));

test('verified functional publication invokes failure policy with exact input; notification failure cannot block publication',async()=>environment(async(db,home)=>{
 const input={...fixture(),observedAt:new Date(now).toISOString()};
 let calls=0;
 await storeLocalApiConnectionHealth(db,home,now,{runtimeEvidence:async()=>input,notifyFunctional:(base,body,at)=>{
  calls++;assert.equal(base,home);assert.deepEqual(body,input);assert.equal(at,now);throw Error('PRIVATE_NOTIFICATION_ERROR');
 }});
 assert.equal(calls,1);
 const snapshot=(await publicFeedStore(db).readOutput('api-connection-health')).body;
 assert.deepEqual(snapshot.diagnostics.functional.notification,{status:'NOTIFICATION_UNAVAILABLE'});
 assert.equal(snapshot.functional.api.normal,1);assert(!JSON.stringify(snapshot).includes('PRIVATE_NOTIFICATION_ERROR'));
}));

test('failed functional evidence acquisition cannot invoke notification policy',async()=>environment(async(db,home)=>{
 let calls=0;
 await storeLocalApiConnectionHealth(db,home,now,{runtimeEvidence:async()=>{throw Error('fixture');},notifyFunctional:()=>{calls++;}});
 assert.equal(calls,0);
}));
test('Legacy transport replacement preserves Native aggregates without refreshing their observation',async()=>environment(async(db,home)=>{
 await storeLocalApiConnectionHealth(db,home,now,{runtimeEvidence:async()=>fixture()});
 const store=publicFeedStore(db),legacy=(await store.readOutput('api-connection-health')).body;
 delete legacy.functional;delete legacy.diagnostics.functional;
 await store.writeOutput('api-connection-health',legacy,now+1000);
 const response=await(await readPublicApiConnectionHealth(db,now+1000)).json();
 assert.equal(response.functional.api.normal,1);assert.equal(response.functional.observedAt,new Date(now).toISOString());
 const stale=await(await readPublicApiConnectionHealth(db,now+API_CONNECTION_SNAPSHOT_MAX_AGE_MS+1)).json();
 assert.equal(stale.functional,undefined);
 await store.writeOutput('functional-connection-health-v1',{...response.functional,hosts:['private.example']},now);
 const privateBearing=await(await readPublicApiConnectionHealth(db,now+1000)).json();
 assert.equal(JSON.stringify(privateBearing).includes('private.example'),false);
}));

test('incomplete functional snapshot falls back to verified transport counts within 6h without leaking private data',async()=>environment(async(db,home)=>{
 await storeLocalApiConnectionHealth(db,home,now,{runtimeEvidence:async()=>({...fixture(),inventoryComplete:false,publicationEligible:false})});
 const withinCycle=await(await readPublicApiConnectionHealth(db,now+3*3600000)).json();
 assert.equal(withinCycle.functional,undefined);
 assert.equal(withinCycle.coverage,'PARTIAL');
 assert.equal(withinCycle.checkedAt,new Date(now).toISOString());
 assert.equal(withinCycle.api.total,13);
 assert.ok(withinCycle.http===null||withinCycle.http.total>=0);
 assert.equal(JSON.stringify(withinCycle).includes('api.example'),false);
}));
