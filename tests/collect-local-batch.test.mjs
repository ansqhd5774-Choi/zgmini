import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {CORE_MARKET_JOBS_PER_CYCLE,runCoreMarketJobBatch} from '../scripts/pc-writer/collect-local.mjs';

test('CORE_MARKET_JOBS_PER_CYCLE defaults to 6',()=>{
 assert.equal(CORE_MARKET_JOBS_PER_CYCLE,6);
});

test('runCoreMarketJobBatch runs up to 6 distinct round-robin jobs and stops at limit',async()=>{
 const rotation=['credit','earnings','supply','macroCredit','macro','bisDsr','bisTc','fundFlows'];
 let cursor=0;
 const {runs,primary}=await runCoreMarketJobBatch({
  maxJobs:CORE_MARKET_JOBS_PER_CYCLE,
  resolvePriorityJob:async()=>({job:null,storedPromotionOnly:false}),
  runJob:async priority=>{
   assert.equal(priority.job,null);
   const job=rotation[cursor++];
   return {job,status:'COMPLETE'};
  },
 });
 assert.deepEqual(runs.map(r=>r.job),rotation.slice(0,6));
 assert.equal(primary.job,'bisDsr');
 assert.equal(primary.status,'COMPLETE');
});

test('runCoreMarketJobBatch does not spin twice on the same overdue priority job',async()=>{
 const received=[];
 const rotation=['supply','earnings'];
 let cursor=0;
 const {runs}=await runCoreMarketJobBatch({
  maxJobs:3,
  resolvePriorityJob:async()=>({job:'credit',storedPromotionOnly:false}),
  runJob:async priority=>{
   received.push(priority.job);
   const job=priority.job??rotation[cursor++];
   return {job,status:'COMPLETE'};
  },
 });
 assert.deepEqual(received,['credit',null,null]);
 assert.deepEqual(runs.map(r=>r.job),['credit','supply','earnings']);
});

test('runCoreMarketJobBatch stops early on ALREADY_RUNNING or repeated job',async()=>{
 const statuses=['COMPLETE','ALREADY_RUNNING','COMPLETE'];
 const names=['credit','supply','earnings'];
 let i=0;
 const early=await runCoreMarketJobBatch({
  maxJobs:6,
  resolvePriorityJob:async()=>({job:null,storedPromotionOnly:false}),
  runJob:async()=>{const idx=i++;return {job:names[idx],status:statuses[idx]};},
 });
 assert.deepEqual(early.runs.map(r=>r.job),['credit','supply']);

 const repeatSeq=['credit','supply','credit'];
 let j=0;
 const repeated=await runCoreMarketJobBatch({
  maxJobs:6,
  resolvePriorityJob:async()=>({job:null,storedPromotionOnly:false}),
  runJob:async()=>({job:repeatSeq[j++],status:'COMPLETE'}),
 });
 assert.deepEqual(repeated.runs.map(r=>r.job),['credit','supply']);
});

test('runCoreMarketJobBatch surfaces a failed job as primary while keeping all runs',async()=>{
 const seq=[
  {job:'credit',status:'COMPLETE'},
  {job:'supply',status:'SOURCE_FAILED'},
  {job:'earnings',status:'COMPLETE'},
 ];
 let i=0;
 const {runs,primary}=await runCoreMarketJobBatch({
  maxJobs:3,
  resolvePriorityJob:async()=>({job:null,storedPromotionOnly:false}),
  runJob:async()=>seq[i++],
 });
 assert.deepEqual(runs.map(r=>r.job),['credit','supply','earnings']);
 assert.deepEqual(primary,{job:'supply',status:'SOURCE_FAILED'});
});

test('collect-local declares marketBatchRuns in outer collectLocal scope',()=>{
 const src=fs.readFileSync(new URL('../scripts/pc-writer/collect-local.mjs',import.meta.url),'utf8');
 const declIdx=src.indexOf('let marketBatchRuns=[];');
 const koreaIdx=src.indexOf("if(lane==='korea')");
 const macroIdx=src.indexOf('const ranMacroComplete=');
 assert.ok(declIdx>=0,'marketBatchRuns declaration must exist');
 assert.ok(koreaIdx>declIdx,'marketBatchRuns must be declared before lane branch');
 assert.ok(macroIdx>declIdx,'marketBatchRuns must be declared before ranMacroComplete');
 assert.equal(src.indexOf('let marketBatchRuns=[];',declIdx+1),-1,'marketBatchRuns must not be redeclared');
});
