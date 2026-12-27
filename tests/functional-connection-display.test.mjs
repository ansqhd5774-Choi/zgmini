import test from 'node:test';import assert from 'node:assert/strict';
import {functionalConnectionDisplay as display} from '../lib/diagnostic-layer/functional-connection-display.mjs';
import {API_CONNECTION_SNAPSHOT_MAX_AGE_MS,publicApiConnectionSummary,summarizeFunctionalConnectionCounts} from '../worker/api-connection-health.mjs';
const now=Date.parse('2026-12-07T01:00:00Z');
const fixture=()=>({version:1,source:'PC_FUNCTIONAL_PROVIDER_V1',inventoryComplete:true,observedAt:new Date(now).toISOString(),api:{normal:2,failed:0,partial:1,unknown:1,total:4},http:{normal:1,failed:1,partial:0,unknown:0,total:2}});
test('public functional aggregates reach display without relabeling partial as failed',()=>{
 const raw={version:1,status:'partial',coverage:'PARTIAL',scope:'monitored-source-endpoints',activeInventoryVerified:true,limitedCoverage:false,checkedAt:new Date(now).toISOString(),api:null,http:null,normal:null,failed:null,unknown:null,total:null,functional:summarizeFunctionalConnectionCounts(fixture(),now)};
 const response=publicApiConnectionSummary(raw);const actual=display(response.functional,now);
 assert.deepEqual(actual.api,fixture().api);assert.equal(actual.http.total,2);assert.equal(actual.status,'partial');
 assert.equal(actual.api.failed,0);assert.equal(actual.api.partial,1);
});
test('stale, future, unbalanced and private-bearing payloads cannot become functional display',()=>{
 assert.equal(display(fixture(),now+API_CONNECTION_SNAPSHOT_MAX_AGE_MS+1),null);assert.equal(display(fixture(),now-1),null);
 const broken=fixture();broken.api.normal++;assert.equal(display(broken,now),null);
 assert.equal(display({...fixture(),hosts:['private.example']},now),null);
 const nested=fixture();nested.api.token='secret';assert.equal(display(nested,now),null);
 assert.equal(display(null,now),null);
});
test('unknown evidence is neutral rather than an invented provider failure',()=>{
 const value=fixture();value.api={normal:2,failed:0,partial:0,unknown:2,total:4};value.http={normal:2,failed:0,partial:0,unknown:0,total:2};
 assert.equal(display(value,now).status,'unknown');value.api={normal:4,failed:0,partial:0,unknown:0,total:4};assert.equal(display(value,now).status,'healthy');
});

test('public indicator never replaces missing functional evidence with the 31-host transport cohort',()=>{const transport={scope:'monitored-source-endpoints',activeInventoryVerified:true,limitedCoverage:false,status:'partial',coverage:'PARTIAL',checkedAt:new Date(now).toISOString(),api:{normal:13,failed:1,unknown:0,total:14},http:{normal:29,failed:2,unknown:0,total:31}};for(const functional of [undefined,null,{...fixture(),inventoryComplete:false},{...fixture(),observedAt:new Date(now-(API_CONNECTION_SNAPSHOT_MAX_AGE_MS+60000)).toISOString()}]){const x=publicApiConnectionSummary({...transport,functional},now,{requireFunctional:true});assert.equal(x.api,null);assert.equal(x.http,null);assert.equal(x.status,'unknown');}const input={...fixture(),api:{normal:14,failed:0,partial:0,unknown:0,total:14},http:{normal:22,failed:0,partial:0,unknown:0,total:22}};const x=publicApiConnectionSummary({...transport,functional:input},now,{requireFunctional:true});assert.equal(x.api.normal,14);assert.equal(x.http.total,22);assert.equal(x.status,'healthy');});
