import test from 'node:test';import assert from 'node:assert/strict';
import {parseCftcCotHtml} from '../lib/cftc-calendar.mjs';
const months=['January','February','March','April','May','June','July','August','September','October','November','December'];
const page=tag=>'<html><p>Commitments of Traders reports released at 3:30 p.m. Eastern time.</p><h3>2026 Release Schedule</h3><table><thead><tr><'+tag+'>Month</'+tag+'><'+tag+'>Dates</'+tag+'></tr></thead><tbody>'+months.map(m=>'<tr><td>'+m+'</td><td>04</td><td>11</td></tr>').join('')+'</tbody></table></html>';
test('CFTC accepts official th header and legacy td without changing dates',()=>{const a=parseCftcCotHtml(page('th'));assert.equal(a.length,24);assert.deepEqual(a,parseCftcCotHtml(page('td')));assert.equal(a.at(-1).date,'2026-12-11');});
test('CFTC still rejects unrecognized or incomplete month data',()=>{assert.throws(()=>parseCftcCotHtml(page('th').replace('<td>January</td>','<td>Unknown</td>')),/CFTC_MONTH_ROW_UNRECOGNIZED/);assert.throws(()=>parseCftcCotHtml(page('th').replace('<td>December</td>','<td>November</td>')),/CFTC_DUPLICATE_MONTH/);assert.throws(()=>parseCftcCotHtml(page('th').replace('<td>04</td>','<td>99</td>')),/CFTC_INVALID_OR_DUPLICATE_DATE/);});
import {localDatabase} from '../scripts/pc-writer/local-db.mjs';
import {publicFeedStore} from '../worker/public-feed-store.mjs';
import {collectReleaseCalendar} from '../scripts/pc-writer/release-calendar.mjs';
import {CFTC_COT_URL} from '../lib/cftc-calendar.mjs';
test('old CFTC parser failure is retried alone once within six-hour cache',async()=>{
 const db=localDatabase(':memory:'),now=Date.parse('2026-12-08T05:00:00Z');
 try{
  const store=publicFeedStore(db);await store.initialize();
  await collectReleaseCalendar(db,{now,fetchImpl:async()=>new Response('unavailable',{status:503})});
  const previous=await store.readOutput('release-calendar');previous.body.sources.cftc.tableParserVersion=2;
  await store.writeOutput('release-calendar',previous.body,previous.storedAt);
  const calls=[];await collectReleaseCalendar(db,{now:now+1000,fetchImpl:async url=>{calls.push(url);assert.equal(url,CFTC_COT_URL);return new Response(page('th'));}});
  assert.deepEqual(calls,[CFTC_COT_URL]);const after=await store.readOutput('release-calendar');assert.equal(after.body.sources.cftc.status,'READY');assert.equal(after.body.sources.cftc.tableParserVersion,3);assert.deepEqual(after.body.sources.bls,previous.body.sources.bls);
  const cached=await collectReleaseCalendar(db,{now:now+2000,fetchImpl:async()=>{throw Error('UNEXPECTED_RETRY')}});assert.equal(cached.status,'CACHED');assert.equal(cached.providerRequests,0);
 }finally{db.close();}
});
test('CFTC accepts contiguous year-end partial suffix tables, h2/h4 headings, and page-level holiday footnotes',()=>{
 const partial='<html><p>Commitments of Traders reports released at 3:30 p.m. Eastern time.</p><h2>2026 Release Schedule</h2><table><tr><th>Month</th><th>Dates</th></tr><tr><td>December</td><td>04</td><td>11</td><td>18*</td></tr></table><h4>2027 Release Schedule</h4><table><tr><th>Month</th><th>Dates</th></tr>'+months.map(m=>'<tr><td>'+m+'</td><td>05</td></tr>').join('')+'</table><p>*Delayed release date due to a Federal holiday.</p></html>';
 const parsed=parseCftcCotHtml(partial);
 assert.equal(parsed.length,15);
 assert.equal(parsed[0].date,'2026-12-04');
 assert.match(parsed[2].title,/Holiday-delayed/);
 assert.equal(parsed.at(-1).date,'2027-12-05');
});
test('CFTC still rejects middle-month gaps, missing December, and missing holiday footnote',()=>{
 const missingMiddle='<html><p>Commitments of Traders reports released at 3:30 p.m. Eastern time.</p><h3>2026 Release Schedule</h3><table><tr><th>Month</th><th>Dates</th></tr><tr><td>October</td><td>02</td></tr><tr><td>December</td><td>04</td></tr></table></html>';
 assert.throws(()=>parseCftcCotHtml(missingMiddle),/CFTC_YEAR_MONTHS_INCOMPLETE/);
 const missingDec='<html><p>Commitments of Traders reports released at 3:30 p.m. Eastern time.</p><h3>2026 Release Schedule</h3><table><tr><th>Month</th><th>Dates</th></tr>'+months.slice(0,11).map(m=>'<tr><td>'+m+'</td><td>04</td></tr>').join('')+'</table></html>';
 assert.throws(()=>parseCftcCotHtml(missingDec),/CFTC_YEAR_MONTHS_INCOMPLETE/);
 const missingFootnote=page('th').replace('<td>04</td>','<td>04*</td>');
 assert.throws(()=>parseCftcCotHtml(missingFootnote),/CFTC_HOLIDAY_MARKER_EXPLANATION_MISSING/);
});
