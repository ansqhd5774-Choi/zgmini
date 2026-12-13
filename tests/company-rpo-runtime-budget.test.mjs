import test from 'node:test';
import assert from 'node:assert/strict';
import {createCompanyRpoRuntimeBudget} from '../scripts/pc-writer/company-rpo-runtime-budget.mjs';

test('RPO budget rejects work when dedicated writer uptime exceeds the limit',()=>{
 let now=10_000_000;
 const budget=createCompanyRpoRuntimeBudget({clock:()=>now});
 assert.equal(budget.admit(),'WRITER_TIME_RESERVE');
 assert.equal(budget.snapshot().admitted,0);
});

test('RPO writer reserve includes time before lane start',()=>{
 let now=5_100_000;
 const budget=createCompanyRpoRuntimeBudget({
  clock:()=>now,writerStartedMs:5_000_000,
  maxElapsedMs:2_000_000,
  maxWriterAgeMs:1_000_000,
  reservePerItemMs:300_000
 });
 now+=600_000;
 assert.equal(budget.admit(),null);
 now+=1;
 assert.equal(budget.admit(),'WRITER_TIME_RESERVE');
 assert.equal(budget.snapshot().admitted,1);
});

test('RPO lane elapsed-time limit remains enforced',()=>{
 let now=1_000;
 const budget=createCompanyRpoRuntimeBudget({
  clock:()=>now,maxElapsedMs:120_000,
  maxWriterAgeMs:1_200_000,reservePerItemMs:300_000
 });
 now+=120_000;
 assert.equal(budget.admit(),'LANE_TIME_LIMIT');
});

test('RPO item limit remains enforced',()=>{
 let now=100;
 const budget=createCompanyRpoRuntimeBudget({
  clock:()=>now,maxItems:1
 });
 assert.equal(budget.admit(),null);
 assert.equal(budget.admit(),'ITEM_LIMIT');
});

test('RPO budget fails closed when the monotonic clock moves backwards',()=>{
 let now=1000;
 const budget=createCompanyRpoRuntimeBudget({clock:()=>now});
 now=999;
 assert.equal(budget.admit(),'CLOCK_INVALID');
});

test('RPO default reserve includes retry and credential refresh allowance',()=>{
 let now=400_000;
 const budget=createCompanyRpoRuntimeBudget({clock:()=>now});
 assert.equal(budget.snapshot().reservePerItemMs,800_000);
 assert.equal(budget.admit(),null);
 now++;
 assert.equal(budget.admit(),'WRITER_TIME_RESERVE');
});
