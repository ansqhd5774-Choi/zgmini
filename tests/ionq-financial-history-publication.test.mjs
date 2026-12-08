import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {buildIonqHistoryFromFacts} from '../lib/ionq-financial-history-source.mjs';
import {IONQ_HISTORY_KEY} from '../lib/ionq-financial-history-public.mjs';
import {publishStoredIonqHistory} from '../scripts/pc-writer/ionq-financial-history-publication.mjs';
const now=Date.parse('2026-12-04T12:00:00Z');
function candidate(asOf='2026-12-04',newer=false){
 const gaap={},dei={};
 const r=(val,start,end,filed='2026-11-05',form='10-Q')=>({val,start,end,filed,form,accn:'0001193125-26-449829'});
 const put=(ns,tag,unit,rows)=>ns[tag]={units:{[unit]:rows}};
 for(const tag of ['RevenueFromContractWithCustomerExcludingAssessedTax','OperatingIncomeLoss','NetIncomeLoss','ProfitLoss','EarningsPerShareBasic','NetCashProvidedByUsedInOperatingActivities']){
  const ocf=tag==='NetCashProvidedByUsedInOperatingActivities';
  const rows=[r(10,ocf?'2026-01-01':'2026-07-01','2026-09-30'),r(30,'2025-01-01','2025-12-31','2026-02-25','10-K')];
  if(ocf)rows.push(r(5,'2026-01-01','2026-03-31','2026-05-07'));
  if(newer)rows.push(r(12,ocf?'2026-01-01':'2026-07-01','2026-09-30','2026-12-04','10-Q/A'));
  put(gaap,tag,tag==='EarningsPerShareBasic'?'USD/shares':'USD',rows);
 }
 for(const tag of ['Assets','Liabilities','StockholdersEquity','CashAndCashEquivalentsAtCarryingValue','CommonStockSharesOutstanding'])put(gaap,tag,tag==='CommonStockSharesOutstanding'?'shares':'USD',[r(100,undefined,'2026-09-30')]);
 put(dei,'EntityCommonStockSharesOutstanding','shares',[r(123,undefined,'2026-10-28')]);
 return buildIonqHistoryFromFacts({cik:1824920,facts:{'us-gaap':gaap,dei}},asOf);
}
function setup(t){
 const pcHome=fs.mkdtempSync(path.join(os.tmpdir(),'ionq-history-test-'));t.after(()=>fs.rmSync(pcHome,{recursive:true,force:true}));
 const archive=path.join(pcHome,'manual-input','e1-r5','incoming','companyfacts.zip');fs.mkdirSync(path.dirname(archive),{recursive:true});fs.writeFileSync(archive,'fixture');
 let row=null,writes=0,queries=0,loseReceipt=false,failRead=false;
 const remote={
  async query(db,sql,params){assert.equal(db,'core');assert.match(sql,/^SELECT/);assert.deepEqual(params,[IONQ_HISTORY_KEY]);queries++;if(failRead)throw Error('readback unavailable');return {results:row?[{...row}]:[]};},
  async request(db,batch){assert.equal(db,'core');assert.equal(batch.length,1);const {sql,params:p}=batch[0];writes++;
   if(sql.startsWith('INSERT')){assert.equal(p[0],IONQ_HISTORY_KEY);if(!row)row={body:p[1],stored_at:p[2]};}
   else{assert.match(sql,/WHERE snapshot_key=\? AND body=\? AND stored_at=\?$/);assert.equal(p[2],IONQ_HISTORY_KEY);if(row?.body===p[3]&&row.stored_at===p[4])row={body:p[0],stored_at:p[1]};}
   if(loseReceipt){failRead=true;throw Error('response lost');}
  }
 };
 return {archive,run:(prepare=()=>candidate(),time=now)=>publishStoredIonqHistory({pcHome,remote,coreDb:'core',now:time,prepare}),touch:()=>fs.appendFileSync(archive,'x'),get row(){return row;},get writes(){return writes;},get queries(){return queries;},lose:()=>{loseReceipt=true;},recover:()=>{failRead=false;loseReceipt=false;}};
}
test('history inserts once then skips unchanged archive without D1 calls',async t=>{
 const x=setup(t);assert.equal((await x.run()).status,'VERIFIED');assert.equal(x.writes,1);const q=x.queries;
 assert.equal((await x.run()).status,'UNCHANGED_SOURCE');assert.equal(x.queries,q);assert.equal(x.writes,1);
 x.touch();assert.equal((await x.run()).status,'UNCHANGED');assert.equal(x.writes,1);
});
test('new filing can update through CAS; same-period changed value without newer filing is preserved',async t=>{
 const x=setup(t);await x.run();x.touch();
 const bad=candidate(),p=bad.series[0].quarterly.find(p=>p.end==='2026-09-30');p.value=999;p.sources[0].value=999;
 assert.equal((await x.run(()=>bad)).status,'CONFLICT_PRESERVED');assert.equal(x.writes,1);
 x.touch();assert.equal((await x.run(()=>candidate('2026-12-04',true),now+1000)).status,'VERIFIED');assert.equal(x.writes,2);
});
test('partial history cannot replace a verified overlapping point',async t=>{
 const x=setup(t);await x.run();x.touch();const d=candidate('2026-12-04',true);
 const p=d.series[1].annual.find(p=>p.value!==null);Object.assign(p,{value:null,method:'MISSING',reason:'NOT_REPORTED',sources:[]});
 assert.equal((await x.run(()=>d)).status,'SKIPPED_NOT_READY');assert.equal(x.writes,1);
});
test('ambiguous write is reconciled by readback without replay',async t=>{
 const x=setup(t);x.lose();await assert.rejects(x.run(),/readback unavailable/);assert.equal(x.writes,1);
 x.recover();assert.equal((await x.run()).status,'RECONCILED');assert.equal(x.writes,1);
});
