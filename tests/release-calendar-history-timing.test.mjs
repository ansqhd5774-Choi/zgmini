import test from 'node:test';
import assert from 'node:assert/strict';
import {historicalReleaseTiming,replayHistoricalReleaseTiming} from '../scripts/pc-writer/release-calendar-history-timing.mjs';
import {parseFomcMonthlyReleaseTimes} from '../lib/release-calendar.mjs';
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

const fedRaw=(clock='4:15 p.m.',note='')=>({feed_key:'release-calendar:fed_calendar:2026-10',body:JSON.stringify({sourceUrl:'https://www.federalreserve.gov/newsevents/2026-october.htm?view=calendar',text:'<div id="article" class="cal-nojs"><h4>October 2026</h4><div class="cal-nojs__rowTitle"><h4>Statistical Releases</h4></div><div class="col-xs-2"><p>'+clock+'</p></div><div class="col-xs-7"><p>G.5 - Foreign Exchange Rates</p>'+note+'</div><div class="col-xs-3"><p>1, 2</p></div></div>'})});
const fomcRaw=(clock='2:00 p.m.',pressClock='2:30 p.m.',note='')=>({
 feed_key:'release-calendar:fed_calendar:2025-01',
 body:JSON.stringify({
  sourceUrl:'https://www.federalreserve.gov/newsevents/2025-january.htm?view=calendar',
  text:'<div id="article" class="cal-nojs"><h4>January 2025</h4>'+
   '<div class="cal-nojs__rowTitle"><h4>FOMC Meetings</h4></div>'+
   '<div class="col-xs-2"><p>'+clock+'</p></div>'+
   '<div class="col-xs-7"><p>FOMC Meeting</p><p>Two-day meeting, January 28 - 29</p></div>'+
   '<div class="col-xs-3"><p>29</p></div>'+
   '<div class="col-xs-2"><p>'+pressClock+'</p></div>'+
   '<div class="col-xs-7"><p>FOMC Press Conference</p></div>'+
   '<div class="col-xs-3"><p>29</p></div>'+
   '<div class="col-xs-2"><p>2:00 p.m.</p></div>'+
   '<div class="col-xs-7"><p>FOMC Minutes</p></div>'+
   '<div class="col-xs-3"><p>8</p></div></div>'
 })
});
test('FOMC monthly calendar binds only the policy meeting clock, not the press conference',()=>{
 const raw=fomcRaw();
 const saved=JSON.parse(raw.body);
 const events=parseFomcMonthlyReleaseTimes(saved.text,'2025-01',{sourceUrl:saved.sourceUrl});
 assert.equal(events.length,1);
 assert.equal(events[0].source,'fed_fomc');
 assert.equal(events[0].id,'fomc');
 assert.equal(events[0].date,'2025-01-29');
 assert.equal(events[0].releaseAt,'2025-01-29T19:00:00.000Z');
});
test('FOMC historical replay recovers explicit monthly statement clocks and rejects conflicting or tentative vintages',()=>{
 const target={source:'fed_fomc',id:'fomc',date:'2025-01-29',title:'FOMC Meeting'};
 const input={...body,events:[target]};
 const good=historicalReleaseTiming(input,[fomcRaw()],'2026-12-11');
 assert.equal(good.updated,1);
 assert.equal(good.body.events[0].releaseAt,'2025-01-29T19:00:00.000Z');
 const conflict=historicalReleaseTiming(input,[fomcRaw(),fomcRaw('2:15 p.m.')],'2026-12-11');
 assert.equal(conflict.updated,0);
 assert.equal(conflict.conflicts,1);
 const tentative=historicalReleaseTiming(input,[fomcRaw(),fomcRaw('2:00 p.m.','2:30 p.m.','Publication date for this release is approximate')],'2026-12-11');
 assert.equal(tentative.updated,0);
});
test('FOMC September decision clock follows Eastern daylight-saving conversion',()=>{
 const html=fomcRaw().body.replace('January 2025','September 2025')
  .replace('January 28 - 29','September 16 - 17')
  .replace('2025-01','2025-09')
  .replace('January 2025','September 2025')
  .replace('2:00 p.m.','2:00 p.m.')
  .replace('<p>29</p></div>','<p>17</p></div>');
 const events=parseFomcMonthlyReleaseTimes(JSON.parse(html).text,'2025-09',{
  sourceUrl:'https://www.federalreserve.gov/newsevents/2025-september.htm?view=calendar'
 });
 assert.equal(events[0].date,'2025-09-17');
 assert.equal(events[0].releaseAt,'2025-09-17T18:00:00.000Z');
});

test('Fed monthly clock applies to multiple days in EDT, but tentative vintage blocks replay',()=>{
 const a={source:'fed_calendar',id:'fed-calendar-g-5-foreign-exchange-rates',date:'2026-10-01'};
 const input={...body,events:[a,{...a,date:'2026-10-02'}]};
 const result=historicalReleaseTiming(input,[fedRaw()],'2026-12-10');
 assert.equal(result.updated,2);
 assert.equal(result.body.events[0].releaseAt,'2026-10-01T20:15:00.000Z');
 assert.equal(result.body.events[1].releaseAt,'2026-10-02T20:15:00.000Z');
 assert.equal(historicalReleaseTiming(input,[fedRaw(),fedRaw('4:15 p.m.','publication date for this release is approximate')],'2026-12-10').updated,0);
 assert.equal(historicalReleaseTiming(input,[fedRaw('4:15 p.m. EST')],'2026-12-10').updated,0);
});

test('Census year-key accepts official generic fallback, not wrong annual endpoint',()=>{
 const fallback={...censusRaw('8:30 AM','','https://www.census.gov/economic-indicators/calendar-listview.html'),feed_key:'release-calendar:census:2026'};
 const input={...body,events:[censusEvent]};
 const ok=historicalReleaseTiming(input,[fallback],'2026-12-10');
 assert.equal(ok.updated,1);assert.equal(ok.parseFailures,0);
 const wrong={...fallback,feed_key:'release-calendar:census:2025'};
 assert.equal(historicalReleaseTiming(input,[wrong],'2026-12-10').updated,0);
 const wrongAnnual={...censusRaw(),feed_key:'release-calendar:census:2025'};
 const bad=historicalReleaseTiming(input,[wrongAnnual],'2026-12-10');
 assert.equal(bad.updated,0);assert.equal(bad.failureCounts['census:HISTORY_ORIGIN_INVALID'],1);
});

const wpsrUrl='https://www.eia.gov/petroleum/supply/weekly/includes/wpsr-calendar.json';
const wpsrRow=(date,time)=>({release_date:date,data_for_date:date,holiday_delayed:time==='12:00',release_time:time});
const wpsrInput=(rows,sourceUrl=wpsrUrl)=>({feed_key:'release-calendar:eia:wpsr-json',body:JSON.stringify({sourceUrl,text:JSON.stringify(rows)})});
test('EIA official clock replay covers past and future existing dates, never invents rows',()=>{
 const a={source:'eia',id:'eia-wpsr',date:'2026-01-07'};
 const b={...a,date:'2027-07-07'};
 const c={...a,date:'2027-07-08'};
 const input={...body,events:[a,b,c]};
 const src=wpsrInput([wpsrRow(a.date,'10:30'),wpsrRow(b.date,'12:00'),wpsrRow(c.date,'13:50')]);
 const result=historicalReleaseTiming(input,[src],'2026-12-10');
 assert.equal(result.updated,2);
 assert.equal(result.body.events[0].releaseAt,'2026-01-07T15:30:00.000Z');
 assert.equal(result.body.events[1].releaseAt,'2027-07-07T16:00:00.000Z');
 assert.deepEqual(result.body.events[2],c);
 assert.equal(historicalReleaseTiming(result.body,[src],'2026-12-10').updated,0);
 const conflict=historicalReleaseTiming(input,[src,wpsrInput([wpsrRow(a.date,'12:00')])],'2026-12-10');
 assert.equal(conflict.conflicts,1);assert.equal(conflict.updated,1);
});
const fedG17Input=(heading)=>({feed_key:'release-calendar:fed',body:JSON.stringify({sourceUrl:'https://www.federalreserve.gov/releases/g17/',text:'<html><p>'+heading+'</p><p><strong>2026:</strong> January 16, July 17, September 18 annual revision</p></html>'})});
test('G17 clock requires visible monthly statement, excludes annual revision and comments',()=>{
 const a={source:'fed',id:'industrial-production',date:'2026-01-16'};
 const input={...body,events:[a,{...a,date:'2026-07-17'},{...a,date:'2026-09-18'}]};
 const heading='The G.17 release will be issued on the following dates. The monthly releases are issued at 9:15 a.m. The annual revision is issued at noon.';
 const result=historicalReleaseTiming(input,[fedG17Input(heading)],'2026-12-10');
 assert.equal(result.updated,2);
 assert.equal(result.body.events[0].releaseAt,'2026-01-16T14:15:00.000Z');
 assert.equal(result.body.events[1].releaseAt,'2026-07-17T13:15:00.000Z');
 assert.equal(result.body.events[2].releaseAt,undefined);
 assert.equal(historicalReleaseTiming(input,[fedG17Input('<!-- '+heading+' -->')],'2026-12-10').updated,0);
});

test('Census and Fed current/future clocks recover existing events only',()=>{
 const census={...censusEvent,date:'2026-12-12'};
 const fed={source:'fed_calendar',id:'fed-calendar-g-5-foreign-exchange-rates',date:'2026-10-02'};
 const input={...body,events:[census,fed,{...census,date:'2026-12-13'}]};
 const c=censusRaw();c.body=c.body.replace('December 1, 2026','December 12, 2026');
 const result=historicalReleaseTiming(input,[c,fedRaw()],'2026-10-01');
 assert.equal(result.updated,2);
 assert.equal(result.body.events[0].releaseAt,'2026-12-12T13:30:00.000Z');
 assert.equal(result.body.events[1].releaseAt,'2026-10-02T20:15:00.000Z');
 assert.deepEqual(result.body.events[2],input.events[2]);
 assert.equal(result.body.events.length,input.events.length);
 assert.equal(historicalReleaseTiming(result.body,[c,fedRaw()],'2026-10-01').updated,0);
 const tentative=censusRaw('8:30 AM','tentative');
 tentative.body=tentative.body.replace('December 1, 2026','December 12, 2026');
 const blocked=historicalReleaseTiming(input,[c,tentative,fedRaw(),fedRaw('4:15 p.m.','publication date for this release is approximate')],'2026-10-01');
 assert.equal(blocked.updated,0);
 const conflict=censusRaw('10:00 AM');conflict.body=conflict.body.replace('December 1, 2026','December 12, 2026');
 assert.equal(historicalReleaseTiming(input,[c,conflict],'2026-10-01').conflicts,1);
});

test('BLS official US-Eastern ICS clocks use Eastern DST for past and forward events',()=>{
 const a={source:'bls',id:'cpi',date:'2025-01-15'};
 const b={...a,date:'2027-07-14'};
 const input={...body,events:[a,b]};
 const text='BEGIN:VCALENDAR\nBEGIN:VEVENT\nDTSTART;TZID=US-Eastern:20250115T083000\nSUMMARY:Consumer Price Index\nEND:VEVENT\nBEGIN:VEVENT\nDTSTART;TZID=US-Eastern:20270714T083000\nSUMMARY:Consumer Price Index\nEND:VEVENT\nEND:VCALENDAR';
 const source={feed_key:'release-calendar:bls',body:JSON.stringify({sourceUrl:'https://www.bls.gov/schedule/news_release/bls.ics',text})};
 const result=historicalReleaseTiming(input,[source],'2026-12-11');
 assert.equal(result.updated,2);
 assert.equal(result.body.events[0].releaseAt,'2025-01-15T13:30:00.000Z');
 assert.equal(result.body.events[1].releaseAt,'2027-07-14T12:30:00.000Z');
 assert.equal(historicalReleaseTiming(result.body,[source],'2026-12-11').updated,0);
 const ambiguous={...source,body:source.body.replace('US-Eastern:20250115T083000','US-Eastern:20251102T013000')};
 assert.equal(historicalReleaseTiming({...input,events:[{...a,date:'2025-11-02'}]},[ambiguous],'2026-12-11').updated,0);
});
test('BLS BED stored official announcement recovers existing forward event only',()=>{
 const a={source:'bls',id:'bls-business-employment-dynamics',date:'2027-01-27'};
 const input={...body,events:[a,{...a,date:'2027-01-28'}]};
 const text='<p>Business Employment Dynamics news release is scheduled to be published on Wednesday, January 27, 2027, at 10:00 a.m. (ET)</p>';
 const source={feed_key:'release-calendar:bls:bed',body:JSON.stringify({sourceUrl:'https://www.bls.gov/news.release/cewbd.htm',text})};
 const result=historicalReleaseTiming(input,[source],'2026-12-11');
 assert.equal(result.updated,1);
 assert.equal(result.body.events[0].releaseAt,'2027-01-27T15:00:00.000Z');
 assert.deepEqual(result.body.events[1],input.events[1]);
 assert.equal(historicalReleaseTiming(result.body,[source],'2026-12-11').updated,0);
 const bad={...source,body:source.body.replace('www.bls.gov','invalid.example')};
 assert.equal(historicalReleaseTiming(input,[bad],'2026-12-11').updated,0);
});

test('BEA explicit UTC DATE-TIME parameter preserves exact instant and rejects incompatible parameters',()=>{
 const withParam=p=>{const a=raw();const b=JSON.parse(a.body);b.text=b.text.replace('DTSTART:','DTSTART'+p+':');return {...a,body:JSON.stringify(b)};};
 const result=historicalReleaseTiming(body,[withParam(';VALUE=DATE-TIME')],'2026-12-10');
 assert.equal(result.updated,1);
 assert.equal(result.body.events[0].releaseAt,'2026-12-01T13:30:00.000Z');
 assert.deepEqual(result.body.events.slice(1),body.events.slice(1));
 assert.equal(historicalReleaseTiming(result.body,[withParam(';VALUE=DATE-TIME')],'2026-12-10').updated,0);
 for(const p of [';VALUE=DATE',';TZID=America/New_York',';VALUE=DATE-TIME;TZID=America/New_York'])assert.equal(historicalReleaseTiming(body,[withParam(p)],'2026-12-10').updated,0);
});

test('NASS archived UTC clocks match existing identities only and never resolve conflicting vintages by guessing',()=>{
 const url='https://data.nass.usda.gov/data-and-statistics/calendar/release-calendar.ics';
 const event={source:'usda_nass',id:'usda-nass-crop-production',date:'2026-01-12'};
 const input={...body,events:[event,{...event,date:'2026-01-13'}]};
 const raw=(clock='170000Z',origin=url)=>({feed_key:'release-calendar:usda_nass:ics',body:JSON.stringify({sourceUrl:origin,text:['BEGIN:VCALENDAR','BEGIN:VEVENT','SUMMARY:Crop Production','DTSTART:20260112T'+clock,'END:VEVENT','END:VCALENDAR'].join('\r\n')})});
 const result=historicalReleaseTiming(input,[raw(),raw()],'2026-12-11');
 assert.equal(result.updated,1);
 assert.equal(result.body.events[0].releaseAt,'2026-01-12T17:00:00.000Z');
 assert.deepEqual(result.body.events[1],input.events[1]);
 assert.equal(historicalReleaseTiming(result.body,[raw()],'2026-12-11').updated,0);
 assert.equal(historicalReleaseTiming(input,[raw(),raw('180000Z')],'2026-12-11').conflicts,1);
 assert.equal(historicalReleaseTiming(input,[raw('170000Z','https://invalid.example')],'2026-12-11').updated,0);
 assert.equal(historicalReleaseTiming(input,[raw()],'2026-01-01').updated,0);
});
