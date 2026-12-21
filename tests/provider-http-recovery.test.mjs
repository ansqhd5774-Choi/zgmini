import test from'node:test';import assert from'node:assert/strict';import fs from'node:fs';import os from'node:os';import path from'node:path';import{createHash}from'node:crypto';
import{fredObservationsCsv,collectSupplyExtraAuthenticated,parseEiaSupplyHtml,readSupplyProviderProofs,SUPPLY_FRED_SOURCE}from'../scripts/pc-writer/supply-r10-extra-authenticated.mjs';
import{assembleRuntimeProviderEvidence}from'../scripts/pc-writer/functional-provider-runtime.mjs';
import{summarizeFunctionalProviders}from'../lib/diagnostic-layer/functional-provider-counts.mjs';
import scope from'../scripts/pc-writer/provider-task-scope-1980.mjs';
const now=Date.parse('2026-12-21T12:00:00Z'),at=now-3600000,sha=b=>createHash('sha256').update(b).digest('hex');
const observations=Array.from({length:180},(_,i)=>({date:new Date(Date.UTC(2020,0,1+i)).toISOString().slice(0,10),value:String(i+.5)}));
const eiaIds=[['eia-stocks','stocks'],['WCRFPUS2','production'],['WCRRIUS2','refining'],['WCRIMUS2','imports'],['WCREXUS2','exports'],['WRPUPUS2','supplied']];
function fixture(){
 const home=fs.mkdtempSync(path.join(os.tmpdir(),'http-proof-')),dir=path.join(home,'supply-r10');fs.mkdirSync(dir);
 const put=(name,v)=>fs.writeFileSync(path.join(dir,name),typeof v==='string'||Buffer.isBuffer(v)?v:JSON.stringify(v));
 const html=Buffer.from(observations.map(o=>`<tr><td>${o.date.slice(0,4)}-Jan</td><td>${o.date.slice(5).replace('-','/')}</td><td>${o.value}</td></tr>`).join(''));
 const eia=parseEiaSupplyHtml(html),sources={},manifest=[],extra=[];
 for(const[id,key]of eiaIds){sources[key]=eia;put(id+'.html',html);put(id+'.json',eia);manifest.push({id,status:'STORED',filename:id+'.html',sha256:sha(html),collectedAt:new Date(at-1000).toISOString()});}
 for(const id of['PCEC96','DPCERA3M086SBEA']){
  const raw=Buffer.from(JSON.stringify({observations})),p=fredObservationsCsv(JSON.parse(raw),id);put(id+'.api.json',raw);put(id+'.csv',p.bytes);put(id+'.json',p.rows);
  extra.push({id,status:'STORED',source:SUPPLY_FRED_SOURCE,sourceHost:'api.stlouisfed.org',filename:id+'.csv',sha256:sha(p.bytes),rawFilename:id+'.api.json',rawSha256:sha(raw),collectedAt:new Date(at).toISOString()});
  if(id==='DPCERA3M086SBEA')sources.consumption=p.rows;
 }
 const input={sourceVersion:'SUPPLY_SHOCK_R10:'+sha(Buffer.from(JSON.stringify(sources))),sourceStoredAt:at,sources};
 put('inputs.json',input);put('manifest.json',manifest);put('extra-manifest.json',extra);
 return{home,dir,put,input,manifest,extra,done(){fs.rmSync(home,{recursive:true,force:true})}};
}
test('official authenticated API stores validated CSV and origin proof without credential disclosure',async()=>{
 const f=fixture(),key='a'.repeat(32),calls=[];try{
  const result=await collectSupplyExtraAuthenticated(f.dir,{key,now:()=>at,fetcher:async url=>{calls.push(url.hostname);if(url.hostname==='www.newyorkfed.org')return new Response('unavailable',{status:503});assert.equal(url.searchParams.get('api_key'),key);return Response.json({observations});}});
  assert.equal(result.filter(r=>r.status==='STORED').length,2);assert.deepEqual(calls.sort(),['api.stlouisfed.org','api.stlouisfed.org','www.newyorkfed.org']);
  assert.ok(result.filter(r=>r.status==='STORED').every(r=>r.source===SUPPLY_FRED_SOURCE&&r.count===180));assert.ok(!JSON.stringify(result).includes(key));
  const before=fs.readFileSync(path.join(f.dir,'DPCERA3M086SBEA.csv'));
  const failed=await collectSupplyExtraAuthenticated(f.dir,{key,fetcher:async()=>new Response('failure',{status:403})});
  assert.ok(failed.every(r=>r.status==='SOURCE_FAILED'));assert.deepEqual(fs.readFileSync(path.join(f.dir,'DPCERA3M086SBEA.csv')),before);
  assert.equal(failed.find(r=>r.id==='DPCERA3M086SBEA').lastGood.collectedAt,new Date(at).toISOString());
  assert.equal(readSupplyProviderProofs(f.home,now).retirements.length,1);
 }finally{f.done()}
});
test('raw, normalized and consumed supply rows jointly prove sources at their original clocks',()=>{const f=fixture();try{const p=readSupplyProviderProofs(f.home,now);assert.equal(p.roles.find(r=>r.host==='www.eia.gov').at,at-1000);assert.equal(p.roles.find(r=>r.role==='supply-consumption').host,'api.stlouisfed.org');assert.equal(p.retirements[0].retirementReason,'REPLACED');}finally{f.done()}});
test('tampered EIA raw bytes cannot authenticate its stored JSON or affect the independent FRED proof',()=>{const f=fixture();try{f.put('eia-stocks.html','corrupt');const p=readSupplyProviderProofs(f.home,now);assert.ok(!p.roles.some(r=>r.host==='www.eia.gov'));assert.ok(p.roles.some(r=>r.role==='supply-consumption'));}finally{f.done()}});
test('missing, future or misattributed FRED proof cannot retire the HTTP source',()=>{for(const change of[m=>m.sourceHost='fred.stlouisfed.org',m=>m.collectedAt=new Date(now+1).toISOString(),m=>m.rawSha256='0'.repeat(64)]){const f=fixture();try{change(f.extra[1]);f.put('extra-manifest.json',f.extra);const p=readSupplyProviderProofs(f.home,now);assert.equal(p.retirements.length,0);assert.ok(!p.roles.some(r=>r.role==='supply-consumption'));assert.ok(p.roles.some(r=>r.host==='www.eia.gov'));}finally{f.done()}}});
test('a different consumed supply vintage and expired input are never made healthy by fresh source files',()=>{const f=fixture();try{f.input.sources.consumption=f.input.sources.consumption.map((r,i)=>i? r:{...r,value:99});f.input.sourceVersion='SUPPLY_SHOCK_R10:'+sha(Buffer.from(JSON.stringify(f.input.sources)));f.put('inputs.json',f.input);assert.equal(readSupplyProviderProofs(f.home,now).retirements.length,0);f.input.sourceStoredAt=now-8*86400000;f.put('inputs.json',f.input);assert.equal(readSupplyProviderProofs(f.home,now).roles.length,0);}finally{f.done()}});
test('FRED route migration retains its required consumption role on the API method',()=>{const f=fixture();try{const p=readSupplyProviderProofs(f.home,now),input=assembleRuntimeProviderEvidence({tasks:scope.tasks,storedRoles:p.roles,retirements:p.retirements,now}),s=summarizeFunctionalProviders({...input,now});assert.equal(s.http.total,22);assert.equal(s.api.total,15);assert.ok(s.rows.find(r=>r.host==='api.stlouisfed.org').requiredRoles.includes('supply-consumption'));assert.equal(s.rows.find(r=>r.host==='fred.stlouisfed.org').state,'RETIRED');assert.notEqual(s.rows.find(r=>r.host==='api.stlouisfed.org').state,'NORMAL');}finally{f.done()}});
test('malformed or nonfinite official observations cannot enter the CSV contract',()=>{assert.throws(()=>fredObservationsCsv({observations:[{date:'2020-01-01',value:'NaN'}]},'PCEC96'));assert.throws(()=>fredObservationsCsv({observations},'UNKNOWN'));});
test('EIA cells accept numeric text inside a wrapper and reject mixed markup text',()=>{
 const html=observations.map(o=>`<tr><td><span>${o.date.slice(0,4)}-Jan</span></td><td>${o.date.slice(5).replace('-','/')}</td><td><b>${o.value}</b></td></tr>`).join('');
 assert.equal(parseEiaSupplyHtml(Buffer.from(html)).length,180);
 assert.throws(()=>parseEiaSupplyHtml(Buffer.from(html.replaceAll('<b>','prefix<b>'))));
});
