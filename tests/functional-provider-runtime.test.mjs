import test from 'node:test';import assert from 'node:assert/strict';
import {assembleRuntimeProviderEvidence as build,matchProviderTaskScope,readConfiguredGmhScope} from '../scripts/pc-writer/functional-provider-runtime.mjs';
import fs from 'node:fs';import path from 'node:path';import os from 'node:os';import {createHash} from 'node:crypto';
import scope from '../scripts/pc-writer/provider-task-scope-1980.mjs';
import {summarizeFunctionalProviders} from '../lib/diagnostic-layer/functional-provider-counts.mjs';
const tasks=scope.tasks;
const now=Date.parse('2026-12-07T01:00:00Z');
test('unused registration retirement removes the active denominator, preserves discovery and reverses on re-registration',()=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'gmh-lifecycle-')),home=path.join(root,'pc-writer'),dir=path.join(root,'theme-config','definitions'),retired=path.join(root,'theme-config','retired');
 fs.mkdirSync(home);fs.mkdirSync(dir,{recursive:true});fs.mkdirSync(retired);
 const definition={id:'ai-software',provider:'getmarkethistory'},bytes=Buffer.from(JSON.stringify(definition));
 const receipt={schema:'ZGMINI_UNUSED_PROVIDER_RETIREMENT_V1',host:'getmarkethistory.com',method:'API',retirementReason:'OWNER_POLICY',retiredAt:now-1000,registrationId:'ai-software',archiveFile:'ai-software-1980-20261207.json',definitionSha256:createHash('sha256').update(bytes).digest('hex'),noPublicPublication:true};
 const archive=path.join(retired,receipt.archiveFile);fs.writeFileSync(archive,bytes);fs.writeFileSync(path.join(retired,'getmarkethistory-1980.json'),JSON.stringify(receipt));
 try{
  const state=readConfiguredGmhScope(home,now);assert.equal(state.registrations.length,0);assert.equal(state.retirement.retirementVerified,true);
  const result=summarizeFunctionalProviders({...build({tasks,retirements:[state.retirement],now}),now});
  assert.equal(result.api.discovered,15);assert.equal(result.api.total,14);assert.equal(result.api.retiredOther,1);assert.equal(result.api.deletedUnrecoverable,0);assert.equal(result.api.normal,0);
  fs.writeFileSync(path.join(dir,'ai-software.json'),bytes);assert.equal(readConfiguredGmhScope(home,now).retirement,null);
  assert.equal(summarizeFunctionalProviders({...build({tasks,now}),now}).api.total,15);fs.unlinkSync(path.join(dir,'ai-software.json'));
  fs.writeFileSync(archive,Buffer.from(JSON.stringify({...definition,provider:'other'})));assert.equal(readConfiguredGmhScope(home,now).retirement,null);
  fs.writeFileSync(archive,bytes);const approvals=path.join(root,'theme-config','public-approvals');fs.mkdirSync(approvals);fs.writeFileSync(path.join(approvals,'ai-software.json'),'{}');assert.equal(readConfiguredGmhScope(home,now).retirement,null);
 }finally{assert.ok(root.startsWith(os.tmpdir()));fs.rmSync(root,{recursive:true,force:true});}
});
test('only linked persisted collector success, not transport alone, becomes role evidence',()=>{
 const event={at:new Date(now-1000).toISOString(),job:'growth',status:'COMPLETE',providers:{'api.census.gov':{requests:1,statuses:{200:1}}}};
 const input=build({tasks,events:[event],jobs:{growth:{finished_at:now-1000,status:'COMPLETE'}},now});
 assert.equal(input.inventoryComplete,true);assert.equal(input.evidence.find(x=>x.host==='api.census.gov')?.verdict,'NORMAL');
 const missing=build({tasks,events:[event],now});assert.equal(missing.evidence.some(x=>x.host==='api.census.gov'),false);
 const unrelated=build({tasks,events:[event],jobs:{growth:{finished_at:now-120000,status:'COMPLETE'}},now});
 assert.equal(unrelated.evidence.some(x=>x.host==='api.census.gov'),false);
});
test('required Task drift and unknown provider invalidate inventory; unrelated Task additions do not',()=>{
 assert.equal(matchProviderTaskScope([...tasks,{name:'ZGMINI-VSCode-AI-Router',actionsSha256:'0'.repeat(64)}]),true);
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

test('required Task removal and duplicate identities cannot pass subset matching',()=>{assert.equal(matchProviderTaskScope(tasks.slice(1)),false);assert.equal(matchProviderTaskScope([...tasks,tasks[0]]),false);assert.equal(build({tasks:[...tasks,{name:'ZGMINI-VSCode-AI-Router',actionsSha256:'0'.repeat(64)}],now}).inventoryComplete,true);});
