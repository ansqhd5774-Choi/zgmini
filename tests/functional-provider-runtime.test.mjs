import test from 'node:test';import assert from 'node:assert/strict';
import fs from 'node:fs';import {assembleRuntimeProviderEvidence as build,matchProviderTaskScope} from '../scripts/pc-writer/functional-provider-runtime.mjs';
import {summarizeFunctionalProviders} from '../lib/diagnostic-layer/functional-provider-counts.mjs';
const tasks=JSON.parse(fs.readFileSync(new URL('../scripts/pc-writer/provider-task-scope-1980.json',import.meta.url))).tasks;
const now=Date.parse('2026-12-07T01:00:00Z');
test('only linked persisted collector success, not transport alone, becomes role evidence',()=>{
 const event={at:new Date(now-1000).toISOString(),job:'growth',status:'COMPLETE',providers:{'api.census.gov':{requests:1,statuses:{200:1}}}};
 const input=build({tasks,events:[event],jobs:{growth:{finished_at:now-1000,status:'COMPLETE'}},now});
 assert.equal(input.inventoryComplete,true);assert.equal(input.evidence.find(x=>x.host==='api.census.gov')?.verdict,'NORMAL');
 const missing=build({tasks,events:[event],now});assert.equal(missing.evidence.some(x=>x.host==='api.census.gov'),false);
 const unrelated=build({tasks,events:[event],jobs:{growth:{finished_at:now-120000,status:'COMPLETE'}},now});
 assert.equal(unrelated.evidence.some(x=>x.host==='api.census.gov'),false);
});
test('unknown active boundary or provider invalidates only functional denominator, not the existing transport contract',()=>{
 assert.equal(matchProviderTaskScope([...tasks,{name:'ZGMINI-NEW',actionsSha256:'0'.repeat(64)}]),false);
 const changed=tasks.map((x,i)=>i?x:{...x,actionsSha256:'0'.repeat(64)});assert.equal(matchProviderTaskScope(changed),false);
 assert.equal(build({tasks,observedHosts:['new.example'],now}).inventoryComplete,false);
 assert.equal(build({tasks:null,now}).inventoryComplete,false);
});
test('calendar role failure remains explicit and cannot erase another source successful role',()=>{
 const input=build({tasks,calendar:{body:{sources:{bls:{status:'READY',checkedAt:new Date(now-1000).toISOString()},nyfed:{status:'SOURCE_FAILED',attemptedAt:new Date(now-500).toISOString()}}}},now});
 const result=summarizeFunctionalProviders({...input,now});
 assert.equal(result.rows.find(x=>x.host==='www.bls.gov').state,'NORMAL');
 assert.equal(result.rows.find(x=>x.host==='www.newyorkfed.org').state,'FAILED');
 assert.equal(result.inventoryComplete,true);assert.ok(result.http.unknown>0);
});
