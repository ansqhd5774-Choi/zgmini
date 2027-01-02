import test from 'node:test';
import assert from 'node:assert/strict';
import {publishCompanyV4ForwardArchive,forwardArchiveStatements} from '../scripts/pc-writer/company-v4-forward-archive.mjs';
import {buildPublicD1Sql} from '../scripts/research/company-v4-targeted.mjs';
const day='2027-01-03',now=Date.parse(day+'T01:00:00Z'),cik='0001838359',ticker='RGTI';
function result(id=cik,symbol=ticker){
 const snapshot={cik:id,as_of_date:day,engine_version:'v4.0.0',status:'PARTIAL',coverage_level:'LOW',peer_group_label:'전체 일반기업 비교',peer_fallback:1,final_score:32.53,raw_rank_pct:12,survival_grade:'Danger',red_flag_summaries_json:'[]',sec_public_facts_json:'{}',axis_g:null,axis_p:44,axis_c:null,axis_q:33,axis_s:40,axis_v:28,axis_r:1};
 return {cik:id,symbol,asOfDay:day,snapshot,sql:buildPublicD1Sql({cik:id,ticker:symbol,nameKo:symbol,sic:'73',sector:'73',exchange:'NASDAQ',snapshot,target:{cik:id,as_of_date:day,engine_version:'v4.0.0',currency:'USD',status:'MISSING',target_price:null},updatedAtIso:day+'T01:00:00Z'})};
}
function harness(rows=[{cik,ticker,latest:'2027-01-02'}]){
 let calls=0,writes=0;const saved=new Map();
 return {saved,get calls(){return calls},get writes(){return writes},remote:{async query(db,sql,params){
  if(sql.startsWith('SELECT u.'))return {results:rows.map(r=>({...r,latest:saved.has(r.cik)?day:r.latest}))};
  return {results:saved.has(params[0])?[saved.get(params[0])]:[]};
 },async request(db,statements){writes++;for(const s of statements){assert.match(s.sql,/^INSERT OR IGNORE INTO company_/);if(s.sql.startsWith('INSERT OR IGNORE INTO company_scores_v4')){const id=s.sql.match(/VALUES \('[^']+','([^']+)'/)[1];saved.set(id,{cik:id,as_of_date:day,status:'PARTIAL',final_score:32.53});}}return statements.map(()=>({success:true}));}},calculate:async({symbol,storedOnly})=>{assert.equal(storedOnly,true);calls++;const id=rows.find(r=>r.ticker===symbol).cik;return result(id,symbol);}};
}
const options=h=>({base:'fixture',remote:h.remote,coreDb:'fixture',now,enabled:true,calculate:h.calculate});
test('disabled lane never reads, computes or writes',async()=>{const h=harness();assert.equal((await publishCompanyV4ForwardArchive({...options(h),enabled:false})).status,'DISABLED');assert.equal(h.calls,0);assert.equal(h.writes,0);});
test('actual day is recomputed, append-only and readback verified; same day is not repeated',async()=>{const h=harness();const first=await publishCompanyV4ForwardArchive(options(h));assert.equal(first.status,'VERIFIED');assert.equal(first.processed,1);const second=await publishCompanyV4ForwardArchive(options(h));assert.equal(second.status,'UNCHANGED');assert.equal(h.calls,1);});
test('bounded chunk leaves a resumable database checkpoint',async()=>{const rows=Array.from({length:4},(_,i)=>({cik:String(i+1).padStart(10,'0'),ticker:'X'+i,latest:null}));const h=harness(rows);assert.equal((await publishCompanyV4ForwardArchive(options(h))).status,'RUNNING');assert.equal(h.calls,3);assert.equal((await publishCompanyV4ForwardArchive(options(h))).status,'VERIFIED');assert.equal(h.calls,4);});
test('future/current snapshots are preserved without calculation',async()=>{const h=harness([{cik,ticker,latest:'2027-01-04'}]);assert.equal((await publishCompanyV4ForwardArchive(options(h))).status,'UNCHANGED');assert.equal(h.calls,0);});
test('write outcome unknown is reported with stage and original safe code; no immediate retry',async()=>{const h=harness();h.remote.request=async()=>{throw Error('D1_OUTCOME_UNKNOWN')};const r=await publishCompanyV4ForwardArchive(options(h));assert.equal(r.status,'PARTIAL');assert.equal(r.items[0].stage,'APPEND_PUBLIC');assert.equal(r.items[0].code,'D1_OUTCOME_UNKNOWN');assert.equal(h.calls,1);});
test('readback mismatch is not called verified',async()=>{const h=harness();h.remote.request=async()=>[];const r=await publishCompanyV4ForwardArchive(options(h));assert.equal(r.items[0].code,'COMPANY_V4_ARCHIVE_READBACK_MISMATCH');});
test('scope mismatch, forbidden tables and invalid budgets fail closed',async()=>{const r=result();assert.throws(()=>forwardArchiveStatements(r,{cik:'0000000001',ticker,day}));assert.throws(()=>forwardArchiveStatements({...r,sql:'DELETE FROM company_scores_v4;'},{cik,ticker,day}));assert.throws(()=>forwardArchiveStatements({...r,sql:r.sql.replaceAll(cik,'0000000001')},{cik,ticker,day}));await assert.rejects(publishCompanyV4ForwardArchive({...options(harness()),maxCompanies:4}));});
