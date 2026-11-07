// PC-local replay: existing official source snapshots only; no network.
import {parseReleaseCalendar,parseBlsAnnualCalendar,parseBlsBedNextRelease,RELEASE_SOURCES} from '../../lib/release-calendar.mjs';
import {EIA_SOURCE_URLS,parseEiaScheduleHtml,parseEiaWpsrCalendarJson} from '../../lib/eia-calendar.mjs';
import {CFTC_COT_URL,parseCftcCotHtml} from '../../lib/cftc-calendar.mjs';
import {TIC_RELEASE_DATES_URL,parseTicReleaseDatesHtml} from '../../lib/tic-calendar.mjs';
import {USDA_WASDE_URL,parseUsdaWasdeHtml} from '../../lib/usda-calendar.mjs';
import {NASS_CLOCK_URL,parseNassOfficialClocks} from '../../lib/market-calendar-usda-nass.mjs';
import {parseFomcMonthlyReleaseTimes} from '../../lib/release-calendar.mjs';
export function historicalReleaseTiming(body,raw,today){
 if(!Array.isArray(body?.events)||!Array.isArray(raw)||!/^20\d\d-\d\d-\d\d$/.test(today))throw Error('HISTORY_TIMING_INPUT_INVALID');
 const key=e=>[e.source,e.id,e.date].join('|');
 const times=new Map(),parsedInputs=new Set(),blocked=new Set(),failed=new Set();let parseFailures=0;const failureCounts={};
 const months=['january','february','march','april','may','june','july','august','september','october','november','december'];
 for(const row of raw){
  const annual=/^release-calendar:bls:annual:(20\d\d)$/.exec(row.feed_key);
  const bed=row.feed_key==='release-calendar:bls:bed';
  const census=/^release-calendar:census(?::(20\d\d))?$/.exec(row.feed_key);
  const fed=/^release-calendar:fed_calendar:(20\d\d)-(0[1-9]|1[0-2])$/.exec(row.feed_key);
  const eia=/^release-calendar:eia:(wpsr-json|wpsr-schedule|wngsr-schedule|steo-schedule|steo-next)$/.exec(row.feed_key);
  const extra=/^release-calendar:(cftc|tic|usda|fed)$/.exec(row.feed_key);
  const nass=row.feed_key==='release-calendar:usda_nass:ics';
  const source=nass?'usda_nass':annual||bed||row.feed_key==='release-calendar:bls'?'bls':row.feed_key==='release-calendar:bea'?'bea':census?'census':fed?'fed_calendar':eia?'eia':extra?extra[1]:null;
  if(!source){parseFailures++;continue;}
  try{
   const b=JSON.parse(row.body);
   let expected=annual?'https://www.bls.gov/schedule/'+annual[1]+'/home.htm':RELEASE_SOURCES[source].url;
   if(nass)expected=NASS_CLOCK_URL;
   if(bed)expected='https://www.bls.gov/news.release/cewbd.htm';
   if(eia)expected=EIA_SOURCE_URLS[eia[1]];
   if(source==='cftc')expected=CFTC_COT_URL;
   if(source==='tic')expected=TIC_RELEASE_DATES_URL;
   if(source==='usda')expected=USDA_WASDE_URL;
   if(census){
    if(!/^https:\/\/www\.census\.gov\/economic-indicators\/calendar-listview(?:-20\d\d)?\.html$/.test(b.sourceUrl))throw Error('HISTORY_ORIGIN_INVALID');
    // Match fetchCensusYear: the official generic list is a legitimate fallback.
    if(census[1]&&b.sourceUrl!==expected.replace('{year}',census[1])&&b.sourceUrl!==RELEASE_SOURCES.census.page)throw Error('HISTORY_ORIGIN_INVALID');
    expected=b.sourceUrl;
   }
   if(fed){
    const base='https://www.federalreserve.gov/newsevents/'+fed[1]+'-'+months[Number(fed[2])-1]+'.htm';
    if(b.sourceUrl!==base&&b.sourceUrl!==base+'?view=calendar')throw Error('HISTORY_ORIGIN_INVALID');
    expected=b.sourceUrl;
   }
   if(b.sourceUrl!==expected||typeof b.text!=='string'||b.text.length>(source==='cftc'?2*1024*1024:1000000))throw Error('HISTORY_ORIGIN_INVALID');
   const identity=row.feed_key+'\n'+b.sourceUrl+'\n'+b.text;
   if(parsedInputs.has(identity))continue;
   parsedInputs.add(identity);
   const parsed=nass?parseNassOfficialClocks(b.text):eia?(eia[1]==='wpsr-json'?parseEiaWpsrCalendarJson(b.text):parseEiaScheduleHtml(b.text,eia[1],{fromDate:'2025-01-01'})):source==='cftc'?parseCftcCotHtml(b.text):source==='tic'?parseTicReleaseDatesHtml(b.text):source==='usda'?parseUsdaWasdeHtml(b.text):bed?parseBlsBedNextRelease(b.text,{sourceUrl:b.sourceUrl}):annual?parseBlsAnnualCalendar(b.text,Number(annual[1])):parseReleaseCalendar(b.text,source,fed?{yearMonth:fed[1]+'-'+fed[2],sourceUrl:b.sourceUrl}:{});
   if(fed)parsed.push(...parseFomcMonthlyReleaseTimes(b.text,fed[1]+'-'+fed[2],{sourceUrl:b.sourceUrl}));
   for(const e of parsed){
    if((e.date>=today&&!eia&&!extra&&!census&&!fed&&source!=='bls')||(census?.[1]&&e.date.slice(0,4)!==census[1]))continue;
    const k=key(e);
    // An explicit date without a reliable clock in a Census/Fed observation
    // must not be silently replaced by a different vintage's clock.
    if(!e.releaseAt){if(census||fed||eia||extra)blocked.add(k);continue;}
    if(!times.has(k))times.set(k,new Set());
    times.get(k).add(e.releaseAt);
   }
  }catch(error){parseFailures++;failed.add(source);const code=/^(HISTORY_ORIGIN_INVALID|CALENDAR_EVENTS_EMPTY|CALENDAR_FORMAT_INVALID|FED_MONTH_OFFICIAL_HEADING_MISSING|FED_MONTH_EVENTS_EMPTY)$/.test(error?.message)?error.message:'SOURCE_PARSE_OTHER';const k=source+':'+code;failureCounts[k]=(failureCounts[k]??0)+1;}
 }
 if(parseFailures&&failed.size===0)return {body,updated:0,conflicts:0,parseFailures,status:'SOURCE_PARSE_FAILED'};
 let updated=0,conflicts=0,existingMismatch=0;
 const seen=new Set();
 const events=body.events.map(e=>{
  const k=key(e);if(seen.has(k))throw Error('HISTORY_DUPLICATE_EVENT');seen.add(k);
  if(failed.has(e.source)||blocked.has(k))return e;
  const t=times.get(k);
  if(!t)return e;
  if(t.size!==1){conflicts++;return e;}
  const releaseAt=[...t][0];
  if(e.releaseAt){if(e.releaseAt!==releaseAt)existingMismatch++;return e;}
  updated++;return {...e,releaseAt};
 });
 return {body:updated?{...body,events}:body,updated,conflicts,existingMismatch,parseFailures,failureCounts,status:updated?'RECOVERABLE':parseFailures?'SOURCE_PARSE_FAILED':'UNCHANGED'};
}
export async function planHistoricalReleaseTiming(db,body,{now=Date.now()}={}){
 const today=new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(now));
 const where="kind='input' AND (feed_key IN ('release-calendar:usda_nass:ics','release-calendar:bls','release-calendar:bls:bed','release-calendar:bea','release-calendar:cftc','release-calendar:tic','release-calendar:usda','release-calendar:fed','release-calendar:eia:wpsr-json','release-calendar:eia:wpsr-schedule','release-calendar:eia:wngsr-schedule','release-calendar:eia:steo-schedule','release-calendar:eia:steo-next') OR feed_key GLOB 'release-calendar:bls:annual:20[0-9][0-9]' OR feed_key='release-calendar:census' OR feed_key GLOB 'release-calendar:census:20[0-9][0-9]' OR feed_key GLOB 'release-calendar:fed_calendar:20[0-9][0-9]-[0-1][0-9]')";
 const size=await db.prepare('SELECT COUNT(*) AS n,COALESCE(SUM(length(body)),0) AS bytes FROM public_feed_snapshots_v1 WHERE '+where).first();
 if(size.n>2000||size.bytes>128*1024*1024)return {body,updated:0,status:'SOURCE_BOUND_STOP'};
 const raw=(await db.prepare('SELECT feed_key,body FROM public_feed_snapshots_v1 WHERE '+where).all()).results;
 return historicalReleaseTiming(body,raw,today);
}
export async function replayHistoricalReleaseTiming(db,store,{now=Date.now()}={}){
 const old=await store.readOutput('release-calendar');
 if(!old?.body?.events)return {status:'NO_OUTPUT',providerRequests:0};
 const result=await planHistoricalReleaseTiming(db,old.body,{now});
 const {body,...evidence}=result;
 if(result.updated){
  if(now<=old.storedAt)throw Error('HISTORY_TIMING_CLOCK_STOP');
  const latest=await store.readOutput('release-calendar');
  if(latest?.storedAt!==old.storedAt||JSON.stringify(latest.body)!==JSON.stringify(old.body))throw Error('HISTORY_TIMING_PREIMAGE_CHANGED');
  await store.writeOutput('release-calendar',body,now);
  const saved=await store.readOutput('release-calendar');
  if(saved?.storedAt!==now||JSON.stringify(saved.body)!==JSON.stringify(body))throw Error('HISTORY_TIMING_READBACK_FAILED');
 }
 return {...evidence,status:result.updated?'LOCAL_VERIFIED':result.status,providerRequests:0};
}
