import test from 'node:test';
import assert from 'node:assert/strict';
import {inspectCloudflareActiveSource,reconcileActiveWorkerBuilds} from
 '../lib/cloudflare-active-build-source-readonly-r1.mjs';

const id1='11111111-1111-4111-8111-111111111111';
const id2='22222222-2222-4222-8222-222222222222';
const deploymentId='33333333-3333-4333-8333-333333333333';
const account='a'.repeat(32),target='b'.repeat(40),next='c'.repeat(40);
const deployments=versions=>({deployments:[{id:deploymentId,versions}]});
const split=deployments([{version_id:id1,percentage:60},{version_id:id2,percentage:40}]);
const build=(commit=target,overrides={})=>({
 build_outcome:'success',build_trigger_metadata:{
  commit_hash:commit,provider_type:'github',repo_name:'zgmini',branch:'main'
 },...overrides
});
const envelope=result=>({status:200,json:async()=>({success:true,result})});

test('all active traffic versions require an exact target commit',()=>{
 const r=reconcileActiveWorkerBuilds(split,{[id1]:build(),[id2]:build()},{targetCommit:target});
 assert.equal(r.status,'PASS');assert.equal(r.sourceVerified,true);
 assert.deepEqual(r.versions.map(x=>x.percentage),[60,40]);
 assert.deepEqual(r.versions.map(x=>x.sourceClass),['TARGET_COMMIT_EXACT','TARGET_COMMIT_EXACT']);
 assert.equal('commit_hash' in r.versions[0],false);
});

test('rollback / mixed traffic must not silently claim target deployment',()=>{
 const r=reconcileActiveWorkerBuilds(split,{[id1]:build(),[id2]:build(next)},{targetCommit:target});
 assert.equal(r.status,'UNVERIFIED');assert.equal(r.sourceVerified,false);
 assert.deepEqual(r.versions.map(x=>x.sourceClass),
  ['TARGET_COMMIT_EXACT','OTHER_COMMIT_REQUIRES_ANCESTRY']);
});

test('missing build metadata, wrong repo, or failed build fails closed',()=>{
 for(const second of [undefined,build(target,{build_outcome:'fail'}),
  build(target,{build_trigger_metadata:{commit_hash:target,branch:'main',provider_type:'github',repo_name:'wrong'}})]){
  const r=reconcileActiveWorkerBuilds(split,{[id1]:build(),[id2]:second},{targetCommit:target});
  assert.equal(r.status,'UNVERIFIED');
  assert.equal(r.versions[1].sourceClass,'BUILD_SOURCE_UNVERIFIED');
 }
});

test('invalid active version split or duplicate identifiers fail closed',()=>{
 for(const value of [
  deployments([{version_id:id1,percentage:60},{version_id:id2,percentage:30}]),
  deployments([{version_id:id1,percentage:50},{version_id:id1,percentage:50}]),
  deployments([{version_id:'unknown',percentage:100}])
 ]){
  const r=reconcileActiveWorkerBuilds(value,{[id1]:build()},{targetCommit:target});
  assert.equal(r.sourceVerified,false);
 }
});

test('real handler performs exactly two fixed GETs, no credentials in returned result',async()=>{
 const urls=[];
 const fetchImpl=async(url,options)=>{
  urls.push(url);assert.equal(options.method,'GET');
  assert.equal(options.redirect,'error');assert.equal(options.cache,'no-store');
  assert.equal(options.headers.Authorization,'Bearer protected-token-value');
  return envelope(url.includes('/builds/builds?version_ids=')?
   {builds:{[id1]:build(),[id2]:build()}}:split);
 };
 const r=await inspectCloudflareActiveSource({account,token:'protected-token-value',
  targetCommit:target,fetchImpl});
 assert.equal(r.status,'PASS');
 assert.equal(urls.length,2);
 assert.equal(urls[0],'https://api.cloudflare.com/client/v4/accounts/'+account+
  '/workers/scripts/zgmini-migration-candidate-r5/deployments');
 assert.equal(urls[1],'https://api.cloudflare.com/client/v4/accounts/'+account+
  '/builds/builds?version_ids='+id1+','+id2);
 assert.equal(JSON.stringify(r).includes('protected-token-value'),false);
 assert.deepEqual([r.operationalWrites,r.d1Writes,r.providerCalls],[0,0,0]);
});

test('401/403 and missing permissions never become deployed-source PASS',async()=>{
 for(const status of [401,403]){
  const r=await inspectCloudflareActiveSource({account,token:'protected-token-value',
   targetCommit:target,fetchImpl:async()=>({status})});
  assert.equal(r.code,'CLOUDFLARE_READ_PERMISSION_UNVERIFIED');
  assert.equal(r.sourceVerified,false);
 }
});

test('invalid credentials or target hash make zero HTTP calls',async()=>{
 let count=0;const fetchImpl=async()=>{count++;throw Error('must not fetch');};
 const a=await inspectCloudflareActiveSource({account:'wrong',
  token:'protected-token-value',targetCommit:target,fetchImpl});
 const b=await inspectCloudflareActiveSource({account,
  token:'protected-token-value',targetCommit:'bad',fetchImpl});
 assert.equal(a.status,'UNVERIFIED');assert.equal(b.status,'UNVERIFIED');assert.equal(count,0);
});

test('Cloudflare response shape failure and transport error remain unknown',async()=>{
 const failures=[async()=>envelope({wrong:true}),async()=>{throw Error('offline');}];
 for(const fetchImpl of failures){
  const r=await inspectCloudflareActiveSource({account,token:'protected-token-value',
   targetCommit:target,fetchImpl});
  assert.equal(r.status,'UNVERIFIED');
  assert.equal(r.sourceVerified,false);
 }
});
