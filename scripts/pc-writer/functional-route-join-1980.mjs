import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
const apiHosts=new Set(['api.bls.gov','api.census.gov','api.earningsapi.com','api.stlouisfed.org','apps.bea.gov','data-dbg.krx.co.kr','data.financialresearch.gov','data.sec.gov','ecos.bok.or.kr','en.wikipedia.org','markets.newyorkfed.org','production.dataviz.cnn.io']);
const fileHosts=new Set(['cdn.www.census.gov','data.bis.org','home.treasury.gov','ir.eia.gov','oui.doleta.gov','raw.githubusercontent.com','thedocs.worldbank.org','www.bea.gov','www.bls.gov','www.census.gov','www.cftc.gov','www.eia.gov','www.federalreserve.gov','www.nass.usda.gov','www.newyorkfed.org','www.sec.gov','www.usda.gov']);
const candidates=new Map();
function add(host,p,kind,role,method='GET'){
 const id=createHash('sha256').update(method+'\0'+host+'\0'+p).digest('hex').slice(0,32);
 const key=host+':'+id,old=candidates.get(key);
 if(old&&(old.kind!==kind||old.role!==role))throw Error('CANDIDATE_COLLISION');
 candidates.set(key,{kind,role});
}
add('www.treasurydirect.gov','/xml/TreasuryCUSIPRelease.xml','file','treasury');
add('www.treasurydirect.gov','/auctions/auction-announcements/','file','treasury');
add('www.treasurydirect.gov','/TA_WS/securities/search','api','treasury');
add('marketparquet.com','/api/v1/assets','api','marketparquet');
for(const t of ['stock_daily','etf_daily','etf_1hour','stock_1hour'])add('marketparquet.com','/api/v1/manifest/'+t,'api','marketparquet');
add('api.bls.gov','/publicAPI/v2/timeseries/data/','api','bls','POST');
for(const t of ['m3','bfs'])add('api.census.gov','/data/timeseries/eits/'+t,'api','growth');
add('api.earningsapi.com','/v1/calendar/earnings','api','earnings-calendar');
for(const t of ['observations','series'])add('api.stlouisfed.org','/fred/series/'+t,'api','fred');
add('apps.bea.gov','/api/data','api','bea-data');
for(const t of ['idx/kospi_dd_trd','idx/bon_dd_trd','idx/drvprod_dd_trd','sto/stk_bydd_trd','drv/opt_bydd_trd'])add('data-dbg.krx.co.kr','/svc/apis/'+t,'api','korea');
add('data.financialresearch.gov','/v1/series/timeseries','api','credit');
add('en.wikipedia.org','/w/api.php','api','earnings-universe');
add('markets.newyorkfed.org','/api/rates/unsecured/effr/search.json','api','rates');
add('production.dataviz.cnn.io','/index/fearandgreed/graphdata','api','fear-greed');
add('cdn.www.census.gov','/econ/bfs/csv/bfs_monthly.csv','file','growth-history');
add('data.bis.org','/static/bulk/WS_DSR_csv_col.zip','file','bisDsr');
add('data.bis.org','/static/bulk/WS_TC_csv_col.zip','file','bisTc');
function safe(s){return typeof s==='string'&&/^[A-Za-z0-9_.:-]{1,140}$/.test(s)?s:null}
function readRoutes(base,now){
 const f=path.join(base,'provider-endpoint-events.jsonl'),s=fs.lstatSync(f);
 if(!s.isFile()||s.isSymbolicLink()||s.size>16*1024*1024)throw Error('LOG_SCOPE');
 const raw=fs.readFileSync(f,'utf8'),after=fs.lstatSync(f);if(s.size!==after.size||s.mtimeMs!==after.mtimeMs)throw Error('LOG_CHANGED');
 const lines=raw.split('\n'),partialTail=lines.pop()!=='';let invalid=0;const routes=new Map();
 for(const line of new Set(lines)){if(!line)continue;let e;try{e=JSON.parse(line)}catch{invalid++;continue}const t=Date.parse(e.at);if(!Number.isFinite(t)){invalid++;continue}if(t>now||now-t>14*86400000)continue;
 for(const field of ['endpointPaths','communicationPaths'])for(const [h,rs] of Object.entries(e[field]??{})){if(h==='data.alpaca.markets'||!/^[a-z0-9.-]{4,180}$/.test(h))continue;
 for(const [id,row] of Object.entries(rs??{})){if(!/^[a-f0-9]{32}$/.test(id)||!Number.isSafeInteger(row?.requests)||row.requests<=0||!row.statuses||Object.values(row.statuses).reduce((a,b)=>a+b,0)!==row.requests){invalid++;continue;}
 if(Object.keys(row.statuses).every(k=>k==='PROVIDER_QUOTA_GUARD'))continue;
 const key=h+':'+id,old=routes.get(key);const at=field==='communicationPaths'&&Number.isSafeInteger(row.observedAt)?row.observedAt:t;
 if(!old||at>old.at)routes.set(key,{host:h,id,at,statuses:row.statuses});}}}
 return {invalid,partialTail,routes:[...routes.values()].map(x=>{const c=candidates.get(x.host+':'+x.id);return {...x,kind:c?.kind??(apiHosts.has(x.host)?'api':fileHosts.has(x.host)?'file':'unmapped'),role:c?.role??null,match:c?'exact':'host-family-only'};}).sort((a,b)=>a.host.localeCompare(b.host)||a.id.localeCompare(b.id))};
}
function status(x){return {id:safe(x?.id),status:safe(x?.status),finiteScore:Number.isFinite(x?.score),state:safe(x?.state),outcome:safe(x?.outcome),storedAt:x?.storedAt??null,checkedAt:x?.checkedAt??null,lastSuccessAt:x?.lastSuccessAt??null}}
export function joinFunctionalRoutes(base){
 const now=Date.now(),log=readRoutes(base,now),db=new DatabaseSync(path.join(base,'storage','core.sqlite'),{readOnly:true});
 let calendar,market,health,feeds,inputs,jobRows;
 try{db.exec('PRAGMA query_only=ON');const get=k=>{const r=db.prepare("SELECT body,stored_at FROM public_feed_snapshots_v1 WHERE kind='output' AND feed_key=? AND snapshot_key='current'").get(k);return r?{body:JSON.parse(r.body),at:r.stored_at}:null};
 const c=get('release-calendar');calendar=c?{at:c.at,sources:Object.entries(c.body.sources??{}).map(([id,x])=>({id:safe(id),status:safe(x.status),checkedAt:x.checkedAt,coveredMonths:x.coveredMonths??null,missingMonths:x.missingMonths??null}))}:null;
 const h=get('collection-health');health=h?{at:h.at,items:(h.body.items??[]).map(status)}:null;
 feeds=db.prepare("SELECT feed_key,stored_at FROM public_feed_snapshots_v1 WHERE kind='output' AND snapshot_key='current' ORDER BY feed_key").all().map(x=>({key:safe(x.feed_key),at:x.stored_at}));
 const m=db.prepare("SELECT body,stored_at FROM market_public_snapshots_v1 WHERE snapshot_key='current'").get();
 if(m){const x=JSON.parse(m.body);market={at:m.stored_at,overall:status(x.overall),domains:(x.domains??[]).map(d=>({...status(d),indicators:(d.indicators??[]).map(status)})),topKeys:Object.keys(x).filter(safe)}}
 inputs=db.prepare("SELECT substr(batch_key,1,instr(batch_key,':')-1) AS id,count(*) AS rows,max(stored_at) AS last FROM market_input_batches_v1 GROUP BY 1 ORDER BY 1").all().map(x=>({id:safe(x.id),rows:x.rows,last:x.last}));
 jobRows=db.prepare("SELECT job,finished_at,status FROM market_collection_jobs_v1 ORDER BY job").all().map(x=>({job:safe(x.job),finishedAt:x.finished_at,status:safe(x.status)}));
 }finally{db.close();}
 const counts={api:0,file:0,unmapped:0};for(const x of log.routes)counts[x.kind]++;
 const hosts=[...new Set(log.routes.map(x=>x.host))].map(host=>{const rs=log.routes.filter(x=>x.host===host);return {host,routeCount:rs.length,exact:rs.filter(x=>x.match==='exact').length,api:rs.filter(x=>x.kind==='api').length,file:rs.filter(x=>x.kind==='file').length,unmapped:rs.filter(x=>x.kind==='unmapped').length}});
 return {observedAt:new Date(now).toISOString(),scope:'observed route families; host-only matches are not exact endpoint or publication proof',invalid:log.invalid,partialTail:log.partialTail,counts,hosts,routes:log.routes,calendar,health,market,feeds,inputs,jobRows,checks:[{id:'functional-route-join',ok:true}]};
}
