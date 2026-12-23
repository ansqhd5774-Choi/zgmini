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

test('FSC isolated entry forwards bounded history filter',async()=>{
 const result=await runFscProbeOnly('unused',['--fsc-probe','20261221','bond','fixture','20200101','20261222'],{probe:async(base,date,history)=>{assert.deepEqual(history,[{kind:'bond',idxNm:'fixture',beginBasDt:'20200101',endBasDt:'20261222'}]);return {fixture:true}}});
 assert.equal(result.publicationAllowed,false);
 await assert.rejects(runFscProbeOnly('unused',['--fsc-probe','20261221','options','fixture','20200101','20261222'],{probe:()=>assert.fail('must not call')}),/FSC_PROBE_SCOPE/);
});

test('FSC extended isolated mode forwards bounded scope',async()=>{
 const x=await runFscProbeOnly('unused',['--fsc-probe','20261221','extended','equities-options','20261201','20261222'],{probe:async(base,date,history,extended)=>{assert.deepEqual(history,[]);assert.deepEqual(extended,{equities:true,continuity:{begin:'20261201',end:'20261222'}});return {fixture:true}}});assert.equal(x.operationalWrites,0);
});

test('FSC long options forwards explicit request cap',async()=>{const x=await runFscProbeOnly('unused',['--fsc-probe','20261221','long-options','20220101','20261201','1500'],{probe:async(base,date,history,extended)=>{assert.deepEqual(history,[]);assert.deepEqual(extended,{longOptions:{begin:'20220101',end:'20261201',maxRequests:1500}});return {fixture:true}}});assert.equal(x.operationalWrites,0)});
test('FSC long options rejects invalid request cap',async()=>{for(const limit of ['0','2001','1.5','-1','NaN'])await assert.rejects(runFscProbeOnly('unused',['--fsc-probe','20261221','long-options','20220101','20261201',limit],{probe:()=>assert.fail('must not call')}),/FSC_PROBE_SCOPE/)});
