import test from 'node:test';
import assert from 'node:assert/strict';
import {runFscProbeOnly} from '../scripts/pc-writer/collect-local.mjs';
test('FSC isolated entry invokes only injected probe without database',async()=>{
 const result=await runFscProbeOnly('nonexistent-fixture-root',['--fsc-probe','20261221'],{probe:async(base,date)=>{assert.equal(base,'nonexistent-fixture-root');assert.equal(date,'20261221');return {fixture:true}}});
 assert.equal(result.operationalWrites,0);assert.equal(result.publicationAllowed,false);assert.equal(result.result.fixture,true);
});
test('FSC isolated entry rejects mixed options and invalid dates',async()=>{
 for(const args of [['--fsc-probe','20261221','--korea'],['--fsc-probe','20260230'],['--fsc-probe']]){
 await assert.rejects(runFscProbeOnly('unused',args,{probe:()=>assert.fail('must not call')}),/FSC_PROBE_SCOPE/);
 }
});
