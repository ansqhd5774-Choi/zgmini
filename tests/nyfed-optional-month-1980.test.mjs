import test from 'node:test';import assert from 'node:assert/strict';
import {localDatabase} from '../scripts/pc-writer/local-db.mjs';
import {publicFeedStore} from '../worker/public-feed-store.mjs';
import {collectReleaseCalendar,optionalNyFedMonthUnpublished,nyFedCalendarRedirectFailure} from '../scripts/pc-writer/release-calendar.mjs';
import {RELEASE_SOURCES} from '../lib/release-calendar.mjs';
import {marketOperationalStore} from '../worker/market-operational-store.mjs';
const now=Date.parse('2026-12-07T01:00:00Z');
test('only immediately following unpublished month is optional; current failures and real outages remain failures',()=>{
 const current={year:2026,month:12},next={year:2027,month:1};
 assert.equal(optionalNyFedMonthUnpublished(next,current,'CALENDAR_HTTP_404'),true);
 assert.equal(optionalNyFedMonthUnpublished(next,current,'CALENDAR_HTTP_410'),true);
 for(const code of ['CALENDAR_HTTP_403','CALENDAR_HTTP_429','CALENDAR_HTTP_500','NYFED_TIMEOUT','NYFED_MONTH_MISMATCH'])assert.equal(optionalNyFedMonthUnpublished(next,current,code),false);
 assert.equal(optionalNyFedMonthUnpublished(current,current,'CALENDAR_HTTP_404'),false);
});
for(const status of [302,404,500])test('actual calendar collector preserves current official events with next-month '+status,async()=>{
 const db=localDatabase(':memory:');
 try{
  const store=publicFeedStore(db);await store.initialize();
  const current='<h1>December 2026</h1><table><tr><td>7 <a>Global Supply Chain Pressure Index (GSCPI)</a></td></tr></table>';
  await collectReleaseCalendar(db,{now,fetchImpl:async(input,options)=>{
   const url=String(input);
   if(url.endsWith('/i-dec26.html'))return new Response(current);
   if(url.endsWith('/i-jan27.html')&&status===302){assert.equal(options.redirect,'manual');return new Response('',{status:302,headers:{location:'/errors/404'}});}
   return new Response('',{status:url.endsWith('/i-jan27.html')?status:503});
  }});
  const out=await store.readOutput('release-calendar');
  assert.equal(out.body.sources.nyfed.status,status===500?'SOURCE_FAILED':'READY');
  assert.equal(out.body.events.some(x=>x.source==='nyfed'&&x.date==='2026-12-07'),true);
  assert.equal(out.body.events.some(x=>x.source==='nyfed'&&x.date.startsWith('2027-01')),false);
 }finally{db.close()}
});
test('one-time old NY Fed failure recovery leaves every other source and its collection clock untouched',async()=>{
 const db=localDatabase(':memory:');try{
  const store=publicFeedStore(db);await store.initialize();const beforeAt=now-3600000;
  const sources=Object.fromEntries(Object.entries(RELEASE_SOURCES).map(([id,s])=>[id,{status:'READY',sourceUrl:s.page,checkedAt:new Date(beforeAt).toISOString()}]));
  sources.bls.annualCollectorVersion=1;sources.nyfed.status='SOURCE_FAILED';sources.nyfed.monthPublicationPolicyVersion=1;
  const event={id:'gdp',source:'bea',date:'2026-12-08'};
  await store.writeOutput('release-calendar',{status:'PARTIAL',sources,events:[event]},beforeAt);
  await store.writeAttempt('release-calendar',beforeAt);
  await marketOperationalStore(db).writeInput('release-calendar:treasury:taws',{},beforeAt);
  const calls=[];const fetchImpl=async input=>{const url=String(input);calls.push(url);return url.endsWith('i-dec26.html')?new Response('<h1>December 2026</h1><table><td>7 <a>Global Supply Chain Pressure Index (GSCPI)</a></td></table>'):new Response('',{status:404});};
  await collectReleaseCalendar(db,{now,fetchImpl});
  const out=await store.readOutput('release-calendar');
  assert.equal(calls.length,2);assert.ok(calls.every(x=>x.includes('newyorkfed.org/research/calendars/')));
  assert.deepEqual(out.body.sources.bea,sources.bea);assert.deepEqual(out.body.events.find(x=>x.source==='bea'),event);
  assert.equal(out.body.sources.nyfed.status,'READY');assert.equal(out.body.sources.nyfed.monthPublicationPolicyVersion,2);
  assert.equal((await store.readAttempt('release-calendar')).storedAt,beforeAt);
  await collectReleaseCalendar(db,{now:now+60000,fetchImpl});assert.equal(calls.length,2);
 }finally{db.close()}
});
test('only the exact official error redirect is a missing page; foreign or altered targets stay blocked',()=>{
 const page={url:'https://www.newyorkfed.org/research/calendars/i-jan27.html'};
 for(const location of ['/errors/404','https://www.newyorkfed.org/errors/404'])assert.equal(nyFedCalendarRedirectFailure(new Response('',{status:302,headers:{location}}),page),'CALENDAR_HTTP_404');
 for(const location of ['https://foreign.example/errors/404','http://www.newyorkfed.org/errors/404','/errors/404?next=other','/errors/403','/research/calendars/other.html'])assert.equal(nyFedCalendarRedirectFailure(new Response('',{status:302,headers:{location}}),page),'NYFED_REDIRECT_NOT_ALLOWED');
 assert.equal(optionalNyFedMonthUnpublished({year:2026,month:12},{year:2026,month:12},'CALENDAR_HTTP_404'),false);
});
