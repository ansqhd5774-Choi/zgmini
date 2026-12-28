// R29 PC private earnings extension; R27 official events remain unchanged.
// No new task, DB table, forced collection or public vendor feed output.
import {RELEASE_CALENDAR_KEY,RELEASE_SOURCES,parseReleaseCalendar,parseBlsAnnualCalendar,parseBlsBedNextRelease,parseFomcAnnualCalendar,nyFedCalendarPages} from '../../lib/release-calendar.mjs';
import {EIA_SOURCE_URLS,parseEiaScheduleHtml,parseEiaWpsrCalendarJson} from '../../lib/eia-calendar.mjs';
import {USDA_WASDE_URL,parseUsdaWasdeHtml} from '../../lib/usda-calendar.mjs';
import {collectNassReportSchedule,collectNassOfficialClocks} from '../../lib/market-calendar-usda-nass.mjs';
import {CFTC_COT_URL,parseCftcCotHtml} from '../../lib/cftc-calendar.mjs';
import {TREASURY_CUSIP_XML_URL,parseTreasuryCusipXml} from '../../lib/treasury-calendar.mjs';
import {TREASURY_AUCTION_HISTORY_URL,fetchTreasuryAuctionHistoryPages} from '../../lib/treasury-auction-history-source.mjs';
import {TREASURY_DIRECT_HISTORY_URL,fetchTreasuryDirectAuctionHistory,parseTreasuryDirectAuctionRows} from '../../lib/treasury-auction-history-taws.mjs';
import {parseTreasuryAuctionHistoryRows,mergeTreasuryHistoryEvents} from '../../lib/treasury-auction-history.mjs';
import {TIC_RELEASE_DATES_URL,parseTicReleaseDatesHtml} from '../../lib/tic-calendar.mjs';
import {planHistoricalReleaseTiming,replayHistoricalReleaseTiming} from './release-calendar-history-timing.mjs';
import {getFomcMonthCollectionPlan} from './fomc-month-collection-plan.mjs';
import {publicFeedStore} from '../../worker/public-feed-store.mjs';
import {marketOperationalStore} from '../../worker/market-operational-store.mjs';
import {collectEarningsApiLocal,collectEarningsApiForwardLocal} from './earnings-api-local.mjs';
import {assessFedResource,assessFedHistoryResource,safeResourceAssessment} from '../../lib/collection-resource-assessment.mjs';

export function safeNyFedCalendarFailure(error){
 const code=error?.message;
 if(typeof code==='string'&&/^(?:CALENDAR_HTTP_[1-5]\d{2}|NYFED_REDIRECT_NOT_ALLOWED|CALENDAR_TOO_LARGE_OR_EMPTY|NYFED_[A-Z_]{1,60})$/.test(code))return code;
 if(error?.name==='TimeoutError'||error?.name==='AbortError')return 'NYFED_TIMEOUT';
 return 'NYFED_COLLECTION_FAILED';
}
export function optionalNyFedMonthUnpublished(page,current,code){
 return Number.isInteger(page?.year)&&Number.isInteger(page?.month)&&
  page.year*12+page.month===current?.year*12+current?.month+1&&
  ['CALENDAR_HTTP_404','CALENDAR_HTTP_410'].includes(code);
}
export function nyFedCalendarRedirectFailure(response,page){
 try{
  const target=new URL(response.headers.get('location'),page.url);
  if([301,302,303,307,308].includes(response.status)&&
   target.origin==='https://www.newyorkfed.org'&&target.pathname==='/errors/404'&&
   !target.search&&!target.hash&&!target.username&&!target.password)return 'CALENDAR_HTTP_404';
 }catch{/* Unknown redirects remain blocked and are never followed. */}
 return 'NYFED_REDIRECT_NOT_ALLOWED';
}

const requestHeaders={'user-agent':'ZGMINI/1.0 (+https://zgmini.kr/about/)'};
const isoYear=(date,year)=>date.startsWith(String(year)+'-');
const monthName=['january','february','march','april','may','june','july','august','september','october','november','december'];
const TREASURY_FAILURE_CODE=/^TREASURY_(?:HTTP_[1-5]\d{2}|REDIRECT_NOT_ALLOWED|XML_TOO_LARGE_OR_EMPTY|OFFICIAL_XML_INVALID|RELEASE_ENTRIES_MISSING|ENTRY_SECTIONS_MISSING|ENTRY_FIELD_INVALID|DATES_UNAVAILABLE|STORED_DATES_UNAVAILABLE|DUPLICATE_CUSIP_DATE|FROM_DATE_INVALID|TIMEOUT|FETCH_FAILED|COLLECTION_FAILED)$/;
const TREASURY_HISTORY_FAILURE_CODE=/^TREASURY_HISTORY_(?:HTTP_[1-5]\d{2}|WINDOW_INVALID|PAGE_INVALID|CLIENT_INVALID|TIMEOUT|FETCH_FAILED|REDIRECT_NOT_ALLOWED|CONTENT_TYPE_INVALID|PAGE_TOO_LARGE|BODY_READ_FAILED|JSON_INVALID|PAGE_META_INVALID|PAGE_COUNT_MISMATCH|ROW_KEY_INVALID|PAGE_DUPLICATE|TOTAL_MISMATCH|READBACK_INVALID|ROWS_INVALID|ROW_INVALID|CUSIP_INVALID|AUCTION_DATE_INVALID|ANNOUNCEMENT_DATE_INVALID|REOPENING_INVALID|EVENT_CONFLICT|COLLECTION_FAILED)$/;
const TREASURY_TAWS_FAILURE_CODE=/^TREASURY_TAWS_(?:HTTP_[1-5]\d{2}|WINDOW_INVALID|CLIENT_INVALID|TIMEOUT|FETCH_FAILED|REDIRECT_NOT_ALLOWED|CONTENT_TYPE_INVALID|TOO_LARGE|BODY_READ_FAILED|JSON_INVALID|ROWS_INVALID|ROW_INVALID|AUCTION_DATE_INVALID|RESULT_INVALID|CUSIP_INVALID|CHRONOLOGY_INVALID|TYPE_INVALID|REOPENING_INVALID|TERM_INVALID|DUPLICATE_AUCTION|AWARDED_DATES_MISSING|READBACK_INVALID)$/;


// Only bounded, non-sensitive codes are returned to the existing PC-local
// collection report. The public calendar source contract stays unchanged.
const safeTreasuryFailureCode=error=>{
 const code=typeof error?.message==='string'?error.message:'';
 if(/^TREASURY_HTTP_[1-5]\d{2}$/.test(code))return code;
 if(/^TREASURY_(?:REDIRECT_NOT_ALLOWED|XML_TOO_LARGE_OR_EMPTY|OFFICIAL_XML_INVALID|RELEASE_ENTRIES_MISSING|ENTRY_SECTIONS_MISSING|ENTRY_FIELD_INVALID|DATES_UNAVAILABLE|STORED_DATES_UNAVAILABLE|DUPLICATE_CUSIP_DATE|FROM_DATE_INVALID)$/.test(code))return code;
 if(error?.name==='TimeoutError'||error?.name==='AbortError')return 'TREASURY_TIMEOUT';
 if(error?.name==='TypeError')return 'TREASURY_FETCH_FAILED';
 return 'TREASURY_COLLECTION_FAILED';
};

const safeTreasuryHistoryFailureCode=error=>{
 const code=typeof error?.message==='string'?error.message:'';
 return TREASURY_HISTORY_FAILURE_CODE.test(code)||TREASURY_TAWS_FAILURE_CODE.test(code)?
  code:'TREASURY_HISTORY_COLLECTION_FAILED';
};

async function fetchEiaPart({store,key,kind,now,fetchImpl,countRequest}){
 const url=EIA_SOURCE_URLS[kind];
 if(!url)throw Error('EIA_KIND_UNSUPPORTED');
 countRequest();
 const response=await fetchImpl(url,{signal:AbortSignal.timeout(15000),headers:requestHeaders});
 if(!response.ok)throw Error('EIA_HTTP_'+response.status);
 if(response.url&&response.url!==url)throw Error('EIA_REDIRECT_NOT_ALLOWED');
 const input=await response.text();
 if(!input||input.length>1000000)throw Error('EIA_SOURCE_TOO_LARGE_OR_EMPTY');
 const parse=text=>kind==='wpsr-json'?parseEiaWpsrCalendarJson(text):
  parseEiaScheduleHtml(text,kind,{fromDate:'2025-01-01'});
 if(!parse(input).length)throw Error('EIA_NO_OFFICIAL_DATES');
 const inputKey=key+':eia:'+kind;
 await store.writeInput(inputKey,{text:input,sourceUrl:url},now);
 const stored=await store.readInput(inputKey);
 const observed=parse(stored.body.text);
 if(!observed.length)throw Error('EIA_STORED_DATES_EMPTY');
 return observed;
}

async function collectEiaSource({store,key,now,fetchImpl,countRequest,previous}){
 const required=[['wpsr-json','eia-wpsr'],['wngsr-schedule','eia-wngsr'],['steo-schedule','eia-steo']];
 const fallback={'wpsr-json':'wpsr-schedule','steo-schedule':'steo-next'};
 const covered=[],missing=[],all=[];
 const today=new Date(now).toISOString().slice(0,10);
 for(const [kind,id] of required){
  let live=[],ok=false;
  try{
   live=await fetchEiaPart({store,key,kind,now,fetchImpl,countRequest});
   covered.push(kind);ok=true;
  }catch{
   missing.push(kind);
   if(fallback[kind]){
    try{live=await fetchEiaPart({store,key,kind:fallback[kind],now,fetchImpl,countRequest});}
    catch{ /* The current official fallback is optional, never synthetic. */ }
   }
  }
  const historic=(previous?.body?.events??[]).filter(e=>e.source==='eia'&&e.id===id&&(ok?e.date<today:true));
  // On failure, keep earlier future observations and merge any official
  // exception/next-release fallback; on success, latest official data wins.
  const combined=[...historic,...live];
  all.push(...new Map(combined.map(e=>[e.id+':'+e.date,e])).values());
 }
 const status=covered.length===required.length?'READY':covered.length?'PARTIAL':'SOURCE_FAILED';
 return {events:all,state:{status,checkedAt:status==='READY'?new Date(now).toISOString():
   previous?.body?.sources?.eia?.checkedAt??null,
  attemptedAt:new Date(now).toISOString(),sourceUrl:RELEASE_SOURCES.eia.page,
  coveredParts:covered,missingParts:missing}};
}

async function collectUsdaSource({store,key,now,fetchImpl,countRequest,previous}){
 const url=USDA_WASDE_URL;
 countRequest();
 const response=await fetchImpl(url,{signal:AbortSignal.timeout(15000),headers:requestHeaders});
 if(!response.ok)throw Error('USDA_HTTP_'+response.status);
 if(response.url&&response.url!==url)throw Error('USDA_REDIRECT_NOT_ALLOWED');
 const html=await response.text();
 if(!html||html.length>1000000)throw Error('USDA_SOURCE_TOO_LARGE_OR_EMPTY');
 const official=parseUsdaWasdeHtml(html,{fromDate:'2025-01-01'});
 if(!official.length)throw Error('USDA_DATES_UNAVAILABLE');
 const inputKey=key+':usda';
 await store.writeInput(inputKey,{text:html,sourceUrl:url},now);
 const stored=await store.readInput(inputKey);
 const observed=parseUsdaWasdeHtml(stored.body.text,{fromDate:'2025-01-01'});
 if(!observed.length)throw Error('USDA_STORED_DATES_UNAVAILABLE');
 const nowDay=new Date(now).toISOString().slice(0,10);
 const coveredYears=new Set(observed.map(e=>e.date.slice(0,4)));
 const preserved=(previous?.body?.events??[]).filter(e=>e.source==='usda'&&
  (e.date<nowDay||!coveredYears.has(e.date.slice(0,4))));
 const events=[...new Map([...preserved,...observed].map(e=>[e.id+':'+e.date,e])).values()];
 return {events,state:{status:'READY',checkedAt:new Date(now).toISOString(),sourceUrl:url,
  coveredYears:[...coveredYears].sort()}};
}

async function collectCftcSource({store,key,now,fetchImpl,countRequest,previous}){
 const url=CFTC_COT_URL;
 countRequest();
 const response=await fetchImpl(url,{signal:AbortSignal.timeout(15000),headers:requestHeaders});
 if(!response.ok)throw Error('CFTC_HTTP_'+response.status);
 if(response.url&&response.url!==url)throw Error('CFTC_REDIRECT_NOT_ALLOWED');
 const html=await response.text();
 if(!html||html.length>2*1024*1024)throw Error('CFTC_SOURCE_TOO_LARGE_OR_EMPTY');
 const official=parseCftcCotHtml(html,{fromDate:'2025-01-01'});
 if(!official.length)throw Error('CFTC_DATES_UNAVAILABLE');
 const inputKey=key+':cftc';
 await store.writeInput(inputKey,{text:html,sourceUrl:url},now);
 const saved=await store.readInput(inputKey);
 const observed=parseCftcCotHtml(saved.body.text,{fromDate:'2025-01-01'});
 if(!observed.length)throw Error('CFTC_STORED_DATES_UNAVAILABLE');
 const nowDay=new Date(now).toISOString().slice(0,10);
 const coveredYears=new Set(observed.map(e=>e.date.slice(0,4)));
 const preserved=(previous?.body?.events??[]).filter(e=>e.source==='cftc'&&
  (e.date<nowDay||!coveredYears.has(e.date.slice(0,4))));
 const events=[...new Map([...preserved,...observed].map(e=>[e.id+':'+e.date,e])).values()];
 return {events,state:{status:'READY',checkedAt:new Date(now).toISOString(),sourceUrl:url,
  coveredYears:[...coveredYears].sort(),tableParserVersion:3}};
}

async function collectTreasurySource({store,privateStore,key,now,fetchImpl,countRequest,previous}){
 const url=TREASURY_CUSIP_XML_URL;
 let observed=[],weeklyReady=false,weeklyFailureCode=null;
 try{
  countRequest();
  const response=await fetchImpl(url,{signal:AbortSignal.timeout(15000),headers:requestHeaders});
  if(!response.ok)throw Error('TREASURY_HTTP_'+response.status);
  if(response.url&&response.url!==url)throw Error('TREASURY_REDIRECT_NOT_ALLOWED');
  const xml=await response.text();
  if(!xml||xml.length>3*1024*1024)throw Error('TREASURY_XML_TOO_LARGE_OR_EMPTY');
  const official=parseTreasuryCusipXml(xml,{fromDate:'2025-01-01'});
  if(!official.length)throw Error('TREASURY_DATES_UNAVAILABLE');
  const inputKey=key+':treasury';
  await store.writeInput(inputKey,{text:xml,sourceUrl:url},now);
  const saved=await store.readInput(inputKey);
  observed=parseTreasuryCusipXml(saved.body.text,{fromDate:'2025-01-01'});
  if(!observed.length)throw Error('TREASURY_STORED_DATES_UNAVAILABLE');
  weeklyReady=true;
 }catch(error){
  // A rotating weekly feed must not prevent the independent annual auction
  // history from being collected. Preserve previous weekly dates on failure.
  observed=[];
  weeklyFailureCode=safeTreasuryFailureCode(error);
 }
 const today=new Date(now).toISOString().slice(0,10);
 const observedIds=new Set(observed.map(e=>e.id));
 // This is a rotating weekly release: older still-upcoming auctions may no
 // longer appear in the current batch, and must not vanish from the calendar.
 // Same CUSIP+kind in the new batch supersedes its prior future date.
 const older=(previous?.body?.events??[]).filter(e=>e.source==='treasury'&&
  (e.date<today||!observedIds.has(e.id)));
 let history=[],historyReady=false,historyFailureCode=null;
 const fromDate=new Date(Date.parse(today+'T00:00:00Z')-364*86400000).toISOString().slice(0,10);
 try{
  // Full awarded history takes one TA_WS query. Its issue-date search has an
  // extended endDate, but normalization only uses the requested auction days.
  const fetched=await fetchTreasuryDirectAuctionHistory({fromDate,toDate:today,fetchImpl,countRequest});
  const historyKey=key+':treasury:taws';
  // The ~3MB original JSON exceeds publicFeedStore's single-input limit.
  // Reuse the existing compressed, private PC input store instead of adding
  // a table or sending the supplier's original rows to public D1.
  await privateStore.writeInput(historyKey,{text:fetched.text,sourceUrl:TREASURY_DIRECT_HISTORY_URL,
   fromDate,toDate:today,awardedCount:fetched.awardedCount},now);
  const saved=await privateStore.readInput(historyKey);
  if(saved?.storedAt!==now||saved.body?.fromDate!==fromDate||
   saved.body?.toDate!==today||saved.body?.sourceUrl!==TREASURY_DIRECT_HISTORY_URL||
   saved.body?.awardedCount!==fetched.awardedCount||saved.body?.text!==fetched.text)
   throw Error('TREASURY_TAWS_READBACK_INVALID');
  let raw;
  try{raw=JSON.parse(saved.body.text);}catch{throw Error('TREASURY_TAWS_READBACK_INVALID');}
  const rows=parseTreasuryDirectAuctionRows(raw,{fromDate,toDate:today});
  if(rows.length!==fetched.awardedCount)throw Error('TREASURY_TAWS_READBACK_INVALID');
  history=parseTreasuryAuctionHistoryRows(rows,{fromDate,toDate:today});
  historyReady=true;
 }catch(error){
  // FiscalData can preserve some history, but its published data lagged the
  // official auction results by 21 auctions on 2026-11-09. Never mark this
  // incomplete fallback READY or overwrite the original TA_WS failure code.
  historyFailureCode=safeTreasuryHistoryFailureCode(error);
  try{
   const fetched=await fetchTreasuryAuctionHistoryPages({fromDate,toDate:today,fetchImpl,countRequest});
   const savedRows=[];
   for(const page of fetched.pages){
    const historyKey=`${key}:treasury:history:page:${page.number}`;
    await store.writeInput(historyKey,{text:page.text,sourceUrl:TREASURY_AUCTION_HISTORY_URL,
     fromDate,toDate:today,pageNumber:page.number},now);
    const saved=await store.readInput(historyKey);
    if(saved?.storedAt!==now||saved.body?.fromDate!==fromDate||
     saved.body?.toDate!==today||saved.body?.pageNumber!==page.number||
     saved.body?.text!==page.text)throw Error('TREASURY_HISTORY_READBACK_INVALID');
    let parsed;
    try{parsed=JSON.parse(saved.body.text);}catch{throw Error('TREASURY_HISTORY_READBACK_INVALID');}
    if(!Array.isArray(parsed?.data)||parsed.data.length!==page.count||
     Number(parsed?.meta?.count)!==page.count||
     Number(parsed?.meta?.['total-count'])!==fetched.totalCount||
     Number(parsed?.meta?.['total-pages'])!==fetched.pageCount)
     throw Error('TREASURY_HISTORY_READBACK_INVALID');
    savedRows.push(...parsed.data);
   }
   if(savedRows.length!==fetched.totalCount)throw Error('TREASURY_HISTORY_READBACK_INVALID');
   history=parseTreasuryAuctionHistoryRows(savedRows,{fromDate,toDate:today});
  }catch{ /* The previous valid calendar and current weekly release survive. */ }
  // Only bounded, non-sensitive error codes are preserved in a PC-local lane.
  try{await store.writeInput(key+':treasury:history:failure-code-r1',
   {version:1,code:historyFailureCode},now);}catch{}
 }
 // Current weekly release wins same-ID/date title conflicts. A successful
 // official annual reread supersedes an older saved title for the same event;
 // on partial fallback, keep the last valid older title instead.
 const officialKeys=new Set(historyReady?history.map(e=>e.id+':'+e.date):[]);
 const retainedOlder=older.filter(e=>!officialKeys.has(e.id+':'+e.date));
 const events=mergeTreasuryHistoryEvents([...observed,...retainedOlder],history);
 const status=weeklyReady&&historyReady?'READY':
  weeklyReady||historyReady||history.length?'PARTIAL':'SOURCE_FAILED';
 return {events,state:{status,
  checkedAt:status==='SOURCE_FAILED'?previous?.body?.sources?.treasury?.checkedAt??null:
   new Date(now).toISOString(),
  ...(weeklyFailureCode?{attemptedAt:new Date(now).toISOString()}:{}),
  sourceUrl:RELEASE_SOURCES.treasury.page,
  ...(weeklyReady?{coveredCusips:[...new Set(observed.map(e=>e.id.split('-').at(-1)))].length}:{})},
  ...(weeklyFailureCode?{weeklyFailureCode}:{}),
  ...(historyFailureCode?{historyFailureCode}:{})};
}

async function collectTicSource({store,key,now,fetchImpl,countRequest,previous}){
 const url=TIC_RELEASE_DATES_URL;
 countRequest();
 const response=await fetchImpl(url,{signal:AbortSignal.timeout(15000),redirect:'error',headers:requestHeaders});
 if(!response.ok)throw Error('TIC_HTTP_'+response.status);
 if(response.url&&response.url!==url)throw Error('TIC_REDIRECT_NOT_ALLOWED');
 if(!/^text\/html\b/i.test(response.headers?.get('content-type')??''))throw Error('TIC_CONTENT_TYPE_INVALID');
 const html=await response.text();
 if(!html||html.length>3*1024*1024)throw Error('TIC_HTML_TOO_LARGE_OR_EMPTY');
 const official=parseTicReleaseDatesHtml(html,{fromDate:'2025-01-01'});
 if(!official.length)throw Error('TIC_DATES_UNAVAILABLE');
 const inputKey=key+':tic';
 await store.writeInput(inputKey,{text:html,sourceUrl:url},now);
 const saved=await store.readInput(inputKey);
 const observed=parseTicReleaseDatesHtml(saved.body.text,{fromDate:'2025-01-01'});
 if(!observed.length)throw Error('TIC_STORED_DATES_UNAVAILABLE');
 const today=new Date(now).toISOString().slice(0,10);
 const observedIds=new Set(observed.map(e=>e.id));
 const coveredYears=new Set(observed.map(e=>e.id.match(/-20\d\d-\d\d$/)?.[0].slice(1,5)));
 const older=(previous?.body?.events??[]).filter(e=>e.source==='tic'&&
  (e.date<today||(!observedIds.has(e.id)&&!coveredYears.has(e.date.slice(0,4)))));
 const events=[...new Map([...older,...observed].map(e=>[e.id+':'+e.date,e])).values()];
 return {events,state:{status:'READY',checkedAt:new Date(now).toISOString(),sourceUrl:url,
  coveredYears:[...coveredYears].sort(),eventCount:observed.length}};
}

async function collectMissingFomcMonths({
 db,store,key,events,now,fetchImpl,countRequest
}){
 const report={
  status:'UNCHANGED',
  planned:[],
  verified:[],
  failed:[],
  past404Months:[],
  providerRequests:0
 };
 const prefix=key+':fed_calendar:';
 const attemptPrefix=key+':fomc-month-attempt-r1:';
 const cooldownMs=24*3600000;

 try{
  const inputs=(await db.prepare(
   "SELECT DISTINCT feed_key FROM public_feed_snapshots_v1 "+
   "WHERE kind='input' AND feed_key GLOB ?"
  ).bind(prefix+'20[0-9][0-9]-[0-1][0-9]').all()).results;

  const collectedMonths=new Set(
   inputs.map(row=>row.feed_key.slice(-7))
  );

  const currentDate=new Intl.DateTimeFormat('en-CA',{
   timeZone:'America/New_York',
   year:'numeric',
   month:'2-digit',
   day:'2-digit'
  }).format(new Date(now));
  const currentMonth=currentDate.slice(0,7);

  const cooldowns=(await db.prepare(
   "SELECT feed_key,stored_at,body FROM public_feed_snapshots_v1 "+
   "WHERE kind='input' AND snapshot_key='current' "+
   "AND feed_key GLOB ?"
  ).bind(
   attemptPrefix+'20[0-9][0-9]-[0-1][0-9]'
  ).all()).results;

  for(const row of cooldowns){
   const monthKey=row.feed_key.slice(-7);
   const age=now-Number(row.stored_at);
   let parsed=null;
   try{parsed=typeof row.body==='string'?JSON.parse(row.body):row.body;}catch{}
   if(age<cooldownMs||(parsed?.permanentPast404===true&&monthKey<currentMonth)){
    collectedMonths.add(monthKey);
   }
  }

  const months=getFomcMonthCollectionPlan(events,{
   currentDate,
   collectedMonths,
   maxMonths:3,
   includeFuture:false
  });

  report.planned=months;

  for(const month of months){
   const attemptRecordId=attemptPrefix+month;
   const receipt={month,status:null};

   try{
    await store.writeInput(
     attemptRecordId,
     {version:1,month},
     now
    );

    const savedAttempt=await store.readInput(attemptRecordId);

    if(
     savedAttempt?.storedAt!==now||
     savedAttempt?.body?.month!==month||
     savedAttempt?.body?.version!==1
    ){
     throw Error('FOMC_MONTH_ATTEMPT_READBACK_FAILED');
    }

    await fetchFedMonth({
     store,
     key,
     source:'fed_calendar',
     spec:RELEASE_SOURCES.fed_calendar,
     month,
     now,
     fetchImpl,
     countRequest:()=>{
      report.providerRequests++;
      countRequest();
     },
     receipt
    });

    if(receipt.inputVerified!==true){
     throw Error('FOMC_MONTH_INPUT_READBACK_FAILED');
    }

    report.verified.push(month);

   }catch{
    if(receipt.status===404&&month<currentMonth){
     report.past404Months.push(month);
     try{
      await store.writeInput(
       attemptRecordId,
       {version:1,month,status:404,permanentPast404:true},
       now
      );
     }catch{}
    }
    report.failed.push(month);
   }
  }

  report.status=report.failed.length
   ?'PARTIAL'
   :report.verified.length
    ?'COLLECTED'
    :'UNCHANGED';

 }catch{
  report.status='COLLECTION_PLAN_FAILED';
 }

 return report;
}

async function fetchFedMonth({store,key,source,spec,month,now,fetchImpl,countRequest,receipt}){
 const [year,number]=month.split('-').map(Number);
 const url=spec.url.replace('{year}',String(year)).replace('{month}',monthName[number-1]);
 countRequest();
 const response=await fetchImpl(url,{signal:AbortSignal.timeout(15000),headers:requestHeaders});
 if(receipt)receipt.status=response.status;
 if(!response.ok)throw Error('CALENDAR_HTTP_'+response.status);
 const text=await response.text();
 if(!text||text.length>1000000)throw Error('CALENDAR_TOO_LARGE_OR_EMPTY');
 const options={yearMonth:month,sourceUrl:url};
 const observed=parseReleaseCalendar(text,source,options);
 if(!observed.length)throw Error('FED_MONTH_EVENTS_EMPTY');
 const inputKey=key+':'+source+':'+month;
 await store.writeInput(inputKey,{text,sourceUrl:url},now);
 const saved=await store.readInput(inputKey);
 const events=parseReleaseCalendar(saved.body.text,source,options);
 if(!events.length)throw Error('FED_MONTH_STORED_EVENTS_EMPTY');
 if(receipt){receipt.inputVerified=saved?.storedAt===now&&saved?.body?.text===text&&saved?.body?.sourceUrl===url;receipt.eventCount=events.length;}
 return events;
}

// Keep the legacy current-year input key; next-year raw observations have their
// own key. An empty/incorrect-year HTML fallback must not overwrite valid input.
function censusDiagnosticCode(error){
 const message=typeof error?.message==='string'?error.message:'';
 const http=/^CALENDAR_HTTP_([1-5]\d\d)$/.exec(message);
 if(http)return 'HTTP_'+http[1];
 if(error?.name==='TimeoutError'||error?.name==='AbortError')return 'REQUEST_TIMEOUT_OR_ABORT';
 if(message==='CALENDAR_YEAR_EVENTS_EMPTY')return 'YEAR_EVENTS_EMPTY_OR_WRONG_YEAR';
 if(message==='CALENDAR_TOO_LARGE')return 'SOURCE_TOO_LARGE';
 if(message==='CALENDAR_STORED_YEAR_EVENTS_EMPTY')return 'STORED_EVENTS_EMPTY';
 if(message.startsWith('CALENDAR_'))return 'SOURCE_PARSE_OR_FORMAT_FAILED';
 if(error instanceof TypeError)return 'NETWORK_OR_RESPONSE_ERROR';
 return 'SOURCE_UNCLASSIFIED';
}
async function saveCensusPrivateDiagnostic(store,key,year,now,status,attempts){
 // Private input only. Failure to save a diagnostic cannot block official data.
 try{await store.writeInput(key+':census:diagnostic:'+year,
  {year,status,attempts,attemptedAt:new Date(now).toISOString()},now);}catch{}
}

async function fetchCensusYear({store,key,source,spec,year,now,fetchImpl,countRequest}){
 const annual=spec.url.replace('{year}',String(year));
 const urls=[...new Set([annual,spec.page])];
 const attempts=[];
 for(const [index,url] of urls.entries()){
  try{
   countRequest();
   const response=await fetchImpl(url,{signal:AbortSignal.timeout(15000),headers:requestHeaders});
   if(!response.ok)throw Error('CALENDAR_HTTP_'+response.status);
   const text=await response.text();
   if(text.length>1000000)throw Error('CALENDAR_TOO_LARGE');
   const candidates=parseReleaseCalendar(text,source).filter(event=>isoYear(event.date,year));
   if(!candidates.length)throw Error('CALENDAR_YEAR_EVENTS_EMPTY');
   const inputKey=year===new Date(now).getUTCFullYear()?key+':'+source:key+':'+source+':'+year;
   await store.writeInput(inputKey,{text,sourceUrl:url},now);
   const saved=await store.readInput(inputKey);
   const events=parseReleaseCalendar(saved.body.text,source).filter(event=>isoYear(event.date,year));
   if(!events.length)throw Error('CALENDAR_STORED_YEAR_EVENTS_EMPTY');
   await saveCensusPrivateDiagnostic(store,key,year,now,attempts.length?'READY_WITH_FALLBACK':'READY',attempts);
   return events;
  }catch(error){
   // Only static endpoint role and allowlisted error category are stored.
   attempts.push({endpoint:index===0?'annual':'official-list',code:censusDiagnosticCode(error)});
  }
 }
 await saveCensusPrivateDiagnostic(store,key,year,now,'SOURCE_FAILED',attempts);
 throw Error('CENSUS_OFFICIAL_YEAR_UNAVAILABLE');
}

// One official HTTP request collects each entire BLS calendar year. The
// installed ICS feed remains first-class; annual pages only fill its gaps.
async function fetchBlsAnnualYear({store,key,year,now,fetchImpl,countRequest}){
 const url=`https://www.bls.gov/schedule/${year}/home.htm`;
 countRequest();
 const response=await fetchImpl(url,{signal:AbortSignal.timeout(15000),headers:requestHeaders});
 if(!response.ok)throw Error('BLS_ANNUAL_HTTP_'+response.status);
 if(response.url&&response.url!==url)throw Error('BLS_ANNUAL_REDIRECT_NOT_ALLOWED');
 const text=await response.text();
 if(!text||text.length>1000000)throw Error('BLS_ANNUAL_SOURCE_TOO_LARGE_OR_EMPTY');
 parseBlsAnnualCalendar(text,year,{sourceUrl:url});
 const inputKey=`${key}:bls:annual:${year}`;
 await store.writeInput(inputKey,{text,sourceUrl:url},now);
 const saved=await store.readInput(inputKey);
 return parseBlsAnnualCalendar(saved.body.text,year,{sourceUrl:url});
}

async function fetchBlsBed({store,key,now,fetchImpl,countRequest}){
 const url='https://www.bls.gov/news.release/cewbd.htm';
 countRequest();
 const response=await fetchImpl(url,{signal:AbortSignal.timeout(15000),headers:requestHeaders});
 if(!response.ok)throw Error('BLS_BED_HTTP_'+response.status);
 if(response.url&&response.url!==url)throw Error('BLS_BED_REDIRECT_NOT_ALLOWED');
 const text=await response.text();
 if(!text||text.length>1000000)throw Error('BLS_BED_SOURCE_TOO_LARGE_OR_EMPTY');
 parseBlsBedNextRelease(text,{sourceUrl:url});
 await store.writeInput(`${key}:bls:bed`,{text,sourceUrl:url},now);
 const saved=await store.readInput(`${key}:bls:bed`);
 return parseBlsBedNextRelease(saved.body.text,{sourceUrl:url});
}

async function collectBlsSource({store,key,spec,year,now,fetchImpl,countRequest,previous}){
 const annual=[],coveredYears=[],missingYears=[];
 let ics=[],icsReady=false;
 try{
  countRequest();
  const response=await fetchImpl(spec.url,{signal:AbortSignal.timeout(15000),headers:requestHeaders});
  if(!response.ok)throw Error('BLS_ICS_HTTP_'+response.status);
  const text=await response.text();
  if(!text||text.length>1000000)throw Error('BLS_ICS_SOURCE_TOO_LARGE_OR_EMPTY');
  parseReleaseCalendar(text,'bls');
  await store.writeInput(`${key}:bls`,{text,sourceUrl:spec.url},now);
  const saved=await store.readInput(`${key}:bls`);
  ics=parseReleaseCalendar(saved.body.text,'bls');
  icsReady=true;
 }catch{ /* Annual official pages can still be used when ICS is unavailable. */ }
 for(const requestedYear of [year,year+1]){
  try{
   annual.push(...await fetchBlsAnnualYear({store,key,year:requestedYear,now,fetchImpl,countRequest}));
   coveredYears.push(requestedYear);
  }catch{missingYears.push(requestedYear);}
 }
 let bed=[];
 try{bed=await fetchBlsBed({store,key,now,fetchImpl,countRequest});}catch{}
 if(!icsReady&&!coveredYears.length&&!bed.length)throw Error('BLS_ALL_OFFICIAL_SOURCES_UNAVAILABLE');
 const verifiedYears=new Set(coveredYears);
 const today=new Date(now).toISOString().slice(0,10);
 // BED is independently announced and must survive a transient news-page
 // failure even when the annual calendar for that year was refreshed.
 const preserved=(previous?.body?.events??[]).filter(e=>{
  if(e.source!=='bls')return false;
  // An updated official BED announcement supersedes an old *future* date.
  // Keep historical BED observations, or all dates if today's fetch failed.
  if(e.id==='bls-business-employment-dynamics')return !bed.length||e.date<today;
  const eventYear=Number(e.date.slice(0,4));
  // A partial future ICS feed does not prove the whole future year complete.
  if(!verifiedYears.has(eventYear))return !icsReady||eventYear>=year+1;
  // A full-year page covers its listed release IDs, but must not erase other
  // earlier official ICS releases when the ICS endpoint temporarily fails.
  if(annual.some(current=>current.id===e.id&&Number(current.date.slice(0,4))===eventYear))return false;
  return !icsReady||eventYear>=year+1;
 });
 // Latest ICS data wins a same-ID/date collision; annual rows fill unlisted years.
 const merged=new Map();
 for(const event of [...preserved,...annual,...bed,...ics]){
  const identity=event.id+':'+event.date;
  const previous=merged.get(identity);
  // ICS owns the latest event metadata; absence of a clock must not erase
  // a confirmed clock from the same official release identity.
  merged.set(identity,previous?.releaseAt&&!event.releaseAt?
   {...event,releaseAt:previous.releaseAt}:event);
 }
 const events=[...merged.values()];
 const ready=icsReady||coveredYears.includes(year);
 return {events,state:{status:ready?'READY':'PARTIAL',
  checkedAt:new Date(now).toISOString(),sourceUrl:spec.page,
  coveredYears,missingYears,icsStatus:icsReady?'READY':'SOURCE_FAILED',
  annualCollectorVersion:1,annualEventCount:annual.length,bedEventCount:bed.length}};
}

export async function collectReleaseCalendar(db,{now=Date.now(),fetchImpl=fetch,onResourceAssessment}={}){
 const store=publicFeedStore(db),locks=marketOperationalStore(db),key=RELEASE_CALENDAR_KEY;
 const treasuryDiagnosticKey=key+':treasury:failure-code-r1';
 let fedResourceAttempts=null;
 const treasuryHistoryDiagnosticKey=key+':treasury:history:failure-code-r1';
 // PC private vendor raw inputs are independent from the R27 public calendar.
 try{
  await collectEarningsApiLocal({db,apiKey:globalThis.__zgminiLocalProviderEnv?.EARNINGS_API_KEY,
   now,fetchImpl});
 }catch{ /* Never let an optional vendor block official release collection. */ }
 // One separate D+30 observation per New York day; independent of the legacy
 // 14-day private display source, with no new scheduling or publishing.
 try{
  await collectEarningsApiForwardLocal({db,
   apiKey:globalThis.__zgminiLocalProviderEnv?.EARNINGS_API_KEY,now,fetchImpl});
 }catch{ /* Never let an optional vendor block official release collection. */ }
 const attempt=await store.readAttempt(key);
 const previous=await store.readOutput(key);
 // New source definitions should be picked up by the next normal Core cycle,
 // even if the earlier, smaller source set is inside the six-hour cache.
 // A corrected official NASS page URL invalidates only the old cached source
 // snapshot. Do not change the six-hour TTL or retry unchanged failures.
  let annualTreasuryAttempted=false;
 if(attempt){
  try{
   const officialYear=await locks.readInput(key+':treasury:taws');
   const failure=officialYear?.storedAt===attempt.storedAt?null:
    await store.readInput(treasuryHistoryDiagnosticKey);
   annualTreasuryAttempted=officialYear?.storedAt===attempt.storedAt||
    failure?.storedAt===attempt.storedAt;
  }catch{ /* An unreadable input cannot validate completed annual collection. */ }
 }
 const nassUrlCurrent=!RELEASE_SOURCES.usda_nass||
  previous?.body?.sources?.usda_nass?.sourceUrl===RELEASE_SOURCES.usda_nass.page;
 const sourceSetComplete=Object.keys(RELEASE_SOURCES)
  .every(source=>Object.hasOwn(previous?.body?.sources??{},source))&&
  nassUrlCurrent&&previous?.body?.sources?.bls?.annualCollectorVersion===1&&annualTreasuryAttempted;
 const recoverNyFedPublicationPolicy=sourceSetComplete&&attempt&&now-attempt.storedAt>=0&&now-attempt.storedAt<6*3600000&&previous?.body?.sources?.nyfed?.status==='SOURCE_FAILED'&&
  previous.body.sources.nyfed.monthPublicationPolicyVersion!==2;
 const recoverCftcTableParser=sourceSetComplete&&attempt&&now-attempt.storedAt>=0&&now-attempt.storedAt<6*3600000&&previous?.body?.sources?.cftc?.status==='SOURCE_FAILED'&&previous.body.sources.cftc.tableParserVersion!==3;
 const recoverySources=new Set([...(recoverNyFedPublicationPolicy?['nyfed']:[]),...(recoverCftcTableParser?['cftc']:[])]);
 if(attempt&&sourceSetComplete&&!recoverySources.size&&now-attempt.storedAt>=0&&now-attempt.storedAt<6*3600000){
  // The next Core cycle overwrites the PC-local last-run report. Preserve only
  // a bounded failure code for the same private six-hour collection attempt.
  let treasuryFailureCode=null,treasuryHistoryFailureCode=null;
  if(Date.parse(previous?.body?.updatedAt??'')===attempt.storedAt&&
   ['SOURCE_FAILED','PARTIAL'].includes(previous?.body?.sources?.treasury?.status)){
   try{
    const diagnostic=await store.readInput(treasuryDiagnosticKey);
    if(diagnostic?.storedAt===attempt.storedAt&&diagnostic?.body?.version===1&&
      typeof diagnostic.body.code==='string'&&TREASURY_FAILURE_CODE.test(diagnostic.body.code))
     treasuryFailureCode=diagnostic.body.code;
   }catch{ /* A private diagnostic read cannot block regular collection. */ }
  }
  if(Date.parse(previous?.body?.updatedAt??'')===attempt.storedAt&&
   ['PARTIAL','SOURCE_FAILED'].includes(previous?.body?.sources?.treasury?.status)){
   try{
    const diagnostic=await store.readInput(treasuryHistoryDiagnosticKey);
    if(diagnostic?.storedAt===attempt.storedAt&&diagnostic?.body?.version===1&&
     (TREASURY_HISTORY_FAILURE_CODE.test(diagnostic.body.code??'')||
      TREASURY_TAWS_FAILURE_CODE.test(diagnostic.body.code??'')))
     treasuryHistoryFailureCode=diagnostic.body.code;
   }catch{}
  }
  // Use the existing release-calendar lease; do not reset the collection attempt.
  let historicalTiming;
  const historyLease=await locks.claim('release-calendar',now);
  if(historyLease){
   try{historicalTiming=await replayHistoricalReleaseTiming(db,store,{now});}
   catch{historicalTiming={status:'HISTORY_REPLAY_FAILED',providerRequests:0};}
   finally{await locks.finish('release-calendar',historyLease,now,'IDLE');}
  }
  return {status:'CACHED',providerRequests:0,...(historicalTiming?{historicalTiming}:{}),
   ...(treasuryFailureCode||treasuryHistoryFailureCode?
    {sources:{treasury:previous?.body?.sources?.treasury?.status}}:{}),
   ...(treasuryFailureCode?{treasuryFailureCode}:{}),
   ...(treasuryHistoryFailureCode?{treasuryHistoryFailureCode}:{})};
 }
 const lease=await locks.claim('release-calendar',now);
 if(!lease)return {status:'RUNNING',providerRequests:0};
 let requests=0;
 try{
  if(!recoverySources.size)await store.writeAttempt(key,now);
  const sources={},events=[];
  let treasuryFailureCode=null,treasuryHistoryFailureCode=null;
  const year=new Date(now).getUTCFullYear();
  for(const [source,spec] of Object.entries(RELEASE_SOURCES)){
   if(recoverySources.size&&!recoverySources.has(source)){
    sources[source]=previous.body.sources[source];
    events.push(...previous.body.events.filter(e=>e.source===source));
    continue;
   }
   try{
    if(source==='bls'){
     const bls=await collectBlsSource({store,key,spec,year,now,fetchImpl,countRequest:()=>requests++,previous});
     sources.bls=bls.state;
     events.push(...bls.events);
     continue;
    }
    if(source==='eia'){
     const eia=await collectEiaSource({store,key,now,fetchImpl,countRequest:()=>requests++,previous});
     sources.eia=eia.state;
     events.push(...eia.events);
     continue;
    }
    if(source==='usda'){
     const usda=await collectUsdaSource({store,key,now,fetchImpl,countRequest:()=>requests++,previous});
     sources.usda=usda.state;
     events.push(...usda.events);
     continue;
    }
    if(source==='usda_nass'){
     const nass=await collectNassReportSchedule({store,key,now,fetchImpl,
      countRequest:()=>requests++,previous});
     const prior=new Map((previous?.body?.events??[]).filter(e=>e.source==='usda_nass'&&e.releaseAt).map(e=>[e.id+'|'+e.date,e.releaseAt]));
     let timingStatus='SOURCE_FAILED',clocks=new Map();
     try{
      const observed=await collectNassOfficialClocks({store,key,now,fetchImpl,countRequest:()=>requests++});
      for(const e of observed){const k=e.id+'|'+e.date;if(!clocks.has(k))clocks.set(k,new Set());clocks.get(k).add(e.releaseAt);}
      timingStatus='READY';
     }catch{ /* Date catalogue remains usable even when the clock supplement fails. */ }
     sources.usda_nass={...nass.state,timingStatus,timingVersion:1};
     events.push(...nass.events.map(e=>{
      const k=e.id+'|'+e.date,t=clocks.get(k),clock=t?.size===1?[...t][0]:prior.get(k);
      return clock?{...e,releaseAt:clock}:e;
     }));
     continue;
    }
    if(source==='cftc'){
     const cftc=await collectCftcSource({store,key,now,fetchImpl,countRequest:()=>requests++,previous});
     sources.cftc=cftc.state;
     events.push(...cftc.events);
     continue;
    }
    if(source==='treasury'){
     const treasury=await collectTreasurySource({store,privateStore:locks,key,now,fetchImpl,countRequest:()=>requests++,previous});
     sources.treasury=treasury.state;
     events.push(...treasury.events);
     if(treasury.weeklyFailureCode)treasuryFailureCode=treasury.weeklyFailureCode;
     if(treasury.historyFailureCode)treasuryHistoryFailureCode=treasury.historyFailureCode;
     continue;
    }
    if(source==='tic'){
     const tic=await collectTicSource({store,key,now,fetchImpl,countRequest:()=>requests++,previous});
     sources.tic=tic.state;
     events.push(...tic.events);
     continue;
    }
    if(source==='fed_calendar'){
     const available=[],missing=[],captured=[],attempts=[];
     fedResourceAttempts=attempts;
     // The rolling three-month request horizon must not erase previously
     // published observations when the calendar advances to a new month.
     const firstMonth=`${year}-${String(new Date(now).getUTCMonth()+1).padStart(2,'0')}`;
     captured.push(...(previous?.body?.events??[]).filter(e=>e.source===source&&e.date<firstMonth+'-01'));
     for(let offset=0;offset<3;offset++){
      const monthDate=new Date(Date.UTC(year,new Date(now).getUTCMonth()+offset,1));
      const month=`${monthDate.getUTCFullYear()}-${String(monthDate.getUTCMonth()+1).padStart(2,'0')}`;
      const receipt={month,status:null};attempts.push(receipt);
      try{
       captured.push(...await fetchFedMonth({store,key,source,spec,month,now,fetchImpl,countRequest:()=>requests++,receipt}));
       available.push(month);
      }catch{
       missing.push(month);
       // A transient failure of a single future month cannot erase earlier
       // approved observations for that same month.
       captured.push(...(previous?.body?.events??[]).filter(e=>e.source===source&&e.date.startsWith(month+'-')));
      }
     }
     if(!available.length)throw Error('FED_ALL_MONTHS_UNAVAILABLE');
     events.push(...new Map(captured.map(e=>[e.id+':'+e.date,e])).values());
     const current=`${year}-${String(new Date(now).getUTCMonth()+1).padStart(2,'0')}`;
     const ready=available.includes(current);
     sources[source]={status:ready?'READY':'PARTIAL',checkedAt:ready?new Date(now).toISOString():null,
      attemptedAt:new Date(now).toISOString(),sourceUrl:spec.page,coveredMonths:available,missingMonths:missing};
     continue;
    }
    if(source==='fed_fomc'){
     requests++;
     const response=await fetchImpl(spec.url,{signal:AbortSignal.timeout(15000),headers:requestHeaders});
     if(!response.ok)throw Error('CALENDAR_HTTP_'+response.status);
     const html=await response.text();
     if(!html||html.length>1000000)throw Error('CALENDAR_TOO_LARGE_OR_EMPTY');
     // Validate before replacing the last good source input. A following
     // year's absence is normal until the Federal Reserve publishes it.
     parseFomcAnnualCalendar(html,year);
     await store.writeInput(`${key}:${source}:${year}`,{text:html,sourceUrl:spec.url},now);
     const saved=await store.readInput(`${key}:${source}:${year}`);
     const current=parseFomcAnnualCalendar(saved.body.text,year);
     let following=[],followingPublished=false;
     try{
      following=parseFomcAnnualCalendar(saved.body.text,year+1);
      followingPublished=true;
     }catch(error){
      if(error?.message!=='FOMC_YEAR_NOT_PUBLISHED')throw error;
      following=(previous?.body?.events??[]).filter(event=>event.source===source&&Number(event.date.slice(0,4))===year+1);
     }
     const historic=(previous?.body?.events??[]).filter(event=>event.source===source&&event.date<`${year}-01-01`);
     const observedDay=new Date(now).toISOString().slice(0,10);
     const dated=[...current,...following].map(event=>({...event,
      title:event.date>observedDay?'FOMC Meeting · 일정 잠정':'FOMC Meeting'}));
     events.push(...new Map([...historic,...dated].map(event=>[event.id+':'+event.date,event])).values());
     sources[source]={status:'READY',checkedAt:new Date(now).toISOString(),sourceUrl:spec.page,
      coveredYears:followingPublished?[year,year+1]:[year],nextYearPublished:followingPublished};
     continue;
    }
    if(source==='nyfed'){
     const pages=nyFedCalendarPages(now),available=[],missing=[],captured=[],monthFailures=[];
     const previousEvents=(previous?.body?.events??[]).filter(e=>e.source===source);
     const firstMonth=`${pages[0].year}-${String(pages[0].month).padStart(2,'0')}`;
     // Keep historic observations outside the two-month rolling horizon.
     captured.push(...previousEvents.filter(e=>e.date<firstMonth+'-01'));
     for(const page of pages){
      const month=`${page.year}-${String(page.month).padStart(2,'0')}`;
      try{
       requests++;
       const response=await fetchImpl(page.url,{signal:AbortSignal.timeout(15000),headers:requestHeaders,redirect:'manual'});
       if(response.status>=300&&response.status<400)throw Error(nyFedCalendarRedirectFailure(response,page));
       if(!response.ok)throw Error('CALENDAR_HTTP_'+response.status);
       if(response.url&&response.url!==page.url)throw Error('NYFED_REDIRECT_NOT_ALLOWED');
       const html=await response.text();
       if(!html||html.length>1000000)throw Error('CALENDAR_TOO_LARGE_OR_EMPTY');
       // An official month with zero target releases is valid; a wrong-month
       // or malformed page must not overwrite a previously valid input.
       parseReleaseCalendar(html,source,page);
       const inputKey=`${key}:${source}:${month}`;
       await store.writeInput(inputKey,{text:html,sourceUrl:page.url},now);
       const saved=await store.readInput(inputKey);
       captured.push(...parseReleaseCalendar(saved.body.text,source,page));
       available.push(month);
      }catch(error){
       const code=safeNyFedCalendarFailure(error);
       const optional=optionalNyFedMonthUnpublished(page,pages[0],code);
       if(!optional)missing.push(month);
       monthFailures.push({month,code,...(optional?{required:false}: {})});
       // Only restore dates sourced from the failed official month.
       captured.push(...previousEvents.filter(e=>e.sourceUrl===page.url&&e.date.startsWith(month+'-')));
      }
     }
     if(monthFailures.length)try{await store.writeInput(key+':nyfed:diagnostic',{version:1,monthFailures},now);}catch{}
     if(!available.length)throw Error('NYFED_MONTHS_UNAVAILABLE');
     events.push(...new Map(captured.map(e=>[e.id+':'+e.date,e])).values());
     const complete=!missing.length;
     sources[source]={status:complete?'READY':'SOURCE_FAILED',
      monthPublicationPolicyVersion:2,
      checkedAt:complete?new Date(now).toISOString():previous?.body?.sources?.[source]?.checkedAt??null,
      attemptedAt:new Date(now).toISOString(),sourceUrl:spec.page,
      ...(complete?{}:{partial:true})};
     continue;
    }
    if(source==='census'){
     const current=await fetchCensusYear({store,key,source,spec,year,now,fetchImpl,countRequest:()=>requests++});
     let following=[],followingCollected=false;
     try{
      following=await fetchCensusYear({store,key,source,spec,year:year+1,now,fetchImpl,countRequest:()=>requests++});
      followingCollected=true;
     }catch{
      // Next-year publication is optional. A temporary failure must not erase
      // next-year official dates already stored by an earlier successful run.
      following=(previous?.body?.events??[]).filter(event=>
       event.source===source&&isoYear(event.date,year+1));
     }
     const historic=(previous?.body?.events??[]).filter(event=>
      event.source===source&&event.date<`${year}-01-01`);
     const unique=[...new Map([...historic,...current,...following].map(e=>[e.id+':'+e.date,e])).values()];
     events.push(...unique);
     sources[source]={status:'READY',checkedAt:new Date(now).toISOString(),sourceUrl:spec.page,
      coveredYears:followingCollected?[year,year+1]:[year]};
     continue;
    }
    // BEA and Fed retain the installed R20 collection path unchanged.
    requests++;
    const url=spec.url.replace('{year}',String(year));
    const response=await fetchImpl(url,{signal:AbortSignal.timeout(15000),headers:requestHeaders});
    if(!response.ok)throw Error('CALENDAR_HTTP_'+response.status);
    const text=await response.text();if(text.length>1000000)throw Error('CALENDAR_TOO_LARGE');
    await store.writeInput(key+':'+source,{text,sourceUrl:url},now);
    const saved=await store.readInput(key+':'+source);
    const parsed=parseReleaseCalendar(saved.body.text,source);
    sources[source]={status:'READY',checkedAt:new Date(now).toISOString(),sourceUrl:spec.page};events.push(...parsed);
   }catch(error){
    if(source==='treasury')treasuryFailureCode=safeTreasuryFailureCode(error);
    sources[source]={status:'SOURCE_FAILED',checkedAt:previous?.body?.sources?.[source]?.checkedAt??null,
     attemptedAt:new Date(now).toISOString(),sourceUrl:spec.page,
     ...(source==='nyfed'?{monthPublicationPolicyVersion:2}:{}),
     ...(source==='cftc'?{tableParserVersion:3}:{}),
     ...(source==='bls'?{annualCollectorVersion:1,coveredYears:[],missingYears:[year,year+1]}:{})};
    events.push(...(previous?.body?.events??[]).filter(e=>e.source===source));
   }
  }
  const fomcMonthCollection=!recoverySources.size
   ?await collectMissingFomcMonths({
    db,store,key,events,now,fetchImpl,
    countRequest:()=>requests++
   })
   :undefined;
  let body={status:Object.values(sources).every(s=>s.status==='READY')?'READY':'PARTIAL',
   updatedAt:new Date(now).toISOString(),sources,events:events.sort((a,b)=>a.date.localeCompare(b.date))};
  let historicalTiming;
  try{
   const planned=await planHistoricalReleaseTiming(db,body,{now});
   const {body:recovered,...evidence}=planned;
   body=recovered;historicalTiming=evidence;
  }catch{historicalTiming={status:'HISTORY_REPLAY_FAILED'};}
  await store.writeOutput(key,body,now);
  // Only the affected optional 404 path incurs one bounded existing-output read.
  // Diagnostics never alter a collector result or block another job.
  const hasFedFuture404=Boolean(fedResourceAttempts?.slice(1).some(r=>r.status===404));
  const hasFedHistory404=Boolean(fomcMonthCollection?.past404Months?.length>0);
  if(typeof onResourceAssessment==='function'&&(hasFedFuture404||hasFedHistory404))try{
   const saved=await store.readOutput(key);
   const outputVerified=saved?.storedAt===now&&JSON.stringify(saved?.body)===JSON.stringify(body);
   if(hasFedFuture404){
    const assessment=safeResourceAssessment(assessFedResource({currentMonth:fedResourceAttempts[0]?.month,attempts:fedResourceAttempts,outputVerified,source:sources.fed_calendar}));
    if(assessment)onResourceAssessment(assessment);
   }
   if(hasFedHistory404){
    const currentMonth=fedResourceAttempts?.[0]?.month??new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(now)).slice(0,7);
    const historyAssessment=safeResourceAssessment(assessFedHistoryResource({currentMonth,past404Months:fomcMonthCollection.past404Months,outputVerified,source:sources.fed_calendar}));
    if(historyAssessment)onResourceAssessment(historyAssessment);
   }
  }catch{}
  // Only the local SQLite input lane receives this non-sensitive diagnostic.
  // The public output body and normal six-hour attempt time remain untouched.
  if(treasuryFailureCode)try{await store.writeInput(treasuryDiagnosticKey,
   {version:1,code:treasuryFailureCode},now);}catch{}
  return {status:body.status,providerRequests:requests,historicalTiming,
   ...(fomcMonthCollection?{fomcMonthCollection}:{}),
   sources:Object.fromEntries(Object.entries(sources).map(([k,v])=>[k,v.status])),
   ...(treasuryFailureCode?{treasuryFailureCode}:{}),
   ...(treasuryHistoryFailureCode?{treasuryHistoryFailureCode}:{})};
 }finally{await locks.finish('release-calendar',lease,now,'IDLE');}
}
