import path from 'node:path';

const SHA40 = /^[a-f0-9]{40}$/;
const SHA64 = /^[a-f0-9]{64}$/;
const REQUEST_ID = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;

export const R23_SOURCE_IDENTITY_MODE = Object.freeze({NATIVE:'NATIVE_CORE_RELEASE',LEGACY:'LEGACY_CONFIG_SOURCE'});
const fail = (code) => ({ok:false,code});

export function resolveR23SourceIdentity({config,head,dirty='',approvedSource,identityMode,root}={}) {
 if(!config||typeof config!=='object'||Array.isArray(config))return fail('R23_CONFIG_INVALID');
 const hasNativeRelease=!!config.coreRelease&&typeof config.coreRelease==='object'&&!Array.isArray(config.coreRelease);
 const mode=identityMode||(hasNativeRelease?R23_SOURCE_IDENTITY_MODE.NATIVE:R23_SOURCE_IDENTITY_MODE.LEGACY);
 let expectedSource=null,coreReleaseSourceSha=null;
 if(mode===R23_SOURCE_IDENTITY_MODE.NATIVE){
  const selector=config.coreRelease;
  if(!SHA40.test(selector.source??'')||!REQUEST_ID.test(selector.requestId??'')||!SHA64.test(selector.manifestSha256??''))
   return fail('R23_NATIVE_RELEASE_SELECTOR_INVALID');
  if(!SHA40.test(config.source??''))return fail('R23_LEGACY_CONFIG_SOURCE_INVALID');
  if(root&&path.basename(path.resolve(root)).toLowerCase()!==selector.source.toLowerCase())
   return fail('R23_NATIVE_RELEASE_ROOT_MISMATCH');
  expectedSource=selector.source;coreReleaseSourceSha=selector.source;
 }else if(mode===R23_SOURCE_IDENTITY_MODE.LEGACY){
  if(hasNativeRelease)return fail('R23_SOURCE_MODE_MISMATCH');
  if(!SHA40.test(config.source??''))return fail('R23_LEGACY_CONFIG_SOURCE_INVALID');
  expectedSource=config.source;
 }else return fail('R23_SOURCE_MODE_UNSUPPORTED');
 if(!SHA40.test(approvedSource??'')||approvedSource!==expectedSource)return fail('R23_APPROVED_SOURCE_MISMATCH');
 if(!SHA40.test(head??'')||head!==expectedSource)return fail('R23_RUNTIME_SOURCE_MISMATCH');
 if(typeof dirty!=='string'||dirty.length!==0)return fail('R23_RUNTIME_TRACKED_WORKTREE_DIRTY');
 return {ok:true,identityMode:mode,approvedSourceSha:expectedSource,coreReleaseSourceSha,
  configSourceSha:config.source,workSha:head,sourceClean:true};
}

export function verifyR23SourceEvidence(source,{identityMode,approvedSource}={}) {
 if(!source||typeof source!=='object'||!SHA40.test(approvedSource??'')||source.identityMode!==identityMode||
    source.approvedSourceSha!==approvedSource||source.workSha!==approvedSource||source.sourceClean!==true)return false;
 if(identityMode===R23_SOURCE_IDENTITY_MODE.NATIVE){
  return source.coreReleaseSourceSha===approvedSource&&SHA40.test(source.configSha??'')&&
   REQUEST_ID.test(source.coreReleaseRequestId??'')&&SHA64.test(source.coreReleaseManifestSha256??'')&&
   source.coreReleaseRootName===approvedSource;
 }
 if(identityMode===R23_SOURCE_IDENTITY_MODE.LEGACY)
  return source.configSha===approvedSource&&source.coreReleaseSourceSha===null;
 return false;
}
