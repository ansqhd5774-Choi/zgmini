import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {DecemberEventsFromSaved,buildDecemberDisplay,syncDecemberD1,resolveApprovedProjectSource} from '../scripts/pc-writer/market-calendar-dec31-publish.mjs';
import {withDec2026Display,validDec2026Display} from '../lib/market-calendar-dec2026-display.mjs';
import {earningsDisplayHtml,earningsDisplayResponse,earningsDisplaySnapshot} from '../lib/earnings-api-display.mjs';
import {ER1_METHOD} from '../lib/market-calendar-er1-earnings-score.mjs';

const groups={
 '01':'BOX CRWD ASAN OKTA GTLB NTAP',
 '02':'DLTR PATH','03':'ULTA KR DG DOCU COO HPE',
 '07':'MDB','08':'GME','09':'ADBE AVGO CHWY',
 '10':'COST LULU RH CIEN','14':'ORCL','15':'LEN',
 '17':'FDS CTAS DRI FCEL ACN KMX NKE',
 '18':'PAYX LW CAG CCL','23':'GIS MU'
};
const lookup=new Map(Object.entries(groups).flatMap(([d,tickers])=>
 tickers.split(' ').map(symbol=>[symbol,'2026-12-'+d])));

test('38 PC-only vendor rows become 31-day sanitized HTML without estimates',()=>{
 const saved=(_,symbol)=>({storedAt:'2026-11-03T18:00:00Z',body:[
  {date:'2026-07-01',symbol,name:symbol+' Corporation',eps:1.5,revenue:123},
  ...(lookup.has(symbol)?[{date:lookup.get(symbol),symbol,name:null,
   time:'time-after-hours',eps:null,revenue:null,epsEstimate:77,revenueEstimate:999999}]:[])]});
 const {events}=DecemberEventsFromSaved(saved);
 assert.equal(events.length,38);
 assert.equal(events.find(x=>x.ticker==='ORCL').company,'ORCL Corporation');
 const snapshot=buildDecemberDisplay(events,'2026-11-04T03:00:00Z');
 assert.equal(validDec2026Display(snapshot),true);
 assert.equal(snapshot.coveredDays.length,31);
 const body=JSON.stringify(snapshot);
 assert.equal(body.includes('999999'),false);
 assert.equal(body.includes('epsEstimate'),false);
 const html=earningsDisplayHtml(snapshot,{start:'2026-12-01',end:'2026-12-31'});
 assert.equal(html.count,38);
 assert.equal(html.html.includes('예정 · 미확정'),true);
 assert.equal(html.html.includes('★★★'),false);
 const grades={status:'READY_ER1_PUBLIC',method:ER1_METHOD,asOf:'2026-11-03',
  threshold:97,coverage:{inputSymbols:1,observedIssuers:1,scoreableIssuers:1,unscoreableReasons:{}},
  recordCount:1,star3Count:1,scores:[{issuerId:'BOX',tickers:['BOX'],score:98.5}]};
 // December uses its own published ER1 cohort, never the generic October key.
 const graded=earningsDisplayHtml(snapshot,{start:'2026-12-01',end:'2026-12-31'},null,grades);
 assert.match(graded.html,/★★★/);
 assert.match(graded.html,/기업 실적 점수 98\.50점/);
 assert.equal(earningsDisplayHtml(snapshot,{start:'2026-12-01',end:'2026-12-31',importance:3},null,grades).count,1);
 const merged=withDec2026Display({status:'READY_DISPLAY',mode:'OWN_SITE_HTML_ONLY',
  rawVendorJsonExposed:false,publicJsonFeed:false,redistribution:false,
  coveredDays:['2026-11-30','2026-12-01'],byDay:{'2026-11-30':[],'2026-12-01':[]}},snapshot);
 assert.equal(earningsDisplayHtml(merged,{start:'2026-11-30',end:'2026-12-06'}).count,14);
 const response=earningsDisplayResponse(merged,'https://zgmini.kr/api/earnings-calendar-display?start=2026-12-01&end=2026-12-31');
 assert.equal(response.status,200);
 assert.equal(response.headers.get('x-display-count'),'38');
});

test('D1 publisher writes one isolated key and verifies remote readback',async()=>{
 const state=new Map(),writes=[];
 const remote={
  async query(_core,_sql,[key]){return {results:state.has(key)?[state.get(key)]:[]}},
  async request(_core,[operation]){
   const [key,body,storedAt]=operation.params;
   writes.push(key);state.set(key,{body,stored_at:storedAt});
  }
 };
 const body='{ "status":"READY_DISPLAY" }';
 const a=await syncDecemberD1({remote,core:'test',body,storedAt:12345});
 const b=await syncDecemberD1({remote,core:'test',body,storedAt:12346});
 assert.equal(a.decision,'DEC31_PUBLISH_D1_VERIFIED');
 assert.equal(b.decision,'DEC31_PUBLISH_D1_ALREADY_MATCHED');
 assert.deepEqual(writes,['market-calendar:earnings-dec2026-display-html']);
});

test('operating source fallback verifies exact PC-evidenced path, SHA and clean state',()=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'zgmini-dec31-source-'));
 try{
  const repo=path.join(root,'zgmini-earnings-history-pc-release');
  fs.mkdirSync(path.join(repo,'scripts','pc-writer'),{recursive:true});
  fs.writeFileSync(path.join(repo,'scripts','pc-writer','d1.mjs'),'// fixture only');
  fs.writeFileSync(path.join(repo,'scripts','pc-writer','local-cycle.mjs'),'// fixture only');
  const sha='a'.repeat(40);
  const check=(expectedSha=sha,getDirty=()=>'',getHead=()=>sha)=>
   resolveApprovedProjectSource({projects:root,expectedSha,getHead,getDirty});
  assert.equal(check(),repo);
  assert.throws(()=>check('b'.repeat(40)),/DEC31_PUBLISH_PROJECT_SOURCE_OR_DIRTY_STOP/);
  assert.throws(()=>check(sha,()=> ' M local-cycle.mjs'),/DEC31_PUBLISH_PROJECT_SOURCE_OR_DIRTY_STOP/);
 }finally{fs.rmSync(root,{recursive:true,force:true});}
});

test('complete newer rolling coverage suppresses stale December dates, including empty days',()=>{
 const monthly=buildDecemberDisplay([
  {date:'2026-12-23',ticker:'MU',company:'Micron',marketSession:'unknown',time:null,verification:'VENDOR_UNVERIFIED',source:'earnings-api'},
  {date:'2026-12-29',ticker:'OTHER',company:'Other',marketSession:'unknown',time:null,verification:'VENDOR_UNVERIFIED',source:'earnings-api'}
 ],'2026-11-04T03:00:00Z');
 const coveredDays=Array.from({length:14},(_,i)=>'2026-12-'+String(i+10).padStart(2,'0'));
 const rolling=earningsDisplaySnapshot({status:'READY_PRIVATE',scope:'PC_PRIVATE',publicDisplay:false,redistribution:false,
  publicationStatus:'HELD_UNCONFIRMED',checkedAt:'2026-12-10T05:21:58.745Z',coveredDays,recordCount:1,priorityCount:0,
  events:[{date:'2026-12-17',ticker:'MU',company:'Micron',marketSession:'after_market',time:null,verification:'VENDOR_UNVERIFIED',source:'earnings-api'}]});
 const merged=withDec2026Display(rolling,monthly);
 assert.equal(merged.byDay['2026-12-17'].length,1);
 assert.deepEqual(merged.byDay['2026-12-23'],[]);
 assert.equal(merged.byDay['2026-12-29'].length,1);
 assert.equal(merged.recordCount,2);
 assert.equal(monthly.byDay['2026-12-23'].length,1);
 // Older and structurally incomplete snapshots cannot suppress archived rows.
 assert.equal(withDec2026Display({...rolling,checkedAt:'2026-11-01T00:00:00Z'},monthly).byDay['2026-12-23'].length,1);
 assert.equal(withDec2026Display({...rolling,recordCount:2},monthly).byDay['2026-12-23'].length,1);
 // November composition expands coverage; only the original rolling input is trusted.
 const composed={...rolling,coveredDays:['2026-11-30',...coveredDays],byDay:{'2026-11-30':[],...rolling.byDay}};
 assert.equal(withDec2026Display(composed,monthly).byDay['2026-12-23'].length,1);
 assert.deepEqual(withDec2026Display(composed,monthly,rolling).byDay['2026-12-23'],[]);
});
