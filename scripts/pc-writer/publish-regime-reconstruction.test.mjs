import test from 'node:test';
import assert from 'node:assert/strict';
import {publishRegimeReconstruction} from './publish-regime-reconstruction.mjs';
import {REGIME_DATES,REGIME_PREFIX} from '../../lib/market-score/regime-reconstruction-r1.mjs';
function fixture(){
 const source=new Map(REGIME_DATES.map(date=>[REGIME_PREFIX+date,{body:JSON.stringify({date,version:'REGIME_RECONSTRUCTION_R1',actualObservation:false,lookAheadSafe:false,displayState:4,leading:40,lagging:60,q1:20,q3:80}),stored_at:123}]));
 const dest=new Map();let writes=0;
 const local={prepare:()=>({bind:key=>({first:async()=>source.get(key)})})};
 const remote={query:async(_core,_sql,[key])=>({results:dest.has(key)?[dest.get(key)]:[]}),request:async(_core,rows)=>{for(const {sql,params:[key,body,stored_at]} of rows){assert.match(sql,/ON CONFLICT\(snapshot_key\) DO NOTHING/);if(!dest.has(key)){dest.set(key,{body,stored_at});writes++;}}}};
 return {source,dest,local,remote,writes:()=>writes};
}
test('approval and exact 27 insert-only rows, idempotent replay',async()=>{const f=fixture();await assert.rejects(publishRegimeReconstruction(f.local,f.remote,'core'),/APPROVAL_REQUIRED/);assert.equal(f.writes(),0);assert.deepEqual(await publishRegimeReconstruction(f.local,f.remote,'core',{approved:true}),{verified:27,submitted:27});assert.deepEqual(await publishRegimeReconstruction(f.local,f.remote,'core',{approved:true}),{verified:27,submitted:0});assert.equal(f.writes(),27);});
test('conflict and missing input fail before writes',async()=>{for(const conflict of [true,false]){const f=fixture();const key=REGIME_PREFIX+REGIME_DATES.at(-1);if(conflict)f.dest.set(key,{body:'different',stored_at:123});else f.source.delete(key);await assert.rejects(publishRegimeReconstruction(f.local,f.remote,'core',{approved:true}),/RECONSTRUCTION_(CONFLICT|MISSING)/);assert.equal(f.writes(),0);}});
test('readback mismatch fails',async()=>{const f=fixture();f.remote.request=async()=>{};await assert.rejects(publishRegimeReconstruction(f.local,f.remote,'core',{approved:true}),/READBACK_FAILED/);});
