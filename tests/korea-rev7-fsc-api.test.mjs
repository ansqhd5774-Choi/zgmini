import test from 'node:test';
import assert from 'node:assert/strict';
import {buildFscProjection} from '../worker/projection-builders/koreaFearGreed.mjs';
import {REV7_VERSION} from '../worker/korea-rev7-engine.mjs';
import {readProjectionResponse} from '../worker/projection-runtime-r52.mjs';
test('FSC display payload round trips through existing stored API without private fields',async()=>{
 const date='20261218',now=Date.parse('2026-12-19T00:00:00Z');
 const point={date,status:'READY',composite:55,factors:{}};
 const result={methodologyVersion:REV7_VERSION,observationDate:date,score:55,history:[point],markets:{KOSPI:{status:'READY',score:55,history:[point]},KOSDAQ:{status:'WARMUP',score:null,history:[{...point,status:'WARMUP',composite:null}]}}};
 const payload=buildFscProjection(result,new Date(now).toISOString());
 const envelope={payload,projection:{status:'READY',sourceStoredAt:now,expectedSourceStoredAt:now,sourceVersion:'test',expectedSourceVersion:'test'}};
 const db={prepare:()=>({bind:()=>({all:async()=>({results:[{body:JSON.stringify(envelope),stored_at:now}]})})})};
 const response=await readProjectionResponse(new Request('https://example.com/api/indicators/korea-funds'),db,'koreaFearGreed',{now});
 assert.equal(response.status,200);
 const body=await response.json();
 assert.equal(body.composite.score,55);assert.equal(body.markets.KOSPI.score,55);assert.equal(body.markets.KOSDAQ.score,null);
 assert.equal(body.markets.KOSPI.productionEligible,false);assert.equal('weights' in body.composite,false);
});
