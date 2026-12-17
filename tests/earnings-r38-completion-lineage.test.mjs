import test from 'node:test';
import assert from 'node:assert/strict';
import {compareR38Completion} from '../scripts/pc-writer/earnings-r38-completion-lineage.mjs';
const now=Date.parse('2026-12-17T10:20:00Z');
function fixture(){
 const source='a'.repeat(40),manifestSha256='b'.repeat(64),runId='run-1',coreCycleId='cycle-1';
 return {now,marker:{status:'BEGIN',at:new Date(now-60000).toISOString(),source,manifestSha256,runId},completion:{at:new Date(now-1000).toISOString(),lane:'core',status:'COMPLETE',publishRequested:true,publishSkipped:false,collectionExit:0,publicationExit:0,coreCheckoutSourceSha:source,coreCycleId,coreReleaseExecution:{runId,coreRelease:{source,manifestSha256},nativeOriginVerified:true},coreResultLineage:{status:'VERIFIED',allBusinessDataVerified:true,coreCycleId,collection:{coreCycleId,status:'COMPLETE'},writer:{coreCycleId,source,status:'VERIFIED'}}}};
}
test('matching evidence never grants execution or publication',()=>assert.deepEqual(compareR38Completion(fixture()),{ok:true,code:'COMPLETION_EVIDENCE_MATCHED',publicationAllowed:false,executionAllowed:false}));
for(const [name,mutate,code] of [
 ['expired',x=>x.marker.at=new Date(now-31*60000).toISOString(),'CORE_BEGIN_MISSING_OR_EXPIRED'],
 ['claimed',x=>x.marker.status='DISPATCHING','CORE_BEGIN_MISSING_OR_EXPIRED'],
 ['wrong lane',x=>x.completion.lane='korea','CORE_COMPLETION_NOT_OBSERVED'],
 ['wrong source',x=>x.completion.coreCheckoutSourceSha='c'.repeat(40),'CORE_EXECUTION_IDENTITY_MISMATCH'],
 ['wrong run',x=>x.completion.coreReleaseExecution.runId='other','CORE_EXECUTION_IDENTITY_MISMATCH'],
 ['wrong manifest',x=>x.completion.coreReleaseExecution.coreRelease.manifestSha256='c'.repeat(64),'CORE_EXECUTION_IDENTITY_MISMATCH'],
 ['unverified origin',x=>x.completion.coreReleaseExecution.nativeOriginVerified=false,'CORE_EXECUTION_IDENTITY_MISMATCH'],
 ['wrong cycle',x=>x.completion.coreResultLineage.writer.coreCycleId='other','CORE_COMPLETION_LINEAGE_MISMATCH']
])test(name,()=>{const x=fixture();mutate(x);assert.deepEqual(compareR38Completion(x),{ok:false,code});});

for(const [name,mutate] of [['readonly',x=>x.completion.publishRequested=false],['skipped publication',x=>x.completion.publishSkipped=true],['collection failed',x=>x.completion.collectionExit=1],['publication failed',x=>x.completion.publicationExit=1],['business unverified',x=>x.completion.coreResultLineage.allBusinessDataVerified=false]])test(name,()=>{const x=fixture();mutate(x);assert.deepEqual(compareR38Completion(x),{ok:false,code:'CORE_BUSINESS_COMPLETION_UNVERIFIED'});});
