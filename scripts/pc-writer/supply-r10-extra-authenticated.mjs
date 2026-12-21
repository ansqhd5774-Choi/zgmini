import fs from 'node:fs';import path from 'node:path';import{fileURLToPath}from'node:url';import{createHash}from'node:crypto';
import{parseGscpiWorkbook}from'../../lib/diagnostic-layer/nyfed-worldbank-adapters.mjs';
import{assertSourceAvailable,parseSupplyFredCsv,storeValidatedSupplySource}from'../supply-source-validation.mjs';
import{loadLocalProviders}from'./local-env.mjs';
import{execFileSync}from'node:child_process';
import{save,hash}from'./d1.mjs';
import{supplyFailureReason}from'../supply-source-validation.mjs';
export const SUPPLY_FRED_SOURCE='FRED_AUTHENTICATED_API_V1';
const sha=b=>createHash('sha256').update(b).digest('hex');
const stamp=x=>typeof x==='number'?x:Date.parse(x??'');
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const fredIds=['PCEC96','DPCERA3M086SBEA'];
export function fredObservationsCsv(value,id){
 if(!fredIds.includes(id)||!Array.isArray(value?.observations)||value.observations.length>100000||value.observations.some(x=>typeof x.date!=='string'||typeof x.value!=='string'))throw Error('FRED_API_SCHEMA');
 const bytes=Buffer.from('DATE,'+id+'\n'+value.observations.map(x=>x.date+','+x.value).join('\n')+'\n');
 const rows=parseSupplyFredCsv(bytes,id);if(rows.length<180)throw Error('SUPPLY_R10_HISTORY_INCOMPLETE');
 return {bytes,rows};
}
export async function collectSupplyExtraAuthenticated(directory,{fetcher=fetch,key,now=()=>Date.now()}={}){
 key??=loadLocalProviders(path.dirname(directory)).FRED_API_KEY;
 if(typeof key!=='string'||!/^[a-z0-9]{32}$/.test(key))throw Error('FRED_API_KEY_UNAVAILABLE');
 fs.mkdirSync(directory,{recursive:true});
 let previous=[];try{previous=JSON.parse(fs.readFileSync(path.join(directory,'extra-manifest.json'),'utf8'));}catch{}
 const results=await Promise.all(['gscpi',...fredIds].map(async id=>{
  try{
   const url=id==='gscpi'?new URL('https://www.newyorkfed.org/medialibrary/research/interactives/gscpi/downloads/gscpi_data.xlsx'):new URL('https://api.stlouisfed.org/fred/series/observations');
   if(id!=='gscpi')url.search=new URLSearchParams({series_id:id,api_key:key,file_type:'json',sort_order:'asc'});
   const response=await fetcher(url,{signal:AbortSignal.timeout(45000)}),bytes=new Uint8Array(await response.arrayBuffer());
   assertSourceAvailable(bytes,response.status);
   const collectedAt=new Date(now()).toISOString();
   if(id==='gscpi'){
    const parsed=await parseGscpiWorkbook(bytes);if(!Array.isArray(parsed.rows)||parsed.rows.length<180)throw Error('SUPPLY_R10_HISTORY_INCOMPLETE');
    await storeValidatedSupplySource(directory,id,'xlsx',bytes,parsed);
    return {id,status:'STORED',filename:id+'.xlsx',sha256:sha(bytes),collectedAt,count:parsed.rows.length};
   }
   const parsed=fredObservationsCsv(JSON.parse(Buffer.from(bytes).toString('utf8')),id);
   await storeValidatedSupplySource(directory,id,'csv',parsed.bytes,parsed.rows);
   const rawFilename=id+'.api.json';fs.writeFileSync(path.join(directory,rawFilename+'.next'),bytes);fs.renameSync(path.join(directory,rawFilename+'.next'),path.join(directory,rawFilename));
   return {id,status:'STORED',source:SUPPLY_FRED_SOURCE,sourceHost:'api.stlouisfed.org',filename:id+'.csv',sha256:sha(parsed.bytes),rawFilename,rawSha256:sha(bytes),collectedAt,count:parsed.rows.length,first:parsed.rows[0].observationDate,last:parsed.rows.at(-1).observationDate};
  }catch(error){
   const old=Array.isArray(previous)?previous.find(x=>x.id===id):null,good=old?.status==='STORED'?old:old?.lastGood;
   const lastGood=fredIds.includes(id)&&good?.source===SUPPLY_FRED_SOURCE?Object.fromEntries(['id','status','source','sourceHost','filename','sha256','rawFilename','rawSha256','collectedAt','count','first','last'].map(k=>[k,good[k]])):null;
   return {id,status:'SOURCE_FAILED',error:/^(?:FRED_|SUPPLY_|PROVIDER_)[A-Z0-9_]+$/.test(error?.message??'')?error.message:'SUPPLY_SOURCE_REQUEST_FAILED',...(lastGood?{lastGood}: {})};
  }
 }));
 fs.writeFileSync(path.join(directory,'extra-manifest.json.next'),JSON.stringify(results,null,2));fs.renameSync(path.join(directory,'extra-manifest.json.next'),path.join(directory,'extra-manifest.json'));
 return results;
}
export async function collectSupplyR10Authenticated(base,{now=Date.now(),force=false}={}){
 const directory=path.join(base,'supply-r10'),statusFile=path.join(base,'local-supply-r10-collection.json');fs.mkdirSync(directory,{recursive:true});
 const previous=fs.existsSync(statusFile)?JSON.parse(fs.readFileSync(statusFile,'utf8')):null;
 if(!force&&previous?.status==='COLLECTED'&&now-previous.checkedAt<86400000)return {status:'CACHED',checkedAt:previous.checkedAt};
 if(!force&&previous?.status==='SOURCE_FAILED'&&now-previous.checkedAt<21600000)return {status:'RETRY_DEFERRED',checkedAt:previous.checkedAt,nextRetryAt:previous.checkedAt+21600000,reason:previous.reason??'SOURCE_FAILED'};
 try{
  const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
  execFileSync(process.execPath,[path.join(root,'scripts/supply-r10-source-audit.mjs'),directory],{cwd:root,windowsHide:true,stdio:'pipe',timeout:120000});
  await collectSupplyExtraAuthenticated(directory);
  const manifests=['manifest','extra-manifest'].flatMap(name=>JSON.parse(fs.readFileSync(path.join(directory,name+'.json'),'utf8')));
  if(manifests.some(x=>x.status!=='STORED')){const error=Error('SUPPLY_R10_SOURCE_INCOMPLETE');error.failures=manifests.filter(x=>x.status!=='STORED');throw error;}
  const read=id=>JSON.parse(fs.readFileSync(path.join(directory,id+'.json'),'utf8'));
  const sources={gscpi:read('gscpi').rows,pce:read('sf-pce'),consumption:read('DPCERA3M086SBEA'),stocks:read('eia-stocks'),production:read('WCRFPUS2'),refining:read('WCRRIUS2'),imports:read('WCRIMUS2'),exports:read('WCREXUS2'),supplied:read('WRPUPUS2')};
  if(Object.values(sources).some(x=>!Array.isArray(x)||x.length<180))throw Error('SUPPLY_R10_HISTORY_INCOMPLETE');
  const stored={sourceVersion:'SUPPLY_SHOCK_R10:'+hash(sources),sourceStoredAt:now,sources,historyMode:'CURRENT_VINTAGE_ONLY'},file=path.join(directory,'inputs.json');
  save(file+'.next',stored);fs.renameSync(file+'.next',file);if(hash(JSON.parse(fs.readFileSync(file,'utf8')))!==hash(stored))throw Error('SUPPLY_R10_READBACK');
  const report={status:'COLLECTED',checkedAt:now,storageVerified:true,sources:manifests.map(({id,status})=>({id,status})),providerRequests:manifests.length};save(statusFile,report);return report;
 }catch(error){const failures=error.failures??[],report={status:'SOURCE_FAILED',checkedAt:now,nextRetryAt:now+21600000,reason:supplyFailureReason(failures),failedSources:failures.map(x=>x.id).filter(x=>/^[A-Za-z0-9-]+$/.test(x)),previousInputsPreserved:true};save(statusFile,report);return report;}
}
function bytes(home,name){
 if(!/^[A-Za-z0-9._-]+$/.test(name))throw Error('SOURCE_FILE_INVALID');
 const p=path.join(home,'supply-r10',name),s=fs.lstatSync(p);if(!s.isFile()||s.isSymbolicLink()||s.size>16000000)throw Error('SOURCE_FILE_INVALID');
 const b=fs.readFileSync(p),after=fs.statSync(p);if(s.size!==after.size||s.mtimeMs!==after.mtimeMs)throw Error('SOURCE_CHANGED');return b;
}
function doc(home,name){return JSON.parse(bytes(home,name).toString('utf8'));}
export function parseEiaSupplyHtml(raw){
 const html=Buffer.from(raw).toString('utf8'),rows=[];
 // Extract exactly one nonempty text node; never sanitize markup for reuse.
 // The caller then accepts only a year, date or finite numeric value.
 const clean=x=>{const text=[...x.matchAll(/(?:^|>)([^<>]*)(?=<|$)/g)].map(m=>m[1].replaceAll('&nbsp;',' ').trim()).filter(Boolean);return text.length===1?text[0]:'';};
 for(const tr of html.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)){
  const cells=[...tr[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map(m=>clean(m[1])),year=/^(\d{4})-[A-Za-z]+$/.exec(cells[0]??'')?.[1];if(!year)continue;
  for(let i=1;i+1<cells.length;i+=2){if(!/^\d{2}\/\d{2}$/.test(cells[i])||!cells[i+1])continue;const value=Number(cells[i+1].replaceAll(',',''));if(!Number.isFinite(value))throw Error('EIA_INVALID_NUMBER');rows.push({observationDate:year+'-'+cells[i].replace('/','-'),value});}
 }
 rows.sort((a,b)=>a.observationDate.localeCompare(b.observationDate));
 if(rows.length<180||rows.some((r,i)=>!Number.isFinite(Date.parse(r.observationDate))||new Date(r.observationDate).toISOString().slice(0,10)!==r.observationDate||(i&&r.observationDate<=rows[i-1].observationDate)))throw Error('EIA_HISTORY_INVALID');
 return rows;
}
export function readSupplyProviderProofs(home,now=Date.now()){
 const roles=[],retirements=[];try{
  const input=doc(home,'inputs.json'),at=stamp(input.sourceStoredAt),ttl=7*86400000;
  if(!Number.isSafeInteger(at)||at>now||now-at>=ttl||input.sourceVersion!=='SUPPLY_SHOCK_R10:'+sha(Buffer.from(JSON.stringify(input.sources))))return {roles,retirements};
  const manifest=doc(home,'manifest.json'),extra=doc(home,'extra-manifest.json');
  const eia=[['eia-stocks','stocks'],['WCRFPUS2','production'],['WCRRIUS2','refining'],['WCRIMUS2','imports'],['WCREXUS2','exports'],['WRPUPUS2','supplied']];
  try{let eiaAt=at;for(const [id,key]of eia){
   const entries=manifest.filter(x=>x.id===id);if(entries.length!==1)throw Error();const m=entries[0],raw=bytes(home,id+'.html'),t=stamp(m.collectedAt);
   if(m.status!=='STORED'||m.filename!==id+'.html'||m.sha256!==sha(raw)||!Number.isSafeInteger(t)||t<=0||t>now||now-t>=ttl||!same(parseEiaSupplyHtml(raw),doc(home,id+'.json'))||!same(doc(home,id+'.json'),input.sources[key]))throw Error();eiaAt=Math.min(eiaAt,t);
  }roles.push({host:'www.eia.gov',method:'HTTP',role:'supply-r10',at:eiaAt,validFor:ttl,verified:true});}catch{}
  try{
   const rows=[];for(const id of fredIds){
    const entries=extra.filter(x=>x.id===id);if(entries.length!==1)throw Error();const m=entries[0].status==='STORED'?entries[0]:entries[0].lastGood;if(!m||m.id!==id)throw Error();const raw=bytes(home,id+'.api.json'),csv=bytes(home,id+'.csv'),t=stamp(m.collectedAt);
    if(m.status!=='STORED'||m.source!==SUPPLY_FRED_SOURCE||m.sourceHost!=='api.stlouisfed.org'||m.rawFilename!==id+'.api.json'||m.filename!==id+'.csv'||m.rawSha256!==sha(raw)||m.sha256!==sha(csv)||!Number.isSafeInteger(t)||t<=0||t>now)throw Error();
    const parsed=fredObservationsCsv(JSON.parse(raw),id);if(!parsed.bytes.equals(csv)||!same(parsed.rows,doc(home,id+'.json')))throw Error();rows.push({id,t,values:parsed.rows});
   }
   const r=rows.find(x=>x.id==='DPCERA3M086SBEA');if(!same(r.values,input.sources.consumption))throw Error();
   retirements.push({host:'fred.stlouisfed.org',method:'HTTP',retirementReason:'REPLACED',retiredAt:Math.max(...rows.map(x=>x.t)),retirementVerified:true});
   if(now-r.t<ttl)roles.push({host:'api.stlouisfed.org',method:'API',role:'supply-consumption',at:Math.min(at,r.t),validFor:ttl,verified:true});
  }catch{}
 }catch{}return {roles,retirements};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{const result=await collectSupplyExtraAuthenticated(process.argv[2]);console.log(JSON.stringify(result.map(({sha256,rawSha256,...r})=>r)));if(result.some(r=>r.status!=='STORED'))process.exitCode=1;}catch{console.log(JSON.stringify({status:'SOURCE_FAILED',error:'SUPPLY_AUTHENTICATED_COLLECTION_FAILED'}));process.exitCode=1;}
}
