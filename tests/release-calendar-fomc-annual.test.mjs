import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseFomcAnnualCalendar,parseReleaseCalendar,RELEASE_SOURCES} from '../lib/release-calendar.mjs';
import {collectReleaseCalendar} from '../scripts/pc-writer/release-calendar.mjs';
import {localDatabase} from '../scripts/pc-writer/local-db.mjs';
import {publicFeedStore} from '../worker/public-feed-store.mjs';
import {releaseImportance} from '../lib/market-calendar-importance.mjs';

const meetingDates={
 2026:['2026-01-28','2026-03-18','2026-04-29','2026-06-17','2026-07-29','2026-09-16','2026-10-28','2026-12-09'],
 // Official revision announced 2026-11-12. October is strategy-only;
 // the year's final policy decision meeting moved from December to November.
 // https://www.federalreserve.gov/newsevents/pressreleases/monetary20261112a.htm
 2027:['2027-01-27','2027-03-17','2027-04-28','2027-06-09','2027-07-28','2027-09-15','2027-10-27','2027-11-17'],
};
const names=['January','February','March','April','May','June','July','August','September','October','November','December'];
const annualSection=year=>`<div class="panel panel-default"><div class="panel-heading"><h4><a id="${year}">${year} FOMC Meetings</a></h4></div><div class="panel-body">${meetingDates[year].map((date,index)=>{
 const last=Number(date.slice(-2)),start=last-1;
 return `<div class="${index%2?'fomc-meeting--shaded ':''}row fomc-meeting" "><div class="fomc-meeting__month col-xs-4"><strong>${names[Number(date.slice(5,7))-1]}</strong></div><div class="fomc-meeting__date col-xs-4">${start}-${last}${year===2026&&index===1?'*':''}</div></div>`;
}).join('')}</div><div class="panel-footer">${year===2027?'Note: tentative meeting dates; October 26-27 is dedicated to strategy.':'* Meeting associated with a Summary of Economic Projections.'}</div></div>`;
const officialFixture=`<h1>Meeting calendars</h1>${annualSection(2026)}${annualSection(2027)}<p>Each meeting date is tentative until confirmed at the meeting immediately preceding it.</p>`;

test('Fed annual sections produce exactly eight published meeting dates per year, with no assumed clock',()=>{
 for(const [year,dates] of Object.entries(meetingDates)){
  const events=parseFomcAnnualCalendar(officialFixture,Number(year));
  assert.deepEqual(events.map(event=>event.date),dates);
  assert.ok(events.every(event=>event.id==='fomc'&&event.source==='fed_fomc'&&event.sourceUrl===RELEASE_SOURCES.fed_fomc.url));
  assert.ok(events.every(event=>!Object.hasOwn(event,'at')&&event.title==='FOMC Meeting'));
  assert.deepEqual(parseReleaseCalendar(officialFixture,'fed_fomc',{year:Number(year)}),events);
 }
 assert.equal(releaseImportance('fomc','FOMC Meeting'),3);
});

test('Federal Reserve 2026-11-12 revision ends 2027 meetings in November; October is strategy-only',()=>{
 const events=parseFomcAnnualCalendar(officialFixture,2027);
 assert.equal(events.length,8);
 assert.deepEqual(events.filter(event=>event.date>='2027-10-01').map(event=>event.date),['2027-10-27','2027-11-17']);
 assert.equal(events.some(event=>event.date==='2027-12-08'),false);
 // This validates published meeting dates, not rate-decision classification.
});

test('calendar labels the 2027 October strategy-only meeting without claiming a rate decision',()=>{
 const client=readFileSync(new URL('../app/market-calendar/market-calendar-client.tsx',import.meta.url),'utf8');
 assert.match(client,/item\.source==='fed_fomc'&&item\.id==='fomc'&&item\.date==='2027-10-27'/);
 assert.match(client,/미국 FOMC 통화정책 전략 회의 · 금리 결정 없음/);
 assert.match(client,/if\(item\.id==='fomc'&&\/잠정\|tentative\/i\.test\(item\.title\)\)return \`\$\{name\} · 일정 잠정\`/);
 assert.match(client,/importance:releaseImportance\(item\.id,item\.title\)/);
 assert.match(client,/if\(item\.id==='fomc'&&\(item\.source!=='fed_fomc'|!fomcEvent\)\)continue;|if\(item\.id==='press'\|\|\(item\.id==='fomc'&&!fomcEvent\)\)continue;/);
});

test('Fed annual parser rejects unpublished or incomplete year without synthesizing dates',()=>{
 assert.throws(()=>parseFomcAnnualCalendar(officialFixture,2028),/FOMC_YEAR_NOT_PUBLISHED/);
 assert.throws(()=>parseFomcAnnualCalendar(officialFixture.replaceAll('November','Nov'),2027),/FOMC_MEETING_ROW_INVALID/);
 assert.throws(()=>parseFomcAnnualCalendar(annualSection(2027).replace('16-17</div>','18-17</div>'),2027),/FOMC_MEETING_DATE_INVALID/);
 // Fed's revised final-year calendar has no panel-footer; it is complete.
 const footerless=annualSection(2027).replace(/<div class="panel-footer">[\s\S]*$/, '');
 assert.deepEqual(parseFomcAnnualCalendar(footerless,2027).map(event=>event.date),meetingDates[2027]);
 // Parser cannot bleed into a subsequent year when the closing footer is absent.
 assert.deepEqual(parseFomcAnnualCalendar(footerless+annualSection(2026),2027)
  .map(event=>event.date),meetingDates[2027]);
 // Missing footer is allowed; missing a single meeting is not.
 const shortened=footerless.replace(/<div class="(?:fomc-meeting--shaded )?row fomc-meeting" "/,'<div class="ignored-row" "');
 assert.throws(()=>parseFomcAnnualCalendar(shortened,2027),/FOMC_ANNUAL_COVERAGE_INVALID/);
});

test('existing writer stores official raw input once, retains all eight 2027 events after source failure',async()=>{
 const db=localDatabase(':memory:');
 try{
  const store=publicFeedStore(db);await store.initialize();
  const now=Date.parse('2026-11-09T12:00:00Z');
  let fedRequests=0;
  const fetchImpl=async url=>{
   if(url===RELEASE_SOURCES.fed_fomc.url){fedRequests++;return fedRequests===1?new Response(officialFixture):new Response('unavailable',{status:503});}
   return new Response('unavailable',{status:503});
  };
  const first=await collectReleaseCalendar(db,{now,fetchImpl});
  assert.equal(first.sources.fed_fomc,'READY');
  assert.equal(fedRequests,1,'one official page request covers current and next year');
  assert.equal((await store.readInput('release-calendar:fed_fomc:2026')).body.text,officialFixture);
  const result=(await store.readOutput('release-calendar')).body;
  assert.equal(result.events.filter(event=>event.source==='fed_fomc').length,16);
  assert.ok(result.events.filter(event=>event.source==='fed_fomc'&&event.date.startsWith('2027-')).every(event=>/잠정/.test(event.title)));
  assert.ok(result.events.filter(event=>event.source==='fed_fomc'&&event.date<'2026-11-09').every(event=>!/잠정/.test(event.title)));
  assert.deepEqual(result.sources.fed_fomc.coveredYears,[2026,2027]);
  assert.equal((await collectReleaseCalendar(db,{now:now+60000,fetchImpl})).status,'CACHED');
  assert.equal(fedRequests,1);
  const second=await collectReleaseCalendar(db,{now:now+7*3600000,fetchImpl});
  assert.equal(second.sources.fed_fomc,'SOURCE_FAILED');
  const preserved=(await store.readOutput('release-calendar')).body;
  assert.deepEqual(preserved.events.filter(e=>e.source==='fed_fomc'&&e.date.startsWith('2027-')).map(e=>e.date),meetingDates[2027]);
  assert.equal(fedRequests,2);
 }finally{db.close();}
});

test('calendar client accepts only official Fed FOMC, keeps KST 2026 snapshot clock and three-star importance',()=>{
 const client=readFileSync(new URL('../app/market-calendar/market-calendar-client.tsx',import.meta.url),'utf8');
 assert.match(client,/item\.source==='fed_fomc'&&item\.id==='fomc'/);
 assert.match(client,/item\.id==='press'\|\|\(item\.id==='fomc'&&!fomcEvent\)/);
 assert.match(client,/fomcEvent&&row\.at&&usDay\(new Date\(row\.at\)\)===item\.date/);
 assert.match(client,/scheduledIds\.has\(`fomc:\$\{usDay\(new Date\(row\.at\)\)\}`\)/);
 assert.match(client,/item\.id==='fomc'&&\/잠정\|tentative\/i/);
 const publishedAt=new Date('2026-10-28T18:00:00Z');
 const dateOf=(timeZone)=>new Intl.DateTimeFormat('en-CA',{timeZone,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(publishedAt).reduce((parts,p)=>({...parts,[p.type]:p.value}),{});
 const et=dateOf('America/New_York'),kst=dateOf('Asia/Seoul');
 assert.equal(`${et.year}-${et.month}-${et.day}`,'2026-10-28');
 assert.equal(`${kst.year}-${kst.month}-${kst.day}`,'2026-10-29');
});


function missingFomcMonthUrl(month){
 const [year,number]=month.split('-');
 return RELEASE_SOURCES.fed_calendar.url
  .replace('{year}',year)
  .replace('{month}',names[Number(number)-1].toLowerCase());
}

function historicalFomcMonthlyFixture(month){
 const year=month.slice(0,4);
 const name=names[Number(month.slice(5))-1];

 const date=meetingDates[Number(year)]
  .find(value=>value.startsWith(month));

 if(!date)throw Error('TEST_MONTH_INVALID');

 const day=Number(date.slice(-2));

 const row=(clock,title,days,note='')=>
  '<div class="col-xs-2"><p>'+clock+'</p></div>'+
  '<div class="col-xs-7"><p>'+title+'</p>'+note+'</div>'+
  '<div class="col-xs-3"><p>'+days+'</p></div>';

 return '<div id="article" class="cal-nojs">'+
  '<h4>'+name+' '+year+'</h4>'+
  '<div class="cal-nojs__rowTitle">'+
  '<h4>FOMC Meetings</h4></div>'+
  row('2:00 p.m.','FOMC Meeting',day,
   '<p>Two-day meeting, '+name+' '+(day-1)+' - '+day+'</p>')+
  row('2:30 p.m.','FOMC Press Conference',day)+
  '<div class="cal-nojs__rowTitle">'+
  '<h4>Statistical Releases</h4></div>'+
  row('4:15 p.m.','G.5 - Foreign Exchange Rates','1')+
  '</div>';
}

test('FOMC historical month collection is bounded, persisted and replayed',async()=>{
 const db=localDatabase(':memory:');
 try{
  const store=publicFeedStore(db);
  await store.initialize();

  const now=Date.parse('2026-12-11T12:00:00Z');

  // Reproduce the verified production preimage:
  // October and December official raw inputs already exist.
  for(const month of ['2026-10','2026-12']){
   const sourceUrl=missingFomcMonthUrl(month);
   const text=historicalFomcMonthlyFixture(month);

   await store.writeInput(
    'release-calendar:fed_calendar:'+month,
    {text,sourceUrl},
    now-1000
   );

   const saved=await store.readInput(
    'release-calendar:fed_calendar:'+month
   );

   assert.equal(saved.body.text,text);
   assert.equal(saved.body.sourceUrl,sourceUrl);
  }


  const targets=[
   '2026-01','2026-03','2026-04',
   '2026-06','2026-07','2026-09'
  ];

  const urls=new Map(
   targets.map(month=>[
    missingFomcMonthUrl(month),month
   ])
  );

  const requested=[];
  let totalCalls=0;

  const fetchImpl=async url=>{
   totalCalls++;

   if(url===RELEASE_SOURCES.fed_fomc.url){
    return new Response(officialFixture);
   }

   if(urls.has(url)){
    const month=urls.get(url);
    requested.push(month);
    return new Response(
     historicalFomcMonthlyFixture(month)
    );
   }

   return new Response('Unavailable',{status:503});
  };

  const first=await collectReleaseCalendar(
   db,{now,fetchImpl}
  );

  assert.equal(first.providerRequests,totalCalls);
  assert.deepEqual(requested,targets.slice(0,3));
  assert.equal(first.fomcMonthCollection.providerRequests,3);
  assert.deepEqual(
   first.fomcMonthCollection.verified,
   targets.slice(0,3)
  );

  let output=(await store.readOutput(
   'release-calendar'
  )).body;

  let fomc=output.events.filter(
   event=>event.source==='fed_fomc'
  );

  assert.equal(
   fomc.filter(event=>event.releaseAt).length,5
  );

  assert.equal(
   fomc.find(event=>event.date==='2026-01-28').releaseAt,
   '2026-01-28T19:00:00.000Z'
  );

  assert.equal(
   fomc.find(event=>event.date==='2026-04-29').releaseAt,
   '2026-04-29T18:00:00.000Z'
  );

  for(const month of targets.slice(0,3)){
   const saved=await store.readInput(
    'release-calendar:fed_calendar:'+month
   );
   assert.equal(
    saved.body.sourceUrl,missingFomcMonthUrl(month)
   );
  }

  const beforeCache=totalCalls;

  const cached=await collectReleaseCalendar(db,{
   now:now+60000,fetchImpl
  });

  assert.equal(cached.status,'CACHED');
  assert.equal(cached.providerRequests,0);
  assert.equal(totalCalls,beforeCache);

  const second=await collectReleaseCalendar(db,{
   now:now+7*3600000,fetchImpl
  });

  assert.deepEqual(requested,targets);

  assert.deepEqual(
   second.fomcMonthCollection.verified,
   targets.slice(3)
  );

  output=(await store.readOutput(
   'release-calendar'
  )).body;

  fomc=output.events.filter(
   event=>event.source==='fed_fomc'
  );

  assert.equal(fomc.length,16);
  assert.equal(
   fomc.filter(event=>event.releaseAt).length,8
  );

  assert.ok(
   fomc.filter(event=>event.date.startsWith('2027-'))
    .every(event=>!event.releaseAt)
  );

  const third=await collectReleaseCalendar(db,{
   now:now+14*3600000,fetchImpl
  });

  assert.equal(
   third.fomcMonthCollection.providerRequests,
   0,
   JSON.stringify(third.fomcMonthCollection)
  );

  assert.deepEqual(requested,targets);

 }finally{
  db.close();
 }
});

test('failed FOMC historical months yield to later months during cooldown',async()=>{
 const db=localDatabase(':memory:');

 try{
  const store=publicFeedStore(db);
  await store.initialize();

  const now=Date.parse('2026-12-11T12:00:00Z');

  // Reproduce the verified production preimage:
  // October and December official raw inputs already exist.
  for(const month of ['2026-10','2026-12']){
   const sourceUrl=missingFomcMonthUrl(month);
   const text=historicalFomcMonthlyFixture(month);

   await store.writeInput(
    'release-calendar:fed_calendar:'+month,
    {text,sourceUrl},
    now-1000
   );

   const saved=await store.readInput(
    'release-calendar:fed_calendar:'+month
   );

   assert.equal(saved.body.text,text);
   assert.equal(saved.body.sourceUrl,sourceUrl);
  }


  const targets=[
   '2026-01','2026-03','2026-04',
   '2026-06','2026-07','2026-09'
  ];

  const urls=new Map(
   targets.map(month=>[
    missingFomcMonthUrl(month),month
   ])
  );

  const requested=[];

  const fetchImpl=async url=>{
   if(url===RELEASE_SOURCES.fed_fomc.url){
    return new Response(officialFixture);
   }

   if(urls.has(url)){
    const month=urls.get(url);
    requested.push(month);

    if(targets.slice(0,3).includes(month)){
     return new Response('Unavailable',{status:503});
    }

    return new Response(
     historicalFomcMonthlyFixture(month)
    );
   }

   return new Response('Unavailable',{status:503});
  };

  const first=await collectReleaseCalendar(
   db,{now,fetchImpl}
  );

  assert.deepEqual(
   first.fomcMonthCollection.failed,
   targets.slice(0,3)
  );

  assert.equal(first.fomcMonthCollection.providerRequests,3);

  const second=await collectReleaseCalendar(db,{
   now:now+7*3600000,fetchImpl
  });

  assert.deepEqual(
   second.fomcMonthCollection.verified,
   targets.slice(3)
  );

  assert.deepEqual(requested,targets);

  const third=await collectReleaseCalendar(db,{
   now:now+14*3600000,fetchImpl
  });

  assert.equal(
   third.fomcMonthCollection.providerRequests,
   0,
   JSON.stringify(third.fomcMonthCollection)
  );

  assert.deepEqual(requested,targets);

  const fourth=await collectReleaseCalendar(db,{
   now:now+25*3600000,fetchImpl
  });

  assert.deepEqual(
   fourth.fomcMonthCollection.failed,
   targets.slice(0,3)
  );

  assert.deepEqual(
   requested,[...targets,...targets.slice(0,3)]
  );

 }finally{
  db.close();
 }
});

test('FOMC historical month backfill permanently skips past-month 404 while still retrying 503 after 24h',async()=>{
 const db=localDatabase(':memory:');
 try{
  const store=publicFeedStore(db);await store.initialize();
  const now=Date.parse('2026-12-27T10:00:00Z');
  const requested=[];
  const fetchImpl=async url=>{
   if(url===RELEASE_SOURCES.fed_fomc.url)return new Response(officialFixture);
   if(url===missingFomcMonthUrl('2026-04')){requested.push('2026-04');return new Response('Not Found',{status:404});}
   if(url===missingFomcMonthUrl('2026-03')){requested.push('2026-03');return new Response('Unavailable',{status:503});}
   const match=/\/newsevents\/(20\d\d)-([a-z]+)\.htm/.exec(url);
   if(match){
    const idx=names.findIndex(n=>n.toLowerCase()===match[2]);
    const ym=`${match[1]}-${String(idx+1).padStart(2,'0')}`;
    if(ym<'2026-12')return new Response(historicalFomcMonthlyFixture(ym));
   }
   return new Response('Unavailable',{status:503});
  };
  await collectReleaseCalendar(db,{now,fetchImpl});
  assert.ok(requested.includes('2026-04'));
  assert.ok(requested.includes('2026-03'));
  const aprilAttempt=await store.readInput('release-calendar:fomc-month-attempt-r1:2026-04');
  assert.equal(aprilAttempt.body.permanentPast404,true);
  assert.equal(aprilAttempt.body.status,404);
  requested.length=0;
  await collectReleaseCalendar(db,{now:now+25*3600000,fetchImpl});
  assert.equal(requested.includes('2026-04'),false,'past 404 must not be re-fetched after 24h');
  assert.equal(requested.includes('2026-03'),true,'transient 503 must still retry after 24h');
 }finally{
  db.close();
 }
});

test('FOMC historical past-month 404 emits verified OPTIONAL_UNAVAILABLE assessment in same run while 503 does not',async()=>{
 const db=localDatabase(':memory:');
 try{
  const store=publicFeedStore(db);await store.initialize();
  const now=Date.parse('2026-12-27T10:00:00Z');
  const assessments=[];
  const fetchImpl=async url=>{
   if(url===RELEASE_SOURCES.fed_fomc.url)return new Response(officialFixture);
   if(url===missingFomcMonthUrl('2026-04'))return new Response('Not Found',{status:404});
   if(url===missingFomcMonthUrl('2026-03'))return new Response('Unavailable',{status:503});
   const match=/\/newsevents\/(20\d\d)-([a-z]+)\.htm/.exec(url);
   if(match){
    const idx=names.findIndex(n=>n.toLowerCase()===match[2]);
    const ym=`${match[1]}-${String(idx+1).padStart(2,'0')}`;
    return new Response(historicalFomcMonthlyFixture(ym));
   }
   return new Response('Unavailable',{status:503});
  };
  await collectReleaseCalendar(db,{now,fetchImpl,onResourceAssessment:v=>assessments.push(v)});
  const history=assessments.filter(a=>a.scope==='fed_fomc_history');
  assert.equal(history.length,1);
  assert.deepEqual(history[0],{
   version:1,
   scope:'fed_fomc_history',
   raw:{ok:0,failed:1,unknown:0,total:1},
   resource:'OPTIONAL_UNAVAILABLE',
   verified:{currentMonth:'2026-12',missingMonths:['2026-04'],optional404:1},
   optionalUnavailableRoutes:[{host:'www.federalreserve.gov',id:'11d13e7c560a77287ad8d8ada54af57b'}]
  });
 }finally{
  db.close();
 }
});
