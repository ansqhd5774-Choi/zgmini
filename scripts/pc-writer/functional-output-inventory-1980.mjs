import fs from 'node:fs';
import path from 'node:path';
import {DatabaseSync} from 'node:sqlite';
const safe=s=>typeof s==='string'&&/^[A-Za-z0-9_.:-]{1,140}$/.test(s)?s:null;
const calendarIds=['bls','bea','fed','fed_calendar','fed_fomc','census','eia','usda','usda_nass','cftc','treasury','tic','eia_epm','nyfed'];
function readLog(base,name){
 const file=path.join(base,name),st=fs.lstatSync(file);
 if(!st.isFile()||st.isSymbolicLink())throw Error('LOG_NOT_REGULAR');
 const fd=fs.openSync(file,'r');let b,start;
 try{start=Math.max(0,st.size-16*1024*1024);b=Buffer.alloc(st.size-start);let n=0;while(n<b.length){let k=fs.readSync(fd,b,n,b.length-n,start+n);if(!k)throw Error('SHORT_READ');n+=k;}const after=fs.fstatSync(fd);if(after.size!==st.size||after.mtimeMs!==st.mtimeMs)throw Error('LOG_CHANGED_DURING_READ');}finally{fs.closeSync(fd);}
 const lines=b.toString('utf8').split('\n');if(start)lines.shift();const partialTail=lines.pop()!=='';let invalid=0;const records=[];
 for(const line of new Set(lines)){if(!line)continue;try{const e=JSON.parse(line);if(!Number.isFinite(Date.parse(e.at)))invalid++;else records.push(e);}catch{invalid++;}}
 return {records,invalid,truncated:start>0,partialTail};
}
function readJson(base,name){const x=JSON.parse(fs.readFileSync(path.join(base,name),'utf8').replace(/^\ufeff/,''));return x;}
function receipt(e){return {at:e.at,lane:safe(e.lane),job:safe(e.job),status:safe(e.status),sourceStatus:safe(e.sourceStatus),reason:safe(e.reason),feeds:Array.isArray(e.feeds)?e.feeds.map(x=>({key:safe(x.key),status:safe(x.status)})):[]};}
export function inspectFunctionalOutputs(base){
 const now=Date.now(),window=14*86400000,logs=readLog(base,'collection-events.jsonl'),endpoints=readLog(base,'provider-endpoint-events.jsonl');
 const hosts=new Map(),jobs=new Map();
 for(const e of logs.records){const at=Date.parse(e.at);if(at>now||now-at>window)continue;const rec=receipt(e),jk=(rec.lane??'unknown')+':'+(rec.job??'unassigned');if(!jobs.has(jk)||Date.parse(jobs.get(jk).at)<at)jobs.set(jk,rec);
 for(const [host,p] of Object.entries(e.providers??{})){if(!/^[a-z0-9.-]{4,180}$/.test(host)||host==='data.alpaca.markets'||!Number.isSafeInteger(p?.requests)||p.requests<=0)continue;
 const h=hosts.get(host)??{host,requests:0,days:new Set(),jobs:new Map(),routes:new Set()};h.requests+=p.requests;h.days.add(new Date(at+32400000).toISOString().slice(0,10));
 const j=h.jobs.get(jk)??{latest:null,latestStoredRun:null,latestSuccessfulFeedRun:null};
 if(!j.latest||Date.parse(j.latest.at)<at)j.latest={...rec,statuses:p.statuses};
 if(rec.status==='COMPLETE'&&rec.sourceStatus==='STORED'&&(!j.latestStoredRun||Date.parse(j.latestStoredRun.at)<at))j.latestStoredRun=rec;
 if(rec.feeds.some(f=>['STORED','READY','COMPLETE','SUCCESS','UPDATED'].includes(f.status))&&(!j.latestSuccessfulFeedRun||Date.parse(j.latestSuccessfulFeedRun.at)<at))j.latestSuccessfulFeedRun=rec;
 h.jobs.set(jk,j);hosts.set(host,h);
 }}
 for(const e of endpoints.records){const at=Date.parse(e.at);if(at>now||now-at>window)continue;
 for(const field of ['endpointPaths','communicationPaths'])for(const [host,rs] of Object.entries(e[field]??{})){if(host==='data.alpaca.markets'||!hosts.has(host))continue;for(const id of Object.keys(rs??{}))if(/^[a-f0-9]{32}$/.test(id))hosts.get(host).routes.add(id);}}
 const db=new DatabaseSync(path.join(base,'storage','core.sqlite'),{readOnly:true});let rows,cal,health;
 try{db.exec('PRAGMA query_only=ON');rows=db.prepare("SELECT kind,feed_key,count(*) AS row_count,max(stored_at) AS last_stored_at FROM public_feed_snapshots_v1 GROUP BY kind,feed_key ORDER BY kind,feed_key").all();
 const get=key=>{const r=db.prepare("SELECT body,stored_at FROM public_feed_snapshots_v1 WHERE kind='output' AND feed_key=? AND snapshot_key='current'").get(key);return r?{body:JSON.parse(r.body),storedAt:r.stored_at}:null;};cal=get('release-calendar');health=get('api-connection-health');
 }finally{db.close();}
 const writer=readJson(base,'local-writer-last-run.json'),ledger=readJson(base,'local-publication-ledger.json');
 const calendar=calendarIds.map(id=>({id,status:safe(cal?.body?.sources?.[id]?.status),checkedAt:cal?.body?.sources?.[id]?.checkedAt??null,attemptedAt:cal?.body?.sources?.[id]?.attemptedAt??null}));
 const observed=[...hosts.values()].map(h=>({host:h.host,requests:h.requests,observedDays:h.days.size,endpointCount:h.routes.size,jobs:[...h.jobs.entries()].map(([job,v])=>({job,...v}))})).sort((a,b)=>a.host.localeCompare(b.host));
 const repeated=observed.filter(h=>h.requests>=2&&h.observedDays>=2);
 const failedTargets=(writer.failures??[]).map(x=>typeof x==='string'?safe(x):{id:safe(x?.id),key:safe(x?.key),phase:safe(x?.phase),reason:safe(x?.reason)}); 
 return {observedAt:new Date(now).toISOString(),scope:'observed runtime evidence, not all configured sources or exact host-to-output proof',logCoverage:{collectionRows:logs.records.length,collectionInvalid:logs.invalid,collectionTruncated:logs.truncated,collectionPartialTail:logs.partialTail,endpointRows:endpoints.records.length,endpointInvalid:endpoints.invalid,endpointTruncated:endpoints.truncated,endpointPartialTail:endpoints.partialTail},calendar,calendarStoredAt:cal?.storedAt??null,calendarReady:calendar.filter(x=>x.status==='READY').length,calendarFailed:calendar.filter(x=>x.status==='SOURCE_FAILED').length,observedHostCount:observed.length,repeatedHostCount:repeated.length,observed,latestJobReceipts:[...jobs.values()],storedFeedMetadata:rows.map(x=>({kind:safe(x.kind),key:safe(x.feed_key),rowCount:x.row_count,lastStoredAt:x.last_stored_at})),health:health?{storedAt:health.storedAt,api:health.body.api,http:health.body.http}:null,writer:{at:writer.at,status:safe(writer.status),source:safe(writer.source),failedTargets,projections:(writer.projections??[]).map(x=>({id:safe(x.id),status:safe(x.status)}))},ledger:{status:safe(ledger.status),at:ledger.at},checks:[{id:'functional-evidence-inventory',ok:true}]};
}
