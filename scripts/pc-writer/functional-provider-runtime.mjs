import fs from 'node:fs';import path from 'node:path';import {execFileSync} from 'node:child_process';import {createHash} from 'node:crypto';import {fileURLToPath} from 'node:url';
import {providerForUrl} from './quota-policy.mjs';
import {publicFeedStore} from '../../worker/public-feed-store.mjs';
import {PUBLIC_DISPLAY_MAX_AGE_MS} from '../../worker/public-display-freshness.mjs';
import {MARKET_COLLECTION_JOBS} from '../../worker/market-collection-jobs.mjs';
import {readValidatedInput} from '../../worker/market-input-validation.mjs';
import {BIS_INPUT_TTL} from '../../worker/bis-input-policy.mjs';
import {assertFeedInput,assertFeedOutput} from '../../worker/public-feed-input-safety.mjs';
import {gunzipSync} from 'node:zlib';
import {providerRoleDefinitions,calendarRoleBindings} from './functional-provider-receipt-join-1980.mjs';
import expected from './provider-task-scope-1980.mjs';
import {validMarketJobProviders} from './collection-events.mjs';
import {readStoredProviderProofs,verifiedPaidReceipt} from './functional-provider-stored-proofs.mjs';
const stamp=x=>typeof x==='number'?x:Date.parse(x??'');
const sha=b=>createHash('sha256').update(b).digest('hex');
const TASK_SCRIPT=String.raw`$ErrorActionPreference='Stop';$ProgressPreference='SilentlyContinue'
@(Get-ScheduledTask|Where-Object {$_.TaskName -match '(?i)^ZGMINI[-_ ]' -and $_.State -ne 'Disabled'}|ForEach-Object {
 $text=(@($_.Actions|ForEach-Object {[string]$_.Execute+([string][char]10)+[string]$_.Arguments+([string][char]10)+[string]$_.WorkingDirectory}) -join (([string][char]10)+'--'+([string][char]10)))
 $hash=[Security.Cryptography.SHA256]::Create();try{$digest=([BitConverter]::ToString($hash.ComputeHash([Text.Encoding]::UTF8.GetBytes($text)))).Replace('-','').ToLowerInvariant()}finally{$hash.Dispose()}
 [pscustomobject]@{name=$_.TaskName;actionsSha256=$digest}
}|Sort-Object name)|ConvertTo-Json -Compress`;
export function readProviderTaskScope(){
 if(process.platform!=='win32')return null;
 try{return JSON.parse(execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-EncodedCommand',Buffer.from(TASK_SCRIPT,'utf16le').toString('base64')],{windowsHide:true,encoding:'utf8',timeout:20000,maxBuffer:65536,stdio:['ignore','pipe','ignore']}));}catch{return null;}
}
export function matchProviderTaskScope(tasks,baseline=expected.tasks){
 if(!Array.isArray(tasks)||!tasks.length)return false;
 const byName=new Map(tasks.map(x=>[x.name,x.actionsSha256]));
 // New unrelated Tasks do not change the provider roster. Required actions stay pinned.
 return byName.size===tasks.length&&baseline.every(x=>byName.get(x.name)===x.actionsSha256);
}
function readJson(base,relative){
 try{const file=path.join(base,relative),s=fs.lstatSync(file);
  if(!s.isFile()||s.isSymbolicLink()||s.size>8*1024*1024)return null;
  const bytes=fs.readFileSync(file),after=fs.statSync(file);
  if(s.size!==after.size||s.mtimeMs!==after.mtimeMs)return null;
  return JSON.parse(bytes.toString('utf8').replace(/^\uFEFF/,''));
 }catch{return null;}
}
// Removal is an observed lifecycle change, never a forged successful response.
// Re-registration immediately restores the active source even with an old receipt.
export function readConfiguredGmhScope(home,now=Date.now()){
 try{
  const root=path.dirname(home),dir=path.join(root,'theme-config','definitions'),names=fs.readdirSync(dir);
  if(names.length>128||names.some(n=>!/^[a-z][a-z0-9-]{0,47}\.json$/.test(n)))throw Error('REGISTRATION_SCOPE_UNVERIFIED');
  const registrations=names.map(n=>{const d=readJson(dir,n);if(!d||d.id!==n.slice(0,-5)||typeof d.provider!=='string')throw Error('REGISTRATION_UNVERIFIED');return d;});
  const result={registrations,retirement:null};
  if(registrations.some(d=>d.provider==='getmarkethistory'))return result;
  const receipt=readJson(root,'theme-config/retired/getmarkethistory-1980.json');
  if(receipt?.schema!=='ZGMINI_UNUSED_PROVIDER_RETIREMENT_V1'||receipt.host!=='getmarkethistory.com'||receipt.method!=='API'||
   receipt.retirementReason!=='OWNER_POLICY'||receipt.registrationId!=='ai-software'||receipt.archiveFile!=='ai-software-1980-20261207.json'||
   receipt.noPublicPublication!==true||!Number.isSafeInteger(receipt.retiredAt)||receipt.retiredAt<=0||receipt.retiredAt>now||
   !/^[a-f0-9]{64}$/.test(receipt.definitionSha256??'')||fs.existsSync(path.join(root,'theme-config','public-approvals','ai-software.json')))return result;
  const file=path.join(root,'theme-config','retired',receipt.archiveFile),before=fs.lstatSync(file);
  if(!before.isFile()||before.isSymbolicLink()||before.size>8*1024*1024)return result;
  const bytes=fs.readFileSync(file),after=fs.statSync(file),original=JSON.parse(bytes.toString('utf8').replace(/^\uFEFF/,''));
  if(before.size!==after.size||before.mtimeMs!==after.mtimeMs||sha(bytes)!==receipt.definitionSha256||
   original.id!=='ai-software'||original.provider!=='getmarkethistory')return result;
  result.retirement={host:receipt.host,method:receipt.method,retirementReason:'OWNER_POLICY',retiredAt:receipt.retiredAt,retirementVerified:true};
  return result;
 }catch{return {registrations:null,retirement:null};}
}
export function readFunctionalCollectionEvents(home){
 let fd;
 try{const file=path.join(home,'collection-events.jsonl'),s=fs.lstatSync(file);
  if(!s.isFile()||s.isSymbolicLink())return [];
  fd=fs.openSync(file,'r');const size=Math.min(s.size,8*1024*1024),start=s.size-size,b=Buffer.alloc(size);
  let used=0;while(used<size){const n=fs.readSync(fd,b,used,size-used,start+used);if(!n)return [];used+=n;}
  const after=fs.fstatSync(fd);if(after.size!==s.size||after.mtimeMs!==s.mtimeMs)return [];
  const lines=b.toString('utf8').split('\n');if(start)lines.shift();lines.pop();
  return lines.slice(-16000).flatMap(x=>{try{return [JSON.parse(x)];}catch{return [];}});
 }catch{return [];}finally{if(fd!==undefined)fs.closeSync(fd);}
}
const AUTO_HOST_EXCLUDE=new Set(['zgmini.kr','api.cloudflare.com','api.github.com','github.com','localhost']);
const AUTO_HOST_PATTERN=/^[a-z0-9][a-z0-9.-]{0,179}$/;
const AUTO_API_PREFIX=/^(?:apis?|data|openapi|apps|ecos|markets)\./;
let cachedDeclaredCollectorHosts=null;
export function readDeclaredCollectorHosts(){
 if(cachedDeclaredCollectorHosts)return cachedDeclaredCollectorHosts;
 const hosts=new Set(),dir=path.dirname(fileURLToPath(import.meta.url));
 try{
  for(const name of fs.readdirSync(dir)){
   if(!name.endsWith('.mjs')||name.endsWith('.test.mjs'))continue;
   const file=path.join(dir,name),stat=fs.lstatSync(file);
   if(!stat.isFile()||stat.isSymbolicLink()||stat.size>1024*1024)continue;
   const text=fs.readFileSync(file,'utf8');
   for(const match of text.matchAll(/https:\/\/([a-z0-9.-]+\.[a-z]{2,})/gi)){
    const host=match[1].toLowerCase();
    if(!AUTO_HOST_PATTERN.test(host)||host.includes('..')||host.endsWith('.'))continue;
    if(AUTO_HOST_EXCLUDE.has(host)||host.endsWith('.example'))continue;
    hosts.add(host);
   }
  }
 }catch{}
 cachedDeclaredCollectorHosts=hosts;
 return hosts;
}
function isApprovedObservedHost(host,declaredHosts){
 if(typeof host!=='string'||!AUTO_HOST_PATTERN.test(host)||host.includes('..')||host.endsWith('.'))return false;
 if(AUTO_HOST_EXCLUDE.has(host)||host.endsWith('.example'))return false;
 return providerForUrl('https://'+host)!==null||declaredHosts.has(host);
}
// Source-specific consumer success is reused; HTTP status alone never proves
// parsing, persistence or output. An unlinked role stays UNKNOWN.
export function assembleRuntimeProviderEvidence({events=[],jobs={},calendar=null,paid={},sources=[],storedRoles=[],retirements=[],tasks,observedHosts=[],declaredHosts=readDeclaredCollectorHosts(),now=Date.now()}={}){
 const roster=providerRoleDefinitions.map(([method,host,roles])=>({method,host,requiredRoles:[...roles],lifecycle:'ACTIVE'}));
 // The installed consumer is RATE_R2_PROVIDER_URLS.h15Nominal/h15Real,
 // not the FRED macro API. Keep the historical audit separate from this binding.
 roster.find(x=>x.host==='www.federalreserve.gov').requiredRoles=['fed-calendar','fed-monthly-calendar','fed-fomc-calendar','rates'];
 roster.find(x=>x.host==='getmarkethistory.com').requiredRoles=['configured-theme-history'];
 // The installed Breadth collector also reads the IEX catalogue. Keep this
 // real HTTP source in the denominator; transport 200 alone is not a verdict.
 roster.push({host:'bars.sophostechne.com',method:'HTTP',requiredRoles:['breadth-bars'],lifecycle:'ACTIVE'});
 for(const r of retirements){const row=roster.find(x=>x.host===r.host&&x.method===r.method);if(row)Object.assign(row,{lifecycle:'RETIRED',retirementReason:r.retirementReason,retiredAt:r.retiredAt,retirementVerified:r.retirementVerified});}
 if(roster.some(r=>r.host==='fred.stlouisfed.org'&&r.lifecycle==='RETIRED'&&r.retirementReason==='REPLACED'&&r.retirementVerified===true))roster.find(r=>r.host==='api.stlouisfed.org'&&r.method==='API').requiredRoles.push('supply-consumption');
 const evidence=[],known=new Set(roster.map(r=>r.host)),autoHosts=[];
 const currentEvents=events.filter(e=>stamp(e.at)>now-14*86400000&&stamp(e.at)<=now);
 const observedCandidates=[...new Set([...observedHosts,...currentEvents.flatMap(e=>Object.keys(e.providers??{}))])].filter(h=>!known.has(h)&&h!=='data.nass.usda.gov');
 const unknownHosts=[];
 for(const host of observedCandidates){
  if(isApprovedObservedHost(host,declaredHosts)){
   const method=AUTO_API_PREFIX.test(host)?'API':'HTTP',role='auto:'+host;
   roster.push({host,method,requiredRoles:[role],lifecycle:'ACTIVE'});
   known.add(host);
   autoHosts.push({host,method,role});
  }else unknownHosts.push(host);
 }
 const add=(host,method,role,verdict,time,verified=false,validFor=PUBLIC_DISPLAY_MAX_AGE_MS)=>{
  const at=stamp(time),row=roster.find(x=>x.host===host&&x.method===method);
  if(!row?.requiredRoles.includes(role)||!Number.isSafeInteger(at)||at<=0||at>now)return;
  evidence.push({host,method,role,verdict,observedAt:at,validThrough:at+validFor,outputVerified:verified});
 };
 for(const {host,method,role} of autoHosts){
  const latest=currentEvents.filter(e=>e.providers?.[host]?.requests>0).sort((a,b)=>stamp(b.at)-stamp(a.at))[0];
  if(!latest)continue;
  const statuses=latest.providers[host]?.statuses??{};
  const hasSuccess=Object.keys(statuses).some(s=>(/^2\d\d$/.test(s)||s==='304')&&statuses[s]>0);
  const hasFailure=Object.keys(statuses).some(s=>(/^[45]\d\d$/.test(s)||s==='NETWORK_ERROR'||s==='TIMEOUT')&&statuses[s]>0);
  if(latest.status==='COMPLETE'&&hasSuccess&&!hasFailure)add(host,method,role,'NORMAL',latest.at,true);
  else if(hasFailure)add(host,method,role,'FAILED',latest.at,false);
 }
 const roleJob={macro:'macro',growth:'growth',employment:'employment',inflation:'inflation',consumption:'consumption',credit:'credit',rates:'rates',earnings:'earnings','earnings-universe':'earnings','growth-history':'growth','commodity-history':'supply',fundflows:'fundFlows',bisdsr:'bisDsr',bistc:'bisTc','breadth-bars':'breadth'};
 for(const row of roster)for(const role of row.requiredRoles){
  const job=roleJob[role];if(!job)continue;
  const actual=jobs[job];if(!actual)continue;
  const candidates=events.filter(e=>e.job===job&&stamp(e.at)<=now);
  // finished_at is the scheduler's job-start coordinate, not the report clock.
  // New receipts bind that exact coordinate and only the requests of that job.
  const exact=candidates.filter(e=>Object.hasOwn(e,'jobStartedAt')&&Number.isSafeInteger(e.jobStartedAt)&&e.jobStartedAt===Number(actual.finished_at)&&e.jobStartedAt>0&&stamp(e.at)>=e.jobStartedAt);
  const legacy=candidates.filter(e=>!Object.hasOwn(e,'jobStartedAt')&&e.providers?.[row.host]?.requests>0&&Math.abs(stamp(e.at)-Number(actual.finished_at))<=60000);
  if(exact.length>1)continue;
  const event=exact[0]??legacy.sort((a,b)=>stamp(b.at)-stamp(a.at))[0];if(!event)continue;
  if(exact.length&&!validMarketJobProviders(event.jobProviders))continue;
  const provider=(exact.length?event.jobProviders:event.providers)?.[row.host];
  if(!(provider?.requests>0))continue;
  const statuses=provider.statuses??{},success=Object.keys(statuses).some(s=>(/^2\d\d$/.test(s)||s==='304')&&statuses[s]>0);
  // COMPLETE is the existing collector's validated durable-input contract.
  // Failed jobs with successful transport may have unrelated downstream faults.
  if(actual.status==='COMPLETE'&&event.status==='COMPLETE'&&success)add(row.host,row.method,role,'NORMAL',event.at,true);
 }
 for(const [id,[host,role]] of Object.entries(calendarRoleBindings)){
  const x=calendar?.body?.sources?.[id];if(!x)continue;
  if(x.status==='READY')add(host,'HTTP',role,'NORMAL',x.checkedAt,true,8*86400000);
  else if(x.status==='SOURCE_FAILED')add(host,'HTTP',role,'FAILED',x.attemptedAt);
 }
 const treasury=calendar?.body?.sources?.treasury;
 if(treasury?.status==='READY')for(const [method,role] of [['API','treasury-api'],['HTTP','treasury-calendar']])add('www.treasurydirect.gov',method,role,'NORMAL',treasury.checkedAt,true);
 for(const event of events)for(const f of event.feeds??[]){
  if(f.key==='fear-greed'&&f.status==='COMPLETE'&&event.providers?.['production.dataviz.cnn.io']?.requests>0)add('production.dataviz.cnn.io','API','fear-greed','NORMAL',event.at,true);
 }
 const theme=paid.theme,breadth=paid.breadth;
 if(verifiedPaidReceipt(theme)&&theme.provider==='MARKETPARQUET_PAID'&&theme.expectedIds?.length>0&&theme.expectedIds.every(id=>theme.readyIds?.includes(id))&&theme.pendingIds?.length===0)add('marketparquet.com','API','paid-theme','NORMAL',theme.storedAt,true);
 if(verifiedPaidReceipt(breadth)&&Number.isFinite(breadth.score)&&breadth.trendPoints>0)add('marketparquet.com','API','paid-breadth','NORMAL',breadth.storedAt,true);
 for(const source of sources)if(source.verified)add(source.host,'HTTP',source.role,'NORMAL',source.at,true);
 for(const r of storedRoles)add(r.host,r.method,r.role,r.verdict??'NORMAL',r.at,r.verified===true,r.validFor??PUBLIC_DISPLAY_MAX_AGE_MS);
 return {roster,evidence,inventoryComplete:matchProviderTaskScope(tasks)&&unknownHosts.length===0,
  publicationEligible:true,historicalAudit:false,scope:{source:'CURRENT_COLLECTOR_AND_TASK_BINDINGS_V1',unknownHosts,taskScopeVerified:matchProviderTaskScope(tasks)},observedAt:new Date(now).toISOString()};
}
export async function buildRuntimeProviderEvidence(core,base,now=Date.now(),{taskReader=readProviderTaskScope,observedHosts=[]}={}){
 const home=path.basename(base)==='pc-writer'?base:path.join(base,'pc-writer'),store=publicFeedStore(core),jobs={};
 for(const job of MARKET_COLLECTION_JOBS)try{jobs[job]=await core.prepare('SELECT finished_at,status FROM market_collection_jobs_v1 WHERE job=?').bind(job).first();}catch{}
 const calendar=await store.readOutput('release-calendar');
 const events=readFunctionalCollectionEvents(home),storedRoles=[],sourceRetirements=[];
 try{const proof=await readStoredProviderProofs(core,home,now,{events});storedRoles.push(...proof.roles);sourceRetirements.push(...(proof.retirements??[]));}catch{}
 const decode=text=>JSON.parse(text.startsWith('gzip:')?gunzipSync(Buffer.from(text.slice(5),'base64'),{maxOutputLength:32000000}).toString('utf8'):text);
 const bindingsByInput={macro:[['api.stlouisfed.org','API','macro']],credit:[['data.financialresearch.gov','API','credit']],supply:[['thedocs.worldbank.org','HTTP','commodity-history'],['www.newyorkfed.org','HTTP','gscpi']],fundFlows:[['www.sec.gov','HTTP','fundflows']],bisDsr:[['data.bis.org','HTTP','bisdsr']],bisTc:[['data.bis.org','HTTP','bistc']],rates:[['markets.newyorkfed.org','API','rates'],['www.federalreserve.gov','HTTP','rates']]};
 for(const [key,bindings] of Object.entries(bindingsByInput))try{
  const input=await readValidatedInput(core,key,decode);
  const ttl=key.startsWith('bis')?BIS_INPUT_TTL:36*3600000;
  if(input&&now>=input.storedAt&&now-input.storedAt<ttl)for(const [host,method,role] of bindings)storedRoles.push({host,method,role,at:input.storedAt,validFor:ttl,verified:true});
 }catch{}
 const CNN_CONCURRENT_WRITE_WINDOW_MS=15*60000;
 for(const [key,bindings] of Object.entries({'fear-greed':[['production.dataviz.cnn.io','fear-greed']],'core-pce':[['apps.bea.gov','core-pce']]}))try{
  const input=await store.readInput(key),output=await store.readOutput(key);
  if(!input||!output||now-output.storedAt>PUBLIC_DISPLAY_MAX_AGE_MS)continue;
  if(key==='fear-greed'){
   if(input.storedAt<output.storedAt||input.storedAt>now+CNN_CONCURRENT_WRITE_WINDOW_MS||output.storedAt>now+CNN_CONCURRENT_WRITE_WINDOW_MS)continue;
   assertFeedInput(key,input.body,Math.max(now,input.storedAt));assertFeedOutput(key,output.body);
   for(const [host,role] of bindings)storedRoles.push({host,method:'API',role,at:Math.min(output.storedAt,now),verified:true});
  }else{
   if(input.storedAt!==output.storedAt||output.storedAt>now)continue;
   assertFeedInput(key,input.body,now);assertFeedOutput(key,output.body);
   for(const [host,role] of bindings)storedRoles.push({host,method:'API',role,at:output.storedAt,verified:true});
  }
 }catch{}
 const paid={theme:readJson(home,'marketparquet-paid/theme-last-run.json'),breadth:readJson(home,'marketparquet-paid/breadth-last-run.json')};
 const sources=[];
 const r10=readJson(home,'supply-r10/inputs.json'),r10Receipt=readJson(home,'local-supply-r10-collection.json');
 const r10Complete=r10Receipt?.status==='COLLECTED'&&r10Receipt.storageVerified===true&&Number.isSafeInteger(r10Receipt.checkedAt)&&
  r10Receipt.checkedAt===r10?.sourceStoredAt&&r10.sourceVersion==='SUPPLY_SHOCK_R10:'+sha(Buffer.from(JSON.stringify(r10.sources)))&&
  ['gscpi','pce','consumption','stocks','production','refining','imports','exports','supplied'].every(key=>Array.isArray(r10.sources[key])&&r10.sources[key].length>=180)&&
  now>=r10.sourceStoredAt&&now-r10.sourceStoredAt<7*86400000;
 if(r10Complete)for(const [host,role] of [['www.frbsf.org','supply-r10'],['www.newyorkfed.org','gscpi'],['www.eia.gov','supply-r10'],['fred.stlouisfed.org','supply-consumption']]){
  if(host==='fred.stlouisfed.org'&&sourceRetirements.some(r=>r.host===host&&r.retirementReason==='REPLACED'))continue;
  storedRoles.push({host,method:'HTTP',role,at:r10.sourceStoredAt,validFor:7*86400000,verified:true});
 }
 // Discover the real registration set. Explicit unused-source retirement is
 // honored only with its preserved definition and no remaining live caller.
 const configured=readConfiguredGmhScope(home,now);
 try{
  const root=path.dirname(home);
  for(const definition of configured.registrations??[]){
   if(definition.provider!=='getmarkethistory')continue;
   const stateRoot=path.join(root,'themes','registered-'+definition.id,'state');
   const candidates=fs.readdirSync(stateRoot).filter(n=>/^collection-[a-f0-9]{16}\.json$/.test(n)).slice(0,512)
    .map(n=>({name:n,mtime:fs.statSync(path.join(stateRoot,n)).mtimeMs})).sort((a,b)=>b.mtime-a.mtime);
   const state=candidates.length?readJson(stateRoot,candidates[0].name):null;
   if(state?.themeId==='registered-'+definition.id&&stamp(state.failedAt)<=now&&/^HTTP_[45]\d\d$/.test(state.reason??''))storedRoles.push({host:'getmarkethistory.com',method:'API',role:'configured-theme-history',at:now,verdict:'FAILED',verified:false});
  }
 }catch{}
 const manifests=[...(readJson(home,'supply-r10/manifest.json')??[]),...(readJson(home,'supply-r10/extra-manifest.json')??[])];
 const bindings={'sf-pce':['www.frbsf.org','supply-r10'],'gscpi':['www.newyorkfed.org','gscpi'],'DPCERA3M086SBEA':['fred.stlouisfed.org','supply-consumption']};
 for(const item of manifests){
  if(item.source==='FRED_AUTHENTICATED_API_V1')continue;
  const bind=bindings[item.id];if(!bind||item.status!=='STORED'||!/^[A-Za-z0-9._-]+$/.test(item.filename??''))continue;
  const rows=readJson(home,'supply-r10/'+item.id+'.json');
  try{const file=path.join(home,'supply-r10',item.filename),s=fs.lstatSync(file);
   if(s.isFile()&&!s.isSymbolicLink()&&s.size<=8*1024*1024&&sha(fs.readFileSync(file))===item.sha256&&Array.isArray(rows)&&rows.length>=180)sources.push({host:bind[0],role:bind[1],at:item.collectedAt,verified:true});
  }catch{}
 }
 return assembleRuntimeProviderEvidence({events,jobs,calendar,paid,sources,storedRoles,retirements:[...sourceRetirements,...(configured.retirement?[configured.retirement]:[])],tasks:taskReader(),observedHosts,now});
}
