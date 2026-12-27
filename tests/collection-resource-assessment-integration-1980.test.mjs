import test from 'node:test';
import assert from 'node:assert/strict';
import {localDatabase} from '../scripts/pc-writer/local-db.mjs';
import {publicFeedStore} from '../worker/public-feed-store.mjs';
import {collectReleaseCalendar} from '../scripts/pc-writer/release-calendar.mjs';
import {collectEarningsE1R4ToStore} from '../lib/market-score/sec-earnings-e1-r4-provider.mjs';
import {appendCollectionEvent} from '../scripts/pc-writer/collection-events.mjs';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';

const monthly='<div id="article" class="cal-nojs"><h4>December 2026</h4><div class="cal-nojs__rowTitle"><h4>Statistical Releases</h4></div><div class="col-xs-2"><p>12:00</p></div><div class="col-xs-7"><p>Consumer Credit</p></div><div class="col-xs-3"><p>7</p></div></div>';
const now=Date.parse('2026-12-05T00:00:00Z');
test('FED actual collector optional-404 diagnostic leaves requests, stored output and return unchanged',async()=>{
 const run=async enabled=>{
  const db=localDatabase(':memory:');
  try{
   const store=publicFeedStore(db);await store.initialize();
   const requests=[],assessments=[];
   const fetchImpl=async input=>{const url=String(input);requests.push(url);
    if(url.includes('/newsevents/2026-december.htm'))return new Response(monthly);
    if(/\/newsevents\/2027-(january|february)\.htm/.test(url))return new Response('',{status:404});
    return new Response('',{status:503});
   };
   const args={now,fetchImpl,...(enabled?{onResourceAssessment:value=>{assessments.push(value);throw Error('OPTIONAL_DIAGNOSTIC_FAILURE');}}:{})};
   const result=await collectReleaseCalendar(db,args);
   const saved=await store.readOutput('release-calendar');
   assert.equal(saved.body.sources.fed_calendar.status,'READY');
   const before=requests.length;
   assert.equal((await collectReleaseCalendar(db,{...args,now:now+60000})).status,'CACHED');
   assert.equal(requests.length,before);
   return {result,saved,requests,assessments};
  }finally{db.close();}
 };
 const baseline=await run(false),candidate=await run(true);
 assert.deepEqual(candidate.result,baseline.result);
 assert.deepEqual(candidate.saved,baseline.saved);
 assert.deepEqual(candidate.requests,baseline.requests);
 assert.equal(candidate.assessments.length,1);
 assert.deepEqual(candidate.assessments[0],{version:1,scope:'fed_calendar',raw:{ok:1,failed:2,unknown:0,total:3},resource:'OPTIONAL_UNAVAILABLE',verified:{currentMonth:'2026-12',missingMonths:['2027-01','2027-02'],currentEvents:1,optional404:2},optionalUnavailableRoutes:[{host:'www.federalreserve.gov',id:'5af71b87cd6102fb491e32d4085c4170'},{host:'www.federalreserve.gov',id:'76ddec75f019e019b76e9e5f6b8342a4'}]});
});

const html='<table class="wikitable"><tr><th>Symbol</th><th>Security</th><th>CIK</th></tr>'+Array.from({length:500},(_,i)=>'<tr><td>T'+i+'</td><td>Fixture '+i+'</td><td>'+(i+1)+'</td></tr>').join('')+'</table>';
function secFetch(requests,requiredFailure=false,primaryRevenueFailure=false){
 return async input=>{
  const url=String(input);requests.push(url);
  if(url.includes('wikipedia.org'))return Response.json({parse:{text:html,revid:1}});
  if(url.includes('/SalesRevenueNet/'))return new Response('{}',{status:404});
  if(requiredFailure&&url.includes('/EarningsPerShareDiluted/'))return new Response('{}',{status:503});
  if(primaryRevenueFailure&&url.includes('/Revenues/'))return new Response('{}',{status:503});
  const prior=url.includes('CY2025Q2'),year=prior?'2025':'2026';
  const eps=url.includes('/EarningsPerShareDiluted/'),op=url.includes('/OperatingIncomeLoss/');
  const count=eps?420:op?319:409;
  const data=Array.from({length:count},(_,i)=>({cik:i+1,val:eps?(prior?1:2):op?25:prior?90:100,start:year+'-04-01',end:year+'-06-30',filed:year+'-08-01',accn:'fixture-'+year+'-'+i}));
  return Response.json({data});
 };
}
test('SEC actual collector skips legacy SalesRevenueNet when ASC-606 primary tags succeed (8 requests, zero 404s)',async()=>{
 const run=async enabled=>{
  const db=localDatabase(':memory:');
  try{
   const requests=[],assessments=[];
   const args={asOf:'2026-12-05',lagDays:75,now:()=>new Date(now),db,fetchImpl:secFetch(requests),...(enabled?{onResourceAssessment:v=>{assessments.push(v);throw Error('OPTIONAL_DIAGNOSTIC_FAILURE');}}:{})};
   const result=await collectEarningsE1R4ToStore(args);
   assert.equal(result.status,'STORED');assert.equal(result.providerRequests,8);
   assert.equal(requests.some(u=>u.includes('/SalesRevenueNet/')),false);
   assert.equal((await collectEarningsE1R4ToStore(args)).status,'SKIPPED_FRESH');
   assert.equal(requests.length,8);
   const counts={epsCount:result.epsCount,revenueCount:result.revenueCount,marginCount:result.marginCount,currentRows:result.currentRows};
   return {requests,assessments,counts};
  }finally{db.close();}
 };
 const baseline=await run(false),candidate=await run(true);
 assert.deepEqual(candidate.counts,baseline.counts);assert.deepEqual(candidate.requests,baseline.requests);
 assert.equal(candidate.counts.epsCount,420);
 assert.equal(candidate.counts.revenueCount,409);
 assert.equal(candidate.counts.marginCount,319);
 assert.equal(candidate.assessments.length,0);
});

test('SEC collector falls back to legacy SalesRevenueNet when a primary revenue frame fails and keeps UNVERIFIED',async()=>{
 const db=localDatabase(':memory:');try{
  const requests=[],assessments=[];
  await collectEarningsE1R4ToStore({asOf:'2026-12-05',lagDays:75,now:()=>new Date(now),db,fetchImpl:secFetch(requests,false,true),onResourceAssessment:v=>assessments.push(v)});
  assert.equal(requests.length,10);
  assert.equal(requests.some(u=>u.includes('/SalesRevenueNet/')),true);
  assert.equal(assessments.length,1);
  assert.equal(assessments[0].resource,'UNVERIFIED');assert.equal(assessments[0].raw.failed,4);
 }finally{db.close();}
});

test('SEC real required EPS failure skips SalesRevenueNet when primary revenue tags are healthy',async()=>{
 const db=localDatabase(':memory:');try{
  const requests=[],assessments=[];
  await collectEarningsE1R4ToStore({asOf:'2026-12-05',lagDays:75,now:()=>new Date(now),db,fetchImpl:secFetch(requests,true,false),onResourceAssessment:v=>assessments.push(v)});
  assert.equal(requests.length,8);
  assert.equal(requests.some(u=>u.includes('/SalesRevenueNet/')),false);
  assert.equal(assessments.length,0);
 }finally{db.close();}
});
test('existing collection event append preserves original transport fields and allowlists new local diagnostics',()=>{
 const dir=mkdtempSync(path.join(tmpdir(),'zg-resource-test-'));
 try{
  const common={at:new Date(now).toISOString(),lane:'core',job:'earnings',status:'COMPLETE',providers:{'data.sec.gov':{requests:9,statuses:{200:7,404:2}}}};
  appendCollectionEvent(dir,common);
  appendCollectionEvent(dir,{...common,resourceAssessments:[{version:1,scope:'sec_earnings',raw:{ok:7,failed:2,unknown:0,total:9},resource:'OPTIONAL_UNAVAILABLE',verified:{frame:'CY2026Q2',priorFrame:'CY2025Q2',missingFrames:['CY2026Q2','CY2025Q2'],issuerCount:500,epsCount:420,revenueCount:409,marginCount:319,optional404:2,secret:'PRIVATE'},secret:'PRIVATE'}]});
  const rows=readFileSync(path.join(dir,'collection-events.jsonl'),'utf8').trim().split('\n').map(JSON.parse);
  const {resourceAssessments,...original}=rows[1];assert.deepEqual(original,rows[0]);assert.equal(resourceAssessments.length,1);assert.ok(!JSON.stringify(resourceAssessments).includes('PRIVATE'));
 }finally{rmSync(dir,{recursive:true,force:true});}
});

test('NY Fed monthly diagnostic records actual failures without additional requests or public fields',async()=>{
 const db=localDatabase(':memory:');try{
 const store=publicFeedStore(db);await store.initialize();const requests=[];
 await collectReleaseCalendar(db,{now,fetchImpl:async input=>{const url=String(input);requests.push(url);return new Response('',{status:url.includes('i-dec26.html')?429:503});}});
 const saved=await store.readOutput('release-calendar');const diagnostic=await store.readInput('release-calendar:nyfed:diagnostic');
 assert.equal(saved.body.sources.nyfed.status,'SOURCE_FAILED');assert.equal(saved.body.sources.nyfed.monthFailures,undefined);
 assert.deepEqual(diagnostic.body.monthFailures,[{month:'2026-12',code:'CALENDAR_HTTP_429'},{month:'2027-01',code:'CALENDAR_HTTP_503'}]);
 assert.equal(requests.filter(url=>url.includes('newyorkfed.org/research/calendars/i-')).length,2);
 }finally{db.close();}
});
