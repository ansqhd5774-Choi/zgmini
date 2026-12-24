import test from 'node:test';
import assert from 'node:assert/strict';
import {storedMarketResponse as original} from '../worker/market-operational-store.mjs';
import {storedMarketResponse as candidate} from '../worker/candidate-market-operational-store.mjs';
import {regimeChartRows} from '../lib/market-score/market-regime-chart-2525.mjs';
const date='2026-10-02', point={date,leading:30,lagging:60,q1:20,q3:70,displayState:null};
const row={snapshot_key:'regime-reconstructed:'+date,body:JSON.stringify({...point,displayState:4,version:'REGIME_RECONSTRUCTION_R1',actualObservation:false,lookAheadSafe:false})};
test('both response readers overlay missing regime in JSON and NDJSON',async()=>{
 const now=Date.now(),body={overall:{score:57.9},domains:[],marketRegime:{points:[point]}};
 for(const reader of [original,candidate])for(const accept of ['application/json','application/x-ndjson']){
  const response=await reader(new Request('https://zgmini.kr/api/market-score',{headers:{accept}}),{now,store:{readScore:async()=>({body,storedAt:now}),readRegimeReconstruction:async()=>[row]}});
  assert.equal(response.status,200);
  assert.equal(response.headers.get('x-market-regime-reconstruction'),'1');
  const parsed=await response.json(),out=accept.includes('ndjson')?parsed.body:parsed;
  assert.equal(out.marketRegime.points[0].displayState,4);
  assert.equal(out.overall.score,57.9);
  assert.equal(point.displayState,null);
 }
});
test('both readers expose overlay failure while retaining stored scores',async()=>{
 const now=Date.now(),body={overall:{score:57.9},domains:[],marketRegime:{points:[point]}};
 for(const reader of [original,candidate]){
  const response=await reader(new Request('https://zgmini.kr/api/market-score'),{now,store:{readScore:async()=>({body,storedAt:now}),readRegimeReconstruction:async()=>{throw Error('fixture');}}});
  assert.equal(response.headers.get('x-market-regime-reconstruction'),'ERROR');
  assert.equal((await response.json()).overall.score,57.9);
 }
});
test('intraday rendering connects adjacent daily anchors but not missing days',()=>{
 const day=86400000,start=Date.UTC(2026,9,2);
 const points=[{ts:start+day/2,value:51},{ts:start+day*1.5,value:52}];
 const rows=regimeChartRows(points,[point,{...point,date:'2026-10-03',leading:40},{...point,date:'2026-10-05'}],start,start+3*day,7);
 assert.equal(rows.find(p=>p.ts===points[0].ts).leading,35);
 assert.equal(rows.find(p=>p.ts===points[0].ts).value,51);
 assert.equal(rows.find(p=>p.ts===points[1].ts).leading,undefined);
 assert.equal(rows.find(p=>p.ts===start+2*day).regimeBand,null);
});
