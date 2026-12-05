import test from 'node:test';
import {readFileSync as fixtureReadFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {launchPinnedCore} from './core-release-launcher.mjs';
function runLauncherTests(launchPinnedCore){
 const results=[],check=(v)=>{if(!v)throw Error('ASSERT')};
 const test=(name,fn)=>{try{fn();results.push({name,pass:true})}catch(e){results.push({name,pass:false,error:e.message})}};
 const stop=(fn,code)=>{let e;try{fn()}catch(x){e=x.code}check(e===code)};
 function setup(){
  // Windows path fixture: no access to operating PC.
  const sep='\\',root='E:\\ZGmini\\projects\\releases\\v1',node='E:\\ZGmini\\runtime\\node.exe';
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
 test('root reparse mismatch refused',()=>{const s=setup();s.aliases[s.root]='E:\\other\\v1';check(launchPinnedCore(s.options).code==='CORE_RELEASE_ROOT_INVALID'&&!s.calls.length)});
 test('entry reparse mismatch refused',()=>{const s=setup();s.aliases[s.root+'\\scripts\\pc-writer\\local-cycle.mjs']='E:\\other\\evil.mjs';check(launchPinnedCore(s.options).code==='CORE_RELEASE_ENTRY_INVALID'&&!s.calls.length)});
 test('Node identity mismatch refused',()=>{const s=setup();s.options.runtime.execPath='E:\\other\\node.exe';check(launchPinnedCore(s.options).code==='CORE_NODE_IDENTITY_INVALID'&&!s.calls.length)});
 test('revoked pin refuses launch',()=>{const s=setup();s.setVerified(false);check(launchPinnedCore(s.options).code==='CORE_LAUNCH_CLAIM_UNVERIFIED'&&!s.calls.length&&s.receipts.length===1)});
 test('nonzero exit is observation not success',()=>{const s=setup();const r=launchPinnedCore({...s.options,spawn:()=>({status:2})});check(r.state==='CHILD_EXIT_OBSERVED'&&r.exitCode===2)});
 test('spawn error leaves unknown',()=>{const s=setup();check(launchPinnedCore({...s.options,spawn:()=>({error:Error('spawn')})}).state==='OUTCOME_UNKNOWN')});
 test('signal leaves unknown',()=>{const s=setup();check(launchPinnedCore({...s.options,spawn:()=>({signal:'SIGTERM',status:null})}).state==='OUTCOME_UNKNOWN')});
 test('receipt failure never retries child',()=>{const s=setup();s.options.authority.recordLaunchOutcome=()=>{throw Error('receipt')};let failed=false;try{launchPinnedCore(s.options)}catch{failed=true}check(failed&&s.calls.length===1)});
 test('pointer moves after pin, old path preserved',()=>{const s=setup();const orig=s.options.authority.claimSelectedRelease;s.options.authority.claimSelectedRelease=l=>{const c=orig(l);s.setSelected('E:\\ZGmini\\projects\\releases\\v2');return c};launchPinnedCore(s.options);check(s.calls[0].options.cwd===s.root)});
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
