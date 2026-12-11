import test from 'node:test';
import assert from 'node:assert/strict';
import {historicalReleaseTiming,replayHistoricalReleaseTiming} from '../scripts/pc-writer/release-calendar-history-timing.mjs';
import {localDatabase} from '../scripts/pc-writer/local-db.mjs';
import {publicFeedStore} from '../worker/public-feed-store.mjs';

const url='https://www.bea.gov/news/schedule/ics/online-calendar-subscription.ics';
const raw=(clock='133000Z',sourceUrl=url)=>({feed_key:'release-calendar:bea',body:JSON.stringify({sourceUrl,text:'BEGIN:VCALENDAR\nBEGIN:VEVENT\nDTSTART:20261201T'+clock+'\nSUMMARY:Personal Income and Outlays\nEND:VEVENT\nEND:VCALENDAR'})});
const event={source:'bea',id:'pce',date:'2026-12-01',title:'Personal Income and Outlays',sourceUrl:'https://www.bea.gov/news/schedule'};
const body={status:'READY',updatedAt:'2026-12-09T00:00:00.000Z',sources:{bea:{status:'READY'}},events:[event,{...event,date:'2026-12-12'},{source:'bls',id:'cpi',date:'2026-12-01'}]};
test('historical replay fills only existing past events without changing source freshness',()=>{
 const result=historicalReleaseTiming(body,[raw(),raw()],'2026-12-10');
 assert.equal(result.updated,1);
 assert.equal(result.body.events[0].releaseAt,'2026-12-01T13:30:00.000Z');
 assert.deepEqual(result.body.events.slice(1),body.events.slice(1));
 assert.equal(result.body.updatedAt,body.updatedAt);
 assert.deepEqual(result.body.sources,body.sources);
 assert.equal(event.releaseAt,undefined);
 assert.equal(historicalReleaseTiming(result.body,[raw()],'2026-12-10').updated,0);
});
test('conflicts, origin mismatch and duplicate identity cannot fabricate a clock',()=>{
 const conflict=historicalReleaseTiming(body,[raw(),raw('143000Z')],'2026-12-10');
 assert.equal(conflict.updated,0);assert.equal(conflict.conflicts,1);
 const invalid=historicalReleaseTiming(body,[raw(),raw('133000Z','https://invalid.example')],'2026-12-10');
 assert.equal(invalid.updated,0);assert.equal(invalid.parseFailures,1);
 assert.throws(()=>historicalReleaseTiming({...body,events:[event,event]},[raw()],'2026-12-10'),/HISTORY_DUPLICATE_EVENT/);
 const known={...body,events:[{...event,releaseAt:'2026-12-01T14:30:00.000Z'}]};
 assert.equal(historicalReleaseTiming(known,[raw()],'2026-12-10').existingMismatch,1);
});
test('local replay persists verified output without provider calls and is idempotent',async()=>{
 const db=localDatabase(':memory:');
 try{
  const store=publicFeedStore(db);await store.initialize();
  const now=Date.parse('2026-12-10T18:00:00Z');
  await store.writeInput('release-calendar:bea',JSON.parse(raw().body),now-2000);
  await store.writeOutput('release-calendar',body,now-1000);
  const result=await replayHistoricalReleaseTiming(db,store,{now});
  assert.equal(result.status,'LOCAL_VERIFIED');assert.equal(result.updated,1);assert.equal(result.providerRequests,0);
  const saved=await store.readOutput('release-calendar');
  assert.equal(saved.body.events[0].releaseAt,'2026-12-01T13:30:00.000Z');
  assert.equal(saved.body.updatedAt,body.updatedAt);
  const second=await replayHistoricalReleaseTiming(db,store,{now:now+1000});
  assert.equal(second.status,'UNCHANGED');
  assert.equal((await store.readOutput('release-calendar')).storedAt,now);
 }finally{db.close();}
});

const censusRaw=(clock='8:30 AM',note='',url='https://www.census.gov/economic-indicators/calendar-listview-2026.html')=>({feed_key:'release-calendar:census',body:JSON.stringify({sourceUrl:url,text:'<table><tr><td>Advance Monthly Sales for Retail and Food Services</td><td>December 1, 2026</td><td>'+clock+'</td><td>'+note+'</td></tr></table>'})});
const censusEvent={source:'census',id:'retail',date:'2026-12-01',title:'Advance Monthly Sales for Retail and Food Services'};
test('Census archived explicit clock; conflicting and tentative vintages preserve missing clocks',()=>{
 const input={...body,events:[censusEvent,event]};
 const a=historicalReleaseTiming(input,[censusRaw(),raw()],'2026-12-10');
 assert.equal(a.updated,2);
 assert.equal(a.body.events[0].releaseAt,'2026-12-01T13:30:00.000Z');
 assert.equal(historicalReleaseTiming(input,[censusRaw(),censusRaw('10:00 AM')],'2026-12-10').conflicts,1);
 assert.equal(historicalReleaseTiming(input,[censusRaw(),censusRaw('8:30 AM','tentative')],'2026-12-10').updated,0);
 const partial=historicalReleaseTiming(input,[censusRaw('8:30 AM','','https://invalid.example'),raw()],'2026-12-10');
 assert.equal(partial.updated,1);assert.equal(partial.parseFailures,1);
 assert.equal(partial.body.events[0].releaseAt,undefined);
 assert.equal(partial.body.events[1].releaseAt,'2026-12-01T13:30:00.000Z');
});
