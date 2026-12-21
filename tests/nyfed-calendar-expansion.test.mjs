import test from 'node:test';
import assert from 'node:assert/strict';
import {parseReleaseCalendar} from '../lib/release-calendar.mjs';
const parse=(month,body)=>parseReleaseCalendar('<h1>'+({3:'March',12:'December'}[month])+' 2026</h1><table>'+body+'</table>','nyfed',{year:2026,month,url:'https://www.newyorkfed.org/research/calendars/i-'+({3:'mar',12:'dec'}[month])+'26.html'});
const row=(day,body)=>'<tr><td>'+day+' '+body+'</td></tr>';
const cb='<a href="https://www.conference-board.org/">Consumer Confidence</a> (10:00)';
const rich='<a href="https://www.richmondfed.org/">Richmond Fed Survey of Manufacturing Activity</a> (10:00)';
test('winter official clocks and duplicate removal',()=>{
 const events=parse(12,row(22,cb+' '+rich+' '+cb));
 assert.equal(events.length,2);
 assert.deepEqual(events.map(e=>e.id),['cb-consumer-confidence','richmond-manufacturing']);
 assert.ok(events.every(e=>Date.parse(e.releaseAt)===Date.parse('2026-12-22T15:00:00Z')));
});
test('daylight saving official clocks',()=>{
 assert.equal(Date.parse(parse(3,row(24,cb))[0].releaseAt),Date.parse('2026-03-24T14:00:00Z'));
});
test('cancelled and missing clock excluded',()=>{
 assert.deepEqual(parse(12,row(22,'<del>'+cb+'</del> '+rich.replace(' (10:00)',''))),[]);
});
test('legacy events remain unchanged',()=>{
 const events=parse(12,row(4,'<a href="#">Global Supply Chain Pressure Index (GSCPI)</a> (10:00)')+row(7,'<a href="#">Survey of Consumer Expectations</a> (11:00)'));
 assert.deepEqual(events.map(e=>e.id),['nyfed-gscpi','nyfed-sce']);
 assert.ok(events.every(e=>!Object.hasOwn(e,'releaseAt')));
});

import {readFileSync} from 'node:fs';
test('winter release crosses Korean midnight',()=>{
 const event=parse(12,row(22,cb))[0];
 const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(event.releaseAt));
 const value=Object.fromEntries(parts.map(p=>[p.type,p.value]));
 assert.deepEqual([value.year,value.month,value.day,value.hour,value.minute],['2026','12','23','00','00']);
});
test('UI binds both new IDs to NYFED and uses KST date for official clocks',()=>{
 const ui=readFileSync(new URL('../app/market-calendar/market-calendar-client.tsx',import.meta.url),'utf8');
 assert.ok(ui.includes("const nyfedEvent=item.source==='nyfed'&&['nyfed-gscpi','nyfed-sce','cb-consumer-confidence','richmond-manufacturing'].includes(item.id)"));
 assert.ok(ui.includes("if(['eia-epm','nyfed-gscpi','nyfed-sce','cb-consumer-confidence','richmond-manufacturing'].includes(item.id)&&!eiaEpmEvent&&!nyfedEvent)continue;"));
 assert.ok(ui.includes('eventAt&&(cftcAt||ticAt||nyfedAt)?kstDay(new Date(eventAt))'));
});
