import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {DOMAIN_WEIGHTS} from '../lib/market-score/composite-model-r1.mjs';
import {groupedInputValid,hasObservations} from '../worker/collection-input-safety.mjs';
import {assertFeedInput,assertFeedOutput} from '../worker/public-feed-input-safety.mjs';
import {assertCompleteMarket} from '../scripts/pc-writer/market-publication-safety.mjs';
import {marketPlan,publishMarket} from '../scripts/pc-writer/publish.mjs';
import {updateDataAlert,alertCollectionReport} from '../scripts/pc-writer/local-data-alert.mjs';
const point={observationDate:'2026-10-23',value:0};
test('supply and fund flow require every input, retaining a genuine zero',()=>{
 for(const [job,keys] of Object.entries({supply:['gscpiRows','copperRows'],fundFlows:['registeredFundFlowRows']})){
  const body={external:Object.fromEntries(keys.map(k=>[k,[point]]))};
  assert.equal(groupedInputValid(job,body),true);
  for(const key of keys)for(const bad of [[],null,[{...point,value:null}],[{...point,value:'0'}]])
   assert.equal(groupedInputValid(job,{external:{...body.external,[key]:bad}}),false);
 }
 assert.equal(hasObservations([{observationDate:'2026-02-30',value:1}]),false);
});
test('incomplete publisher is rejected before remote access and before pending ledger overwrite',async()=>{
 const good={status:'SUCCESS',overall:{status:'READY',score:0,trend:[{label:'2026-10-23',value:0}]},domains:DOMAIN_WEIGHTS.map(d=>({id:d.id,status:'READY',score:0}))};
 assert.doesNotThrow(()=>assertCompleteMarket(good));assert.ok(marketPlan(good,100,'lease',99).length>0);
 for(const mutate of [b=>b.overall.trend=[],b=>b.overall.score=null,b=>b.domains[0].score=null,b=>b.domains[0].status='PARTIAL',b=>b.domains[0].id='unknown']){
  const body=structuredClone(good);mutate(body);
  assert.throws(()=>marketPlan(body,100,'lease',99));
  await assert.rejects(publishMarket({request:()=>assert.fail('remote write'),query:()=>assert.fail('remote read')},'db',body,100,'lease',99,'must-not-exist'),/MARKET_REQUIRED/);
 }
});
test('empty public feed input and partial output are blocked; diagnostics remain independent',()=>{
 for(const key of ['fear-greed','market-data','core-pce']){
  assert.throws(()=>assertFeedInput(key,{},Date.now()));
  assert.throws(()=>assertFeedOutput(key,{}));
 }
 assert.doesNotThrow(()=>assertFeedInput('core-pce-diagnostics',{providers:[]},Date.now()));
 assert.doesNotThrow(()=>assertFeedOutput('fear-greed',{score:0,history:[{score:0}]}));
});
test('warning deduplicates failures, persists Korean status and only clears the recovered item',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'zgmini-alert-'));let windows=0;
 const notify=()=>{windows++;return {status:'TEST_NOTIFICATION'};};
 try{
  updateDataAlert(dir,{key:'credit',failed:true,now:100},notify);
  updateDataAlert(dir,{key:'credit',failed:true,now:200,sourceDiagnostic:{provider:'BLS',httpStatus:503,attempts:2}},notify);assert.equal(windows,1);
  assert.match(fs.readFileSync(path.join(dir,'data-alert-status.txt'),'utf8'),/BLS 응답 503 · 2회 시도/);
  alertCollectionReport(dir,{job:'rates',status:'COMPLETE'},notify);
  assert.equal(JSON.parse(fs.readFileSync(path.join(dir,'data-alert-state.json'))).active.credit.since,100);
  assert.match(fs.readFileSync(path.join(dir,'data-alert-status.txt'),'utf8'),/채권·신용/);
  alertCollectionReport(dir,{job:'credit',status:'COMPLETE'},notify);
  assert.equal(Object.keys(JSON.parse(fs.readFileSync(path.join(dir,'data-alert-state.json'))).active).length,0);
  updateDataAlert(dir,{key:'credit',failed:true,now:300},notify);assert.equal(windows,2);
  alertCollectionReport(dir,{feeds:[{key:'fear-greed',status:'FAILED'}]},notify);assert.equal(windows,3);
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});

test('feed validators preserve fixed target IDs without raw inputs',()=>{
 const now=Date.now();
 assert.throws(()=>assertFeedInput('market-data',{blsStatus:'FAILED',blsRows:[['CUUR0000SA0',[{date:'2026-10-01',value:0}]]],fredResults:[]},now),e=>{
  assert.equal(e.message,'FEED_REQUIRED_INPUT_MISSING');
  assert(e.feedFailureTargets.includes('BLS_STATUS'));assert(!e.feedFailureTargets.includes('CUUR0000SA0'));assert(e.feedFailureTargets.includes('corePce'));return true;
 });
 assert.throws(()=>assertFeedOutput('market-data',{indicators:{cpi:{currentValue:0,chart:[{}]}},summary:[]}),e=>{
  assert.equal(e.message,'FEED_REQUIRED_OUTPUT_MISSING');assert(!e.feedFailureTargets.includes('cpi'));assert(e.feedFailureTargets.includes('SUMMARY'));return true;
 });
 assert.throws(()=>assertFeedInput('core-pce',{f:{rows:[{date:'2026-10-01',value:0}]}},now),e=>e.message==='FEED_REQUIRED_INPUT_MISSING'&&JSON.stringify(e.feedFailureTargets)==='["BEA_CORE_PCE"]');
});
test('market validation diagnostics retain domain IDs and branch, never raw scores',()=>{
 const body={status:'SUCCESS',overall:{status:'READY',score:0,trend:[{value:0}]},domains:DOMAIN_WEIGHTS.map(d=>({id:d.id,status:'READY',score:0}))};
 assert.doesNotThrow(()=>assertCompleteMarket(body));
 body.domains.find(d=>d.id==='inflation').score=null;
 body.domains.find(d=>d.id==='consumption').status='private-token-example';
 assert.throws(()=>assertCompleteMarket(body),e=>{
  assert.equal(e.message,'MARKET_REQUIRED_SCORE_MISSING');
  assert.equal(e.marketValidation.branch,'FULL_AND_RETIRED_PARTIAL_REJECTED');
  assert.deepEqual(e.marketValidation.issues,[{id:'inflation',reason:'INVALID_SCORE'},{id:'consumption',reason:'NOT_READY'}].sort((a,b)=>DOMAIN_WEIGHTS.findIndex(d=>d.id===a.id)-DOMAIN_WEIGHTS.findIndex(d=>d.id===b.id)));
  assert(!JSON.stringify(e.marketValidation).includes('private-token-example'));return true;
 });
});

test('Writer records legacy assertion diagnostics without replacing operating validator',()=>{
 const source=fs.readFileSync(new URL('../scripts/pc-writer/run-local.mjs',import.meta.url),'utf8');
 const start=source.indexOf(' try{assertCompleteMarket(body);}catch(error){');
 const end=source.indexOf('\n await marketOperationalStore(core).writeScore(body,now);',start);
 assert(start>=0&&end>start);
 // Execute the actual isolated local validation boundary with an older validator.
 const run=new Function('assertCompleteMarket','body','report',source.slice(start,end));
 const body={overall:{status:'PARTIAL',score:null},domains:DOMAIN_WEIGHTS.map(d=>({id:d.id,status:d.id==='inflation'?'PARTIAL':'READY',score:d.id==='inflation'?null:0}))};
 const report={};
 const failure=Error('MARKET_REQUIRED_SCORE_MISSING');
 assert.throws(()=>run(()=>{throw failure},body,report),e=>e===failure);
 assert.equal(report.marketValidation.branch,'LEGACY_ASSERTION_REJECTED');
 assert.deepEqual(report.marketValidation.issues,[{id:'inflation',reason:'NOT_READY'}]);
 assert.equal(report.marketValidation.overallReady,false);
 const good={};run(()=>{},body,good);assert.deepEqual(good,{});
 const unrelated={};const other=Error('private-token-example');assert.throws(()=>run(()=>{throw other},body,unrelated),e=>e===other);assert.deepEqual(unrelated,{});
});
