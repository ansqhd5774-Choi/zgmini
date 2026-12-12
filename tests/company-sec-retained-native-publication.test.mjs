import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {publishNativeCompanySecRetained,preserveSecPublicationRotation} from '../scripts/pc-writer/company-sec-retained-native-publication.mjs';
import {COMPANY_DIRECTORY_KEY} from '../lib/company-public-directory.mjs';
const doc=(cik,ticker,exchange)=>({cik,name:'Fixture',tickers:[ticker],exchanges:[exchange],filings:{recent:{accessionNumber:['0001193125-26-000001'],filingDate:['2020-01-01'],form:['8-K'],primaryDocument:['filing.htm']},files:[]}});
function fixture(t){
 const base=fs.mkdtempSync(path.join(fs.realpathSync.native(os.tmpdir()),'zgmini-sec-retained-'));
 t.after(()=>fs.rmSync(base,{recursive:true,force:true}));
 const root=path.join(base,'manual-input','e1-r5','incoming','submissions');fs.mkdirSync(root,{recursive:true});
 const put=(cik,ticker,exchange)=>fs.writeFileSync(path.join(root,'CIK'+String(cik).padStart(10,'0')+'.json'),JSON.stringify(doc(cik,ticker,exchange)));
 const rows=new Map(),writes=[];let lose=false;
 const remote={query:async(db,sql,keys)=>{
  assert.equal(db,'fixture');assert.match(sql,/^SELECT /);
  return {results:keys.filter(k=>rows.has(k)).map(k=>({...rows.get(k),...(sql.includes(' IN (')?{snapshot_key:k}:{})}))};
 },request:async(db,[batch])=>{
  assert.equal(db,'fixture');
  const insert=batch.sql.startsWith('INSERT');
  const [key,body,stored_at]=insert?batch.params:[batch.params[2],batch.params[0],batch.params[1]];
  writes.push(key);
  if(lose&&key!==COMPANY_DIRECTORY_KEY)throw Error('uncertain');
  if(insert){if(!rows.has(key))rows.set(key,{body,stored_at});}
  else if(rows.get(key)?.body===batch.params[3]&&rows.get(key)?.stored_at===batch.params[4])rows.set(key,{body,stored_at});
  return [{}];
 }};
 const run=async(limit=20,directoryBudget)=>{
  let admitted=0;
  const report=await publishNativeCompanySecRetained({base,remote,coreDb:'fixture',enabled:true,now:Date.now(),...(directoryBudget?{directoryBudget}:{}),runtimeBudget:{admit:()=>admitted<limit?(admitted++,null):'ITEM_LIMIT',snapshot:()=>({admitted})}});
  fs.writeFileSync(path.join(base,'local-writer-last-run.json'),JSON.stringify({companySecRetained:report}));
  return report;
 };
 return {base,root,put,rows,writes,run,remote,lose:()=>{lose=true;}};
}
test('disabled lane performs no access',async()=>{
 assert.deepEqual(await publishNativeCompanySecRetained({enabled:false}),{status:'DISABLED',d1Writes:0,providerCalls:0});
});
test('retained-only bounded rotation automatically publishes and accumulates directory entries',async t=>{
 const f=fixture(t);
 f.put(1,'AAA','NASDAQ');f.put(2,'BBB','NYSE');f.put(3,'CCC','OTC');
 const raw=fs.readdirSync(f.root).map(n=>fs.readFileSync(path.join(f.root,n),'utf8'));
 const a=await f.run(1);assert.equal(a.eligible,2);assert.equal(a.processed,1);assert.equal(a.providerCalls,0);
 const b=await f.run(1);assert.equal(b.processed,1);
 assert.notEqual(a.results[0].key,b.results[0].key);
 const directory=JSON.parse(f.rows.get(COMPANY_DIRECTORY_KEY).body);
 assert.deepEqual(directory.entries.map(x=>x.ticker),['AAA','BBB']);
 assert.deepEqual(fs.readdirSync(f.root).map(n=>fs.readFileSync(path.join(f.root,n),'utf8')),raw);
 const count=f.writes.length;await f.run(2);assert.equal(f.writes.length,count);
 const preserved={};preserveSecPublicationRotation(f.base,preserved);assert.ok(preserved.companySecRetained.rotation);
});
test('uncertain submission is not replayed on pending recovery',async t=>{
 const f=fixture(t);f.put(1,'AAA','NASDAQ');f.put(2,'BBB','NYSE');f.lose();
 const a=await f.run(2);assert.equal(a.stopped,'PUBLICATION_OUTCOME_UNKNOWN');
 assert.equal(f.writes.length,1);
 const b=await f.run(1);assert.equal(b.results.length,1);
 assert.equal(b.results[0].recoveryOnly,true);assert.equal(b.results[0].publication.status,'OUTCOME_UNKNOWN_PRESERVED');
 assert.equal(f.writes.length,1);
});

test('directory reserve denial retains successful submissions and later registers without replay',async t=>{
 const f=fixture(t);f.put(1,'AAA','NASDAQ');
 const a=await f.run(1,{admit:()=> 'WRITER_TIME_RESERVE',snapshot:()=>({admitted:0})});
 assert.equal(a.directory.status,'DEFERRED_RUNTIME_BUDGET');
 assert.equal(f.rows.has(COMPANY_DIRECTORY_KEY),false);
 assert.equal(f.writes.length,1);
 const b=await f.run(1);
 assert.equal(b.directory.status,'VERIFIED');
 assert.equal(f.writes.length,2);
 assert.ok(f.rows.has(COMPANY_DIRECTORY_KEY));
});
