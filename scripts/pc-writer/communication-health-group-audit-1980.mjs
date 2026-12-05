// #1980 diagnostic only: compare exact deployed mapping and stored observations; no writes or provider calls.
// Mapping pinned to 8e21a8e4e9958edc9004760245128eb01bd58151.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
const providerEndpointFingerprint=url=>{const u=new URL(url);return {host:u.hostname,id:createHash('sha256').update('GET\0'+u.hostname+'\0'+u.pathname).digest('hex').slice(0,32)}};
const MONITORED_URLS=Object.freeze({
 earnings_api:'https://api.earningsapi.com/v1/calendar/earnings',
 dol_eta539:'https://oui.doleta.gov/unemploy/csv/ar539.csv',
});

const CALENDAR_GETS=Object.freeze({
  bls:['https://www.bls.gov/schedule/news_release/bls.ics','https://www.bls.gov/news.release/cewbd.htm'],
  bea:['https://www.bea.gov/news/schedule/ics/online-calendar-subscription.ics'],
  fed:['https://www.federalreserve.gov/releases/g17/'],
  fed_calendar:[],
  fed_fomc:['https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm'],
  census:['https://www.census.gov/economic-indicators/calendar-listview.html'],
  eia:['https://www.eia.gov/petroleum/supply/weekly/includes/wpsr-calendar.json','https://www.eia.gov/petroleum/supply/weekly/schedule.php','https://ir.eia.gov/ngs/schedule.html','https://www.eia.gov/outlooks/steo/release_schedule.php','https://www.eia.gov/outlooks/steo/'],
  usda:['https://www.usda.gov/about-usda/general-information/staff-offices/office-chief-economist/commodity-markets/wasde-report'],
  usda_nass:['https://www.nass.usda.gov/publications/reports-by-release-day'],
  cftc:['https://www.cftc.gov/MarketReports/CommitmentsofTraders/ReleaseSchedule/index.htm'],
  treasury:['https://www.treasurydirect.gov/xml/TreasuryCUSIPRelease.xml','https://www.treasurydirect.gov/TA_WS/securities/search','https://api.fiscaldata.treasury.gov/services/api/fiscal_service/v1/accounting/od/auctions_query'],
  tic:['https://home.treasury.gov/data/treasury-international-capital-tic-system/release-dates-of-tic-data'],
  eia_epm:['https://www.eia.gov/electricity/monthly/'],
  nyfed:[]
 });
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
 
const verdict=values=>values.includes('FAILED')?'failed':values.includes('OK')?'normal':'unknown';
const isHost=h=>/^(?=.{4,180}$)[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(h)&&!/(?:^|\.)(?:localhost|local|internal|test|invalid)$/.test(h)&&!/^\d+(?:\.\d+){3}$/.test(h)&&h!=='data.alpaca.markets';
function readTail(file){
 let fd;try{fd=fs.openSync(file,'r');const a=fs.fstatSync(fd);const n=Math.min(a.size,8*1024*1024),start=a.size-n;const buf=Buffer.alloc(n);let p=0;while(p<n){const k=fs.readSync(fd,buf,p,n-p,start+p);if(!k)throw Error('SHORT_READ');p+=k;}const b=fs.fstatSync(fd);if(a.size!==b.size||a.mtimeMs!==b.mtimeMs)throw Error('LOG_CHANGED');let lines=buf.toString('utf8').split('\n');if(start)lines.shift();lines.pop();let rowsTruncated=lines.length>16000;lines=lines.slice(-16000);let invalid=0;const rows=[];for(const l of new Set(lines)){if(!l)continue;try{rows.push(JSON.parse(l))}catch{invalid++}}return {rows,status:'OBSERVED',bytes:a.size,tailTruncated:start>0,rowsTruncated,invalid};}catch(e){return {rows:[],status:'UNAVAILABLE',code:e.code??e.message}}finally{if(fd!==undefined)fs.closeSync(fd);}
}
const codesOK=(row)=>object(row)&&Number.isSafeInteger(row.requests)&&row.requests>0&&object(row.statuses)&&Object.values(row.statuses).every(n=>Number.isSafeInteger(n)&&n>=0)&&Object.values(row.statuses).reduce((a,b)=>a+b,0)===row.requests;
function classify(row,legacy=false){if(!codesOK(row))return 'UNKNOWN';let entries=Object.entries(row.statuses).filter(([,n])=>n>0);if(entries.some(([c])=>/^[45]\d\d$/.test(c)||(!legacy&&['NETWORK_ERROR','TIMEOUT'].includes(c))))return 'FAILED';return entries.every(([c])=>/^2\d\d$/.test(c)||c==='304')?'OK':'UNKNOWN';}
export function inspect1980(base){
 const now=Date.now(),cut=now-14*86400000;const state=JSON.parse(fs.readFileSync(path.join(base,'data-alert-state.json'),'utf8').replace(/^\ufeff/,''));if(state.communicationVersion!==1||!object(state.communicationSeen)||!object(state.active))throw Error('STATE_UNAVAILABLE');
 const groups=new Map([...Object.keys(CALENDAR_GETS),...Object.keys(MONITORED_URLS)].map(id=>[id,{id,state:[],recentNew:0,legacyExact:0,legacySuccess:0,legacyFailure:0,legacyUnknown:0,latestExact:null,latestHost:null}]));
 const mapCache=new Map(),mapped=(key,at)=>{const day=new Date(at).toISOString().slice(0,10);if(!mapCache.has(day))mapCache.set(day,calendarMapping(at));return mapCache.get(day).get(key)};
 const hostState=new Map(),add=(m,k,v)=>{if(!m.has(k))m.set(k,[]);m.get(k).push(v)};
 for(const key of new Set([...Object.keys(state.communicationSeen),...Object.keys(state.active)])){const match=verdictKey.exec(key);if(!match||!isHost(match[1]))continue;const v=state.communicationSeen[key],active=Object.hasOwn(state.active,key),a=state.active[key];const good=object(v)&&Number.isSafeInteger(v.at)&&v.at>0&&v.at<=now&&['OK','FAILED'].includes(v.outcome)&&((v.outcome==='FAILED')===active)&&(!active||(object(a)&&a.lastSeen===v.at));const result=good?v.outcome:active?'FAILED':'UNKNOWN';add(hostState,match[1],result);const at=good?v.at:Number.isSafeInteger(a?.lastSeen)&&a.lastSeen>0&&a.lastSeen<=now?a.lastSeen:null;if(at!==null){const group=mapped(key,at);if(group)groups.get(group).state.push(result)}}
 const collection=readTail(path.join(base,'collection-events.jsonl')),endpoint=readTail(path.join(base,'provider-endpoint-events.jsonl'));const hostRows=new Map(),hostAt=new Map();const day=at=>new Date(at+9*3600000).toISOString().slice(0,10);
 for(const row of collection.rows){const at=Date.parse(row?.at??'');if(!Number.isFinite(at)||at<cut||at>now+60000||!object(row.providers))continue;for(const [host,stats] of Object.entries(row.providers)){if(!isHost(host)||!codesOK(stats)||Object.keys(stats.statuses).some(c=>!/^\d{3}$/.test(c)&&!['NETWORK_ERROR','PROVIDER_QUOTA_GUARD'].includes(c)))continue;let h=hostRows.get(host);if(!h)hostRows.set(host,h={requests:0,days:new Set(),last:null});h.requests+=stats.requests;h.days.add(day(at));if(!h.last||at>=h.last.at)h.last={at,outcome:classify(stats,true)};hostAt.set(row.at+'|'+host,stats.requests);}}
 const hostExact=new Map();const latest=new Map();let matched=0,unlinked=0;
 for(const row of endpoint.rows){const at=Date.parse(row?.at??'');if(!Number.isFinite(at)||at<cut||at>now+60000)continue;
  for(const [host,routes] of Object.entries(row.communicationPaths??{})){if(!isHost(host)||!object(routes))continue;for(const [id,s] of Object.entries(routes)){if(!/^[a-f0-9]{32}$/.test(id)||!codesOK(s)||!Number.isSafeInteger(s.observedAt)||s.observedAt<cut||s.observedAt>now)continue;const g=mapped(host+':'+id,s.observedAt);if(g)groups.get(g).recentNew++;}}
  for(const [host,routes] of Object.entries(row.endpointPaths??{})){if(!isHost(host)||!object(routes))continue;const entries=Object.entries(routes);const count=entries.reduce((n,[,v])=>n+(codesOK(v)?v.requests:0),0);const linked=(!row.collector&&hostAt.has(row.at+'|'+host)&&count<=hostAt.get(row.at+'|'+host))||['SECTOR_PROVISIONAL','ALPACA_INCREMENTAL'].includes(row.collector);if(!linked){unlinked++;continue;}matched++;for(const [id,s] of entries){if(!/^[a-f0-9]{32}$/.test(id)||!codesOK(s))continue;const v=classify(s,true);const key=host+':'+id;const old=latest.get(key);if(!old||at>old.at||at===old.at&&v==='FAILED')latest.set(key,{at,outcome:v});const g=mapped(key,at);if(!g)continue;const x=groups.get(g);x.legacyExact++;if(v==='OK')x.legacySuccess++;else if(v==='FAILED')x.legacyFailure++;else x.legacyUnknown++;if(!x.latestExact||at>=x.latestExact.at)x.latestExact={at,outcome:v};}}
 }
 for(const [key,value] of latest)add(hostExact,key.split(':')[0],value.outcome);
 const api=[...groups.values()].map(({state,...x})=>({...x,state:verdict(state),matchedStateIdentities:state.length}));
 const roster=[...hostRows].filter(([,v])=>v.requests>=2&&v.days.size>=2).map(([host,v])=>({host,requests:v.requests,days:v.days.size,projection:verdict(hostState.get(host)??[]),historicalHostLast:v.last,historicalExact:verdict(hostExact.get(host)??[])}));
 const meta=({rows,...m})=>({...m,rowCount:rows.length});
 return {at:new Date(now).toISOString(),stateIdentities:Object.keys(state.communicationSeen).length,activeCount:Object.keys(state.active).length,api,roster,logs:{collection:meta(collection),endpoint:meta(endpoint)},matched,unlinked,checks:[{id:'group-inventory',ok:api.length===16}]};
}
