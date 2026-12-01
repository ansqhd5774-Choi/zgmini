import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {SCENARIOS,syntheticEnvelope,measureDataContracts,validateProjectionMapping}
 from '../scripts/ci-data-contract-r2.mjs';

import {PUBLIC_PROJECTION_KEYS} from '../worker/market-public-projection-store.mjs';
import {PROJECTION_ROUTES,PROJECTION_CADENCE_MS} from '../worker/projection-runtime-r52.mjs';

test('all published projection ids x seven states are measured without provider or write',async()=>{
 const r=await measureDataContracts();
 const count=Object.keys(PUBLIC_PROJECTION_KEYS).length;
 assert.equal(r.projections,count);
 assert.equal(r.scenarios,7);
 assert.equal(r.contractChecks,count*7);
 assert.equal(r.results.length,count*7);
 assert.equal(r.providerCalls,0);
 assert.equal(r.writeStatements,0);
 assert.equal(r.operationalDataVerified,false);
 assert.equal(r.results.filter(x=>x.status===200).length,count*2);
 assert.equal(r.results.filter(x=>x.status===503).length,count*4);
 assert.equal(r.results.filter(x=>x.status===405).length,count);
});
test('zero and null are distinct and date/version metadata are not fabricated',()=>{
 const zero=syntheticEnvelope('ready-zero');
 const empty=syntheticEnvelope('ready-null');
 assert.equal(zero.body.payload.score,0);
 assert.equal(empty.body.payload.score,null);
 assert.equal(zero.body.payload.observations[0].value,0);
 assert.equal(zero.body.payload.observations[1].value,null);
 assert.equal(zero.body.projection.sourceVersion,zero.body.projection.expectedSourceVersion);
 assert.notEqual(syntheticEnvelope('stale-version').body.projection.sourceVersion,
  syntheticEnvelope('stale-version').body.projection.expectedSourceVersion);
});
test('all unavailable conditions preserve their exact classification',()=>{
 assert.deepEqual(SCENARIOS.map(x=>x.name),[
  'ready-zero','ready-null','missing','stale-version',
  'source-future','source-expired','post-denied']);
 assert.deepEqual(SCENARIOS.filter(x=>x.status===503).map(x=>x.reason),[
  'STORED_PROJECTION_PENDING','STORED_PROJECTION_STALE',
  'STORED_PROJECTION_STALE','STORED_PROJECTION_STALE']);
});
test('incorrect reader status is rejected instead of claimed PASS',async()=>{
 await assert.rejects(measureDataContracts({reader:async()=>({
  status:200,json:async()=>({score:0}),
  headers:{get:()=>null}
 })}),/CI_DATA_ZERO_NULL_OR_BODY_CHANGED/);
});
test('unexpected extra D1 reads are rejected',async()=>{
 const reader=async(_req,db,id)=>{
  await db.prepare('SELECT body,stored_at FROM market_public_snapshots_v1 WHERE snapshot_key=?')
   .bind('invalid-key').all();
  return {status:200,json:async()=>({status:'READY'}),headers:{get:()=>null}};
 };
 await assert.rejects(measureDataContracts({reader}),/CI_DATA_WRONG_STORAGE_KEY/);
});
test('invalid report context and read policy mutations fail closed',async()=>{
 await assert.rejects(measureDataContracts({reader:null}),/CI_DATA_READER_INVALID/);
 await assert.rejects(measureDataContracts({now:NaN}),/CI_DATA_READER_INVALID/);
});
test('existing CI executes focused Data contract without removing prior tests',()=>{
 const y=readFileSync(new URL('../.github/workflows/node.js.yml',import.meta.url),'utf8');
 assert.match(y,/node scripts\/ci-data-contract-r2\.mjs/);
 assert.match(y,/artifacts\/ci-data-contract\/report\.json/);
 assert.match(y,/node scripts\/ci-architecture-boundary\.mjs/);
 assert.match(y,/npm audit --omit=dev --audit-level=high/);
 assert.match(y,/node --test tests\/\*\.test\.mjs/);
 const step = y.split('      - name: ').find(block => block.startsWith("Verify stored data read and freshness contract\n"));
 assert.ok(step);
 assert.doesNotMatch(step,/continue-on-error:\s*true/);
});

test('projection mapping accepts additions but rejects missing required ids, duplicates and missing cadence',()=>{
 const keys={...PUBLIC_PROJECTION_KEYS,newProjection:'detail:new:v1'};
 const routes={...PROJECTION_ROUTES,'/api/new-detail':'newProjection'};
 const cadence={...PROJECTION_CADENCE_MS,newProjection:1000};
 assert.doesNotThrow(()=>validateProjectionMapping(keys,routes,cadence));
 assert.throws(()=>validateProjectionMapping({...keys,newProjection:keys.inflation},routes,cadence),/CI_DATA_KEY_SET_INVALID/);
 assert.throws(()=>validateProjectionMapping(keys,PROJECTION_ROUTES,cadence),/CI_DATA_ROUTE_MAPPING_INVALID/);
 assert.throws(()=>validateProjectionMapping(keys,routes,PROJECTION_CADENCE_MS),/CI_DATA_CADENCE_INVALID/);
 delete keys.inflation;
 assert.throws(()=>validateProjectionMapping(keys,routes,cadence),/CI_DATA_KEY_SET_INVALID/);
});
