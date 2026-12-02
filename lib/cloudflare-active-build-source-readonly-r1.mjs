// W06: Cloudflare active Worker version -> Git commit provenance, read-only.
// Never infer the deployed commit from the newest successful build.
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SHA40=/^[0-9a-f]{40}$/i;
const ACCOUNT=/^[0-9a-f]{32}$/i;
const WORKER='zgmini-migration-candidate-r5';
const DOMAIN='zgmini.kr';
const API='https://api.cloudflare.com/client/v4/accounts/';
const unknown=(code,extra={})=>({status:'UNVERIFIED',code,sourceVerified:false,
 operationalWrites:0,d1Writes:0,providerCalls:0,...extra});
const stop=code=>{throw Object.assign(new Error(code),{code});};

function activeVersions(deployments){
 const rows=Array.isArray(deployments?.deployments)?deployments.deployments:
  Array.isArray(deployments)?deployments:null;
 const active=rows?.[0];
 if(!active||!UUID.test(active.id??'')||!Array.isArray(active.versions)||
    active.versions.length===0||active.versions.length>6)
  stop('ACTIVE_DEPLOYMENT_UNVERIFIED');
 const versions=active.versions;
 if(!versions.every(v=>UUID.test(v?.version_id??'')&&
    typeof v?.percentage==='number'&&Number.isFinite(v.percentage)&&
    v.percentage>0&&v.percentage<=100))
  stop('ACTIVE_VERSION_UNVERIFIED');
 if(Math.abs(versions.reduce((sum,v)=>sum+v.percentage,0)-100)>0.0001||
    new Set(versions.map(v=>v.version_id.toLowerCase())).size!==versions.length)
  stop('ACTIVE_VERSION_SPLIT_UNVERIFIED');
 return {deploymentId:active.id,versions};
}

/** Fixed-schema safe projection; never publishes build logs, OAuth, or raw metadata.
 * A descendant commit is never assumed valid: callers must independently prove
 * its Git ancestry and that it contains the expected change.
 */
export function reconcileActiveWorkerBuilds(deployments,byVersion,{targetCommit}={}){
 if(!SHA40.test(targetCommit??''))return unknown('TARGET_COMMIT_UNVERIFIED');
 let active;
 try{active=activeVersions(deployments);}
 catch(e){return unknown(e?.code??'ACTIVE_DEPLOYMENT_UNVERIFIED');}
 if(!byVersion||typeof byVersion!=='object'||Array.isArray(byVersion))
  return unknown('VERSION_BUILD_MAP_UNVERIFIED');
 const keys=Object.keys(byVersion);
 if(keys.some(k=>!UUID.test(k)))return unknown('VERSION_BUILD_MAP_UNVERIFIED');
 const versions=active.versions.map(v=>{
  const row=byVersion[v.version_id]??byVersion[v.version_id.toLowerCase()];
  const metadata=row?.build_trigger_metadata;
  const commit=metadata?.commit_hash;
  const known=typeof commit==='string'&&SHA40.test(commit)&&
   row?.build_outcome==='success'&&metadata?.provider_type==='github'&&
   metadata?.repo_name==='zgmini'&&metadata?.branch==='main';
  const exact=known&&commit.toLowerCase()===targetCommit.toLowerCase();
  return Object.freeze({versionId:v.version_id,percentage:v.percentage,
   sourceClass:!known?'BUILD_SOURCE_UNVERIFIED':
    exact?'TARGET_COMMIT_EXACT':'OTHER_COMMIT_REQUIRES_ANCESTRY'});
 });
 const allExact=versions.every(v=>v.sourceClass==='TARGET_COMMIT_EXACT');
 return Object.freeze({status:allExact?'PASS':'UNVERIFIED',
  code:allExact?'ACTIVE_DEPLOYMENT_TARGET_EXACT':'ACTIVE_DEPLOYMENT_SOURCE_UNVERIFIED',
  sourceVerified:allExact,versions:Object.freeze(versions),
  operationalWrites:0,d1Writes:0,providerCalls:0});
}

/** Four fixed GETs with a caller-supplied existing Cloudflare user credential.
 * This module does not load/store credentials or contact CNN, D1 or SQLite.
 * Read permissions may be absent; 401/403 are not proof of a bad deployment.
 */
export async function inspectCloudflareActiveSource({
 account,token,targetCommit,fetchImpl=fetch,timeoutMs=12000
}={}){
 if(!ACCOUNT.test(account??'')||typeof token!=='string'||token.length<10)
  return unknown('CLOUDFLARE_CREDENTIAL_UNVERIFIED');
 if(!SHA40.test(targetCommit??''))
  return unknown('TARGET_COMMIT_UNVERIFIED');
 const get=async suffix=>{
  let response;
  try{response=await fetchImpl(API+account+suffix,{
   method:'GET',redirect:'error',cache:'no-store',
   headers:{Authorization:'Bearer '+token,Accept:'application/json'},
   signal:AbortSignal.timeout(timeoutMs)
  });}catch{stop('CLOUDFLARE_TRANSPORT_UNVERIFIED');}
  if(response?.status!==200)
   stop([401,403].includes(response?.status)?
    'CLOUDFLARE_READ_PERMISSION_UNVERIFIED':'CLOUDFLARE_HTTP_UNVERIFIED');
  let body;try{body=await response.json();}
  catch{stop('CLOUDFLARE_JSON_UNVERIFIED');}
  if(body?.success!==true||body.result==null)
   stop('CLOUDFLARE_RESULT_UNVERIFIED');
  return body.result;
 };
 try{
  const deployments=await get('/workers/scripts/'+WORKER+'/deployments');
  const active=activeVersions(deployments);
  const ids=active.versions.map(v=>v.version_id).join(',');
  const builds=await get('/builds/builds?version_ids='+ids);
  // Prevent a deployment change between the version-list and build read from
  // being misreported as a currently deployed source.
  const confirmed=activeVersions(await get('/workers/scripts/'+WORKER+'/deployments'));
  const signature=value=>JSON.stringify(value.versions.map(v=>[v.version_id.toLowerCase(),v.percentage])
   .sort((a,b)=>a[0].localeCompare(b[0])));
  if(confirmed.deploymentId!==active.deploymentId||
     signature(confirmed)!==signature(active))
   return unknown('ACTIVE_DEPLOYMENT_CHANGED_DURING_READ');
  const domains=await get('/workers/domains');
  const domainRows=Array.isArray(domains)?domains:
   Array.isArray(domains?.domains)?domains.domains:null;
  if(!domainRows||!domainRows.some(row=>row?.hostname===DOMAIN&&
    row?.service===WORKER&&row?.enabled===true))
   return unknown('ACTIVE_DOMAIN_BINDING_UNVERIFIED');
  const result=reconcileActiveWorkerBuilds(deployments,builds?.builds,{targetCommit});
  return {...result,domainVerified:true};
 }catch(e){return unknown(/^CLOUDFLARE_|^ACTIVE_/.test(e?.code??'')?
  e.code:'CLOUDFLARE_READ_UNVERIFIED');}
}
