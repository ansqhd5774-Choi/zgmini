import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {projectIonqFiling,readIonqPublic,IONQ_PUBLIC_KEY} from '../lib/ionq-filing-public.mjs';
import {publishStoredIonq} from '../scripts/pc-writer/ionq-filing-publication.mjs';
const now=Date.parse('2026-12-05T00:00:00Z'),asOf='2026-12-05',end='2026-09-30',filed='2026-11-05';
const source=accn=>'https://www.sec.gov/Archives/edgar/data/1824920/'+accn.replace(/-/g,'')+'/'+accn+'-index.htm';
const candidate=(accn='0001193125-26-449829',filedAt=filed)=>({status:'CANDIDATE',ticker:'IONQ',cik:'0001824920',form:'10-Q',periodEnd:end,filed:filedAt,accession:accn,source:source(accn),publicationAllowed:false,rawPrice:99,fields:[
 ['revenue','RevenueFromContractWithCustomerExcludingAssessedTax','USD',173831000,'2026-07-01',end],
 ['operatingIncome','OperatingIncomeLoss','USD',-433075000,'2026-07-01',end],
 ['parentIncome','NetIncomeLoss','USD',563957000,'2026-07-01',end],
 ['consolidatedIncome','ProfitLoss','USD',563114000,'2026-07-01',end],
 ['basicEps','EarningsPerShareBasic','USD/shares',1.42,'2026-07-01',end],
 ['assets','Assets','USD',7852952000,null,end],
 ['liabilities','Liabilities','USD',2828513000,null,end],
 ['parentEquity','StockholdersEquity','USD',4990373000,null,end],
 ['totalEquity','StockholdersEquityIncludingPortionAttributableToNoncontrollingInterest','USD',5024439000,null,end],
 ['cash','CashAndCashEquivalentsAtCarryingValue','USD',209454000,null,end],
 ['operatingCashFlow','NetCashProvidedByUsedInOperatingActivities','USD',-570318000,'2026-01-01',end],
 ['shares','EntityCommonStockSharesOutstanding','shares',432462651,null,'2026-10-28']
 ].map(([id,tag,unit,value,start,end])=>({id,tag,unit,value,start,end,available:1}))});
function setup(t){
 const home=fs.mkdtempSync(path.join(os.tmpdir(),'ionq-pub-'));
 t.after(()=>fs.rmSync(home,{recursive:true,force:true}));
 const archive=path.join(home,'manual-input','e1-r5','incoming','companyfacts.zip');
 fs.mkdirSync(path.dirname(archive),{recursive:true});fs.writeFileSync(archive,'fixture');
 const db={row:null,writes:0,reads:0,lose:false,skipWrite:false};
 const remote={
  async query(_core,sql,params){assert.match(sql,/^SELECT body,stored_at/);assert.deepEqual(params,[IONQ_PUBLIC_KEY]);db.reads++;return {results:db.row?[db.row]:[]};},
  async request(_core,[{sql,params}]){db.writes++;
   if(!db.skipWrite){if(sql.startsWith('INSERT')){assert.equal(params[0],IONQ_PUBLIC_KEY);if(!db.row)db.row={body:params[1],stored_at:params[2]};}
   else{assert.equal(params[2],IONQ_PUBLIC_KEY);assert.equal(params[3],db.row.body);assert.equal(params[4],db.row.stored_at);db.row={body:params[0],stored_at:params[1]};}}
   if(db.lose)throw Error('D1_OUTCOME_UNKNOWN');
  }
 };
 return {db,archive,run:(value=candidate(),at=now)=>publishStoredIonq({pcHome:home,remote,coreDb:'core',now:at,prepare:()=>value})};
}
test('public projection contains only the twelve allowlisted SEC facts',()=>{
 const body=projectIonqFiling(candidate(),asOf);assert.equal(body.fields.length,12);
 assert.equal('rawPrice' in body,false);assert.equal('publicationAllowed' in body,false);
 const bad=candidate();bad.fields[0].start='2026-01-01';assert.equal(projectIonqFiling(bad,asOf),null);
 const wrong=candidate();wrong.source='https://example.com';assert.equal(projectIonqFiling(wrong,asOf),null);
 const incomplete=candidate();incomplete.fields[0].available=0;assert.equal(projectIonqFiling(incomplete,asOf),null);
 assert.equal(projectIonqFiling(candidate('0001193125-26-123456','2026-11-04'),asOf),null);
});
test('existing writer inserts once, skips unchanged archive and CAS updates a newer filing',async t=>{
 const {db,archive,run}=setup(t);assert.equal((await run()).status,'VERIFIED');
 assert.equal((await run()).status,'UNCHANGED_SOURCE');assert.equal(db.writes,1);
 fs.appendFileSync(archive,'changed');assert.equal((await run()).status,'UNCHANGED');assert.equal(db.writes,1);
 fs.appendFileSync(archive,'new');assert.equal((await run(candidate('0001193125-26-499999','2026-12-01'),now+1000)).status,'VERIFIED');
 assert.equal(db.writes,2);assert.equal(JSON.parse(db.row.body).filed,'2026-12-01');
 fs.appendFileSync(archive,'older');assert.equal((await run(candidate(),now)).status,'REMOTE_INVALID_PRESERVED');assert.equal(db.writes,2);
 // A later cycle has a monotonic clock; the preceding case deliberately tests clock rollback.
 assert.equal((await run(candidate(),now+2000)).status,'REMOTE_NEWER_PRESERVED');assert.equal(db.writes,2);
});
test('uncertain D1 write is never replayed and later exact readback reconciles',async t=>{
 const {db,run}=setup(t);db.lose=true;db.skipWrite=true;
 assert.equal((await run()).status,'OUTCOME_UNKNOWN_PRESERVED');assert.equal((await run()).status,'OUTCOME_UNKNOWN_PRESERVED');assert.equal(db.writes,1);
 db.row={body:JSON.stringify(projectIonqFiling(candidate(),asOf)),stored_at:now};
 assert.equal((await run()).status,'RECONCILED');assert.equal(db.writes,1);
});
test('missing and conflicting values preserve prior D1 data',async t=>{
 const {db,archive,run}=setup(t);await run();const original=db.row.body;
 fs.appendFileSync(archive,'partial');const partial=candidate();partial.status='PARTIAL';assert.equal((await run(partial)).status,'SKIPPED_NOT_READY');
 fs.appendFileSync(archive,'conflict');const conflict=candidate();conflict.fields[0].value=1;assert.equal((await run(conflict)).status,'CONFLICT_PRESERVED');
 assert.equal(db.row.body,original);assert.equal(db.writes,1);
});
test('read-only page source retains quarter data without a daily expiry',async()=>{
 const body=projectIonqFiling(candidate(),asOf);let row={body:JSON.stringify(body),stored_at:Date.parse('2026-11-06T00:00:00Z')};
 const db={prepare(sql){assert.match(sql,/^SELECT/);return{bind(key){assert.equal(key,IONQ_PUBLIC_KEY);return{first:async()=>row};}};}};
 assert.deepEqual(await readIonqPublic(db,now),body);
 row={...row,body:JSON.stringify({...body,rawPrice:99})};assert.equal(await readIonqPublic(db,now),null);
 row=null;assert.equal(await readIonqPublic(db,now),null);
});
