import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {runReferenceCycle2258,referenceCacheDirectory2258} from '../scripts/pc-writer/earnings-r5-reference-cycle-2258.mjs';
function fixture(){
 let calls=0,executors=0,admissions=0;
 const base=path.resolve('fixture-reference-only');
 const opts={base,approved:true,timeoutMs:1200000,admit:async()=>{admissions++;return true},makeExecutor:options=>{executors++;assert.ok(Number.isSafeInteger(options.timeoutMs)&&options.timeoutMs>0&&options.timeoutMs<=1200000);return async()=>({status:'FIXTURE'})},refresh:async args=>{calls++;assert.equal(args.directory,path.join(base,'earnings-reference-2258'));assert.equal(await args.admit({}),true);assert.deepEqual(await args.execute({}),{status:'FIXTURE'});return {status:'READY',cacheHit:false,reference:{points:[{}]}}}};
 return {opts,calls:()=>calls,executors:()=>executors,admissions:()=>admissions};
}
test('unapproved cycle never invokes dependencies',async()=>{const f=fixture();const r=await runReferenceCycle2258({...f.opts,approved:false});assert.equal(r.status,'REFERENCE_CYCLE_NOT_APPROVED');assert.equal(f.calls(),0);assert.equal(f.executors(),0)});
test('invalid deadline or admission callback prevents execution',async()=>{const f=fixture();for(const extra of [{timeoutMs:0},{admit:null}])assert.equal((await runReferenceCycle2258({...f.opts,...extra})).status,'REFERENCE_CYCLE_ARGUMENT_INVALID');assert.equal(f.calls(),0)});
test('approved cycle connects refresh and bounded executor',async()=>{const f=fixture();assert.deepEqual(await runReferenceCycle2258(f.opts),{status:'READY',cacheHit:false,productionWrites:0,publication:false,referencePoints:1});assert.equal(f.calls(),1);assert.equal(f.executors(),1);assert.equal(f.admissions(),1)});
test('cache hit does not call admission or execute',async()=>{const f=fixture();const r=await runReferenceCycle2258({...f.opts,refresh:async()=>({status:'READY',cacheHit:true,reference:{points:[{}]}})});assert.equal(r.cacheHit,true);assert.equal(f.admissions(),0);assert.equal(f.calls(),0)});
test('denied admission propagates as deferred',async()=>{const f=fixture();const r=await runReferenceCycle2258({...f.opts,admit:async()=>false,refresh:async a=>({status:await a.admit({})?'UNEXPECTED':'REFERENCE_REFRESH_DEFERRED'})});assert.equal(r.status,'REFERENCE_REFRESH_DEFERRED');assert.equal(r.referencePoints,0)});
test('pre-aborted cycle does not launch',async()=>{const f=fixture(),controller=new AbortController();controller.abort();assert.equal((await runReferenceCycle2258({...f.opts,signal:controller.signal})).status,'REFERENCE_CYCLE_ABORTED');assert.equal(f.executors(),0)});
test('abort during refresh blocks subsequent admission',async()=>{const f=fixture(),controller=new AbortController();const r=await runReferenceCycle2258({...f.opts,signal:controller.signal,refresh:async a=>{controller.abort();return {status:await a.admit({})?'UNEXPECTED':'REFERENCE_REFRESH_DEFERRED'}}});assert.equal(r.status,'REFERENCE_REFRESH_DEFERRED');assert.equal(f.admissions(),0)});
test('refresh exception is isolated',async()=>{const f=fixture();const r=await runReferenceCycle2258({...f.opts,refresh:async()=>{throw Error('fixture')}});assert.equal(r.status,'REFERENCE_CYCLE_FAILED');assert.equal(r.productionWrites,0);assert.equal(r.publication,false)});
test('reference storage is separate and invalid base rejected',()=>{assert.equal(referenceCacheDirectory2258('fixture'),path.join('fixture','earnings-reference-2258'));assert.throws(()=>referenceCacheDirectory2258(''),/REFERENCE_BASE_INVALID/)});
test('only literal true approval is accepted before dependencies run', async () => {
  for (const approved of [1, 'true', {}, []]) {
    const f = fixture();
    const out = await runReferenceCycle2258({ ...f.opts, approved });
    assert.equal(out.status, 'REFERENCE_CYCLE_NOT_APPROVED');
    assert.equal(f.calls(), 0);
    assert.equal(f.executors(), 0);
  }
});

test('abort while asynchronous admission is pending prevents calculation',async()=>{const f=fixture(),controller=new AbortController();let executed=0;const r=await runReferenceCycle2258({...f.opts,signal:controller.signal,admit:async()=>{await Promise.resolve();controller.abort();return true},refresh:async a=>{if(await a.admit({})){executed++;await a.execute({});return {status:'UNEXPECTED'}}return {status:'REFERENCE_REFRESH_DEFERRED'}}});assert.equal(r.status,'REFERENCE_REFRESH_DEFERRED');assert.equal(executed,0);assert.equal(r.productionWrites,0);assert.equal(r.publication,false)});

test('rejected or non-boolean admission defers without calculation',async()=>{for(const admit of [async()=>{throw Error('denied')},async()=>1,async()=>({approved:true})]){const f=fixture();let executed=0;const r=await runReferenceCycle2258({...f.opts,admit,refresh:async a=>{if(await a.admit({})){executed++;await a.execute({});return {status:'UNEXPECTED'}}return {status:'REFERENCE_REFRESH_DEFERRED'}}});assert.equal(r.status,'REFERENCE_REFRESH_DEFERRED');assert.equal(executed,0);assert.equal(r.productionWrites,0);assert.equal(r.publication,false)}});
