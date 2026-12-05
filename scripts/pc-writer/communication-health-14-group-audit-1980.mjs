import fs from 'node:fs';
import path from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {providerEndpointFingerprint} from './provider-endpoint-fingerprint.mjs';
import {MONITORED_CALENDAR_SOURCES,MONITORED_DIRECT_ENDPOINTS} from '../../worker/api-connection-health.mjs';
import {readCommunicationState,buildMonitoredSourceHealth,buildCommunicationStateProjection} from './api-connection-health.mjs';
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

function readTail(base,name){
 const f=path.join(base,name),a=fs.lstatSync(f);
 if(!a.isFile()||a.isSymbolicLink())throw Error('AUDIT_FILE_UNSAFE');
 const fd=fs.openSync(f,'r');let buf;
 try{const start=Math.max(0,a.size-8*1024*1024);buf=Buffer.alloc(a.size-start);let n=0;while(n<buf.length){const got=fs.readSync(fd,buf,n,buf.length-n,start+n);if(!got)throw Error('SHORT_READ');n+=got;}const b=fs.fstatSync(fd);if(b.size!==a.size||b.mtimeMs!==a.mtimeMs)throw Error('AUDIT_FILE_CHANGED');}finally{fs.closeSync(fd);}
 const lines=buf.toString('utf8').split('\n');if(a.size>buf.length)lines.shift();lines.pop();return {lines:lines.slice(-16000),truncated:a.size>buf.length||lines.length>16000};
}
const validCodes=row=>row&&Number.isSafeInteger(row.requests)&&row.requests>0&&row.statuses&&Object.entries(row.statuses).every(([k,n])=>/^[1-5][0-9]{2}$|^NETWORK_ERROR$|^PROVIDER_QUOTA_GUARD$|^TIMEOUT$|^UNKNOWN$/.test(k)&&Number.isSafeInteger(n)&&n>=0)&&Object.values(row.statuses).reduce((a,b)=>a+b,0)===row.requests;
const compact=(at,row)=>({at:new Date(at).toISOString(),statuses:row.statuses,requests:row.requests});
export function inspectFourteenGroups(base){
 const now=Date.now(),state=readCommunicationState(base),endpoint=readTail(base,'provider-endpoint-events.jsonl'),hostLog=readTail(base,'collection-events.jsonl');
 const db=new DatabaseSync(path.join(base,'storage','core.sqlite'),{readOnly:true});
 let cal;try{db.exec('PRAGMA query_only=ON');const row=db.prepare("SELECT body,stored_at FROM public_feed_snapshots_v1 WHERE kind='output' AND feed_key=? AND snapshot_key='current'").get('release-calendar');cal=row?{storedAt:row.stored_at,body:JSON.parse(row.body)}:null;}finally{db.close();}
 const report=JSON.parse(fs.readFileSync(path.join(base,'local-collection-last-run.json'),'utf8').replace(/^\ufeff/,''));
 const groups=new Map([...MONITORED_CALENDAR_SOURCES,...MONITORED_DIRECT_ENDPOINTS].map(id=>[id,{id,pc:[],oldLatest:null,oldLast2xx:null,oldRows:0,taggedLatest:null,taggedRows:0}]));
 const hosts=new Map();
 for(const line of new Set(hostLog.lines)){let e;try{e=JSON.parse(line)}catch{continue}const t=Date.parse(e.at);if(!Number.isFinite(t)||t>now+60000||now-t>14*86400000)continue;for(const [host,row] of Object.entries(e.providers??{})){if(host==='data.alpaca.markets'||!validCodes(row))continue;const h=hosts.get(host)??{host,requests:0,days:new Set(),last:0,last2xx:null,latest:null};h.requests+=row.requests;h.days.add(new Date(t+9*3600000).toISOString().slice(0,10));if(t>=h.last){h.last=t;h.latest=compact(t,row)}if(Object.entries(row.statuses).some(([k,n])=>k.startsWith('2')&&n>0)&&(!h.last2xx||t>=Date.parse(h.last2xx.at)))h.last2xx=compact(t,row);hosts.set(host,h)}}
 for(const line of new Set(endpoint.lines)){let e;try{e=JSON.parse(line)}catch{continue}const t=Date.parse(e.at);if(!Number.isFinite(t)||t>now+60000||now-t>14*86400000)continue;for(const [field,tagged] of [['endpointPaths',false],['communicationPaths',true]])for(const [host,routes] of Object.entries(e[field]??{}))for(const [id,row] of Object.entries(routes??{})){if(!validCodes(row))continue;const at=tagged?row.observedAt:t;if(!Number.isSafeInteger(at)||at<=0||at>now+60000)continue;const g=groups.get(calendarMapping(at).get(host+':'+id));if(!g)continue;const k=tagged?'taggedLatest':'oldLatest';g[tagged?'taggedRows':'oldRows']++;if(!g[k]||at>=Date.parse(g[k].at))g[k]=compact(at,row);if(!tagged&&Object.entries(row.statuses).some(([k,n])=>k.startsWith('2')&&n>0)&&(!g.oldLast2xx||at>=Date.parse(g.oldLast2xx.at)))g.oldLast2xx=compact(at,row)}}
 for(const [key,v] of Object.entries(state.communicationSeen)){if(!Number.isSafeInteger(v?.at)||v.at<=0||v.at>now)continue;const g=groups.get(calendarMapping(v.at).get(key));const evidence={at:new Date(v.at).toISOString(),outcome:v.outcome,active:Object.hasOwn(state.active,key)};if(g)g.pc.push(evidence);const host=key.slice(0,key.lastIndexOf(':'));if(hosts.has(host))(hosts.get(host).pc??=[]).push(evidence);}
 const old=buildMonitoredSourceHealth(cal?.body,{status:'OBSERVED',lines:endpoint.lines},now);
 const roster=[...hosts.values()].filter(h=>h.days.size>=2&&h.requests>=2).sort((a,b)=>b.last-a.last||a.host.localeCompare(b.host)).slice(0,128).map(h=>({host:h.host,requests:h.requests,observedDays:h.days.size,latest:h.latest,last2xx:h.last2xx,pc:h.pc??[]}));
 const detail=[...groups.values()].map(g=>({...g,legacy:old.items.find(x=>x.id===g.id),calendar:cal?.body?.sources?.[g.id]?{status:cal.body.sources[g.id].status,checkedAt:cal.body.sources[g.id].checkedAt??null,attemptedAt:cal.body.sources[g.id].attemptedAt??null}:null}));
 return {observedAt:new Date(now).toISOString(),calendarStoredAt:cal?.storedAt??null,collection:{at:report.at,status:report.status,calendarStatus:report.releaseCalendar?.status,providerRequests:report.releaseCalendar?.providerRequests},endpointLogTruncated:endpoint.truncated,hostLogTruncated:hostLog.truncated,pcSeen:Object.keys(state.communicationSeen).length,pcActive:Object.keys(state.active).length,projection:buildCommunicationStateProjection(state,{items:roster},now),groups:detail,hosts:roster,checks:detail.filter(g=>MONITORED_CALENDAR_SOURCES.includes(g.id)).map(g=>({id:g.id}))};
}
