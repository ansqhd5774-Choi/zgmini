import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {buildIonqSupplementalFromFacts} from '../lib/ionq-supplemental-source.mjs';
import {IONQ_SUPPLEMENTAL_KEY} from '../lib/ionq-supplemental-public.mjs';
import {publishStoredIonqSupplemental} from '../scripts/pc-writer/ionq-supplemental-publication.mjs';
const now=Date.parse('2026-12-06T12:00:00Z');
const candidate=()=>{
 const gaap={},end='2026-09-30',filed='2026-11-05',accn='0001193125-26-449829';
 const put=(tag,val,start)=>gaap[tag]={units:{USD:[{val,end,filed,accn,form:'10-Q',...(start?{start}:{})}]}};
 put('RevenueFromContractWithCustomerExcludingAssessedTax',100,'2026-07-01');
 put('ResearchAndDevelopmentExpense',40,'2026-07-01');
 put('PaymentsToAcquirePropertyPlantAndEquipment',15,'2026-01-01');
 put('AssetsCurrent',200);put('LiabilitiesCurrent',100);
 put('ShareBasedCompensation',25,'2026-01-01');
 put('NetCashProvidedByUsedInOperatingActivities',-10,'2026-01-01');
 const body=buildIonqSupplementalFromFacts({cik:1824920,facts:{'us-gaap':gaap}},'2026-12-06');assert.ok(body);return body;
};
function fixture(t){
 const pcHome=fs.mkdtempSync(path.join(os.tmpdir(),'ionq-supplemental-test-'));t.after(()=>fs.rmSync(pcHome,{recursive:true,force:true}));
 const archive=path.join(pcHome,'manual-input','e1-r5','incoming','companyfacts.zip'),ledger=path.join(pcHome,'ionq-supplemental-publication-ledger.json'),other=path.join(pcHome,'ionq-financial-history-publication-ledger.json');
 fs.mkdirSync(path.dirname(archive),{recursive:true});fs.writeFileSync(archive,'fixture');fs.writeFileSync(other,'unchanged');
 let row=null,queries=0,writes=0,fail=false,hold=null;
 const remote={
  async query(db,sql,params){assert.equal(db,'core');assert.match(sql,/^SELECT/);assert.deepEqual(params,[IONQ_SUPPLEMENTAL_KEY]);queries++;if(hold)await hold;if(fail&&writes)throw Error('readback lost');return {results:row?[{...row}]:[]};},
  async request(db,batch){assert.equal(db,'core');assert.equal(batch.length,1);const {sql,params:p}=batch[0];writes++;assert.match(sql,/^INSERT/);assert.equal(p[0],IONQ_SUPPLEMENTAL_KEY);if(!row)row={body:p[1],stored_at:p[2]};if(fail)throw Error('response lost');}
 };
 return {archive,ledger,other,run:(prepare=candidate)=>publishStoredIonqSupplemental({pcHome,remote,coreDb:'core',now,prepare}),lose:()=>{fail=true;},recover:()=>{fail=false;},hold:p=>{hold=p;},get queries(){return queries;},get writes(){return writes;},get row(){return row;},read:()=>JSON.parse(fs.readFileSync(ledger,'utf8'))};
}
test('supplemental file ledger persists one insert, then same source skips all D1 calls',async t=>{
 const f=fixture(t);assert.equal((await f.run()).status,'VERIFIED');assert.equal(f.read().status,'VERIFIED');assert.equal(f.read().body,f.row.body);assert.equal(f.writes,1);
 const queries=f.queries;assert.equal((await f.run()).status,'UNCHANGED_SOURCE');assert.equal(f.queries,queries);assert.equal(f.writes,1);assert.equal(fs.readFileSync(f.other,'utf8'),'unchanged');assert.equal(fs.existsSync(f.ledger+'.tmp'),false);
});
test('supplemental file ledger reconciles a lost receipt without another write',async t=>{
 const f=fixture(t);f.lose();assert.equal((await f.run()).status,'OUTCOME_UNKNOWN_PRESERVED');assert.equal(f.read().status,'SUBMITTING');assert.equal(f.writes,1);
 f.recover();assert.equal((await f.run()).status,'RECONCILED');assert.equal(f.read().status,'VERIFIED');assert.equal(f.writes,1);
});
test('supplemental same-process concurrent call is isolated without affecting other ledger',async t=>{
 const f=fixture(t);let release;f.hold(new Promise(r=>{release=r;}));const active=f.run();try{assert.equal((await f.run()).status,'LOCAL_BUSY');}finally{release();}assert.equal((await active).status,'VERIFIED');assert.equal(f.writes,1);assert.equal(fs.readFileSync(f.other,'utf8'),'unchanged');
});
test('supplemental malformed ledger and changing archive do not write',async t=>{
 const f=fixture(t);fs.writeFileSync(f.ledger,'{');await assert.rejects(f.run());assert.equal(f.writes,0);fs.unlinkSync(f.ledger);
 assert.equal((await f.run(()=>{fs.appendFileSync(f.archive,'changed');return candidate();})).status,'SKIPPED_SOURCE_CHANGED');assert.equal(f.queries,0);assert.equal(f.writes,0);
});
