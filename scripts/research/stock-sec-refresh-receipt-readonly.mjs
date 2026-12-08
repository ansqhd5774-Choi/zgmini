import fs from 'node:fs';
import path from 'node:path';
const names=['local-earnings-r5-official-refresh-cycle-last-run.json','local-earnings-r5-official-refresh-last-run.json'];
const iso=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}T[0-9:.]+Z$/.test(v)?v:null;
const date=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)?v:null;
const status=v=>typeof v==='string'&&/^[A-Z_]{1,64}$/.test(v)?v:null;
const num=v=>Number.isSafeInteger(v)&&v>=0?v:null;
const hash=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v)?v:null;
function project(v){return {at:iso(v?.at),status:status(v?.status),lastAttemptKstDate:date(v?.lastAttemptKstDate),attemptAt:iso(v?.attemptAt),officialNetworkCalls:num(v?.officialNetworkCalls),updatedSec:Array.isArray(v?.updatedSources)?v.updatedSources.includes('sec'):null,updaterAt:iso(v?.updater?.at),updaterStatus:status(v?.updater?.status),secResults:(Array.isArray(v?.updater?.results)?v.updater.results:Array.isArray(v?.results)?v.results:[]).filter(x=>x?.source==='sec').map(x=>({status:status(x.status),sha256:hash(x.sha256),requestCount:num(x.requestCount),universeCount:num(x.universeCount),selected:num(x.selected)}))};}
export function inspectStockSecRefreshReceipt(base){return {observedAt:new Date().toISOString(),files:names.map(name=>{try{const f=path.join(base,name),s=fs.lstatSync(f);if(!s.isFile()||s.isSymbolicLink()||s.size>1048576)return {name,status:'INVALID_SCOPE'};const v=JSON.parse(fs.readFileSync(f,'utf8').replace(/^\uFEFF/,''));return {name,status:'READ',mtime:s.mtime.toISOString(),receipt:project(v)};}catch(e){return {name,status:e.code==='ENOENT'?'ABSENT':'UNVERIFIED'};}}),providerCalls:0,operationalWrites:0};}
