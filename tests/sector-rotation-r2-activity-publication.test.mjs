import test from 'node:test';
import assert from 'node:assert/strict';
import {prepareRotationActivityPublication as prepare} from '../scripts/pc-writer/sector-rotation-r2-activity-publication.mjs';
import {buildRotationActivityCandidatePayload as payload} from '../scripts/pc-writer/sector-rotation-r2-activity-contract-readonly.mjs';
const now=Date.parse('2026-12-16T00:00:00Z');
const body=payload([{date:'2026-12-15',score:61,status:'READY'}]);
const store=row=>({async readOutput(key){assert.equal(key,'sector-rotation-index-r2-candidate');return row}});
test('publication projection exposes only derived score history',async()=>{
 const result=await prepare(store({body,storedAt:now}),{now});
 assert.deepEqual(result,{status:'PREPARED',key:'sector-rotation-index-r2',storedAt:now,body:{version:body.version,status:'READY',observationDate:body.observationDate,score:61,history:body.history}});
});
test('missing, future, modified or incomplete candidate cannot be prepared',async()=>{
 for(const row of [null,{body,storedAt:now+1},{body:{...body,rawPrices:[1]},storedAt:now},{body:{...body,publicationAllowed:true},storedAt:now},{body:payload([{date:'2026-12-15',score:null,status:'INSUFFICIENT_HISTORY'}]),storedAt:now}]){
  assert.equal((await prepare(store(row),{now})).status,'BLOCKED');
 }
});

import {publishRotationActivity as publish} from '../scripts/pc-writer/sector-rotation-r2-activity-publication.mjs';
function remoteFixture(initial=null,drop=false){
 let row=initial,writes=0;
 const remote={async query(db,sql,args){assert.deepEqual(args,['sector-rotation-index-r2']);return {results:row?[row]:[]}},adapter(db,opts){assert.equal(opts.allowWrites,true);return {prepare(sql){assert.match(sql,/excluded.stored_at>/);return {bind(key,encoded,storedAt){assert.equal(key,'sector-rotation-index-r2');return {async run(){writes++;if(!drop)row={body:encoded,stored_at:storedAt}}}}}}}}};
 return {remote,get writes(){return writes}};
}
test('D1 publication verifies readback and skips identical replay',async()=>{
 const f=remoteFixture(),s=store({body,storedAt:now});
 assert.equal((await publish(s,f.remote,'core',{now})).status,'VERIFIED');
 assert.equal((await publish(s,f.remote,'core',{now})).status,'UNCHANGED');
 assert.equal(f.writes,1);
});
test('D1 newer or conflicting record is preserved',async()=>{
 const prepared=await prepare(store({body,storedAt:now}),{now});
 const newer=remoteFixture({body:JSON.stringify(prepared.body),stored_at:now+1});
 assert.equal((await publish(store({body,storedAt:now}),newer.remote,'core',{now})).status,'REMOTE_NEWER_PRESERVED');
 const conflict=remoteFixture({body:JSON.stringify({...prepared.body,score:62}),stored_at:now});
 await assert.rejects(publish(store({body,storedAt:now}),conflict.remote,'core',{now}),/ROTATION_PUBLIC_SAME_DAY_CONFLICT/);
 assert.equal(newer.writes+conflict.writes,0);
});
test('missing D1 readback cannot report verified',async()=>{
 const f=remoteFixture(null,true);
 await assert.rejects(publish(store({body,storedAt:now}),f.remote,'core',{now}),/ROTATION_PUBLIC_READBACK_FAILED/);
});
