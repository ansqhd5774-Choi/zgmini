// Selected-release adapter for the installed, immutable Native bootstrap.
// Keeps the authenticated Native parent alive; no new Task, daemon or CLI.
import fs from 'node:fs';
import {createHash,randomUUID} from 'node:crypto';
const HOME='E:/ZGmini/data/pc-writer';
const uuid=x=>typeof x==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(x);
const hash=b=>createHash('sha256').update(b).digest('hex');
const need=(ok,code)=>{if(!ok)throw Object.assign(Error(code),{code});};
function readBytes(file){
 const s=fs.lstatSync(file);
 need(s.isFile()&&!s.isSymbolicLink()&&s.size>0&&s.size<=16*1024*1024,'REFERENCE_PARENT_FILE_UNVERIFIED');
 return fs.readFileSync(file);
}
export async function runPinnedCoreReference2258(claim,{
 pid=process.pid,read=readBytes,
 supervise=async options=>(await import('./earnings-r5-reference-native-supervisor-2258.mjs')).runEarningsReferenceAfterNativeCore2258(options),
}={}){
 const owner=/^([1-9][0-9]*):([0-9]+)$/.exec(claim?.owner??'');
 need(owner&&Number(owner[1])===pid&&uuid(claim.runId)&&claim.lane==='core','REFERENCE_PARENT_IDENTITY_MISMATCH');
 const core=JSON.parse(read(HOME+'/local-core-completed-last-run.json'));
 const pin=core?.coreReleaseExecution,selector=pin?.coreRelease;
 need(pin?.runId===claim.runId&&pin.launcherPid===pid&&
  pin.launcherCreatedAtMs===Number(owner[2])&&selector?.source===claim.source&&
  core.coreCheckoutSourceSha===claim.source&&uuid(selector.requestId)&&
  /^[a-f0-9]{64}$/.test(selector.manifestSha256??''),'REFERENCE_PARENT_RECEIPT_MISMATCH');
 const bytes=read(HOME+'/writer-b-install-once/'+selector.requestId+'/core-runtime.json');
 need(hash(bytes)===selector.manifestSha256,'REFERENCE_PARENT_MANIFEST_HASH_MISMATCH');
 const manifest=JSON.parse(bytes);
 need(manifest.source===claim.source&&manifest.requestId===selector.requestId&&
  manifest.closureSha256===claim.closureSha256&&
  manifest.executionConfigSha256===claim.executionConfigSha256&&
  /^[a-f0-9]{64}$/.test(manifest.launcherBinding?.taskSha256??''),
  'REFERENCE_PARENT_MANIFEST_BINDING_MISMATCH');
 // The existing Supervisor rechecks Task bytes, cycle/source, Core lock,
 // input identity, deadline, memory and the shared heavy lease before work.
 return supervise({base:HOME,source:claim.source,manifestSha256:selector.manifestSha256,
  taskSha256:manifest.launcherBinding.taskSha256,runId:claim.runId,
  taskStartedAtMs:Number(owner[2])});
}
function saveFailure(claim,error){
 const code=/^REFERENCE_[A-Z0-9_]+$/.test(error?.code??'')?error.code:'REFERENCE_PARENT_OUTCOME_UNVERIFIED';
 const value={at:new Date().toISOString(),status:code.startsWith('REFERENCE_PARENT_')&&code!=='REFERENCE_PARENT_OUTCOME_UNVERIFIED'?'DEFERRED':'STATE_UNKNOWN',code,source:claim.source,runId:claim.runId};
 const target=HOME+'/local-earnings-reference-2258-last-run.json',temp=target+'.'+randomUUID()+'.tmp';
 try{fs.writeFileSync(temp,JSON.stringify(value)+'\n',{flag:'wx'});fs.renameSync(temp,target);}
 catch{try{fs.unlinkSync(temp);}catch{}}
 console.warn('EARNINGS_REFERENCE_2258 '+JSON.stringify(value));
}
const scheduled=new Set();
export function schedulePinnedCoreReference2258(claim,outcome,{
 platform=process.platform,pid=process.pid,run=runPinnedCoreReference2258,
 hold=()=>setInterval(()=>{},1000),release=clearInterval,failed=saveFailure,
}={}){
 if(platform!=='win32'||claim?.lane!=='core'||!uuid(claim.runId)||
  !claim.owner?.startsWith(pid+':')||outcome?.state!=='CHILD_EXIT_OBSERVED'||
  ![0,1].includes(outcome.exitCode)||scheduled.has(claim.runId))return false;
 scheduled.add(claim.runId);
 const timer=hold();
 // The bootstrap is synchronous. A bounded lifetime hold lets the existing
 // async Supervisor finish inside this same authenticated parent process.
 Promise.resolve().then(()=>run(claim)).catch(error=>failed(claim,error)).finally(()=>release(timer));
 return true;
}
