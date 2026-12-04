// Narrow verification of regular calendar collection and historical cohort coverage.
import fs from 'node:fs';
import path from 'node:path';
import {readCommunicationState,buildCommunicationStateProjection} from './api-connection-health.mjs';
function read(base,name,max){
 const file=path.join(base,name),a=fs.lstatSync(file);
 if(!a.isFile()||a.isSymbolicLink()||a.size>max)throw Error('READBACK_UNAVAILABLE');
 const data=fs.readFileSync(file,'utf8'),b=fs.lstatSync(file);
 if(a.size!==b.size||a.mtimeMs!==b.mtimeMs)throw Error('READBACK_CHANGED');
 return {data:data.replace(/^\ufeff/,''),modifiedAt:new Date(b.mtimeMs).toISOString()};
}
export function inspectWebCommunicationCoverage(base){
 const now=Date.now(),state=readCommunicationState(base);
 const report=JSON.parse(read(base,'local-collection-last-run.json',4*1024*1024).data);
 const cal=report.releaseCalendar??{};
 const log=read(base,'collection-events.jsonl',8*1024*1024);
 const roster=new Map(),unique=new Set(),days=14*86400000;
 // Same existing host roster boundary (14 days, 2 KST days, 2 requests);
 // only aggregate counts and real receipt timestamps leave this export.
 const lines=log.data.split('\n');lines.pop();
 for(const line of lines.slice(-16000)){
  if(!line||unique.has(line))continue;unique.add(line);
  let event;try{event=JSON.parse(line)}catch{continue}
  const at=Date.parse(event?.at??'');
  if(!Number.isFinite(at)||at>now+60000||now-at>days||!event.providers||Array.isArray(event.providers))continue;
  for(const [host,v] of Object.entries(event.providers)){
   if(host==='data.alpaca.markets'||!v||!Number.isSafeInteger(v.requests)||v.requests<1||!v.statuses)continue;
   const codes=Object.entries(v.statuses);
   if(codes.some(([k,n])=>!(/^[1-5][0-9]{2}$/.test(k)||['NETWORK_ERROR','PROVIDER_QUOTA_GUARD'].includes(k))||!Number.isSafeInteger(n)||n<0)||codes.reduce((n,[,v])=>n+v,0)!==v.requests)continue;
   const row=roster.get(host)??{host,requests:0,days:new Set(),last:0};row.requests+=v.requests;row.days.add(new Date(at+9*3600000).toISOString().slice(0,10));row.last=Math.max(row.last,at);roster.set(host,row);
  }
 }
 const items=[...roster.values()].sort((a,b)=>b.last-a.last||a.host.localeCompare(b.host)).slice(0,128).map(x=>({host:x.host,requests:x.requests,observedDays:x.days.size}));
 const p=buildCommunicationStateProjection(state,{items},now);
 const status=x=>typeof x==='string'&&/^[A-Z0-9_]{1,80}$/.test(x)?x:null;
 return {projection:p,pcSeen:Object.keys(state.communicationSeen).length,pcActive:Object.keys(state.active).length,
 collectionAt:typeof report.at==='string'?report.at:null,collectionStatus:status(report.status),
 lane: ['core','korea','cnn-minute'].includes(report.lane)?report.lane:null,
 calendarStatus:status(cal.status),calendarProviderRequests:Number.isSafeInteger(cal.providerRequests)?cal.providerRequests:null,
 logModifiedAt:log.modifiedAt,checks:[{id:'coverage',apiCount:p.api.total,httpCount:p.http?.total??0}]};
}
