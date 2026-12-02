import {env} from 'cloudflare:workers';
import {CNN_OBSERVED_ARCHIVE_KEY,CNN_OBSERVED_ARCHIVE_VERSION} from '../../../../lib/cnn-observed-archive-r1.mjs';
import {sampleCnnObservedPoints,projectCnnObservedPeriodPoints} from '../../../../lib/cnn-observed-sampling-r1.mjs';
import {addStoredCnnObservation,addStoredCnnVerifiedCheck} from '../../../../lib/cnn-observed-reader-integrity-r1.mjs';

// Public stored-score reader only; never calls CNN or starts collection.
const DAYS={ '1D':2,'1W':9,'1M':33,'3M':96,'6M':188,'1Y':370 } as const;
const MS_DAY=86400000;
const DAY=/^\d{4}-\d{2}-\d{2}$/;
const validCalendarDay=(value:string)=>DAY.test(value)&&Number.isFinite(Date.parse(value))&&
 new Date(Date.parse(value)).toISOString().slice(0,10)===value;
export async function GET(request:Request){
 const url=new URL(request.url);
 const period=url.searchParams.get('period')??'1D';
 const days=DAYS[period as keyof typeof DAYS];
 if(!days)return Response.json({status:'INVALID_PERIOD'},{status:400});
 const from=url.searchParams.get('from'),to=url.searchParams.get('to');
 const custom=from!==null||to!==null;
 if(custom&&(!from||!to||!validCalendarDay(from)||!validCalendarDay(to)||Date.parse(from)>Date.parse(to)||Date.parse(to)-Date.parse(from)>7*MS_DAY))
  return Response.json({status:'INVALID_DATE_RANGE'},{status:400});
 const now=Date.now();
 const start=custom?from!:new Date(now-(days-1)*MS_DAY).toISOString().slice(0,10);
 const end=custom?to!:new Date(now).toISOString().slice(0,10);
 // Use the last stored CNN source day for the default 1D view. A weekend or
 // holiday must not make the last real observations disappear from the chart.
 const latestSourceDay=period==='1D'&&!custom;
 const initialRows=latestSourceDay
  ? await env.DB.prepare("SELECT snapshot_key,body FROM public_feed_snapshots_v1 WHERE kind='output' AND feed_key=? ORDER BY snapshot_key DESC LIMIT 2")
    .bind(CNN_OBSERVED_ARCHIVE_KEY).all<{snapshot_key:string,body:string}>()
  : await env.DB.prepare("SELECT snapshot_key,body FROM public_feed_snapshots_v1 WHERE kind='output' AND feed_key=? AND snapshot_key BETWEEN ? AND ? ORDER BY snapshot_key ASC LIMIT 371")
    .bind(CNN_OBSERVED_ARCHIVE_KEY,start,end).all<{snapshot_key:string,body:string}>();
 const isEmptyArchiveDay=(row:{snapshot_key:string,body:string})=>{
  try{
   const body=JSON.parse(row.body);
   return body?.version===CNN_OBSERVED_ARCHIVE_VERSION&&body.date===row.snapshot_key
    &&Array.isArray(body.observations)&&body.observations.length===0;
  }catch{return false;}
 };
 let archiveRows=initialRows.results??[];
 if(latestSourceDay&&archiveRows.some(isEmptyArchiveDay)){
  const fallback=await env.DB.prepare("SELECT snapshot_key,body FROM public_feed_snapshots_v1 WHERE kind='output' AND feed_key=? ORDER BY snapshot_key DESC LIMIT 371")
   .bind(CNN_OBSERVED_ARCHIVE_KEY).all<{snapshot_key:string,body:string}>();
  const selected:typeof archiveRows=[];
  let populatedDays=0;
  for(const row of fallback.results??[]){
   selected.push(row);
   if(!isEmptyArchiveDay(row))populatedDays++;
   if(populatedDays===2)break;
  }
  archiveRows=selected;
 }
 const byTime=new Map<string,{observedAt:string,score:number}>();
 let validDays=0;
 for(const row of archiveRows){
  let entry:{version?:unknown;date?:unknown;observations?:unknown}|null;
  try{entry=JSON.parse(row.body) as typeof entry;}catch{return Response.json({status:'STORED_ARCHIVE_INVALID'},{status:503});}
  if(entry?.version!==CNN_OBSERVED_ARCHIVE_VERSION||entry.date!==row.snapshot_key||!Array.isArray(entry.observations))
   return Response.json({status:'STORED_ARCHIVE_INVALID'},{status:503});
  validDays++;
  for(const point of entry.observations){
   const ms=Date.parse(point?.observedAt??'');
   if(!Number.isFinite(ms)||ms>now+300000||!Number.isFinite(point?.score)||point.score<0||point.score>100||new Date(ms).toISOString().slice(0,10)!==row.snapshot_key)
    return Response.json({status:'STORED_ARCHIVE_INVALID'},{status:503});
   const key=new Date(ms).toISOString();
   if(!addStoredCnnObservation(byTime,key,point.score))
    return Response.json({status:'STORED_ARCHIVE_INVALID'},{status:503});
  }
 }

 // Successful PC verification records are separate from CNN's original observations.
 // Never treat a repeat of an unchanged CNN timestamp as a newly published CNN observation.
 const checkedRows=await env.DB.prepare("SELECT snapshot_key,body FROM public_feed_snapshots_v1 WHERE kind='output' AND feed_key='fear-greed-verified-checks' AND snapshot_key BETWEEN ? AND ? ORDER BY snapshot_key ASC LIMIT 371")
   .bind(start,end).all<{snapshot_key:string,body:string}>();
 const checkedByTime=new Map<string,{checkedAt:string,sourceObservedAt:string,score:number}>();
 for(const row of checkedRows.results??[]){
  let entry:{version?:unknown;date?:unknown;checks?:unknown}|null;
  try{entry=JSON.parse(row.body) as typeof entry;}catch{return Response.json({status:'STORED_CHECKS_INVALID'},{status:503});}
  if(entry?.version!=='CNN_VERIFIED_CHECKS_R1'||entry.date!==row.snapshot_key||!Array.isArray(entry.checks))
   return Response.json({status:'STORED_CHECKS_INVALID'},{status:503});
  for(const item of entry.checks){
   const at=Date.parse(item?.checkedAt??''),original=Date.parse(item?.sourceObservedAt??'');
   if(!Number.isFinite(at)||!Number.isFinite(original)||new Date(at).toISOString()!==item.checkedAt||new Date(original).toISOString()!==item.sourceObservedAt||
      new Date(at).toISOString().slice(0,10)!==row.snapshot_key||original>at+300000||
      !Number.isFinite(item.score)||item.score<0||item.score>100||item.sourceStoredAt!==at)
    return Response.json({status:'STORED_CHECKS_INVALID'},{status:503});
   if(!addStoredCnnVerifiedCheck(checkedByTime,item.checkedAt,item.sourceObservedAt,item.score))
    return Response.json({status:'STORED_CHECKS_INVALID'},{status:503});
  }
 }
 const allChecks=[...checkedByTime.values()].sort((a,b)=>a.checkedAt.localeCompare(b.checkedAt));
 const checkedPoints=(custom||period==='1D'||period==='1W'?allChecks:
  sampleCnnObservedPoints(allChecks.map(p=>({...p,observedAt:p.checkedAt})))
   .map(({checkedAt,sourceObservedAt,score})=>({checkedAt,sourceObservedAt,score})));

 const saved=[...byTime.values()].sort((a,b)=>a.observedAt.localeCompare(b.observedAt));
 const lastSource=saved.at(-1)?.observedAt;
 const lastSourceTime=lastSource?Date.parse(lastSource):NaN;
 const all=latestSourceDay&&Number.isFinite(lastSourceTime)
  ? saved.filter(point=>Date.parse(point.observedAt)>=lastSourceTime-MS_DAY)
  : saved;
 // Do not apply index-based extrema sampling before a genuine period bucket.
 // The 1M/3M/6M/1Y line must use the last *real* observedAt in each bucket.
 // Keep 1D, 1W, custom <=7-day lookups and verified PC check sampling unchanged.
 const points=custom||period==='1D'||period==='1W'?all:projectCnnObservedPeriodPoints(all,period as '1M'|'3M'|'6M'|'1Y');
 const rangeEnd=latestSourceDay&&lastSource?lastSource.slice(0,10):end;
 const rangeStart=latestSourceDay&&lastSource
  ? new Date(Date.parse(rangeEnd+'T00:00:00Z')-MS_DAY).toISOString().slice(0,10)
  : start;
 return Response.json({status:all.length||allChecks.length?'READY':'PENDING',version:CNN_OBSERVED_ARCHIVE_VERSION,period,range:{start:rangeStart,end:rangeEnd},availableDays:validDays,totalObservedPoints:all.length,sampled:points.length<all.length,points,verifiedCheckCount:allChecks.length,checkedPoints,checkTimeMeaning:'PC_VERIFIED_STORED_AT'},{
  headers:{'cache-control':'public, max-age=60, must-revalidate','x-data-source':'STORED','x-content-type-options':'nosniff'}
 });
}
