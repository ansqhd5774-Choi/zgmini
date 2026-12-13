import test from 'node:test';
import assert from 'node:assert/strict';
import {publishCompanyDirectoryEffects} from '../scripts/pc-writer/company-directory-publication.mjs';
import {COMPANY_DIRECTORY_KEY} from '../lib/company-public-directory.mjs';
import {companySubmissionsNamespace,projectCompanySubmissions} from '../lib/ionq-submissions-public.mjs';
const now=Date.parse('2026-12-11T12:00:00Z'),asOf='2026-12-11';
const id=(ticker,cik)=>({status:'RESOLVED',ticker,cik,exchange:'NASDAQ',securityKey:'NASDAQ|'+ticker,issuerKey:'SEC:'+cik});
const a=id('AAA','0000000001'),b=id('BBB','0000000002');
function fixture(){
 const rows=new Map();let ledger=null,writes=0,mode='ok';
 for(const i of [a,b]){
  const body=projectCompanySubmissions({cik:i.cik,tickers:[i.ticker],exchanges:[i.exchange],filings:{recent:{accessionNumber:['0000000001-26-000001'],filingDate:[asOf],form:['8-K'],primaryDocument:['filing.htm']}}},asOf,i);
  assert.ok(body);rows.set(companySubmissionsNamespace(i).key,{body:JSON.stringify(body),stored_at:now});
 }
 const remote={query:async(db,sql,keys)=>{assert.equal(db,'fixture');assert.match(sql,/^SELECT /);return {results:sql.includes(' IN (')?keys.filter(k=>rows.has(k)).map(k=>({...rows.get(k),snapshot_key:k})):rows.has(keys[0])?[rows.get(keys[0])]:[]};},request:async(db,[batch])=>{
  assert.equal(db,'fixture');assert.equal(ledger.status,'SUBMITTING');writes++;
  if(mode==='lost')throw Error('uncertain');
  if(batch.sql.startsWith('INSERT')){
   const [key,body,stored_at]=batch.params;assert.equal(key,COMPANY_DIRECTORY_KEY);if(!rows.has(key))rows.set(key,{body,stored_at});
  }else{
   const [body,stored_at,key,old,stamp]=batch.params;assert.equal(key,COMPANY_DIRECTORY_KEY);
   const current=rows.get(key);if(current?.body===old&&current.stored_at===stamp)rows.set(key,{body,stored_at});
  }
  if(mode==='timeout')throw Error('committed but response lost');
 }};
 const run=(approvedPublication,clock=now,incremental=false)=>publishCompanyDirectoryEffects({remote,coreDb:'fixture',now:clock,approvedPublication,incremental,readLedger:()=>ledger,saveLedger:v=>{ledger=structuredClone(v);}});
 return {rows,run,setMode:m=>{mode=m;},get writes(){return writes;},get ledger(){return ledger;}};
}
test('no scope causes no write; approved published rows produce a bounded list',async()=>{
 const f=fixture();assert.equal((await f.run([])).status,'NO_APPROVED_SCOPE');assert.equal(f.writes,0);
 assert.equal((await f.run([a])).status,'VERIFIED');assert.equal(f.writes,1);
 assert.equal(JSON.parse(f.rows.get(COMPANY_DIRECTORY_KEY).body).entries.length,1);
 assert.equal((await f.run([a])).status,'UNCHANGED');assert.equal(f.writes,1);
 assert.equal((await f.run([a,b],now+1)).status,'VERIFIED');assert.equal(f.writes,2);
});
test('incomplete readback cannot remove an existing published company',async()=>{
 const f=fixture();await f.run([a,b]);const prior=f.rows.get(COMPANY_DIRECTORY_KEY);
 f.rows.delete(companySubmissionsNamespace(b).key);
 assert.equal((await f.run([a,b],now+1)).status,'PRIOR_DIRECTORY_PRESERVED');
 assert.deepEqual(f.rows.get(COMPANY_DIRECTORY_KEY),prior);assert.equal(f.writes,1);
});
test('uncertain write is not replayed; exact committed response loss is verified',async()=>{
 const f=fixture();f.setMode('lost');assert.equal((await f.run([a])).status,'OUTCOME_UNKNOWN_PRESERVED');
 assert.equal(f.ledger.status,'SUBMITTING');assert.equal((await f.run([a],now+1)).status,'OUTCOME_UNKNOWN_PRESERVED');assert.equal(f.writes,1);
 const g=fixture();g.setMode('timeout');assert.equal((await g.run([a])).status,'VERIFIED');assert.equal(g.writes,1);
});
test('conflicting issuer scope and malformed existing row preserve remote',async()=>{
 const f=fixture();assert.equal((await f.run([a,id('AAA','0000000003')])).status,'AMBIGUOUS_SCOPE_PRESERVED');
 f.rows.set(COMPANY_DIRECTORY_KEY,{body:'{}',stored_at:now});assert.equal((await f.run([a])).status,'REMOTE_INVALID_PRESERVED');assert.equal(f.writes,0);
});

test('incremental bounded read adds disjoint batches without dropping earlier companies',async()=>{
 const f=fixture();assert.equal((await f.run([a],now,true)).status,'VERIFIED');
 assert.equal((await f.run([b],now+1,true)).status,'VERIFIED');
 assert.deepEqual(JSON.parse(f.rows.get(COMPANY_DIRECTORY_KEY).body).entries.map(e=>e.ticker),['AAA','BBB']);
 f.rows.delete(companySubmissionsNamespace(a).key);
 assert.equal((await f.run([b],now+2,true)).status,'UNCHANGED');assert.equal(f.writes,2);
});
