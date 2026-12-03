// Temporary diagnostic PR only. Reuses the existing W05 bounded public GET reader.
import assert from 'node:assert/strict';
import test from 'node:test';
import {readW05PublicApi} from '../lib/w05-audit/five-key-public-api-reader-r1.mjs';
const enabled=process.env.GITHUB_ACTIONS==='true'&&process.env.GITHUB_EVENT_NAME==='pull_request'&&process.env.GITHUB_HEAD_REF==='diag/w01-1832-census-calendar-public-20261204';
const day=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)?v:null;
const stamp=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}T/.test(v)&&Number.isFinite(Date.parse(v))?new Date(v).toISOString():null;
const status=v=>['READY','PENDING','PARTIAL','STALE','SOURCE_FAILED','UNAVAILABLE','ERROR','VERIFIED','VERIFIED_WITH_GAPS'].includes(v)?v:'UNKNOWN';
const idPrefix='census-full-report-manufacturers-shipments-inventories-and-orders';
test('W01 #1832 public Census release-calendar readback',{skip:!enabled},async()=>{
 const {statusCode,body}=await readW05PublicApi('calendar');
 assert.equal(statusCode,200);
 assert(Array.isArray(body?.events),'CALENDAR_EVENTS_UNAVAILABLE');
 const source=body?.sources?.census;
 const matches=body.events.filter(e=>e?.source==='census'&&typeof e.id==='string'&&e.id.startsWith(idPrefix)&&['2026-11-03','2026-12-03'].includes(e.date));
 const summary={observedAt:new Date().toISOString(),httpStatus:statusCode,censusSourceStatus:status(source?.status),checkedAt:stamp(source?.checkedAt),events:matches.slice(0,10).map(e=>({date:day(e.date),canonicalId:typeof e.id==='string'&&/^census-full-report-manufacturers-shipments-inventories-and-orders[-a-z0-9]{0,100}$/.test(e.id)?e.id:null,officialOrigin:(()=>{try{return new URL(e.sourceUrl).origin==='https://www.census.gov'}catch{return false}})()}))};
 console.log('W01_1832_CENSUS_CALENDAR='+JSON.stringify(summary));
});
test('W01 #1832 public saved candidate rows readback',{skip:!enabled},async()=>{
 const {statusCode,body}=await readW05PublicApi('inflation7');
 assert.equal(statusCode,200);
 assert.equal(body?.schemaVersion,'inflation-causal-candidates-7-r1-v1');
 assert(Array.isArray(body.indicators),'INFLATION7_ROWS_UNAVAILABLE');
 const rows=body.indicators.filter(r=>['24','28','29'].includes(String(r?.id))).map(r=>({id:String(r.id),status:status(r.status),observationDate:day(r.observationDate),sourceStoredAt:stamp(r.sourceStoredAt),historyCount:Array.isArray(r.history)?r.history.length:null,historyLastDate:day(r.history?.at(-1)?.date??r.history?.at(-1)?.observationDate)}));
 console.log('W01_1832_CENSUS_PUBLIC_INPUTS='+JSON.stringify({observedAt:new Date().toISOString(),httpStatus:statusCode,rows}));
 assert.equal(new Set(rows.map(r=>r.id)).size,3,'REQUIRED_PUBLIC_ROWS_MISSING');
});
