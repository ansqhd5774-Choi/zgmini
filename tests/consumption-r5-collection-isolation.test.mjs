import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {localDatabase} from '../scripts/pc-writer/local-db.mjs';
import {collectConsumptionR5,overdueConsumptionPromotionJob} from '../scripts/pc-writer/consumption-r5.mjs';
import {marketOperationalStore} from '../worker/market-operational-store.mjs';
import {calculateConsumptionR5} from '../lib/market-score/consumption-r5.mjs';

const start=Date.parse('2026-12-04T00:00:00Z'),day=86400000;
const months=Array.from({length:166},(_,i)=>({date:new Date(Date.UTC(2013,i,1)).toISOString().slice(0,10),value:String(100*Math.exp(i*.002))}));
const pceLines=[1,2,13,4,5,6,7,9,10,11,12,15,16,17,18,19,20,21,22];
const beaRows=lines=>lines.flatMap(line=>months.map(x=>({LineNumber:String(line),TimePeriod:x.date.slice(0,4)+'M'+x.date.slice(5,7),DataValue:x.value,LineDescription:'fixture '+line})));
const providerFixture=({fail,short=false}={})=>{
 const calls=[];
 const fetchImpl=async url=>{
  const u=new URL(url),initial=u.searchParams.get('output_type')==='4';
  const id=u.hostname==='apps.bea.gov'?u.searchParams.get('TableName'):u.searchParams.get('series_id')+(initial?':initial':'');
  calls.push(id);
  if(fail===id)return {ok:false,status:503};
  if(u.hostname==='apps.bea.gov')return {ok:true,json:async()=>({BEAAPI:{Results:{Data:beaRows(u.searchParams.get('TableName')==='U20306'?pceLines:[37,35,40]).filter(x=>!short||x.TimePeriod==='2026M10')}}})};
  return {ok:true,json:async()=>({observations:months.map(x=>({...x,realtime_start:x.date}))})};
 };
 return {calls,fetchImpl};
};
async function withDb(fn){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'r5-isolation-')),db=localDatabase(path.join(dir,'core.sqlite'));
 try{await fn(db,marketOperationalStore(db))}finally{db.close();fs.rmSync(dir,{recursive:true,force:true})}
}
const run=(db,at,fixture)=>collectConsumptionR5({db,now:at,clock:()=>at,providers:{FRED_API_KEY:'fixture',BEA_API_KEY:'fixture'},fetchImpl:fixture.fetchImpl});
test('BEA 503 isolates failure, persists eight groups and resumes only failed source in real SQLite',()=>withDb(async(db,store)=>{
 const first=providerFixture({fail:'U20306'});
 const a=await run(db,start,first);
 assert.equal(a.status,'FAILED');assert.equal(a.providerRequests,15);assert.equal(a.readyGroups,8);
 assert.deepEqual(a.failedGroups,[{id:'pce',reason:'R5_PROVIDER_HTTP'}]);
 assert.equal(await store.readInput('consumption-r5'),null);
 assert.equal(await store.readInput('consumption-r5-stage-pce'),null);
 assert.equal((await store.readInput('consumption-r5-stage-income')).storedAt,start);
 const second=providerFixture(),at=start+60000;
 const b=await run(db,at,second);
 assert.equal(b.status,'COMPLETE',JSON.stringify(b));assert.deepEqual(second.calls,['U20306']);
 const saved=await store.readInput('consumption-r5');
 assert.equal(saved.storedAt,at);assert.equal(saved.body.collectionEvidence.acquiredAt.release,start);
 assert.equal(saved.body.collectionEvidence.acquiredAt.pce,at);
 assert.equal(calculateConsumptionR5(saved.body,{asOfDate:'2026-12-04'}).score,b.score);
 const cached=providerFixture();assert.equal((await run(db,at+60000,cached)).providerRequests,0);
 assert.deepEqual(cached.calls,[]);
}));
test('FRED pair remains atomic and retry does not fetch unrelated groups',()=>withDb(async(db,store)=>{
 const a=await run(db,start,providerFixture({fail:'USPRIV:initial'}));
 assert.equal(a.status,'FAILED');assert.equal(a.readyGroups,8);
 assert.equal(await store.readInput('consumption-r5-stage-privateEmployment'),null);
 const second=providerFixture(),b=await run(db,start+60000,second);
 assert.equal(b.status,'COMPLETE',JSON.stringify(b));assert.deepEqual(second.calls,['USPRIV','USPRIV:initial']);
}));
test('expired groups are not reused, and a failed refresh preserves accepted snapshot',()=>withDb(async(db,store)=>{
 const a=await run(db,start,providerFixture());assert.equal(a.status,'COMPLETE',JSON.stringify(a));
 const original=await store.readInput('consumption-r5');
 const failure=providerFixture({fail:'U20306'}),b=await run(db,start+day,failure);
 assert.equal(b.status,'FAILED');assert.equal(failure.calls.length,15);
 assert.deepEqual(await store.readInput('consumption-r5'),original);
}));
test('tampered checkpoint is fetched again and score PARTIAL cannot replace accepted input',()=>withDb(async(db,store)=>{
 await run(db,start,providerFixture({fail:'U20306'}));
 const old=await store.readInput('consumption-r5-stage-income');
 await store.writeInput('consumption-r5-stage-income',{...old.body,payloadSha256:'0'.repeat(64)},start);
 const fixture=providerFixture({short:true}),b=await run(db,start+60000,fixture);
 assert.deepEqual(fixture.calls,['U20306','T20600']);
 assert.equal(b.status,'PARTIAL');assert.equal(await store.readInput('consumption-r5'),null);
 assert.equal(b.reason,'R5_INPUT_INCOMPLETE');
 const before=await store.readInput('consumption-r5-pending');
 const cached=providerFixture(),again=await run(db,start+120000,cached);
 assert.equal(again.status,'PARTIAL');assert.equal(again.reason,'R5_INPUT_INCOMPLETE');
 assert.equal(again.providerRequests,0);assert.equal(again.resumed,true);
 assert.deepEqual(cached.calls,[]);
 assert.deepEqual(await store.readInput('consumption-r5-pending'),before);
 assert.equal(await store.readInput('consumption-r5'),null);
}));

test('newer verified READY pending selects one normal slot and promotes without provider calls',()=>withDb(async(db,store)=>{
 await run(db,start,providerFixture());
 const at=start+60000;
 const accepted=await store.readInput('consumption-r5');
 // Simulate a pre-upgrade pending batch; the existing input clock is preserved.
 await store.writeInput('consumption-r5-pending',accepted.body,at);
 assert.equal(await overdueConsumptionPromotionJob(db,at+1000),'consumption');
 const fixture=providerFixture();
 const r=await collectConsumptionR5({db,now:at+1000,storedOnly:true,fetchImpl:fixture.fetchImpl});
 assert.equal(r.status,'COMPLETE');
 assert.equal(r.providerRequests,0);
 assert.deepEqual(fixture.calls,[]);
 assert.equal((await store.readInput('consumption-r5')).storedAt,at);
 assert.equal(await overdueConsumptionPromotionJob(db,at+2000),null);
}));
test('priority does not repeat a tried batch, accept tampering or use an expired batch',()=>withDb(async(db,store)=>{
 await run(db,start,providerFixture());
 const accepted=await store.readInput('consumption-r5'),at=start+60000;
 await store.writeInput('consumption-r5-pending',accepted.body,at);
 const lease=await store.claim('consumption',at+1000);
 assert.equal(await overdueConsumptionPromotionJob(db,at+2000),null);
 await store.finish('consumption',lease,at+1000,'FAILED');
 assert.equal(await overdueConsumptionPromotionJob(db,at+2000),null);
 await store.writeInput('consumption-r5-pending',{...accepted.body,sourceVersion:'tampered'},at+3000);
 assert.equal(await overdueConsumptionPromotionJob(db,at+4000),null);
 await store.writeInput('consumption-r5-pending',accepted.body,at+3000);
 assert.equal(await overdueConsumptionPromotionJob(db,start+day+1),null);
 const fixture=providerFixture();
 const r=await collectConsumptionR5({db,now:start+day+1,storedOnly:true,fetchImpl:fixture.fetchImpl});
 assert.equal(r.status,'SKIPPED');
 assert.equal(r.providerRequests,0);
 assert.deepEqual(fixture.calls,[]);
 assert.deepEqual(await store.readInput('consumption-r5'),accepted);
}));
