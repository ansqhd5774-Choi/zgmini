import test from 'node:test';
import assert from 'node:assert/strict';
import {publishReconstruction} from '../scripts/pc-writer/publish-reconstruction.mjs';
import {DATES,PREFIX} from '../lib/market-score/composite-reconstruction-r1.mjs';
function fixture(){
 const saved=new Map([['current',{body:'protected',stored_at:1}]]);let writes=0;
 const local={prepare:()=>({bind:key=>({first:async()=>({stored_at:2,body:JSON.stringify({date:key.slice(PREFIX.length),version:'COMPOSITE_RECONSTRUCTION_R1',modelVersion:'CM-R1',score:50,source:'STORED_COMPOSITE_TREND',actualObservation:false,lookAheadSafe:false})})})})};
 const remote={query:async(db,sql,[key])=>({results:saved.has(key)?[saved.get(key)]:[]}),request:async(db,batch)=>{for(const {sql,params:[key,body,stored_at]} of batch){assert.match(sql,/DO NOTHING/);assert.ok(key.startsWith(PREFIX));if(!saved.has(key)){saved.set(key,{body,stored_at});writes++;}}}};
 return {local,remote,saved,writes:()=>writes};
}
test('approval, six inserts, replay and current protection',async()=>{const f=fixture();await assert.rejects(publishReconstruction(f.local,f.remote,'core'),/APPROVAL/);assert.equal(f.writes(),0);assert.equal((await publishReconstruction(f.local,f.remote,'core',{approved:true})).verified,6);assert.equal(f.writes(),6);assert.equal((await publishReconstruction(f.local,f.remote,'core',{approved:true})).submitted,0);assert.equal(f.saved.get('current').body,'protected');});
test('conflict fails before writes',async()=>{const f=fixture();f.saved.set(PREFIX+DATES[5],{body:'conflict',stored_at:2});await assert.rejects(publishReconstruction(f.local,f.remote,'core',{approved:true}),/CONFLICT/);assert.equal(f.writes(),0);});
