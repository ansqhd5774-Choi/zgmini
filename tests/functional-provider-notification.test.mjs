import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {FUNCTIONAL_FAILURE_CONFIRM_COUNT,notifyFunctionalProviderFailures,refreshCommunicationAlerts} from '../scripts/pc-writer/local-data-alert.mjs';

const now=1800000000000;
function fixture(t){
 const base=fs.mkdtempSync(path.join(os.tmpdir(),'zg-functional-alert-'));
 t.after(()=>fs.rmSync(base,{recursive:true,force:true}));
 let calls=0;
 return {base,notify:()=>{calls++;return {status:'TEST_ONLY'};},get calls(){return calls;},state:()=>JSON.parse(fs.readFileSync(path.join(base,'data-alert-state.json')))};
}
function evidence(verdict='NORMAL',at=now){
 return {observedAt:new Date(at).toISOString(),publicationEligible:true,inventoryComplete:true,
  roster:[{host:'data.sec.gov',method:'API',lifecycle:'ACTIVE',requiredRoles:['earnings','calendar']}],
  evidence:['earnings','calendar'].map(role=>({host:'data.sec.gov',method:'API',role,verdict:role==='earnings'?verdict:'NORMAL',observedAt:at,validThrough:at+60000,outputVerified:true}))};
}
test('optional 404/timeout remains recorded while verified normal functions produce no popup',t=>{
 const f=fixture(t),route='data.sec.gov:'+('a'.repeat(32));
 fs.writeFileSync(path.join(f.base,'data-alert-state.json'),JSON.stringify({communicationVersion:1,active:{[route]:{label:'data.sec.gov',detail:'404',since:now,lastSeen:now}},communicationSeen:{[route]:{at:now,outcome:'FAILED'}},events:[]}));
 const result=notifyFunctionalProviderFailures(f.base,evidence(),now,{notify:f.notify});
 assert.equal(result.status,'NO_CONFIRMED_FUNCTIONAL_FAILURE');assert.equal(f.calls,0);
 assert.equal(f.state().active[route].detail,'404');assert.equal(f.state().communicationSeen[route].outcome,'FAILED');
});
test('confirmed required role failure alerts once after 3 consecutive distinct failures; verified recovery rearms',t=>{
 const f=fixture(t);
 assert.equal(FUNCTIONAL_FAILURE_CONFIRM_COUNT,3);
 assert.equal(notifyFunctionalProviderFailures(f.base,evidence('FAILED',now),now,{notify:f.notify}).status,'FUNCTIONAL_FAILURE_PENDING');
 assert.equal(f.calls,0);assert.deepEqual(f.state().functionalAlerts,{});
 assert.equal(notifyFunctionalProviderFailures(f.base,evidence('FAILED',now+1),now+1,{notify:f.notify}).status,'FUNCTIONAL_FAILURE_PENDING');
 assert.equal(f.calls,0);assert.deepEqual(f.state().functionalAlerts,{});
 assert.equal(notifyFunctionalProviderFailures(f.base,evidence('FAILED',now+2),now+2,{notify:f.notify}).status,'TEST_ONLY');
 assert.equal(f.calls,1);assert.equal(Object.keys(f.state().functionalAlerts).length,1);
 assert.equal(Object.values(f.state().functionalAlerts)[0].consecutiveFailures,3);
 notifyFunctionalProviderFailures(f.base,evidence('FAILED',now+3),now+3,{notify:f.notify});assert.equal(f.calls,1);
 notifyFunctionalProviderFailures(f.base,evidence('UNKNOWN',now+4),now+4,{notify:f.notify});assert.equal(Object.keys(f.state().functionalAlerts).length,1);
 notifyFunctionalProviderFailures(f.base,evidence('NORMAL',now+5),now+5,{notify:f.notify});
 assert.deepEqual(f.state().functionalAlerts,{});assert.deepEqual(f.state().functionalPending,{});
 assert.equal(notifyFunctionalProviderFailures(f.base,evidence('FAILED',now+6),now+6,{notify:f.notify}).status,'FUNCTIONAL_FAILURE_PENDING');
 assert.equal(notifyFunctionalProviderFailures(f.base,evidence('FAILED',now+7),now+7,{notify:f.notify}).status,'FUNCTIONAL_FAILURE_PENDING');
 assert.equal(f.calls,1);
 assert.equal(notifyFunctionalProviderFailures(f.base,evidence('FAILED',now+8),now+8,{notify:f.notify}).status,'TEST_ONLY');
 assert.equal(f.calls,2);
});
test('duplicate observedAt does not advance consecutive failure count and recovery after 2 resets pending',t=>{
 const f=fixture(t);
 assert.equal(notifyFunctionalProviderFailures(f.base,evidence('FAILED',now),now,{notify:f.notify}).status,'FUNCTIONAL_FAILURE_PENDING');
 assert.equal(notifyFunctionalProviderFailures(f.base,evidence('FAILED',now),now,{notify:f.notify}).status,'FUNCTIONAL_FAILURE_PENDING');
 assert.equal(Object.values(f.state().functionalPending)[0].count,1);
 assert.equal(notifyFunctionalProviderFailures(f.base,evidence('FAILED',now+10),now+10,{notify:f.notify}).status,'FUNCTIONAL_FAILURE_PENDING');
 assert.equal(Object.values(f.state().functionalPending)[0].count,2);
 assert.equal(notifyFunctionalProviderFailures(f.base,evidence('NORMAL',now+20),now+20,{notify:f.notify}).status,'NO_CONFIRMED_FUNCTIONAL_FAILURE');
 assert.deepEqual(f.state().functionalPending,{});
 assert.equal(notifyFunctionalProviderFailures(f.base,evidence('FAILED',now+30),now+30,{notify:f.notify}).status,'FUNCTIONAL_FAILURE_PENDING');
 assert.equal(Object.values(f.state().functionalPending)[0].count,1);
 assert.equal(f.calls,0);
});
test('partial, unknown, expired and unverified evidence do not become user-facing failure',t=>{
 const f=fixture(t);
 for(const verdict of ['UNKNOWN','PARTIAL'])notifyFunctionalProviderFailures(f.base,evidence(verdict),now,{notify:f.notify});
 const expired=evidence('FAILED');expired.evidence[0].validThrough=now-1;expired.evidence[0].observedAt=now-100;
 notifyFunctionalProviderFailures(f.base,expired,now,{notify:f.notify});
 for(const field of ['publicationEligible','inventoryComplete']){const x=evidence('FAILED');x[field]=false;assert.equal(notifyFunctionalProviderFailures(f.base,x,now,{notify:f.notify}).status,'FUNCTIONAL_EVIDENCE_UNVERIFIED');}
 const historical=evidence('FAILED');historical.historicalAudit=true;assert.equal(notifyFunctionalProviderFailures(f.base,historical,now,{notify:f.notify}).status,'FUNCTIONAL_EVIDENCE_UNVERIFIED');
 assert.equal(f.calls,0);assert.deepEqual(f.state().functionalAlerts,{});
});
test('notification delivery failure can retry delivery only without transport replay',t=>{
 const f=fixture(t);let calls=0;
 const notify=()=>{calls++;return {status:calls===1?'WINDOW_FAILED':'TEST_ONLY'};};
 assert.equal(notifyFunctionalProviderFailures(f.base,evidence('FAILED',now),now,{notify}).status,'FUNCTIONAL_FAILURE_PENDING');
 assert.equal(notifyFunctionalProviderFailures(f.base,evidence('FAILED',now+1),now+1,{notify}).status,'FUNCTIONAL_FAILURE_PENDING');
 assert.equal(calls,0);
 assert.equal(notifyFunctionalProviderFailures(f.base,evidence('FAILED',now+2),now+2,{notify}).status,'WINDOW_FAILED');
 assert.deepEqual(f.state().functionalAlerts,{});
 assert.equal(Object.values(f.state().functionalPending)[0].count,3);
 assert.equal(notifyFunctionalProviderFailures(f.base,evidence('FAILED',now+2),now+2,{notify}).status,'TEST_ONLY');assert.equal(calls,2);
 assert.equal(fs.existsSync(path.join(f.base,'provider-endpoint-events.jsonl')),false);
});
test('new transport failure alone never invokes the notification callback',t=>{
 const f=fixture(t),id='b'.repeat(32);
 const line=JSON.stringify({communicationPaths:{'production.dataviz.cnn.io':{[id]:{requests:1,statuses:{TIMEOUT:1},observedAt:now}}}});
 refreshCommunicationAlerts(f.base,{now,notify:f.notify,readLog:()=>({status:'OBSERVED',lines:[line]})});
 assert.equal(f.calls,0);assert.equal(f.state().active['production.dataviz.cnn.io:'+id].detail,'TIMEOUT');
});
