import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {superviseReferenceChild2258} from '../scripts/pc-writer/earnings-r5-reference-executor-2258.mjs';
function fixture(t,body){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'e1-r5-executor-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const modulePath=path.join(dir,'child.cjs');
 fs.writeFileSync(modulePath,body);
 return {module:modulePath,args:[],request:{test:true},timeoutMs:10000};
}
const send="process.send({type:'REFERENCE_RESULT',result:{status:'FIXTURE',value:7}})";
const onMessage=body=>"process.once('message',()=>{"+body+"});";
test('child exit zero and single receipt are required',async t=>{
 const opts=fixture(t,onMessage("process.send({type:'REFERENCE_RESULT',result:{status:'FIXTURE',value:7}},()=>process.disconnect());"));
 assert.deepEqual(await superviseReferenceChild2258(opts),{status:'FIXTURE',value:7});
});
test('valid receipt does not override nonzero exit',async t=>{
 const opts=fixture(t,onMessage("process.send({type:'REFERENCE_RESULT',result:{status:'FIXTURE'}},()=>{process.exitCode=9;process.disconnect()});"));
 await assert.rejects(superviseReferenceChild2258(opts),{code:'REFERENCE_CHILD_EXIT_FAILED'});
});
test('zero exit without receipt is rejected',async t=>{
 await assert.rejects(superviseReferenceChild2258(fixture(t,onMessage("process.disconnect()"))),{code:'REFERENCE_CHILD_RESULT_MISSING'});
});
test('malformed receipt rejected',async t=>{
 await assert.rejects(superviseReferenceChild2258(fixture(t,onMessage("process.send({type:'WRONG'});setInterval(()=>{},1000)"))),{code:'REFERENCE_CHILD_PROTOCOL_INVALID'});
});
test('duplicate result rejected',async t=>{
 const opts=fixture(t,onMessage(send+";"+send+";setInterval(()=>{},1000)"));
 await assert.rejects(superviseReferenceChild2258(opts),{code:'REFERENCE_CHILD_PROTOCOL_INVALID'});
});
test('timeout terminates owned child and rejects',async t=>{
 const opts=fixture(t,onMessage("setInterval(()=>{},1000)"));
 await assert.rejects(superviseReferenceChild2258({...opts,timeoutMs:200}),{code:'REFERENCE_CHILD_TIMEOUT'});
});
test('abort before launch rejects',async t=>{
 const controller=new AbortController();controller.abort();
 await assert.rejects(superviseReferenceChild2258({...fixture(t,''),signal:controller.signal}),{code:'REFERENCE_CHILD_ABORTED'});
});
test('abort while waiting terminates owned child',async t=>{
 const controller=new AbortController(),opts=fixture(t,onMessage("setInterval(()=>{},1000)"));
 const promise=superviseReferenceChild2258({...opts,signal:controller.signal});
 setImmediate(()=>controller.abort());
 await assert.rejects(promise,{code:'REFERENCE_CHILD_ABORTED'});
});
test('invalid deadline rejected before launch',async t=>{
 await assert.rejects(superviseReferenceChild2258({...fixture(t,''),timeoutMs:0}),{code:'REFERENCE_CHILD_ARGUMENT_INVALID'});
});
