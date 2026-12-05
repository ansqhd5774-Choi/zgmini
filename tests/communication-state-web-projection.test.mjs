import {test} from 'node:test';
import assert from 'node:assert/strict';
import {buildCommunicationStateProjection,buildApiConnectionHealthFromLog,rememberHistoricalHttpResponse} from '../scripts/pc-writer/api-connection-health.mjs';
import {providerEndpointFingerprint} from '../scripts/pc-writer/provider-endpoint-fingerprint.mjs';
import {summarizeApiConnectionHealth,publicApiConnectionSummary,readPublicApiConnectionHealth} from '../worker/api-connection-health.mjs';
import {RELEASE_SOURCES} from '../lib/release-calendar.mjs';

const now=Date.parse('2026-12-05T00:00:00Z');
const state=()=>({communicationVersion:1,communicationSeen:{},active:{}});
const observe=(s,url,outcome,at=now-1000)=>{
 const fp=providerEndpointFingerprint(url),key=fp.host+':'+fp.id;
 s.communicationSeen[key]={at,outcome};
 if(outcome==='FAILED')s.active[key]={lastSeen:at,detail:'503'};
 else delete s.active[key];
 return key;
};
const roster=(...hosts)=>({items:hosts.map(host=>({host,observedDays:2,requests:2}))});
const result=(s,h,at=now)=>publicApiConnectionSummary(summarizeApiConnectionHealth(buildCommunicationStateProjection(s,h,at),at));

test('only actual PC verdicts count: no calendar parse or inferred cadence',()=>{
 const s=state();observe(s,RELEASE_SOURCES.bea.url,'OK',now-100*3600000);
 const h=roster('www.bea.gov');h.items[0].lastOutcome='failure';h.items[0].lastEventStatuses={'503':1};h.items[0].expectedIntervalMs=60000;
 const x=result(s,h);
 assert.deepEqual(x.api,{normal:1,failed:0,unknown:13,total:14});
 assert.deepEqual(x.http,{normal:1,failed:0,unknown:0,total:1});
 assert.equal(x.status,'unknown');
});
test('Fed G17, FOMC and monthly calendar are distinct exact endpoint groups',()=>{
 const s=state();observe(s,RELEASE_SOURCES.fed.url,'OK');
 observe(s,RELEASE_SOURCES.fed_fomc.url,'FAILED');
 observe(s,'https://www.federalreserve.gov/newsevents/2027-january.htm?view=calendar','OK');
 const x=result(s,roster('www.federalreserve.gov'));
 assert.deepEqual(x.api,{normal:2,failed:1,unknown:11,total:14});
 assert.equal(x.http.failed,1);assert.equal(x.status,'partial');
});
test('recovery requires the same endpoint; other successful paths cannot clear it',()=>{
 const s=state(),url=RELEASE_SOURCES.eia.url;
 observe(s,url,'FAILED');observe(s,RELEASE_SOURCES.eia_epm.url,'OK');
 assert.equal(result(s,roster('www.eia.gov')).http.failed,1);
 observe(s,url,'OK');
 const x=result(s,roster('www.eia.gov'));
 assert.equal(x.http.normal,1);assert.equal(x.api.normal,2);assert.equal(x.api.failed,0);
});
test('all fourteen verified collector groups map, including dynamic exact GET paths',()=>{
 const s=state();
 const urls=Object.entries(RELEASE_SOURCES).map(([id,spec])=>id==='fed_calendar'?'https://www.federalreserve.gov/newsevents/2026-december.htm?view=calendar':
 id==='census'?'https://www.census.gov/economic-indicators/calendar-listview-2026.html':
 id==='nyfed'?'https://www.newyorkfed.org/research/calendars/i-dec26.html':spec.url);
 for(const u of urls)observe(s,u,'OK');
 const x=result(s,roster(...new Set(urls.map(u=>new URL(u).hostname))));
 assert.deepEqual(x.api,{normal:14,failed:0,unknown:0,total:14});
 assert.equal(x.status,'healthy');
});
test('known BLS alternative, EIA schedule, Treasury history and historical month identity',()=>{
 const s=state();
 observe(s,'https://www.bls.gov/schedule/2026/home.htm','OK',now-240*3600000);
 observe(s,'https://ir.eia.gov/ngs/schedule.html','FAILED');
 observe(s,'https://api.fiscaldata.treasury.gov/services/api/fiscal_service/v1/accounting/od/auctions_query?x=1','OK');
 observe(s,'https://www.newyorkfed.org/research/calendars/i-nov26.html','OK',now-240*3600000);
 const x=result(s,roster('www.bls.gov','ir.eia.gov','api.fiscaldata.treasury.gov','www.newyorkfed.org'));
 assert.equal(x.api.normal,3);assert.equal(x.api.failed,1);assert.equal(x.http.failed,1);
});
test('unknown quota or unrelated path never becomes a green API group',()=>{
 const s=state();
 observe(s,'https://www.bea.gov/unrelated','OK');
 const key=observe(s,RELEASE_SOURCES.fed.url,'UNKNOWN');
 assert.ok(key);
 const x=result(s,roster('www.bea.gov','www.federalreserve.gov'));
 assert.equal(x.api.normal,0);assert.equal(x.api.unknown,14);assert.equal(x.http.normal,1);assert.equal(x.http.unknown,1);
});
test('retired provider and single-observation host do not change the existing denominator',()=>{
 const s=state();observe(s,'https://data.alpaca.markets/v2/bars','FAILED');observe(s,'https://production.dataviz.cnn.io/index','OK');
 const h=roster('data.alpaca.markets','production.dataviz.cnn.io');h.items.push({host:'other.example.org',observedDays:1,requests:1});
 const x=result(s,h);
 assert.deepEqual(x.http,{normal:1,failed:0,unknown:0,total:1});
});
test('direct endpoint remains monitored; HTTP failure is from the same PC state',()=>{
 const s=state();observe(s,'https://api.earningsapi.com/v1/calendar/earnings','FAILED');
 const x=result(s,roster('api.earningsapi.com'));
 assert.equal(x.failed,1);assert.equal(x.http.failed,1);assert.equal(x.status,'partial');
});
test('malformed/missing state cannot publish a fabricated all-clear',()=>{
 assert.throws(()=>buildCommunicationStateProjection({},roster('www.bea.gov'),now),/COMMUNICATION_STATE_UNAVAILABLE/);
 const s=state();const k=observe(s,RELEASE_SOURCES.bea.url,'FAILED');s.communicationSeen[k].outcome='OK';
 const p=buildCommunicationStateProjection(s,roster('www.bea.gov'),now);
 assert.equal(p.api.failed,1);assert.equal(p.http.failed,1);assert.equal(p.diagnostics.invalidStateIdentities,1);
});
test('published projection freshness and count arithmetic are separate from endpoint age',()=>{
 const p=buildCommunicationStateProjection(state(),roster('www.bea.gov'),now);
 assert.equal(summarizeApiConnectionHealth(p,now+7200001).reason,'SOURCE_STALE');
 const broken={...p,api:{...p.api,normal:14}};
 assert.equal(summarizeApiConnectionHealth(broken,now).reason,'INVALID_COMMUNICATION_PROJECTION');
});
test('new public response is aggregate-only and uses one stored snapshot GET',async()=>{
 const s=state();observe(s,RELEASE_SOURCES.bea.url,'OK');
 const p=buildCommunicationStateProjection(s,roster('www.bea.gov'),now);let queries=0;
 const db={prepare(sql){queries++;assert.match(sql,/public_feed_snapshots_v1/);return {bind(key){assert.equal(key,'api-connection-health');return {first:async()=>({body:JSON.stringify(p)})}}}}};
 const res=await readPublicApiConnectionHealth(db,now),x=await res.json();
 assert.equal(queries,1);assert.equal(res.status,200);
 assert.equal(x.api.normal,1);assert.equal(x.http.normal,1);
 assert.deepEqual(Object.keys(x).sort(),['version','status','coverage','normal','failed','unknown','total','checkedAt','api','http'].sort());
 assert.ok(!JSON.stringify(x).includes('bea.gov'));assert.ok(!JSON.stringify(x).includes('diagnostics'));
});
test('unobserved roster is not empty healthy and scope mismatch remains diagnostic',()=>{
 const s=state();observe(s,'https://other.example.org/path','FAILED');
 const p=buildCommunicationStateProjection(s,{items:[]},now);
 assert.equal(p.http,null);assert.equal(p.status,'unknown');assert.equal(p.diagnostics.activeOutsideRoster,1);
});

test('reconciled historical HTTP responses fill missing identities without changing PC state',()=>{
 const s=state(),fp=providerEndpointFingerprint(RELEASE_SOURCES.bea.url),key=fp.host+':'+fp.id;
 const e=new Map();rememberHistoricalHttpResponse(e,key,{requests:1,statuses:{200:1}},now-1000);
 const before=JSON.stringify(s),h=roster(fp.host);
 const p=buildCommunicationStateProjection(s,h,now,{transportEvidence:e});
 assert.equal(p.api.normal,1);assert.equal(p.http.normal,1);assert.equal(p.diagnostics.historicalUsed,1);
 assert.equal(JSON.stringify(s),before);
 observe(s,RELEASE_SOURCES.bea.url,'FAILED');
 assert.equal(buildCommunicationStateProjection(s,h,now,{transportEvidence:e}).api.failed,1);
 observe(s,RELEASE_SOURCES.bea.url,'OK');
 rememberHistoricalHttpResponse(e,key,{requests:1,statuses:{503:1}},now-100);
 assert.equal(buildCommunicationStateProjection(s,h,now,{transportEvidence:e}).api.normal,1);
});
test('explicit HTTP evidence only: 304, failure priority, ambiguous legacy errors and quota',()=>{
 const fp=providerEndpointFingerprint(RELEASE_SOURCES.bea.url),key=fp.host+':'+fp.id,e=new Map();
 rememberHistoricalHttpResponse(e,key,{requests:1,statuses:{NETWORK_ERROR:1}},now-1000);
 assert.equal(e.size,0);
 rememberHistoricalHttpResponse(e,key,{requests:1,statuses:{PROVIDER_QUOTA_GUARD:1}},now-1000);
 assert.equal(e.size,0);
 rememberHistoricalHttpResponse(e,key,{requests:1,statuses:{304:1}},now-3000);
 assert.equal(e.get(key).outcome,'OK');
 rememberHistoricalHttpResponse(e,key,{requests:2,statuses:{200:1,503:1}},now-2000);
 assert.equal(e.get(key).outcome,'FAILED');
 rememberHistoricalHttpResponse(e,key,{requests:1,statuses:{200:1}},now-2000);
 assert.equal(e.get(key).outcome,'FAILED');
 rememberHistoricalHttpResponse(e,key,{requests:1,statuses:{200:1}},now-1000);
 assert.equal(e.get(key).outcome,'OK');
 const old=new Map([[key,{at:now-15*86400000,outcome:'OK'}]]);
 assert.equal(buildCommunicationStateProjection(state(),roster(fp.host),now,{transportEvidence:old}).api.unknown,14);
});
test('legacy receipts require exact complete independent host status reconciliation',()=>{
 const fp=providerEndpointFingerprint(RELEASE_SOURCES.bea.url),key=fp.host+':'+fp.id;
 const at=new Date(now-1000).toISOString();
 const collection={at,providers:{[fp.host]:{requests:1,statuses:{200:1}}}};
 const record={at,endpointTrackingOmitted:0,endpointPaths:{[fp.host]:{[fp.id]:{requests:1,statuses:{200:1}}}}};
 function run(r,collectionRows=[collection]){
  const data=[Buffer.from(collectionRows.map(x=>JSON.stringify(x)).join('\n')+'\n'),Buffer.from(JSON.stringify(r)+'\n')];
  const fileSystem={lstatSync(p){const isDir=p.endsWith('pc-writer');return {isDirectory:()=>isDir,isSymbolicLink:()=>false,isFile:()=>!isDir,size:1}},
   openSync(p){return p.endsWith('collection-events.jsonl')?0:1},fstatSync(fd){return {size:data[fd].length,mtimeMs:1}},
   readSync(fd,buf,offset,length,pos){return data[fd].copy(buf,offset,pos,pos+length)},closeSync(){}};
  const evidence=new Map();buildApiConnectionHealthFromLog('pc-writer',now,{fileSystem,transportEvidence:evidence});return evidence;
 }
 assert.equal(run(record).get(key).outcome,'OK');
 assert.equal(run({...record,endpointTrackingOmitted:1}).size,0);
 assert.equal(run({...record,endpointPaths:{[fp.host]:{[fp.id]:{requests:1,statuses:{503:1}}}}}).size,0);
 assert.equal(run({...record,at:new Date(now-2000).toISOString()}).size,0);
 assert.equal(run(record,[collection,{...collection,lane:'different'}]).size,0);
});

test('freshly published snapshot cannot renew a 90-day-old successful observation',()=>{
 const s=state();observe(s,RELEASE_SOURCES.bea.url,'OK',now-90*86400000);
 const p=buildCommunicationStateProjection(s,roster('www.bea.gov'),now);
 assert.equal(p.api.normal,0);assert.equal(p.http.unknown,1);
 assert.equal(p.observedAt,new Date(now).toISOString());
});
test('unresolved old active failure is not erased by the existing freshness window',()=>{
 const s=state();observe(s,RELEASE_SOURCES.bea.url,'FAILED',now-90*86400000);
 const p=buildCommunicationStateProjection(s,roster('www.bea.gov'),now);
 assert.equal(p.api.failed,1);assert.equal(p.http.failed,1);
});
test('malformed known same-host identity prevents fabricated healthy host without affecting unrelated groups',()=>{
 const s=state();observe(s,RELEASE_SOURCES.bea.url,'OK');
 observe(s,'https://www.bea.gov/invalid-observation','OK',-1);
 observe(s,RELEASE_SOURCES.fed.url,'OK');
 const p=buildCommunicationStateProjection(s,roster('www.bea.gov','www.federalreserve.gov'),now);
 assert.equal(p.api.normal,2);assert.deepEqual(p.http,{normal:1,failed:0,unknown:1,total:2});assert.equal(p.diagnostics.invalidStateIdentities,1);
});
test('old successful alternative path does not veto fresh exact successful proof',()=>{
 const s=state();observe(s,RELEASE_SOURCES.bea.url,'OK');
 observe(s,'https://www.bea.gov/previous-path','OK',now-90*86400000);
 const p=buildCommunicationStateProjection(s,roster('www.bea.gov'),now);
 assert.equal(p.api.normal,1);assert.equal(p.http.normal,1);
});
