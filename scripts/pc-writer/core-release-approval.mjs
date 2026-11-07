// #5900 integration candidate: approval selection only; no production callers yet.
// Requires a real installed execution authority adapter before versioned mode is enabled.
// Shared shape validation only. Trusted execution authority must verify actual identity.
export function validCoreExecutionIdentity(r){
 const key=v=>typeof v==='string'&&/^[a-zA-Z0-9._:-]{1,128}$/.test(v);
 const sha=v=>typeof v==='string'&&/^[a-f0-9]{40}$/.test(v);
 const digest=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
 return !!r&&key(r.runId)&&['core','korea','cnn-minute'].includes(r.lane)&&key(r.owner)&&Number.isSafeInteger(r.fence)&&r.fence>0&&sha(r.source)&&typeof r.canonicalRoot==='string'&&r.canonicalRoot.length>0&&digest(r.closureSha256)&&digest(r.executionConfigSha256);
}

export function resolveCoreApproval({mode,liveConfig,running,readVerifiedExecution}){
 // Only installed, trusted launch/receiver code may choose versioned mode or
 // supply readVerifiedExecution. This function does not authenticate a process.
 const stop=code=>{throw Object.assign(Error(code),{code})};
 const sha=v=>typeof v==='string'&&/^[a-f0-9]{40}$/.test(v);
 if(liveConfig?.enabled!==true||liveConfig.collectionTarget!=='pc')stop('LOCAL_PUBLICATION_NOT_APPROVED');
 if(!sha(liveConfig.source)||!sha(running?.source))stop('SOURCE_APPROVAL_MISSING');
 if(mode==='legacy')return {approvedSource:liveConfig.source,mode:'legacy'};
 if(mode!=='versioned'||typeof readVerifiedExecution!=='function')stop('CORE_EXECUTION_AUTHORITY_UNVERIFIED');
 if(!validCoreExecutionIdentity(running))
  stop('CORE_EXECUTION_IDENTITY_UNVERIFIED');
 // The adapter must validate protected claim/manifest, process creation and
 // ancestry, immutable closure, live revocation and current policy/DB bindings.
 // No environment variable, request JSON or self-reported proof is authority.
 const a=readVerifiedExecution(running.runId,running.fence);
 if(!a||a.authorizedNow!==true||a.scopeVerified!==true)stop('CORE_EXECUTION_AUTHORITY_UNVERIFIED');
 for(const field of ['runId','lane','owner','fence','source','canonicalRoot','closureSha256','executionConfigSha256'])
  if(a[field]!==running[field])stop('CORE_EXECUTION_IDENTITY_MISMATCH');
 if(!sha(a.approvedSource)||a.approvedSource!==a.source)stop('CORE_EXECUTION_SOURCE_MISMATCH');
 // Only the source approval is pinned. Keep live enablement, quota, credential
 // and DB binding checks in the caller; never copy config or credentials.
 return {approvedSource:a.approvedSource,mode:'versioned',runId:a.runId,fence:a.fence};
}
