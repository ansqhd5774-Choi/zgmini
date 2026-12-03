import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {runPaidUsR2StoredCycle,readyPaidUsR2FullYearPublication,nasdaqCoreOutcome,dowCoreOutcome,russellCoreOutcome}
  from '../scripts/pc-writer/us-breadth-paid-r2-cycle.mjs';

const dates=['2026-11-18','2026-11-19','2026-11-20'];
const row=(date,symbol,close)=>({date,symbol,close,volume:100,
  asset_type:'stock'});
const rows={
  [dates[0]]:[row(dates[0],'A',10),row(dates[0],'B',10)],
  [dates[1]]:[row(dates[1],'A',11),row(dates[1],'B',9)],
  [dates[2]]:[row(dates[2],'A',12),row(dates[2],'B',9)],
};
function storedMock(){
  return {
    paidDates:()=>dates,
    readPaidDaily:(base,type,date)=>({
      receipt:{
        schema:'ZGMINI_MP_PAID_FILE_V1',plan:'full',
        assetType:'stock_daily',date,
        sha256:(dates.indexOf(date)+1).toString(16).padStart(64,'0'),
        projectionSha256:(dates.indexOf(date)+10).toString(16).padStart(64,'0'),
        rows:rows[date].length,bytes:2048,
        priceMode:'SPLIT_ADJUSTED_DAILY_CLOSE',
        rawPublished:false,
      },
    }),
    readPaidProjection:(base,type,date)=>rows[date],
  };
}
test('read-only preview never creates files, collects or publishes',async()=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'zgmini-r2-cycle-'));
  try{
    const res=await runPaidUsR2StoredCycle(root,{
      publish:false,maxPoints:2,store:storedMock(),
      now:Date.parse('2026-11-20T22:01:00.000Z'),
    });
    assert.equal(res.status,'US_PAID_R2_PRIVATE_PREVIEW');
    assert.equal(res.observationDate,'2026-11-20');
    assert.equal(res.comparedSessions,2);
    assert.equal(res.providerCalls,0);
    assert.equal(res.d1Writes,0);
    assert.equal(res.operationalWrites,0);
    assert.deepEqual(fs.readdirSync(root),[]);
  }finally{fs.rmSync(root,{recursive:true,force:true});}
});
test('publish path stops before any file/D1 write without actual installed proof',async()=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'zgmini-r2-scope-'));
  try{
    const res=await runPaidUsR2StoredCycle(root,{
      publish:true,maxPoints:2,store:storedMock(),
      now:Date.parse('2026-11-20T22:01:00.000Z'),
    });
    assert.equal(res.status,'US_PAID_R2_PC_CONFIG_UNAVAILABLE');
    assert.equal(res.publicationComplete,false);
    assert.equal(res.d1Writes,0);
    assert.deepEqual(fs.readdirSync(root),[]);
  }finally{fs.rmSync(root,{recursive:true,force:true});}
});
test('missing full session fails both preview and requested publication',async()=>{
  const mock=storedMock();mock.paidDates=()=>[dates[0],dates[2]];
  const res=await runPaidUsR2StoredCycle('/nonexistent',{
    store:mock,publish:false,
  });
  assert.equal(res.status,'PAID_R2_STORED_SESSION_GAP');
  assert.equal(res.publicationComplete,false);
  assert.equal(res.d1Writes,0);
});

test('full-year R2 publication rejects partial points or receipts without requiring PC effects',()=>{
  const complete={
    comparedSessions:250,fullYearHistory:true,
    publicHistoryPreview:Array.from({length:250},()=>({})),
    privateSourceReceipts:Array.from({length:251},()=>({})),
  };
  assert.equal(readyPaidUsR2FullYearPublication(complete),true);
  assert.equal(readyPaidUsR2FullYearPublication(complete,2),false);
  assert.equal(readyPaidUsR2FullYearPublication({...complete,fullYearHistory:false}),false);
  assert.equal(readyPaidUsR2FullYearPublication({...complete,comparedSessions:249}),false);
  assert.equal(readyPaidUsR2FullYearPublication({...complete,
    publicHistoryPreview:complete.publicHistoryPreview.slice(1)}),false);
  assert.equal(readyPaidUsR2FullYearPublication({...complete,
    privateSourceReceipts:complete.privateSourceReceipts.slice(1)}),false);
  assert.equal(readyPaidUsR2FullYearPublication(null),false);
});

test('Core public-year gate precedes private output and D1 promotion',()=>{
  const cycle=fs.readFileSync(
    new URL('../scripts/pc-writer/us-breadth-paid-r2-cycle.mjs',import.meta.url),'utf8');
  const guard=cycle.indexOf('if(!readyPaidUsR2FullYearPublication(result,maxPoints))');
  const privateSave=cycle.indexOf('const save=savePrivatePaidUsBreadthR2(');
  const d1Import=cycle.indexOf("await import('./d1.mjs')");
  assert.ok(guard>0&&guard<privateSave&&privateSave<d1Import);
  assert.match(cycle,/US_PAID_R2_FULL_YEAR_HISTORY_REQUIRED/);
});

test('optional ETF lane cannot be suppressed by a stock calculation exception or unknown download budget',()=>{
  const source=fs.readFileSync(new URL('../scripts/pc-writer/us-breadth-paid-r2-cycle.mjs',import.meta.url),'utf8');
  const wrapper=source.slice(source.indexOf('export async function runPaidUsR2StoredCycle('));
  assert.match(wrapper,/try\{\s*return await runPaidUsR2StoredCycleImpl\(base,options\);\s*\}finally\{\s*if\(options\.publish===true&&options\.store==null\)\{\s*try\{await runOptionalNasdaq\(base,options\);\}\s*finally\{try\{await runOptionalDow\(base,options\);\}finally\{await runOptionalRussell\(base,options\);\}\}/);
  assert.match(wrapper,/if\(Number\.isSafeInteger\(budget\)&&budget>0&&budget<=40\)\{/);
  assert.match(wrapper,/BUDGET_UNVERIFIED_NO_COLLECTION/);
  assert.doesNotMatch(wrapper,/if\(budget===null[^\n]*return/);
  assert.ok(wrapper.indexOf('if(!approved.ok)')<wrapper.indexOf('backfillPaidEtfMarketHistory(base'));
  assert.ok(wrapper.indexOf('BUDGET_UNVERIFIED_NO_COLLECTION')<wrapper.indexOf('runPaidEtfNasdaqCycle(base'));
});

test('Nasdaq reuses the atomic Writer checkpoint without blocking other Core lanes',()=>{
 const source=fs.readFileSync(new URL('../scripts/pc-writer/us-breadth-paid-r2-cycle.mjs',import.meta.url),'utf8');
 const wrapper=source.slice(source.indexOf('async function runOptionalNasdaq('));
 assert.match(wrapper,/backfill=await backfillPaidEtfMarketHistory/);
 assert.match(wrapper,/calculation=await runPaidEtfNasdaqCycle/);
 assert.match(wrapper,/finally\{[\s\S]*if\(approved\?\.ok===true\)\{[\s\S]*await import\('\.\/d1\.mjs'\)[\s\S]*nasdaq-last-run\.json/);
 assert.match(wrapper,/source:approved\.config\.source,backfill,calculation/);
 assert.match(wrapper,/catch\{console\.warn\('NASDAQ_ETF_CHECKPOINT_WRITE_FAILED'\);\}/);
 assert.match(wrapper,/d1Writes:null/);
});

test('actual missing config is reported to Core without checkpoint writes or changing US result',async t=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'zgmini-nasdaq-core-outcome-'));
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 const seen=[];
 const result=await runPaidUsR2StoredCycle(root,{publish:true,onNasdaqOutcome:r=>seen.push(r)});
 assert.equal(result.status,'US_PAID_R2_PC_CONFIG_UNAVAILABLE');
 assert.deepEqual(seen,[{nonBlocking:true,status:'US_PAID_R2_PC_CONFIG_UNAVAILABLE',backfillStatus:null,downloaded:null,missingDates:null,ready:null,d1Writes:0}]);
 assert.deepEqual(fs.readdirSync(root),[]);
 const again=await runPaidUsR2StoredCycle(root,{publish:true,onNasdaqOutcome:()=>{throw Error('observer failure');}});
 assert.deepEqual(again,result);assert.deepEqual(fs.readdirSync(root),[]);
});
test('Core outcome is bounded and strips raw details, unrecognized statuses and errors',()=>{
 assert.deepEqual(nasdaqCoreOutcome({status:'PARTIAL',downloaded:3,missing:700,raw:'private'},
  {status:'ETF_FG_INPUTS_INCOMPLETE',missingDates:700,ready:0,d1Writes:0,score:42,code:'PRIVATE',missingSymbols:{ONEQ:1}}),
  {nonBlocking:true,status:'ETF_FG_INPUTS_INCOMPLETE',backfillStatus:'PARTIAL',downloaded:3,missingDates:700,ready:0,d1Writes:0});
 assert.deepEqual(nasdaqCoreOutcome({status:'SECRET',downloaded:41,missing:-1},
  {status:'SECRET',ready:251,d1Writes:2}),{nonBlocking:true,status:'NASDAQ_ETF_OUTCOME_UNVERIFIED',backfillStatus:null,downloaded:null,missingDates:null,ready:null,d1Writes:null});
});

test('Dow reads the shared ETF archive without a second budget or collection request',()=>{
 const source=fs.readFileSync(new URL('../scripts/pc-writer/us-breadth-paid-r2-cycle.mjs',import.meta.url),'utf8');
 const lane=source.slice(source.indexOf('async function runOptionalDow('));
 assert.match(lane,/calculation=await runPaidEtfDowCycle/);
 assert.doesNotMatch(lane,/takeRemainingPaidCoreBudget|backfillPaidEtfMarketHistory|collectPaidDaily/);
 assert.match(lane,/dow-last-run\.json/);
});
test('Dow missing runtime reports independently and never changes stock or Nasdaq results',async t=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'zgmini-dow-core-outcome-'));
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 const dow=[],nasdaq=[];
 const result=await runPaidUsR2StoredCycle(root,{publish:true,onNasdaqOutcome:r=>nasdaq.push(r),onDowOutcome:r=>dow.push(r)});
 assert.equal(result.status,'US_PAID_R2_PC_CONFIG_UNAVAILABLE');
 assert.equal(nasdaq.length,1);assert.equal(dow.length,1);
 assert.equal(dow[0].status,result.status);assert.equal(dow[0].d1Writes,0);
 assert.deepEqual(fs.readdirSync(root),[]);
 const second=await runPaidUsR2StoredCycle(root,{publish:true,onDowOutcome:()=>{throw Error('observer');}});
 assert.deepEqual(second,result);assert.deepEqual(fs.readdirSync(root),[]);
 assert.equal(dowCoreOutcome({status:'SECRET',score:9}).status,'DOW_ETF_OUTCOME_UNVERIFIED');
});

test('Russell uses shared archive and preserves existing lanes on missing runtime',async t=>{
 const source=fs.readFileSync(new URL('../scripts/pc-writer/us-breadth-paid-r2-cycle.mjs',import.meta.url),'utf8');
 const lane=source.slice(source.indexOf('async function runOptionalRussell('));
 assert.match(lane,/calculation=await runPaidEtfRussellCycle/);
 assert.doesNotMatch(lane,/takeRemainingPaidCoreBudget|backfillPaidEtfMarketHistory|collectPaidDaily/);
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'zgmini-russell-core-outcome-'));
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 const seen=[];
 const result=await runPaidUsR2StoredCycle(root,{publish:true,onNasdaqOutcome:r=>seen.push(r),onDowOutcome:r=>seen.push(r),onRussellOutcome:r=>{seen.push(r);throw Error('observer');}});
 assert.equal(result.status,'US_PAID_R2_PC_CONFIG_UNAVAILABLE');
 assert.equal(seen.length,3);assert.ok(seen.every(r=>r.status===result.status&&r.d1Writes===0));
 assert.deepEqual(fs.readdirSync(root),[]);
 assert.equal(russellCoreOutcome({status:'SECRET'}).status,'RUSSELL_ETF_OUTCOME_UNVERIFIED');
});
