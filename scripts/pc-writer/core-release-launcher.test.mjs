import test from 'node:test';
import {runInNewContext} from 'node:vm';
import {readFileSync as fixtureReadFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {launchPinnedCore} from './core-release-launcher.mjs';
function runLauncherTests(launchPinnedCore){
 const results=[],check=(v)=>{if(!v)throw Error('ASSERT')};
 const test=(name,fn)=>{try{fn();results.push({name,pass:true})}catch(e){results.push({name,pass:false,error:e.message})}};
 const stop=(fn,code)=>{let e;try{fn()}catch(x){e=x.code}check(e===code)};
 function setup(){
  // Windows path fixture: no access to operating PC.
  const sep='\\',root='E:\\ZGmini\\projects\\core-releases\\'+'a'.repeat(40),node='E:\\ZGmini\\runtime\\node.exe';
  const norm=x=>x.replaceAll('/','\\').replace(/\\+$/,'');
  const path={sep,normalize:norm,isAbsolute:x=>typeof x==='string'&&/^[A-Za-z]:\\/.test(x),join:(...x)=>x.join(sep),relative:(a,b)=>b.toLowerCase().startsWith(a.toLowerCase()+sep)?b.slice(a.length+1):'..\\outside'};
  let selected=root,verified=true,aliases={},calls=[],receipts=[],reconciliations=[],claims=0;
  const runtime={platform:'win32',projectsRoot:'E:\\ZGmini\\projects',nodePath:node,execPath:node};
  const authority={claimSelectedRelease(lane){claims++;return {lane,runId:'run1',owner:'owner1',fence:1,source:'a'.repeat(40),closureSha256:'b'.repeat(64),executionConfigSha256:'c'.repeat(64),canonicalRoot:selected}},verifyLaunchClaim:()=>verified,recordLaunchOutcome:(c,o)=>receipts.push({c,o}),reconcileUnverifiedClaim:x=>reconciliations.push(x)};
  const fs={realpathSync:x=>aliases[x]??x,statSync:()=>({isFile:()=>true})};
  const options={lane:'core',runtime,authority,fs,path,spawn:(node,args,options)=>{calls.push({node,args,options});return {status:0}}};
  return {options,calls,receipts,reconciliations,root,node,aliases,setSelected:v=>selected=v,setVerified:v=>verified=v,claims:()=>claims};
 }
 test('core command exact and cwd pinned',()=>{const s=setup();const r=launchPinnedCore(s.options);check(r.state==='CHILD_EXIT_OBSERVED'&&s.calls[0].args.join('|')===s.root+'\\scripts\\pc-writer\\local-cycle.mjs|--publish'&&s.calls[0].options.cwd===s.root&&s.calls[0].options.shell===false)});
 test('Korea flags preserved',()=>{const s=setup();launchPinnedCore({...s.options,lane:'korea'});check(s.calls[0].args.slice(1).join(' ')==='--publish --korea')});
 test('CNN scope preserved',()=>{const s=setup();launchPinnedCore({...s.options,lane:'cnn-minute'});check(s.calls[0].args.slice(1).join(' ')==='--cnn-minute --publish')});
 test('unknown lane refuses before claim',()=>{const s=setup();stop(()=>launchPinnedCore({...s.options,lane:'arbitrary'}),'CORE_LANE_UNSUPPORTED');check(s.claims()===0)});
 test('missing authority refuses before spawn',()=>{const s=setup();stop(()=>launchPinnedCore({...s.options,authority:{}}),'CORE_LAUNCH_AUTHORITY_REQUIRED');check(!s.calls.length)});
 test('non-Windows refuses',()=>{const s=setup();stop(()=>launchPinnedCore({...s.options,runtime:{...s.options.runtime,platform:'linux'}}),'CORE_LAUNCH_WINDOWS_REQUIRED')});
 test('outside project release refused',()=>{const s=setup();s.setSelected('E:\\other\\v1');check(launchPinnedCore(s.options).code==='CORE_RELEASE_ROOT_INVALID'&&!s.calls.length)});
 test('wrong release SHA directory refused even under the expected parent',()=>{const s=setup();s.setSelected('E:\\ZGmini\\projects\\core-releases\\'+'b'.repeat(40));check(launchPinnedCore(s.options).code==='CORE_RELEASE_ROOT_INVALID'&&!s.calls.length&&s.receipts.length===1)});
 test('mutable legacy checkout cannot enter versioned launcher',()=>{const s=setup();s.setSelected('E:\\ZGmini\\projects\\zgmini-earnings-history-pc-release');check(launchPinnedCore(s.options).code==='CORE_RELEASE_ROOT_INVALID'&&!s.calls.length)});
 test('alternate or aliased projects root refused',()=>{const s=setup();s.options.runtime.projectsRoot='E:\\alternate';s.aliases['E:\\alternate']='E:\\ZGmini\\projects';check(launchPinnedCore(s.options).code==='CORE_RELEASE_ROOT_INVALID'&&!s.calls.length)});
 test('alternate Node executable refused even when runtime identities agree',()=>{const s=setup();s.options.runtime.nodePath=s.options.runtime.execPath='E:\\other\\node.exe';check(launchPinnedCore(s.options).code==='CORE_NODE_IDENTITY_INVALID'&&!s.calls.length)});
 test('root reparse mismatch refused',()=>{const s=setup();s.aliases[s.root]='E:\\other\\v1';check(launchPinnedCore(s.options).code==='CORE_RELEASE_ROOT_INVALID'&&!s.calls.length)});
 test('entry reparse mismatch refused',()=>{const s=setup();s.aliases[s.root+'\\scripts\\pc-writer\\local-cycle.mjs']='E:\\other\\evil.mjs';check(launchPinnedCore(s.options).code==='CORE_RELEASE_ENTRY_INVALID'&&!s.calls.length)});
 test('Node identity mismatch refused',()=>{const s=setup();s.options.runtime.execPath='E:\\other\\node.exe';check(launchPinnedCore(s.options).code==='CORE_NODE_IDENTITY_INVALID'&&!s.calls.length)});
 test('revoked pin refuses launch',()=>{const s=setup();s.setVerified(false);check(launchPinnedCore(s.options).code==='CORE_LAUNCH_CLAIM_UNVERIFIED'&&!s.calls.length&&s.receipts.length===1)});
 test('nonzero exit is observation not success',()=>{const s=setup();const r=launchPinnedCore({...s.options,spawn:()=>({status:2})});check(r.state==='CHILD_EXIT_OBSERVED'&&r.exitCode===2)});
 test('spawn error leaves unknown',()=>{const s=setup();check(launchPinnedCore({...s.options,spawn:()=>({error:Error('spawn')})}).state==='OUTCOME_UNKNOWN')});
 test('signal leaves unknown',()=>{const s=setup();check(launchPinnedCore({...s.options,spawn:()=>({signal:'SIGTERM',status:null})}).state==='OUTCOME_UNKNOWN')});
 test('receipt failure never retries child',()=>{const s=setup();s.options.authority.recordLaunchOutcome=()=>{throw Error('receipt')};let failed=false;try{launchPinnedCore(s.options)}catch{failed=true}check(failed&&s.calls.length===1)});
 test('pointer moves after pin, old path preserved',()=>{const s=setup();const orig=s.options.authority.claimSelectedRelease;s.options.authority.claimSelectedRelease=l=>{const c=orig(l);s.setSelected('E:\\ZGmini\\projects\\core-releases\\'+'b'.repeat(40));return c};launchPinnedCore(s.options);check(s.calls[0].options.cwd===s.root)});
 test('missing owner never spawns and requests reconciliation',()=>{const s=setup(),orig=s.options.authority.claimSelectedRelease;s.options.authority.claimSelectedRelease=l=>({...orig(l),owner:undefined});const r=launchPinnedCore(s.options);check(r.code==='CORE_LAUNCH_CLAIM_INVALID'&&r.state==='CLAIM_UNVERIFIED'&&s.reconciliations.length===1&&s.calls.length===0&&s.claims()===1)});
 test('malformed identity never loses reconciliation path',()=>{const s=setup(),orig=s.options.authority.claimSelectedRelease;s.options.authority.claimSelectedRelease=l=>({...orig(l),source:'bad'});check(launchPinnedCore(s.options).code==='CORE_LAUNCH_CLAIM_INVALID'&&s.reconciliations.length===1&&s.calls.length===0)});
 test('claim response loss reconciles once without retry',()=>{const s=setup();let n=0;s.options.authority.claimSelectedRelease=()=>{n++;throw Error('response lost')};const r=launchPinnedCore(s.options);check(r.code==='CORE_LAUNCH_CLAIM_RESPONSE_UNKNOWN'&&s.reconciliations.length===1&&n===1&&s.calls.length===0)});
 test('reconciliation failure cannot trigger child or retry',()=>{const s=setup();s.options.authority.claimSelectedRelease=()=>null;s.options.authority.reconcileUnverifiedClaim=()=>{throw Error('ledger unavailable')};let failed=false;try{launchPinnedCore(s.options)}catch{failed=true}check(failed&&!s.calls.length)});
 return results;
}
for(const r of runLauncherTests(launchPinnedCore))test(r.name,()=>assert.equal(r.pass,true,r.error));

test('all existing synchronous Core child entrypoints use checkout-relative cwd',()=>{
 const fs=fixtureReadFileSync(new URL('./local-cycle.mjs',import.meta.url),'utf8');
 assert.match(fs,/const checkoutRoot=path\.resolve\(here,'\.\.\/\.\.'\);/);
 const calls=[...fs.matchAll(/spawnSync\(process\.execPath,\[path\.join\(here,[^\n]*?\]\s*,\s*\{([^}]+)\}/g)];
 assert.equal(calls.length,9);
 for(const call of calls)assert.match(call[1],/\bcwd:checkoutRoot\b/);
});


// Execute the actual WSH JScript against bounded COM/WMI fixtures. This tests
// exact hidden-task ancestry handling, not a live Windows Task registration.
const originWmi=fixtureReadFileSync(new URL('./core-origin-wmi.mjs',import.meta.url),'utf8');
function originFixture({registered=[],hidden=[],parent=100,taskState=4,enabled=true}={}){
 const expected='E:\\ZGmini\\projects\\releases\\'+'a'.repeat(40)+'\\scripts\\pc-writer\\local-cycle.mjs';
 const collection=rows=>({Count:rows.length,Item:i=>rows[i-1]});
 const task={Enabled:enabled,State:taskState,GetInstances:flag=>{assert.equal(flag,0);return collection(registered)}};
 let hiddenCalls=0,output;
 const scheduler={Connect(){},GetFolder(p){assert.equal(p,'\\');return {GetTask(name){assert.equal(name,'ZGMINI-PC-Local-Core');return task}}},GetRunningTasks(flag){assert.equal(flag,1);hiddenCalls++;return collection(hidden)}};
 const rows=[
  {ProcessId:200,ParentProcessId:parent,Name:'node.exe',CommandLine:'"E:\\ZGmini\\runtime\\node.exe" "'+expected+'" --publish',CreationDate:'20261205130001.000000+540'},
  {ProcessId:100,ParentProcessId:1,Name:'taskeng.exe',CommandLine:'',CreationDate:'20261205130000.000000+540'}
 ];
 function Enumerator(items){let i=0;this.atEnd=()=>i>=items.length;this.moveNext=()=>{i++};this.item=()=>items[i];}
 const context={WScript:{Arguments:{length:2,Item:i=>['200',expected][i]},Echo:value=>{output=JSON.parse(value)}},ActiveXObject:function(name){assert.equal(name,'Schedule.Service');return scheduler},GetObject:name=>{assert.equal(name,'winmgmts:root\\cimv2');return {ExecQuery:()=>rows}},Enumerator};
 runInNewContext(originWmi,context);
 return {output,hiddenCalls};
}
const hiddenCore=(over={})=>({Path:'\\ZGMINI-PC-Local-Core',InstanceGuid:'{12345678-1234-1234-1234-123456789abc}',EnginePID:100,State:4,...over});
test('Core origin retains the registered instance fast path',()=>{
 const r=originFixture({registered:[{EnginePID:100}]});
 assert.equal(r.output.code,'TASK_ENGINE_CHAIN_MATCH');assert.equal(r.output.linked,true);assert.equal(r.hiddenCalls,0);
});
test('Core origin uses exact hidden task when registered count is zero',()=>{
 const r=originFixture({hidden:[hiddenCore()]});
 assert.equal(r.output.code,'TASK_ENGINE_CHAIN_MATCH');assert.equal(r.output.linked,true);assert.equal(r.output.visibleInstances,1);assert.equal(r.hiddenCalls,1);
});
test('Core origin never substitutes another Task or invalid hidden instance',()=>{
 for(const row of [hiddenCore({Path:'\\ZGMINI-PC-Local-Korea'}),hiddenCore({InstanceGuid:'invalid'}),hiddenCore({EnginePID:0}),hiddenCore({EnginePID:100.5}),hiddenCore({State:3})]){
  const r=originFixture({hidden:[row]});assert.equal(r.output.code,'CORE_TASK_ENGINE_NOT_VISIBLE');assert.equal(r.output.linked,false);
 }
});
test('Core origin hidden Task does not substitute for actual process ancestry',()=>{
 const r=originFixture({hidden:[hiddenCore()],parent:999});
 assert.equal(r.output.code,'TASK_ENGINE_CHAIN_UNVERIFIED');assert.equal(r.output.linked,false);
});
test('Core origin rejects duplicate hidden instance and never probes disabled task',()=>{
 const r=originFixture({hidden:[hiddenCore(),hiddenCore()]});
 assert.equal(r.output.code,'CORE_TASK_ENGINE_NOT_VISIBLE');assert.equal(r.output.linked,false);
 const off=originFixture({hidden:[hiddenCore()],enabled:false});
 assert.equal(off.output.code,'CORE_TASK_NOT_RUNNING');assert.equal(off.hiddenCalls,0);
});
