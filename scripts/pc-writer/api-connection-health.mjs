// Snapshot observed external host requests from the EXISTING PC collection log.
// No provider GET, SQLite schema change, credentials or arbitrary file traversal.
import fs from 'node:fs';
import path from 'node:path';
import {publicFeedStore} from '../../worker/public-feed-store.mjs';
import {API_CONNECTION_HEALTH_KEY,FUNCTIONAL_CONNECTION_HEALTH_KEY,MONITORED_CALENDAR_SOURCES,MONITORED_DIRECT_ENDPOINTS,summarizeFunctionalConnectionCounts} from '../../worker/api-connection-health.mjs';
import {summarizeFunctionalProviders} from '../../lib/diagnostic-layer/functional-provider-counts.mjs';
import {buildRuntimeProviderEvidence} from './functional-provider-runtime.mjs';
import {notifyFunctionalProviderFailures} from './local-data-alert.mjs';
import {readProviderEndpointEvents,providerEndpointFingerprint} from './provider-endpoint-fingerprint.mjs';

const WINDOW_MS=14*24*3600_000;
const MAX_LOG_BYTES=8*1024*1024;
const MAX_ROWS=16000;
const MAX_HOSTS=128;
const HOST=/^(?=.{4,180}$)[a-z0-9-]+(?:\.[a-z0-9-]+)+$/;
const PUBLIC_HOST=host=>HOST.test(host)&&!/(?:^|\.)(?:localhost|local|internal|test|invalid)$/.test(host)&&!/^\d+(?:\.\d+){3}$/.test(host);
const STATUSES=/^[1-5][0-9]{2}$/;
const DAY_MS=24*3600_000;
const kstDay=ms=>new Date(ms+9*3600_000).toISOString().slice(0,10);
const integer=n=>Number.isSafeInteger(n)&&n>=0;
const median=values=>{const list=[...values].sort((a,b)=>a-b);return list.length?list[Math.floor(list.length/2)]:null;};

export function buildApiConnectionHealthFromLog(base,now=Date.now(),{fileSystem=fs,transportEvidence=null}={}){
 const empty=reason=>({version:1,scope:'external-provider-hosts',source:'PC_COLLECTION_EVENTS_FETCH_WRAPPER',
  coverage:'PARTIAL',observedAt:new Date(now).toISOString(),windowHours:336,
  diagnostics:{reason,tailTruncated:false,invalidEvents:0,unverifiedCollectors:true},
  items:[]});
 if(!Number.isSafeInteger(now)||now<0)return empty('INVALID_CLOCK');
 const dir=path.join(base,'pc-writer');
 const baseDir=path.basename(base)==='pc-writer'?base:dir;
 const file=path.join(baseDir,'collection-events.jsonl');
 let fd,stat1,stat2,buffer,tailTruncated=false;
 try{
  const s=fileSystem.lstatSync(baseDir),f=fileSystem.lstatSync(file);
  if(!s.isDirectory()||s.isSymbolicLink()||!f.isFile()||f.isSymbolicLink()||!f.size)
   return empty('LOG_UNAVAILABLE');
  fd=fileSystem.openSync(file,'r');stat1=fileSystem.fstatSync(fd);
  const bytes=Math.min(MAX_LOG_BYTES,stat1.size),start=stat1.size-bytes;
  buffer=Buffer.alloc(bytes);let read=0;
  while(read<bytes){const n=fileSystem.readSync(fd,buffer,read,bytes-read,start+read);if(!n)throw Error('SHORT_READ');read+=n;}
  stat2=fileSystem.fstatSync(fd);
  if(stat1.size!==stat2.size||stat1.mtimeMs!==stat2.mtimeMs)return empty('LOG_CHANGED_DURING_READ');
  tailTruncated=start>0;
 }catch{return empty('LOG_UNAVAILABLE');}
 finally{if(fd!==undefined)try{fileSystem.closeSync(fd);}catch{}}
 const str=buffer.toString('utf8');
 let lines=str.split('\n');
 if(tailTruncated)lines.shift();
 lines.pop(); // incomplete last append, or final empty element
 const rowsTruncated=lines.length>MAX_ROWS;
 if(rowsTruncated)lines=lines.slice(-MAX_ROWS);
 const hosts=new Map();const seen=new Set(),hostEventRequests=new Map(),hostEventStatuses=new Map();
 let invalidEvents=0,duplicateEvents=0;
 for(const line of lines){
  if(!line)continue;
  if(seen.has(line)){duplicateEvents++;continue;}seen.add(line);
  let obj;try{obj=JSON.parse(line);}catch{invalidEvents++;continue;}
  const at=Date.parse(obj?.at??'');
  if(!Number.isFinite(at)||at>now+60_000||typeof obj.providers!=='object'||!obj.providers||Array.isArray(obj.providers)){
   invalidEvents++;continue;
  }
  if(now-at>WINDOW_MS)continue;
  for(const [host,request] of Object.entries(obj.providers)){
   if(isRetiredHost(host))continue; // Owner-retired provider; preserve raw logs.
   if(!PUBLIC_HOST(host)||!request||!integer(request.requests)||request.requests<=0||
     !request.statuses||typeof request.statuses!=='object'||Array.isArray(request.statuses)){
    invalidEvents++;continue;
   }
   const codes=Object.entries(request.statuses);
   if(codes.some(([key,count])=>!(STATUSES.test(key)||key==='NETWORK_ERROR'||key==='PROVIDER_QUOTA_GUARD')||!integer(count))||
      codes.reduce((sum,[,count])=>sum+count,0)!==request.requests){
    invalidEvents++;continue;
   }
   const success=codes.reduce((sum,[key,count])=>sum+(key.startsWith('2')?count:0),0);
   const failures=request.requests-success;
   let h=hosts.get(host);
   if(!h){h={host,requests:0,days:new Set(),events:[],last:null,lastSuccessAt:null,endpointIds:new Set(),endpointDays:new Set()};hosts.set(host,h);}
   h.requests+=request.requests;h.days.add(kstDay(at));h.events.push(at);
   const eventKey=obj.at+'|'+host;
   if(transportEvidence instanceof Map)hostEventStatuses.set(eventKey,hostEventStatuses.has(eventKey)?null:request.statuses);
   hostEventRequests.set(eventKey,request.requests);
   if(success)h.lastSuccessAt=Math.max(h.lastSuccessAt??0,at);
   if(!h.last||h.last.at<=at)h.last={at,outcome:success&&!failures?'success':failures&&!success?'failure':'mixed',statuses:Object.fromEntries(codes)};
  }
 }
 // A separate fixed-path append-only receipt avoids changing the existing
 // collection-events schema and preserves prior Collector R44 source overlays.
 const routeLog=readProviderEndpointEvents(baseDir,{fileSystem});
 const matched=new Set(),complete=new Set(),seenRouteLines=new Set();
 const independentIds=new Map(),independentCollectors=new Set();
 let independentEvidenceEvents=0;
 let endpointEvidenceEvents=0,invalidEndpointEvents=0;
 if(routeLog.status==='OBSERVED'){
  for(const line of routeLog.lines){
   if(!line||seenRouteLines.has(line))continue;
   seenRouteLines.add(line);
   let record;try{record=JSON.parse(line);}catch{invalidEndpointEvents++;continue;}
   const at=Date.parse(record?.at??'');
   if(!Number.isFinite(at)||at>now+60_000||!record?.endpointPaths||
      typeof record.endpointPaths!=='object'||Array.isArray(record.endpointPaths)){
    invalidEndpointEvents++;continue;
   }
   if(now-at>WINDOW_MS)continue;
   if(record.collector!==undefined){
    if(!['ALPACA_INCREMENTAL','SECTOR_PROVISIONAL'].includes(record.collector)){
     invalidEndpointEvents++;continue;
    }
    for(const [host,routes] of Object.entries(record.endpointPaths).slice(0,128)){
     if(isRetiredHost(host))continue; // Owner-retired provider; preserve raw logs.
     if(!PUBLIC_HOST(host)||!routes||typeof routes!=='object'||Array.isArray(routes)){
      invalidEndpointEvents++;continue;
     }
     const entries=Object.entries(routes);
     if(entries.length>128){invalidEndpointEvents++;continue;}
     const accepted=[];
     for(const [id,entry] of entries){
      if(!/^[a-f0-9]{32}$/.test(id)||!entry||!integer(entry.requests)||entry.requests<1||
       !entry.statuses||typeof entry.statuses!=='object'||Array.isArray(entry.statuses)){
       invalidEndpointEvents++;continue;
      }
      const statuses=Object.entries(entry.statuses);
      if(statuses.some(([code,count])=>!(STATUSES.test(code)||code==='NETWORK_ERROR'||code==='PROVIDER_QUOTA_GUARD')||!integer(count))||
       statuses.reduce((sum,[,n])=>sum+n,0)!==entry.requests){
       invalidEndpointEvents++;continue;
      }
      // A quota guard can reject before any HTTP send: not evidence of a contacted endpoint.
      if(statuses.every(([code])=>code==='PROVIDER_QUOTA_GUARD'))continue;
      accepted.push(id);
     }
     if(!accepted.length)continue;
     let set=independentIds.get(host);
     if(!set){
      if(independentIds.size>=128){invalidEndpointEvents++;continue;}
      set=new Set();independentIds.set(host,set);
     }
     for(const id of accepted)set.add(id);
     independentEvidenceEvents++;
     independentCollectors.add(record.collector);
    }
    continue;
   }
   for(const [host,routes] of Object.entries(record.endpointPaths).slice(0,128)){
    if(isRetiredHost(host))continue; // Owner-retired provider; preserve raw logs.
    const key=record.at+'|'+host;
    if(!hostEventRequests.has(key)||matched.has(key)||!routes||
       typeof routes!=='object'||Array.isArray(routes)){invalidEndpointEvents++;continue;}
    const ids=[],entries=Object.entries(routes);
    let accounted=0,invalid=entries.length>128;
    for(const [id,row] of entries.slice(0,128)){
     if(!/^[0-9a-f]{32}$/.test(id)||!row||!integer(row.requests)||row.requests<1||
       !row.statuses||typeof row.statuses!=='object'||Array.isArray(row.statuses)){
      invalid=true;continue;
     }
     const stats=Object.entries(row.statuses);
     if(stats.some(([k,n])=>!(STATUSES.test(k)||k==='NETWORK_ERROR'||k==='PROVIDER_QUOTA_GUARD')||!integer(n))||
        stats.reduce((sum,[,n])=>sum+n,0)!==row.requests){invalid=true;continue;}
     accounted+=row.requests;ids.push(id);
    }
    if(!ids.length||accounted>hostEventRequests.get(key)){invalidEndpointEvents++;continue;}
    const h=hosts.get(host);if(!h){invalidEndpointEvents++;continue;}
    for(const id of ids)h.endpointIds.add(id);
    h.endpointDays.add(kstDay(at));matched.add(key);endpointEvidenceEvents++;
    if(!invalid&&accounted===hostEventRequests.get(key)&&record.endpointTrackingOmitted===0){
     complete.add(key);
     // Use only independently reconciled, complete historical HTTP response receipts.
     // Old NETWORK_ERROR conflated local exceptions: it cannot create/clear a verdict.
     const expected=hostEventStatuses.get(key);
     if(transportEvidence instanceof Map&&expected){
      const sum={};for(const [,row] of entries)for(const [code,n] of Object.entries(row.statuses))sum[code]=(sum[code]??0)+n;
      const equal=[...new Set([...Object.keys(sum),...Object.keys(expected)])].every(code=>(sum[code]??0)===(expected[code]??0));
      if(equal)for(const [id,row] of entries)rememberHistoricalHttpResponse(transportEvidence,host+':'+id,row,at);
     }
    }
   }
  }
 }
 // An invalid route is already counted in the incomplete host event; avoid double count.
 const endpointIncompleteEvents=hostEventRequests.size-complete.size;
 const items=[...hosts.values()].sort((a,b)=>(b.last?.at??0)-(a.last?.at??0)||a.host.localeCompare(b.host))
  .slice(0,MAX_HOSTS).map(h=>{
   const times=[...new Set(h.events)].sort((a,b)=>a-b);
   const gaps=times.slice(1).map((t,i)=>t-times[i]).filter(v=>v>=5*60000&&v<=48*3600_000);
   // Infer a deadline only from enough repeated execution evidence.
   const cadence=times.length>=5&&h.days.size>=3&&gaps.length>=4?
    Math.min(48*3600_000,Math.max(5*60000,median(gaps))):null;
   return {host:h.host,requests:h.requests,observedDays:h.days.size,
    endpointFingerprints:h.endpointIds.size,endpointEvidenceDays:h.endpointDays.size,
    lastAttemptAt:h.last?.at??null,lastSuccessAt:h.lastSuccessAt,
    lastOutcome:h.last?.outcome??'unknown',expectedIntervalMs:cadence,
    // Previously scrubbed HTTP status counts from append-only PC event log.
    lastEventStatuses:h.last?.statuses??null};
  });
 const observedEndpointFingerprints=items.reduce((sum,item)=>sum+item.endpointFingerprints,0);
 const independentObservedFingerprintCount=[...independentIds.values()].reduce((n,ids)=>n+ids.size,0);
 const combined=new Map(items.map(item=>[item.host,new Set(hosts.get(item.host)?.endpointIds??[])]));
 for(const [host,ids] of independentIds){
  let saved=combined.get(host);
  if(!saved){if(combined.size>=256)continue;saved=new Set();combined.set(host,saved);}
  for(const id of ids)saved.add(id);
 }
 const combinedObservedFingerprintCount=[...combined.values()].reduce((n,ids)=>n+ids.size,0);
 return {version:1,scope:'external-provider-hosts',source:'PC_COLLECTION_EVENTS_FETCH_WRAPPER',
  coverage:'PARTIAL',observedAt:new Date(now).toISOString(),windowHours:336,
  endpointObservation:{type:'HTTP_METHOD_PATH_SHA256_PREFIX',coverage:'PARTIAL',
   observedFingerprintCount:observedEndpointFingerprints||null,
   observedHostCount:items.filter(item=>item.endpointFingerprints>0).length,
   endpointEvidenceEvents,endpointIncompleteEvents,
   independentObservedFingerprintCount:independentObservedFingerprintCount||null,
   independentObservedHostCount:independentIds.size,
   independentObservedCollectorCount:independentCollectors.size,
   independentEvidenceEvents,
   combinedObservedFingerprintCount:combinedObservedFingerprintCount||null,
   independentCollectorsCovered:false},
  diagnostics:{endpointLogStatus:routeLog.status,endpointLogTruncated:routeLog.tailTruncated||routeLog.rowsTruncated,
   invalidEndpointEvents,reason:tailTruncated||rowsTruncated||invalidEvents||duplicateEvents||hosts.size>MAX_HOSTS?
    'LOG_PARTIAL':'WRAPPER_ONLY',tailTruncated,rowsTruncated,invalidEvents,duplicateEvents,
    unverifiedCollectors:true},
  items};
}

// Only the explicitly monitored 14 calendar source groups + two exact HTTP paths.
// A calendar READY requires a recently parsed/stored official response.  The direct
// paths require exact METHOD/HOST/PATH receipts; other host traffic is never proof.
const MONITORED_URLS=Object.freeze({
 earnings_api:'https://api.earningsapi.com/v1/calendar/earnings',
 dol_eta539:'https://oui.doleta.gov/unemploy/csv/ar539.csv',
});
const MONITORED_AGE_MS=72*3600_000;
const recent=(iso,now)=>{
 if(typeof iso!=='string')return null;
 const t=Date.parse(iso);return Number.isFinite(t)&&t<=now+60_000&&now-t<=MONITORED_AGE_MS?new Date(t).toISOString():null;
};

export function buildMonitoredSourceHealth(calendar,endpointLog,now=Date.now()){
 const items=MONITORED_CALENDAR_SOURCES.map(id=>{
  const source=calendar?.sources?.[id];
  const successAt=recent(source?.checkedAt,now);
  const attemptedAt=recent(source?.attemptedAt,now);
  const success=source?.status==='READY'&&successAt!==null;
  const failed=source?.status==='SOURCE_FAILED'&&attemptedAt!==null;
  return {id,state:success?'normal':failed?'failed':'unknown',
   evidence:success||failed?'CALENDAR_PARSED':'NO_CURRENT_EVIDENCE',
   checkedAt:success?successAt:failed?attemptedAt:null};
 });
 const targets=new Map(MONITORED_DIRECT_ENDPOINTS.map(id=>{
  const fp=providerEndpointFingerprint(MONITORED_URLS[id]);
  return [id,fp];
 }));
 const last=new Map();
 if(endpointLog?.status==='OBSERVED'){
  for(const line of endpointLog.lines){
   let record;try{record=JSON.parse(line);}catch{continue;}
   const at=recent(record?.at,now);
   if(!at||!record?.endpointPaths||typeof record.endpointPaths!=='object')continue;
   for(const [id,fp] of targets){
    const row=record.endpointPaths?.[fp.host]?.[fp.id];
    if(!row||!Number.isSafeInteger(row.requests)||row.requests<1||
     !row.statuses||typeof row.statuses!=='object'||Array.isArray(row.statuses))continue;
    const entries=Object.entries(row.statuses);
    if(!entries.length||entries.some(([code,n])=>!(STATUSES.test(code)||
      code==='NETWORK_ERROR'||code==='PROVIDER_QUOTA_GUARD')||
      !integer(n))||entries.reduce((sum,[,n])=>sum+n,0)!==row.requests)continue;
    const old=last.get(id);if(!old||at>old.at)last.set(id,{at,statuses:row.statuses});
   }
  }
 }
 for(const id of MONITORED_DIRECT_ENDPOINTS){
  const hit=last.get(id);
  const codes=Object.entries(hit?.statuses??{}).filter(([,n])=>n>0);
  const ok=codes.length>0&&codes.every(([s])=>s.startsWith('2'));
  const error=codes.some(([s])=>s==='NETWORK_ERROR'||(
   STATUSES.test(s)&&(!s.startsWith('2')&&s!=='429')));
  const state=ok?'normal':error?'failed':'unknown';
  items.push({id,state,evidence:state==='unknown'?'NO_CURRENT_EVIDENCE':'EXACT_HTTP_RESPONSE',
   checkedAt:state==='unknown'?null:hit.at});
 }
 return {version:1,scope:'monitored-source-endpoints',
  source:'PC_MONITORED_SOURCE_EVIDENCE_V1',coverage:'PARTIAL',
  inventoryVerified:true,limitedCoverage:false,observedAt:new Date(now).toISOString(),
  items};
}


 // #1980: consume the existing PC verdicts, never classify raw HTTP or calendar data again.
 // Fixed GET paths are reviewed against release-calendar.mjs and its official adapters.
 // Dynamic year/month paths are derived from each actual verdict timestamp (not a new
 // freshness deadline); adjacent day/month boundaries retain the original identity.
 const CALENDAR_GETS=Object.freeze({
  bls:['https://www.bls.gov/schedule/news_release/bls.ics','https://www.bls.gov/news.release/cewbd.htm'],
  bea:['https://www.bea.gov/news/schedule/ics/online-calendar-subscription.ics'],
  fed:['https://www.federalreserve.gov/releases/g17/'],
  fed_calendar:[],
  fed_fomc:['https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm'],
  census:['https://www.census.gov/economic-indicators/calendar-listview.html'],
  eia:['https://www.eia.gov/petroleum/supply/weekly/includes/wpsr-calendar.json','https://www.eia.gov/petroleum/supply/weekly/schedule.php','https://ir.eia.gov/ngs/schedule.html','https://www.eia.gov/outlooks/steo/release_schedule.php','https://www.eia.gov/outlooks/steo/'],
  usda:['https://www.usda.gov/about-usda/general-information/staff-offices/office-chief-economist/commodity-markets/wasde-report'],
  cftc:['https://www.cftc.gov/MarketReports/CommitmentsofTraders/ReleaseSchedule/index.htm'],
  treasury:['https://www.treasurydirect.gov/xml/TreasuryCUSIPRelease.xml','https://www.treasurydirect.gov/TA_WS/securities/search','https://api.fiscaldata.treasury.gov/services/api/fiscal_service/v1/accounting/od/auctions_query'],
  tic:['https://home.treasury.gov/data/treasury-international-capital-tic-system/release-dates-of-tic-data'],
  eia_epm:['https://www.eia.gov/electricity/monthly/'],
  nyfed:[]
 });
 const RETIRED_PROVIDER_HOSTS=new Set(['data.alpaca.markets','www.nass.usda.gov','data.nass.usda.gov']);
const isRetiredHost=host=>RETIRED_PROVIDER_HOSTS.has(String(host??'').toLowerCase());
const MONTHS=['january','february','march','april','may','june','july','august','september','october','november','december'];
 const fingerprintKey=url=>{const fp=providerEndpointFingerprint(url);return fp?fp.host+':'+fp.id:null;};
 const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
 const verdictKey=/^([a-z0-9.-]+):[a-f0-9]{32}$/;
 function calendarMapping(at){
  const d=new Date(at),year=d.getUTCFullYear(),month=d.getUTCMonth();
  const urls=Object.fromEntries(Object.entries(CALENDAR_GETS).map(([id,list])=>[id,[...list]]));
  // Actual collector requests current/following year; allow a year boundary
  // between the collection start and its recorded transport completion.
  for(const y of [year-1,year,year+1]){
   urls.bls.push('https://www.bls.gov/schedule/'+y+'/home.htm');
   urls.census.push('https://www.census.gov/economic-indicators/calendar-listview-'+y+'.html');
  }
  // Fed: UTC current + next two months; NY Fed: ET current + next month.
  for(let offset=-1;offset<=2;offset++){
   const m=new Date(Date.UTC(year,month+offset,1)),name=MONTHS[m.getUTCMonth()],y=m.getUTCFullYear();
   urls.fed_calendar.push('https://www.federalreserve.gov/newsevents/'+y+'-'+name+'.htm?view=calendar');
   urls.nyfed.push('https://www.newyorkfed.org/research/calendars/i-'+name.slice(0,3)+String(y%100).padStart(2,'0')+'.html');
  }
  const map=new Map();
  for(const [id,list] of Object.entries({...urls,...Object.fromEntries(Object.entries(MONITORED_URLS).map(([id,url])=>[id,[url]]))})){
   for(const url of list){
    const key=fingerprintKey(url);if(!key)continue;
    if(map.has(key)&&map.get(key)!==id)throw Error('COMMUNICATION_GROUP_MAPPING_COLLISION');
    map.set(key,id);
   }
  }
  return map;
 }
 // A legacy report timestamp is the recorded collection receipt time, not an invented request timestamp.
 export function rememberHistoricalHttpResponse(evidence,key,row,at){
  if(!(evidence instanceof Map)||!verdictKey.test(key)||!Number.isSafeInteger(at)||at<=0||
   !object(row)||!Number.isSafeInteger(row.requests)||row.requests<1||!object(row.statuses))return;
  const entries=Object.entries(row.statuses);
  if(entries.some(([code,n])=>!(/^[1-5][0-9]{2}$/.test(code)||['NETWORK_ERROR','PROVIDER_QUOTA_GUARD'].includes(code))||!integer(n))||
    entries.reduce((n,[,v])=>n+v,0)!==row.requests)return;
  const positive=entries.filter(([,n])=>n>0);
  const outcome=positive.some(([code])=>/^[45][0-9]{2}$/.test(code))?'FAILED':
   positive.every(([code])=>/^2[0-9]{2}$/.test(code)||code==='304')?'OK':'UNKNOWN';
  if(outcome==='UNKNOWN')return;
  const old=evidence.get(key);
  if(!old||at>old.at||(at===old.at&&outcome==='FAILED'))evidence.set(key,{at,outcome});
 }
export const TRANSIENT_ERROR_CODES=new Set(['429','500','502','503','504','TIMEOUT','NETWORK_ERROR']);
export const MONTHLY_QUARTERLY_HOSTS=new Set(['apps.bea.gov','www.bea.gov','api.bls.gov','www.bls.gov','api.census.gov','www.census.gov','data.bis.org','thedocs.worldbank.org','www.usda.gov','www.eia.gov','ir.eia.gov','www.cftc.gov','oui.doleta.gov']);
export const TRANSIENT_DAILY_GRACE_MS=6*3600_000;
export const TRANSIENT_MONTHLY_GRACE_MS=24*3600_000;

export function isWithinTransientGrace(host,activeEntry,now){
 if(!object(activeEntry)||typeof activeEntry.detail!=='string'||!activeEntry.detail.trim())return false;
 const codes=activeEntry.detail.split(',').map(c=>c.trim()).filter(Boolean);
 if(!codes.length||codes.some(c=>!TRANSIENT_ERROR_CODES.has(c)))return false;
 const since=Number.isSafeInteger(activeEntry.since)?activeEntry.since:activeEntry.lastSeen;
 if(!Number.isSafeInteger(since)||now<since)return false;
 const graceMs=MONTHLY_QUARTERLY_HOSTS.has(String(host??'').toLowerCase())?TRANSIENT_MONTHLY_GRACE_MS:TRANSIENT_DAILY_GRACE_MS;
 return (now-since)<graceMs;
}

const groupVerdict=values=>values.includes('FAILED')?'failed':values.includes('OK')?'normal':'unknown';
 const counts=values=>({normal:values.filter(v=>v==='normal').length,failed:values.filter(v=>v==='failed').length,
  unknown:values.filter(v=>v==='unknown').length,total:values.length});
 export function buildCommunicationStateProjection(state,hostSnapshot,now=Date.now(),{transportEvidence=null}={}){
  if(!Number.isSafeInteger(now)||state?.communicationVersion!==1||!object(state.communicationSeen)||!object(state.active))
   throw Error('COMMUNICATION_STATE_UNAVAILABLE');
  const groups=new Map([...MONITORED_CALENDAR_SOURCES,...MONITORED_DIRECT_ENDPOINTS].map(id=>[id,[]]));
  const hosts=new Map(),hostLatestAt=new Map(),maps=new Map(),mappedHosts=new Set();let invalid=0,unmappedActive=0;
  const transientWarnings=[];
  const noteHostAt=(host,ts)=>{if(Number.isSafeInteger(ts)&&ts>0){const prev=hostLatestAt.get(host);if(prev===undefined||ts>prev)hostLatestAt.set(host,ts);}};
  const keys=new Set([...Object.keys(state.communicationSeen),...Object.keys(state.active)]);
   const historical=transportEvidence instanceof Map?transportEvidence:new Map();
   let historicalUsed=0;
  for(const key of keys){
   const match=verdictKey.exec(key),v=state.communicationSeen[key],active=Object.hasOwn(state.active,key);
   if(!match||!PUBLIC_HOST(match[1])){invalid++;if(active)unmappedActive++;continue;}
   const host=match[1];if(isRetiredHost(host))continue;
   if(!active&&['OPTIONAL_UNAVAILABLE','STALE_404_RETIRED','RETIRED_PROVIDER'].includes(v?.outcome))continue;
   const a=state.active[key];
   // A malformed active/seen pair cannot be green; stop the affected identity
   // from becoming an invented recovery. Do not edit or clear the PC state.
   const good=object(v)&&Number.isSafeInteger(v.at)&&v.at>0&&v.at<=now&&
    ['OK','FAILED'].includes(v.outcome)&&((v.outcome==='FAILED')===active)&&
    (!active||(object(a)&&a.lastSeen===v.at));
   const withinTransient=good&&active&&isWithinTransientGrace(host,a,now);
   const outcome=withinTransient?'OK':good?v.outcome:active?'FAILED':'UNKNOWN';
   if(withinTransient)transientWarnings.push({host,detail:a.detail,since:Number.isSafeInteger(a.since)?a.since:a.lastSeen});
   if(!good)invalid++;
   if(!hosts.has(host))hosts.set(host,[]);
   hosts.get(host).push(outcome);
   const observed=good?v.at:Number.isSafeInteger(a?.lastSeen)&&a.lastSeen>0&&a.lastSeen<=now?a.lastSeen:null;
   noteHostAt(host,observed);
   let group;
   if(observed!==null){
    const day=new Date(observed).toISOString().slice(0,10);
    if(!maps.has(day))maps.set(day,calendarMapping(observed));
    group=maps.get(day).get(key);
   }
   if(group){groups.get(group).push(outcome);mappedHosts.add(host);}
   else if(active&&!withinTransient)unmappedActive++;
  }
  // The PC's actual verdict (including malformed active entries) always wins for
  // the same endpoint. Historical evidence only fills never-observed identities;
  // no mutation of PC state and no recovery of an active failure by another path.
  for(const [key,v] of historical){
   if(keys.has(key)||!object(v)||!Number.isSafeInteger(v.at)||v.at>now||now-v.at>WINDOW_MS||!['OK','FAILED'].includes(v.outcome))continue;
   const match=verdictKey.exec(key);if(!match||!PUBLIC_HOST(match[1])||isRetiredHost(match[1]))continue;
   const host=match[1];if(!hosts.has(host))hosts.set(host,[]);hosts.get(host).push(v.outcome);
   noteHostAt(host,v.at);
   const day=new Date(v.at).toISOString().slice(0,10);
   if(!maps.has(day))maps.set(day,calendarMapping(v.at));
   const group=maps.get(day).get(key);if(group){groups.get(group).push(v.outcome);mappedHosts.add(host);}
   historicalUsed++;
  }
  const baseRoster=Array.isArray(hostSnapshot?.items)?[...new Set(hostSnapshot.items
   .filter(x=>PUBLIC_HOST(x?.host)&&!isRetiredHost(x.host)&&x.observedDays>=2&&x.requests>=2).map(x=>x.host))]:[];
  // Dynamic HTTP enrollment: when a real observed host roster exists, ensure no
  // active failing public host can hide outside the denominator.
  const roster=baseRoster.length
   ?[...new Set([...baseRoster,...[...hosts.entries()].filter(([h,vals])=>PUBLIC_HOST(h)&&!isRetiredHost(h)&&vals.includes('FAILED')).map(([h])=>h)])]
   :[];
  // Dynamic API enrollment: automatically count newly observed api.*/data.* hosts
  // (excluding retired hosts and SEC file/data host) beyond the legacy fixed list.
  // Expire OK-only dynamic API hosts after WINDOW_MS (14d) so removed APIs do not
  // linger as ghost OKs; FAILED hosts always stay visible until recovered or retired.
  const extraApiVerdicts=[...hosts.entries()]
   .filter(([h,vals])=>{
    if(!/^(?:api|data)\./i.test(h)||mappedHosts.has(h)||isRetiredHost(h)||h==='data.sec.gov')return false;
    if(vals.includes('FAILED'))return true;
    const latestAt=hostLatestAt.get(h);
    return Number.isSafeInteger(latestAt)&&now-latestAt<=WINDOW_MS;
   })
   .map(([,vals])=>groupVerdict(vals));
  const api=counts([...MONITORED_CALENDAR_SOURCES.map(id=>groupVerdict(groups.get(id))),...extraApiVerdicts]);
  const internal=counts([...groups.values()].map(groupVerdict));
  const http=roster.length?counts(roster.map(host=>groupVerdict(hosts.get(host)??[]))):null;
  // Preserve the approved historical cohort. Scope differences are diagnostic,
  // not an excuse to add arbitrary hosts or to silently clear PC failures.
  const activeOutsideRoster=[...hosts].filter(([host,values])=>values.includes('FAILED')&&!roster.includes(host)).length;
  const status=api.failed||(http?.failed??0)?'partial':api.unknown||!http||http.unknown?'unknown':'healthy';
  return {version:1,scope:'monitored-source-endpoints',source:'PC_COMMUNICATION_STATE_V1',
   coverage:'PARTIAL',inventoryVerified:true,limitedCoverage:false,observedAt:new Date(now).toISOString(),
   api,http,monitored:internal,status,diagnostics:{invalidStateIdentities:invalid,unmappedActive,activeOutsideRoster,historicalUsed,transientWarnings}};
 }
 export function readCommunicationState(base,{fileSystem=fs}={}){
  const file=path.join(path.basename(base)==='pc-writer'?base:path.join(base,'pc-writer'),'data-alert-state.json');
  const before=fileSystem.lstatSync(file);
  if(!before.isFile()||before.isSymbolicLink()||before.size>8*1024*1024)throw Error('COMMUNICATION_STATE_UNAVAILABLE');
  const raw=fileSystem.readFileSync(file,'utf8'),after=fileSystem.lstatSync(file);
  if(before.size!==after.size||before.mtimeMs!==after.mtimeMs)throw Error('COMMUNICATION_STATE_CHANGED');
  return JSON.parse(raw.replace(/^\ufeff/,''));
 }

// Only a caller with an attested active roster and current role evidence can
// produce this candidate. Historical audit receipts are not publication inputs.
export function buildFunctionalConnectionProjection(input,now=Date.now()){
 if(input?.historicalAudit===true||input?.publicationEligible===false)return null;
 const result=summarizeFunctionalProviders({...input,now});
 if(!result.inventoryComplete)return null;
 return summarizeFunctionalConnectionCounts({version:1,source:'PC_FUNCTIONAL_PROVIDER_V1',
  inventoryComplete:true,observedAt:new Date(now).toISOString(),...result.functionalCounts},now);
}

export async function storeLocalApiConnectionHealth(core,base,now=Date.now(),{runtimeEvidence=buildRuntimeProviderEvidence,notifyFunctional=notifyFunctionalProviderFailures}={}){
 const state=readCommunicationState(base);
 const transportEvidence=new Map();
 const hostSnapshot=buildApiConnectionHealthFromLog(base,now,{transportEvidence});
 const snapshot=buildCommunicationStateProjection(state,hostSnapshot,now,{transportEvidence});
 // Produce the input in this existing snapshot cycle. No independent writer,
 // provider fetch, scheduler, database schema or manually populated feed needed.
 try{
  const body=await runtimeEvidence(core,base,now,{observedHosts:hostSnapshot.items.map(x=>x.host)});
  await publicFeedStore(core).writeInput('functional-provider-evidence-v1',body,now);
  const input=await publicFeedStore(core).readInput('functional-provider-evidence-v1');
  if(JSON.stringify(input?.body)!==JSON.stringify(body))throw Error('FUNCTIONAL_INPUT_READBACK_FAILED');
  if(input?.body?.publicationEligible===true&&input.body.inventoryComplete===true){
   const functional=buildFunctionalConnectionProjection(input.body,now);
   if(functional)snapshot.functional=functional;
  }
  snapshot.diagnostics.functional={status:snapshot.functional?'VERIFIED':'INVENTORY_UNVERIFIED',
   taskScopeVerified:body.scope?.taskScopeVerified===true,unmappedHosts:body.scope?.unknownHosts?.length??null,
   evidenceRows:body.evidence?.length??0};
  // Existing publisher sends all output rows. Only safe aggregates use this
  // independent key; private evidence stays input-only on the PC.
  await publicFeedStore(core).writeOutput(FUNCTIONAL_CONNECTION_HEALTH_KEY,snapshot.functional??{version:1,source:'PC_FUNCTIONAL_PROVIDER_V1',inventoryComplete:false,observedAt:new Date(now).toISOString()},now);
  const aggregate=await publicFeedStore(core).readOutput(FUNCTIONAL_CONNECTION_HEALTH_KEY);
  if(JSON.stringify(aggregate?.body)!==JSON.stringify(snapshot.functional??{version:1,source:'PC_FUNCTIONAL_PROVIDER_V1',inventoryComplete:false,observedAt:new Date(now).toISOString()}))throw Error('FUNCTIONAL_OUTPUT_READBACK_FAILED');
  if(snapshot.functional){
   try{snapshot.diagnostics.functional.notification=notifyFunctional(base,input.body,now);}catch{snapshot.diagnostics.functional.notification={status:'NOTIFICATION_UNAVAILABLE'};}
  }
 }catch(error){snapshot.diagnostics.functional={status:'UNAVAILABLE',code:error?.message==='FUNCTIONAL_INPUT_READBACK_FAILED'?'FUNCTIONAL_INPUT_READBACK_FAILED':'FUNCTIONAL_EVIDENCE_UNAVAILABLE'};}
 await publicFeedStore(core).writeOutput(API_CONNECTION_HEALTH_KEY,snapshot,now);
 const check=await publicFeedStore(core).readOutput(API_CONNECTION_HEALTH_KEY);
 if(JSON.stringify(check?.body)!==JSON.stringify(snapshot))throw Error('API_CONNECTION_HEALTH_READBACK_FAILED');
 return {coverage:snapshot.coverage,monitoredSources:snapshot.monitored.total,
  normal:snapshot.monitored.normal,failed:snapshot.monitored.failed,unknown:snapshot.monitored.unknown,
  api:snapshot.api,http:snapshot.http,communicationSource:snapshot.source,observedAt:snapshot.observedAt,
  diagnostics:snapshot.diagnostics};
}
