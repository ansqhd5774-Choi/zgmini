// #5900 launcher integration candidate; NOT registered with a Task or operational entrypoint.
// Actual Windows authority/claim/receipt adapter is required; injected fixture cannot authorize execution.
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {validCoreExecutionIdentity} from './core-release-approval.mjs';
import {schedulePinnedCoreReference2258} from './core-reference-completion-2258.mjs';
function launchPinnedCore({lane='core',authority,runtime,spawn=spawnSync,fs:io=fs,path:paths=path.win32,afterCore=schedulePinnedCoreReference2258}){
 const stop=code=>{throw Object.assign(Error(code),{code})};
 const args={core:['--publish'],korea:['--publish','--korea'],'cnn-minute':['--cnn-minute','--publish']};
 if(!Object.hasOwn(args,lane))stop('CORE_LANE_UNSUPPORTED');
 if(runtime.platform!=='win32')stop('CORE_LAUNCH_WINDOWS_REQUIRED');
 if(typeof authority?.claimSelectedRelease!=='function'||typeof authority?.verifyLaunchClaim!=='function'||typeof authority?.recordLaunchOutcome!=='function'||typeof authority?.reconcileUnverifiedClaim!=='function')stop('CORE_LAUNCH_AUTHORITY_REQUIRED');
 // The installed authority must atomically select and pin the approved release
 // against activation/retirement and existing admission, using protected state.
 // No input path, arguments or approval may come from a request or environment.
 let claim;
 // A missing/malformed response cannot prove a durable claim did not occur.
 // Trusted adapter resolves its own protected invocation/ledger, never releases
 // solely on the returned identity. No second claim or spawn is attempted.
 try{claim=authority.claimSelectedRelease(lane);}
 catch{
  const outcome={state:'CLAIM_UNVERIFIED',code:'CORE_LAUNCH_CLAIM_RESPONSE_UNKNOWN'};
  authority.reconcileUnverifiedClaim({lane,claim:null,outcome});
  return outcome;
 }
 if(!validCoreExecutionIdentity(claim)||claim.lane!==lane||!paths.isAbsolute(claim.canonicalRoot)){
  const outcome={state:'CLAIM_UNVERIFIED',code:'CORE_LAUNCH_CLAIM_INVALID'};
  authority.reconcileUnverifiedClaim({lane,claim,outcome});
  return outcome;
 }
 let childAttempted=false,outcome;
 try{
  const root=io.realpathSync(claim.canonicalRoot);
  const entry=paths.join(root,'scripts','pc-writer','local-cycle.mjs');
  const equal=(a,b)=>paths.normalize(a).toLowerCase()===paths.normalize(b).toLowerCase();
  const base=io.realpathSync(runtime.projectsRoot);
  // Bind the execution identity to the exact directory produced by the
  // Controller's materializeInitialPinnedWorktree, not any project checkout.
  const fixedProjects=String.raw`E:\ZGmini\projects`;
  const expectedRoot=paths.join(fixedProjects,'core-releases',claim.source);
  if(!equal(base,fixedProjects)||!equal(runtime.projectsRoot,fixedProjects)||
     !equal(root,claim.canonicalRoot)||!equal(root,expectedRoot))stop('CORE_RELEASE_ROOT_INVALID');
  if(!equal(io.realpathSync(entry),entry)||!io.statSync(entry).isFile())stop('CORE_RELEASE_ENTRY_INVALID');
  const node=io.realpathSync(runtime.nodePath);
  // Match the existing fixed Node binary used by the Windows ancestry probe.
  if(!equal(node,String.raw`E:\ZGmini\runtime\node.exe`)||
     !equal(node,runtime.nodePath)||!equal(node,io.realpathSync(runtime.execPath))||!io.statSync(node).isFile())stop('CORE_NODE_IDENTITY_INVALID');
  // Last trusted verification binds pin, launch authority, immutable closure,
  // live policy and actual process identity. Must prevent release/retire races
  // until the child outcome is reconciled. Merely returning true is not proof.
  if(authority.verifyLaunchClaim(claim,{root,entry,node})!==true)stop('CORE_LAUNCH_CLAIM_UNVERIFIED');
  childAttempted=true;
  const child=spawn(node,[entry,...args[lane]],{cwd:root,windowsHide:true,shell:false,stdio:'inherit'});
  if(child?.error||child?.signal||!Number.isInteger(child?.status))outcome={state:'OUTCOME_UNKNOWN',code:'CORE_CHILD_OUTCOME_UNKNOWN'};
  else outcome={state:'CHILD_EXIT_OBSERVED',exitCode:child.status};
 }catch(error){
  outcome={state:childAttempted?'OUTCOME_UNKNOWN':'PRESPAWN_STOP',code:childAttempted?'CORE_CHILD_OUTCOME_UNKNOWN':(/^[A-Z0-9_]+$/.test(error?.code??'')?error.code:'CORE_LAUNCH_PRECHECK_FAILED')};
 }
 // Receipt is not a completion/effect proof and does not authorize retry.
 // The authority must preserve the pin if outcome or descendants are unknown.
 authority.recordLaunchOutcome(claim,outcome);
 // The installed bootstrap calls this selected-release module even when its
 // own historical entry copy predates the post-Core Reference hook.
 try{if(afterCore(claim,outcome)===true)outcome.referenceScheduled=true;}
 catch{console.warn('EARNINGS_REFERENCE_2258_SCHEDULING_UNVERIFIED');}
 return outcome;
}
export {launchPinnedCore};
