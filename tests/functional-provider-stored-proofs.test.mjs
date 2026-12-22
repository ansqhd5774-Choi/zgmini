import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {createHash} from 'node:crypto';
import {CONSUMPTION_TRANSIENT_HTTP_FAILURE_THRESHOLD,readStoredProviderProofs} from '../scripts/pc-writer/functional-provider-stored-proofs.mjs';
import {BLS8_IDS} from '../scripts/pc-writer/inflation-causal-bls8.mjs';
import {calculateConsumptionR5} from '../lib/market-score/consumption-r5.mjs';
import {assembleRuntimeProviderEvidence} from '../scripts/pc-writer/functional-provider-runtime.mjs';
import {summarizeFunctionalProviders} from '../lib/diagnostic-layer/functional-provider-counts.mjs';
import scope from '../scripts/pc-writer/provider-task-scope-1980.mjs';
const now=Date.parse('2026-12-07T03:00:00Z'),at=now-3600000;
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
function fixture(resolve=()=>null){
 const home=fs.mkdtempSync(path.join(os.tmpdir(),'provider-proof-'));
 const core={prepare(sql){assert.match(sql.trim(),/^SELECT /);return {bind(...args){return {async first(){return resolve(sql,args)??null},async all(){return {results:resolve(sql,args)??[]}}}}}}};
 const put=(name,b)=>{const f=path.join(home,name);fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,JSON.stringify(b));};
 return {core,home,put,done(){assert.ok(home.startsWith(os.tmpdir()));fs.rmSync(home,{recursive:true,force:true});}};
}
test('source-specific durable success survives an unrelated collector failure without any network or writes',async()=>{
 const f=fixture(sql=>sql.includes('b1_r3_universe')?{trade_date:'2026-12-04',retrieved_at:new Date(at).toISOString(),members_json:JSON.stringify(['A','B']),member_count:2,provenance_json:JSON.stringify({sourceUrl:'https://raw.githubusercontent.com/example/list.csv'})}:
  sql.includes('b1_r3_runs')?{status:'SUCCESS',coverage:1,completed_at:new Date(at).toISOString()}:
  sql.includes("provider='EMPLOYMENT_R6_DOL")?{status:'PARTIAL',completed_at:new Date(at).toISOString(),failure_code:'DOL_ETA538_PDF_INVALID',detail_json:'{}'}:null);
 try{const r=await readStoredProviderProofs(f.core,f.home,now);assert.equal(r.roles.find(x=>x.host==='raw.githubusercontent.com').verdict,'NORMAL');assert.equal(r.roles.find(x=>x.host==='oui.doleta.gov').verdict,'PARTIAL');assert.equal(fs.existsSync(path.join(f.home,'storage')),false);}finally{f.done();}
});
test('a matching count with duplicate members cannot authenticate a universe',async()=>{
 const f=fixture(sql=>sql.includes('b1_r3_universe')?{trade_date:'2026-12-04',retrieved_at:new Date(at).toISOString(),members_json:'["A","A"]',member_count:2,provenance_json:'{"sourceUrl":"https://raw.githubusercontent.com/example/list.csv"}'}:sql.includes('b1_r3_runs')?{coverage:1,completed_at:new Date(at).toISOString()}:null);
 try{assert.equal((await readStoredProviderProofs(f.core,f.home,now)).roles.some(x=>x.host==='raw.githubusercontent.com'),false);}finally{f.done();}
});
test('completed IEX catalogue evidence survives later scheduler skips but rejects inconsistent lineage',async()=>{
 let mode='IEX_HIST_FALLBACK',updated=new Date(at-10000).toISOString();
 const f=fixture(sql=>sql.includes('b1_r3_universe')?{trade_date:'2026-12-04',retrieved_at:new Date(at).toISOString(),members_json:'["A","B"]',member_count:2,provenance_json:JSON.stringify({sourceUrl:'https://raw.githubusercontent.com/example/list.csv',methodology:'B1-R3-IEX-HIST-R1',catalogueUpdated:updated})}:sql.includes('b1_r3_runs')?{status:'SUCCESS',coverage:1,started_at:new Date(at-1000).toISOString(),completed_at:new Date(at+1000).toISOString(),detail_json:JSON.stringify({sourceMode:mode,catalogueUpdated:new Date(at-10000).toISOString()})}:null);
 try{
  assert.ok((await readStoredProviderProofs(f.core,f.home,now)).roles.some(r=>r.host==='bars.sophostechne.com'));
  mode='MARKETPARQUET_PRIMARY';assert.ok(!(await readStoredProviderProofs(f.core,f.home,now)).roles.some(r=>r.host==='bars.sophostechne.com'));
  mode='IEX_HIST_FALLBACK';updated=new Date(now+1).toISOString();assert.ok(!(await readStoredProviderProofs(f.core,f.home,now)).roles.some(r=>r.host==='bars.sophostechne.com'));
 }finally{f.done()}
});
test('a skipped refresh preserves a valid stored financial quarter within existing display retention',async()=>{
 const members=Array.from({length:500},(_,i)=>({cik:String(i+1).padStart(10,'0'),ticker:'T'+i}));
 const facts=members.flatMap(m=>['epsGrowth','revenueGrowth','operatingMargin'].map(metric=>({cik:m.cik,metric,value:.1})));
 let completedAt=new Date(now-7*3600000).toISOString();
 const f=fixture(sql=>sql.includes('earnings_e1_r3_universe')?{body_json:JSON.stringify({members}),security_count:503,wikipedia_revision_id:'12345'}:
  sql.includes('earnings_e1_r3_current')?facts:sql.includes('earnings_e1_r3_runs')?{status:'SUCCESS',completed_at:completedAt}:null);
 try{let r=await readStoredProviderProofs(f.core,f.home,now);assert.equal(r.roles.find(x=>x.host==='data.sec.gov').verdict,'NORMAL');assert.equal(r.roles.find(x=>x.host==='en.wikipedia.org').verdict,'NORMAL');
  completedAt=new Date(now-9*86400000).toISOString();r=await readStoredProviderProofs(f.core,f.home,now);assert.equal(r.roles.some(x=>x.host==='data.sec.gov'),false);
 }finally{f.done();}
});
test('PPI requires the exact completed release and raw-to-stored values, not merely an old input file',async()=>{
 const calendar={events:[{source:'bls',id:'ppi',date:'2026-11-13'}]},f=fixture(sql=>sql.includes("feed_key='release-calendar'")?{body:JSON.stringify(calendar)}:null);
 const raw=BLS8_IDS.map(seriesID=>({seriesID,data:[{year:'2026',period:'M10',value:'100'}]}));
 const doc={schemaVersion:1,provider:'BLS',ids:[...BLS8_IDS],sourceStoredAt:new Date(at).toISOString(),providerRawSeries:raw,series:Object.fromEntries(BLS8_IDS.map(id=>[id,[{date:'2026-10-01',value:100}]]))};
 f.put('inflation-causal-r1/bls-ppi8.json',doc);
 try{assert.equal((await readStoredProviderProofs(f.core,f.home,now)).roles.find(x=>x.role==='inflation').verdict,'PARTIAL');
  f.put('inflation-causal-r1/recurring-checkpoint-r1.json',{processed:{bls8:'2026-11-13'}});
  assert.equal((await readStoredProviderProofs(f.core,f.home,now)).roles.find(x=>x.role==='inflation').verdict,'NORMAL');
  doc.series[BLS8_IDS[0]][0].value=999;f.put('inflation-causal-r1/bls-ppi8.json',doc);
  assert.equal((await readStoredProviderProofs(f.core,f.home,now)).roles.some(x=>x.role==='inflation'),false);
 }finally{f.done();}
});
test('official shutdown absence is a normal source; calculation remains PARTIAL without a new warning',async()=>{
 const series={},ids=['realPce','realPcePerCapita','realIncome','employmentRatio','realPayroll','savingRate','consumerDebtService','consumerDelinquency','realGoods','realServices','population','cpi',...Array.from({length:16},(_,i)=>'category'+i)];
 for(const id of ids)series[id]=Array.from({length:166},(_,i)=>{const date=new Date(Date.UTC(2013,i,1)).toISOString().slice(0,10);return {observationDate:date,availableDate:date,value:100*Math.exp(i*.002)};});
 for(const id of ['employmentRatio','realPayroll','cpi'])series[id].find(x=>x.observationDate==='2025-10-01').value=null;
 const groups=['release','pce','income','employmentRatio','privateEmployment','weeklyEarnings','cpi','consumerDebtService','consumerDelinquency'];
 const body={series,categoryIds:Array.from({length:16},(_,i)=>'category'+i),collectionEvidence:{version:'CONSUMPTION_R5_STAGE_V1',acquiredAt:Object.fromEntries(groups.map(k=>[k,at]))}};
 body.sourceVersion='CONSUMPTION_R5:'+hash(body);
 let job=null,storedAt=at;
 const f=fixture(sql=>sql.includes("batch_key LIKE 'consumption-r5-pending")?{body:JSON.stringify(body),stored_at:storedAt}:sql.includes("WHERE job='consumption'")?job:null);
 try{const r=await readStoredProviderProofs(f.core,f.home,now);assert.equal(r.roles.find(x=>x.host==='apps.bea.gov').verdict,'NORMAL');assert.equal(r.roles.find(x=>x.host==='api.stlouisfed.org').verdict,'NORMAL');
  assert.equal(calculateConsumptionR5(body,{asOfDate:'2026-12-07',allowOfficialPriorGapRenorm:false}).status,'PARTIAL');
  assert.equal(calculateConsumptionR5(body,{asOfDate:'2026-12-07'}).status,'READY');
  for(const hours of [23,24.54,38]){
   const later=at+hours*3600000;
   job={status:'COMPLETE',finished_at:later-1000};
   const roles=(await readStoredProviderProofs(f.core,f.home,later)).roles.filter(x=>x.role==='consumption');
   assert.equal(roles.length,2,'valid stored proof at '+hours+'h');
   assert(roles.every(x=>x.verdict==='NORMAL'&&x.at===at&&x.validFor===7*86400000));
  }
  for(const status of ['SOURCE_FAILED','COLLECT_FAILED','ERROR']){
   job={status,finished_at:at+25*3600000};
   assert.equal((await readStoredProviderProofs(f.core,f.home,at+38*3600000)).roles.some(x=>x.role==='consumption'),false);
  }
  assert.equal(CONSUMPTION_TRANSIENT_HTTP_FAILURE_THRESHOLD,4);
  for(const [group,host,other] of [['PCE','apps.bea.gov','api.stlouisfed.org'],['CPI','api.stlouisfed.org','apps.bea.gov']]){
   const baseFailAt=at+25*3600000;
   const makeEvent=(idx,{statuses={[host]:{requests:1,statuses:{503:1}}},reason='R5_GROUP_'+group+'_PROVIDER_HTTP'}={})=>({
    job:'consumption',status:'SOURCE_FAILED',at:new Date(baseFailAt+idx*60000).toISOString(),reason,providers:statuses
   });
   // 1..3 consecutive transient HTTP failures (even when other host had 200 OK) keep both NORMAL with grace conclusion
   for(const count of [1,2,3]){
    const batch=Array.from({length:count},(_,i)=>makeEvent(i,{statuses:{[host]:{requests:2,statuses:{200:1,503:1}},[other]:{requests:13,statuses:{200:13}}}}));
    job={status:'SOURCE_FAILED',finished_at:Date.parse(batch.at(-1).at)-100};
    const proof=await readStoredProviderProofs(f.core,f.home,at+38*3600000,{events:batch});
    const roles=proof.roles.filter(x=>x.role==='consumption');
    assert.deepEqual(roles.map(x=>x.host).sort(),['api.stlouisfed.org','apps.bea.gov'],'grace preserves both hosts at count '+count);
    assert.equal(proof.conclusions.find(c=>c.host===host).code,`TRANSIENT_HTTP_GRACE_${count}_OF_4`);
    assert.equal(proof.conclusions.find(c=>c.host===other).code,other==='api.stlouisfed.org'?'OFFICIAL_OCT2025_CPS_CPI_NOT_PUBLISHED':'STORED_LINEAGE_VERIFIED');
   }
   // 4th consecutive transient HTTP failure escalates and suppresses only the failing host while preserving 200 OK other host
   const four=Array.from({length:4},(_,i)=>makeEvent(i,{statuses:{[host]:{requests:2,statuses:{200:1,503:1}},[other]:{requests:13,statuses:{200:13}}}}));
   job={status:'COMPLETE',finished_at:at+37*3600000};
   let roles=(await readStoredProviderProofs(f.core,f.home,at+38*3600000,{events:four})).roles.filter(x=>x.role==='consumption');
   assert.deepEqual(roles.map(x=>x.host),[other],'4th transient failure isolates failing host only');
   // Unattempted other host also escalates at 4th and keeps other NORMAL
   const fourUnattempted=Array.from({length:4},(_,i)=>makeEvent(i));
   roles=(await readStoredProviderProofs(f.core,f.home,at+38*3600000,{events:fourUnattempted})).roles.filter(x=>x.role==='consumption');
   assert.deepEqual(roles.map(x=>x.host),[other]);
   // Non-transient 404 or schema error fails on 1st occurrence (withholds failing host immediately when other unattempted, or both if other ran)
   const nonTransientSingle=makeEvent(0,{statuses:{[host]:{requests:1,statuses:{404:1}}},reason:'R5_GROUP_'+group+'_PROVIDER_HTTP'});
   roles=(await readStoredProviderProofs(f.core,f.home,at+38*3600000,{events:[nonTransientSingle]})).roles.filter(x=>x.role==='consumption');
   assert.deepEqual(roles.map(x=>x.host),[other],'non-transient 404 does not receive grace');
   // Invalid scoped jobProviders still drops both immediately even on 1 event
   const e=makeEvent(0);
   const scoped={...e,jobStartedAt:job.finished_at-13*3600000,jobProviders:null};
   assert.equal((await readStoredProviderProofs(f.core,f.home,at+38*3600000,{events:[scoped]})).roles.some(x=>x.role==='consumption'),false,'invalid scoped evidence must not prove the other provider was unattempted');
   // Schema failure when both hosts sent requests still withholds both immediately
   const schemaBoth=makeEvent(0,{statuses:{[host]:{requests:1,statuses:{200:1}},[other]:{requests:1,statuses:{200:1}}},reason:'R5_GROUP_'+group+'_BEA_SCHEMA'});
   assert.equal((await readStoredProviderProofs(f.core,f.home,at+38*3600000,{events:[schemaBoth]})).roles.some(x=>x.role==='consumption'),false);
  }
  // Grace never masks expired 7-day TTL
  const one503=[{job:'consumption',status:'SOURCE_FAILED',at:new Date(at+25*3600000).toISOString(),reason:'R5_GROUP_PCE_PROVIDER_HTTP',providers:{'apps.bea.gov':{requests:1,statuses:{503:1}}}}];
  assert.equal((await readStoredProviderProofs(f.core,f.home,at+7*86400000+1,{events:one503})).roles.some(x=>x.role==='consumption'),false);
  job=null;
  assert.equal((await readStoredProviderProofs(f.core,f.home,at+7*86400000+1)).roles.some(x=>x.role==='consumption'),false);
  storedAt=at+86400000;
  assert.equal((await readStoredProviderProofs(f.core,f.home,storedAt+1)).roles.some(x=>x.role==='consumption'),false);
  storedAt=at;

  const last=body.series.employmentRatio.at(-1),value=last.value;last.value=null;
  const {sourceVersion,...payload}=body;body.sourceVersion='CONSUMPTION_R5:'+hash(payload);
  assert.equal((await readStoredProviderProofs(f.core,f.home,now)).roles.some(x=>x.host==='api.stlouisfed.org'),false);
  last.value=value;const {sourceVersion:ignored,...restored}=body;body.sourceVersion='CONSUMPTION_R5:'+hash(restored);
  body.series.realPce[0].value=999;assert.equal((await readStoredProviderProofs(f.core,f.home,now)).roles.some(x=>x.role==='consumption'),false);
 }finally{f.done();}
});


test('membership and PIT receipts follow the consumed anchor, not the latest price session',async()=>{
 const time=Date.parse('2026-12-08T05:00:00Z');let retrieved=time-3600000;
 const f=fixture(sql=>sql.includes('b1_r3_universe')?{trade_date:'2026-12-04',retrieved_at:new Date(retrieved).toISOString(),members_json:'["A","B"]',member_count:2,provenance_json:'{"sourceUrl":"https://raw.githubusercontent.com/datasets/list.csv"}'}:sql.includes('b1_r3_runs')?{status:'SUCCESS',coverage:1,completed_at:new Date(time-1000).toISOString()}:null);
 const universes=['2026-12-03','2026-12-04'].map(tradeDate=>({tradeDate,memberCount:2,members:['A','B']}));
 const pit={status:'READY',currentDate:'2026-12-04',last:'2026-12-04',membershipLookAheadSafe:true,currentUniverseSurvivorshipBiasRemoved:true,releaseAudit:[{url:'https://press.spglobal.com/release'}],events:[],eventDigest:hash([]),currentMemberHash:hash(['A','B']),universes};
 const put=()=>f.put('local-breadth-r7-pit-universe.json',pit);
 f.put('local-breadth-r7-pit-universe-last-run.json',{status:'READY',currentDate:'2026-12-04',completedAt:new Date(time-2*86400000).toISOString()});put();
 try{
  let r=await readStoredProviderProofs(f.core,f.home,time);for(const host of ['raw.githubusercontent.com','press.spglobal.com'])assert.equal(r.roles.find(x=>x.host===host)?.verdict,'NORMAL');
  pit.currentDate='2026-12-03';put();assert.equal((await readStoredProviderProofs(f.core,f.home,time)).roles.some(x=>x.host==='press.spglobal.com'),false);
  pit.currentDate='2026-12-04';pit.eventDigest='bad';put();assert.equal((await readStoredProviderProofs(f.core,f.home,time)).roles.some(x=>x.host==='press.spglobal.com'),false);
  pit.eventDigest=hash([]);pit.currentMemberHash=hash(['A','C']);put();assert.equal((await readStoredProviderProofs(f.core,f.home,time)).roles.some(x=>x.host==='press.spglobal.com'),false);
  pit.currentMemberHash=hash(['A','B']);put();retrieved=time-5*86400000;r=await readStoredProviderProofs(f.core,f.home,time);assert.equal(r.roles.some(x=>['raw.githubusercontent.com','press.spglobal.com'].includes(x.host)),false);
 }finally{f.done();}
});

test('MARKETPARQUET_PRIMARY success retires fallback-only bars.sophostechne.com from active HTTP denominator',async()=>{
 const f=fixture(sql=>sql.includes('b1_r3_universe')?{trade_date:'2026-12-04',retrieved_at:new Date(at).toISOString(),members_json:'["A","B"]',member_count:2,provenance_json:JSON.stringify({sourceUrl:'https://raw.githubusercontent.com/example/list.csv',methodology:'B1-R7-MARKETPARQUET-PRIMARY-R1'})}:sql.includes('b1_r3_runs')?{status:'SUCCESS',coverage:1,started_at:new Date(at-1000).toISOString(),completed_at:new Date(at+1000).toISOString(),detail_json:JSON.stringify({sourceMode:'MARKETPARQUET_PRIMARY'})}:null);
 try{
  const proof=await readStoredProviderProofs(f.core,f.home,now);
  assert.equal(proof.roles.some(r=>r.host==='bars.sophostechne.com'),false);
  const ret=proof.retirements.find(r=>r.host==='bars.sophostechne.com');
  assert.deepEqual(ret,{host:'bars.sophostechne.com',method:'HTTP',retirementReason:'REPLACED',retiredAt:at+1000,retirementVerified:true});
  const base=summarizeFunctionalProviders({...assembleRuntimeProviderEvidence({tasks:scope.tasks,now}),now});
  const withRet=summarizeFunctionalProviders({...assembleRuntimeProviderEvidence({tasks:scope.tasks,retirements:proof.retirements,now}),now});
  assert.equal(withRet.http.total,base.http.total-1);
  assert.equal(withRet.http.unknown,base.http.unknown-1);
 }finally{f.done();}
});

test('reconciled PIT universe verifies sourceCurrentMemberHash against raw anchor and rejects mismatch',async()=>{
 const time=Date.parse('2026-12-08T05:00:00Z'),retrieved=time-3600000;
 const f=fixture(sql=>sql.includes('b1_r3_universe')?{trade_date:'2026-12-04',retrieved_at:new Date(retrieved).toISOString(),members_json:'["A","B"]',member_count:2,provenance_json:'{"sourceUrl":"https://raw.githubusercontent.com/datasets/list.csv"}'}:sql.includes('b1_r3_runs')?{status:'SUCCESS',coverage:1,completed_at:new Date(time-1000).toISOString()}:null);
 const universes=['2026-12-03','2026-12-04'].map(tradeDate=>({tradeDate,memberCount:2,members:['A','C']}));
 const pit={status:'READY',currentDate:'2026-12-04',last:'2026-12-04',membershipLookAheadSafe:true,currentUniverseSurvivorshipBiasRemoved:true,currentAnchorReconciled:true,currentAnchorRepairCount:1,sourceCurrentMemberHash:hash(['A','B']),releaseAudit:[{url:'https://press.spglobal.com/release'}],events:[],eventDigest:hash([]),currentMemberHash:hash(['A','C']),universes};
 const put=()=>f.put('local-breadth-r7-pit-universe.json',pit);
 f.put('local-breadth-r7-pit-universe-last-run.json',{status:'READY',currentDate:'2026-12-04',completedAt:new Date(time-2*86400000).toISOString()});put();
 try{
  const ok=await readStoredProviderProofs(f.core,f.home,time);
  assert.equal(ok.roles.find(x=>x.host==='press.spglobal.com')?.verdict,'NORMAL');
  pit.sourceCurrentMemberHash=hash(['X','Y']);put();
  const badHash=await readStoredProviderProofs(f.core,f.home,time);
  assert.equal(badHash.roles.some(x=>x.host==='press.spglobal.com'),false);
  pit.sourceCurrentMemberHash=hash(['A','B']);pit.currentAnchorRepairCount=0;put();
  const badCount=await readStoredProviderProofs(f.core,f.home,time);
  assert.equal(badCount.roles.some(x=>x.host==='press.spglobal.com'),false);
 }finally{f.done();}
});
