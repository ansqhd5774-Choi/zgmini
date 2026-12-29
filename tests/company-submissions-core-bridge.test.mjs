import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {ACTIVE_COMPANY_SUBMISSIONS,refreshRegisteredCompanySubmissions,publishRegisteredCompanySubmissions,collectRegisteredCompanySubmissions,publishRegisteredCompanySubmissionsBatch,resolveCompanySubmissionsCycleWork,collectCompanySubmissionsCycle,publishCompanySubmissionsCycle,publishCompanyDirectoryCycle} from '../scripts/pc-writer/company-submissions-core-bridge.mjs';
import {IONQ_SUBMISSIONS_KEY,parseIonqSubmissions} from '../lib/ionq-submissions-public.mjs';
const [identity]=ACTIVE_COMPANY_SUBMISSIONS;
const now=Date.parse('2026-12-11T09:30:00Z');
const guard={flagState:'TRUE',rootStatus:'EXISTS_VERIFIED',ledgerStatus:'VALID'};
const old={cik:1824920,name:'Fixture',tickers:['IONQ'],exchanges:['NYSE'],filings:{recent:{accessionNumber:['0001193125-26-000001'],filingDate:['2026-12-10'],form:['8-K'],primaryDocument:['filing.htm']},files:[]}};
const next=structuredClone(old);
for(const [k,v] of Object.entries({accessionNumber:'0001193125-26-000002',filingDate:'2026-12-11',form:'4',primaryDocument:'xslF345X06/ownership.xml'}))next.filings.recent[k].unshift(v);
const sha=b=>createHash('sha256').update(b).digest('hex');
function fixture(t){
 const base=fs.mkdtempSync(path.join(fs.realpathSync.native(os.tmpdir()),'zgmini-company-bridge-'));
 t.after(()=>fs.rmSync(base,{recursive:true,force:true}));
 const dir=path.join(base,'ionq-submissions-intake'),target=path.join(dir,'CIK0001824920.json'),firstClaim=path.join(dir,'initial-attempt.json');
 fs.mkdirSync(dir);const raw=Buffer.from(JSON.stringify(old));fs.writeFileSync(target,raw);fs.writeFileSync(firstClaim,'{"initial":"preserve"}');
 let calls=0,writes=0,row=null;
 const args={base,identity,initial:{status:'ALREADY_STORED',providerRequests:0,sha256:sha(raw)},guard,now,fetchImpl:async(url,init)=>{calls++;assert.equal(url,'https://data.sec.gov/submissions/CIK0001824920.json');assert.equal(init.redirect,'error');return new Response(JSON.stringify(next),{status:200,headers:{etag:'"next"'}});}};
 const writer={base,identity,now,coreDb:'fixture',remote:{query:async(db,sql,p)=>{assert.equal(db,'fixture');assert.match(sql,/^SELECT /);assert.deepEqual(p,[IONQ_SUBMISSIONS_KEY]);return {results:row?[row]:[]};},request:async(db,batch)=>{assert.equal(db,'fixture');assert.equal(batch.length,1);assert.match(batch[0].sql,/^INSERT /);const [key,body,stored_at]=batch[0].params;assert.equal(key,IONQ_SUBMISSIONS_KEY);writes++;row={body,stored_at};return [{}];}}};
 return {base,dir,target,firstClaim,raw,args,writer,refresh:()=>refreshRegisteredCompanySubmissions(args),publish:()=>publishRegisteredCompanySubmissions(writer),get calls(){return calls;},get writes(){return writes;},get row(){return row;}};
}
test('only the verified pilot is active',()=>{assert.equal(ACTIVE_COMPANY_SUBMISSIONS.length,1);assert.equal(identity.securityKey,'NYSE|IONQ');assert.equal(identity.cik,'0001824920');assert.equal(identity.asOf,'2026-12-10');});
test('initial intake completed or uncertain does not trigger second request',async t=>{const m=fixture(t);for(const status of ['VERIFIED','FAILED_ATTEMPT_PRESERVED','PREVIOUS_ATTEMPT_PRESERVED','EXISTING_PRESERVED']){m.args.initial={status,providerRequests:1};assert.equal((await m.refresh()).status,'INITIAL_INTAKE_NOT_REUSABLE');}assert.equal(m.calls,0);assert.equal(fs.existsSync(path.join(m.dir,'refresh-v1-'+identity.cik)),false);});
test('before daily boundary leaves source and claim untouched',async t=>{const m=fixture(t);m.args.now=Date.parse('2026-12-11T08:59:59Z');assert.equal((await m.refresh()).status,'BEFORE_KST_18');assert.equal(m.calls,0);assert.deepEqual(fs.readFileSync(m.target),m.raw);assert.equal(fs.existsSync(path.join(m.dir,'refresh-v1-'+identity.cik)),false);});
test('invalid shared guard leaves source and claim untouched',async t=>{const m=fixture(t);m.args.guard={...guard,ledgerStatus:'INVALID'};assert.equal((await m.refresh()).status,'SEC_SHARED_GUARD_REQUIRED');assert.equal(m.calls,0);assert.deepEqual(fs.readFileSync(m.target),m.raw);});
test('ordinary cycle refresh, durable replacement, Writer and strict public reader',async t=>{const m=fixture(t);const v=await m.refresh();assert.equal(v.status,'UPDATED');assert.equal(v.providerRequests,1);assert.equal(m.calls,1);assert.equal(v.recentCount,2);assert.equal(v.latestFiling,'2026-12-11');assert.equal(sha(fs.readFileSync(m.target)),v.sha256);assert.equal(fs.readFileSync(m.firstClaim,'utf8'),'{"initial":"preserve"}');const w=await m.publish();assert.equal(w.status,'VERIFIED');assert.equal(m.writes,1);const p=parseIonqSubmissions(JSON.parse(m.row.body),'2026-12-11');assert.equal(p.filings.length,2);assert.equal(p.filings[0].filed,'2026-12-11');assert.equal((await m.refresh()).status,'ALREADY_ATTEMPTED_KST_DATE');assert.equal(m.calls,1);assert.equal((await m.publish()).status,'UNCHANGED');assert.equal(m.writes,1);});
test('refresh failure preserves prior source and does not prevent independent publication',async t=>{const m=fixture(t);m.args.fetchImpl=async()=>new Response('unavailable',{status:503});assert.equal((await m.refresh()).status,'HTTP_FAILED_PRESERVED');assert.deepEqual(fs.readFileSync(m.target),m.raw);assert.equal((await m.publish()).status,'VERIFIED');assert.equal(m.writes,1);assert.equal(parseIonqSubmissions(JSON.parse(m.row.body),'2026-12-11').filings[0].filed,'2026-12-10');});
test('invalid input remains local and cannot be published',async t=>{const m=fixture(t);fs.writeFileSync(m.target,JSON.stringify({...old,cik:1}));assert.equal((await m.refresh()).status,'INVALID_EXISTING_PRESERVED');assert.equal(m.calls,0);assert.equal((await m.publish()).status,'SKIPPED_NOT_READY');assert.equal(m.writes,0);});
test('publication errors return scoped uncertainty and do not throw',async t=>{const m=fixture(t);fs.writeFileSync(m.target,'{');const v=await m.publish();assert.equal(v.status,'SUBMISSIONS_PUBLICATION_UNVERIFIED');assert.equal(v.providerCalls,0);assert.equal(v.d1Writes,null);assert.equal(m.writes,0);});

test('registry dispatch preserves legacy outcome and isolates invalid issuer',async t=>{
 const m=fixture(t);
 const invalid={...identity,cik:'invalid',securityKey:'NASDAQ|BAD'};
 const results=await collectRegisteredCompanySubmissions({base:m.base,identities:[invalid,identity],secSharedGuard:true,guard,fetchImpl:m.args.fetchImpl,now});
 assert.equal(results.length,2);
 assert.equal(results[0].initial.status,'IDENTITY_UNVERIFIED');
 assert.equal(results[0].refresh.status,'INITIAL_INTAKE_NOT_REUSABLE');
 assert.equal(results[1].securityKey,identity.securityKey);
 assert.equal(results[1].initial.status,'ALREADY_STORED');
 assert.equal(results[1].refresh.status,'UPDATED');
 assert.equal(m.calls,1);
 const pubs=await publishRegisteredCompanySubmissionsBatch({...m.writer,identities:[invalid,identity]});
 assert.equal(pubs[0].publication.status,'SUBMISSIONS_PUBLICATION_UNVERIFIED');
 assert.equal(pubs[1].publication.status,'VERIFIED');
 assert.equal(m.writes,1);
});
test('default registry does not expand production scope',async t=>{
 const m=fixture(t);
 const results=await collectRegisteredCompanySubmissions({base:m.base,secSharedGuard:true,guard,fetchImpl:m.args.fetchImpl,now});
 assert.equal(results.length,1);
 assert.equal(results[0].securityKey,'NYSE|IONQ');
 assert.equal(m.calls,1);
 const pubs=await publishRegisteredCompanySubmissionsBatch(m.writer);
 assert.equal(pubs.length,1);
 assert.equal(pubs[0].publication.status,'VERIFIED');
});

test('multiple share classes dispatch only one issuer collection even after a failed request',async t=>{
 const m=fixture(t);
 const a={status:'RESOLVED',ticker:'AAA',exchange:'NASDAQ',cik:'0000000001',securityKey:'NASDAQ|AAA',issuerKey:'SEC:0000000001',sourceSymbols:['AAA'],asOf:'2026-12-10'};
 const b={...a,ticker:'AAA-B',securityKey:'NASDAQ|AAA-B',sourceSymbols:['AAA.B']};
 const d=path.join(m.base,'manual-input','e1-r5','incoming','submissions');fs.mkdirSync(d,{recursive:true});
 const doc={...old,cik:1,tickers:['AAA','AAA.B'],exchanges:['NASDAQ']};
 fs.writeFileSync(path.join(d,'CIK0000000001.json'),JSON.stringify(doc));
 let calls=0;
 const results=await collectRegisteredCompanySubmissions({base:m.base,identities:[a,b],secSharedGuard:true,guard,now,fetchImpl:async()=>{calls++;return new Response('unavailable',{status:503});}});
 assert.equal(calls,1);
 assert.equal(results[0].refresh.status,'HTTP_FAILED_PRESERVED');
 assert.equal(results[1].refresh.status,'ISSUER_COLLECTION_ALREADY_DISPATCHED');
 assert.equal(results[1].refresh.providerRequests,0);
 assert.equal(results[1].sharedIssuerSecurityKey,a.securityKey);
});

test('cycle selectors isolate absent or invalid registry from the existing pilot',()=>{
 for(const registry of [undefined,{}, {schema:'invalid'}]){
  const work=resolveCompanySubmissionsCycleWork({registry});
  assert.deepEqual(work.collection,[identity]);assert.deepEqual(work.publication,[identity]);
 }
});
test('cycle entrypoints preserve pilot operation and refuse unapproved candidates',async t=>{
 const m=fixture(t);
 const a={status:'RESOLVED',ticker:'AAA',exchange:'NASDAQ',cik:'0000000001',securityKey:'NASDAQ|AAA',issuerKey:'SEC:0000000001',sourceSymbols:['AAA'],asOf:'2026-12-10'};
 const registry={schema:'ZGMINI_STORED_COMPANY_REGISTRY_CANDIDATE_V1',publicationAllowed:false,securities:[{...a,sourceSha256:'a'.repeat(64),evidence:'CURRENT_READBACK_ONLY'}]};
 assert.deepEqual(resolveCompanySubmissionsCycleWork({registry,approvedCollection:[a]}).publication,[identity]);
 assert.deepEqual(resolveCompanySubmissionsCycleWork({registry,approvedPublication:[a]}).collection,[identity]);
 const result=await collectCompanySubmissionsCycle({base:m.base,registry,secSharedGuard:true,guard,fetchImpl:m.args.fetchImpl,now});
 assert.equal(result.length,1);assert.equal(result[0].refresh.status,'UPDATED');assert.equal(m.calls,1);
 const pubs=await publishCompanySubmissionsCycle({...m.writer,registry});
 assert.equal(pubs.length,1);assert.equal(pubs[0].publication.status,'VERIFIED');assert.equal(m.writes,1);
});

test('directory cycle without authenticated scope performs no remote or local effects',async t=>{
 const m=fixture(t);
 const a={status:'RESOLVED',ticker:'AAA',exchange:'NASDAQ',cik:'0000000001',securityKey:'NASDAQ|AAA',issuerKey:'SEC:0000000001',sourceSymbols:['AAA'],asOf:'2026-12-10'};
 const registry={schema:'ZGMINI_STORED_COMPANY_REGISTRY_CANDIDATE_V1',publicationAllowed:false,securities:[{...a,sourceSha256:'a'.repeat(64),evidence:'CURRENT_READBACK_ONLY'}]};
 const before=fs.readdirSync(m.base);
 const remote={query:async()=>{throw Error('unexpected query');},request:async()=>{throw Error('unexpected write');}};
 for(const options of [{},{registry},{approvedPublication:[a]},{registry,approvedCollection:[a]},{registry:{schema:'invalid'},approvedPublication:[a]}]){
  assert.deepEqual(await publishCompanyDirectoryCycle({base:m.base,remote,coreDb:'fixture',now,...options}),{status:'NO_APPROVED_SCOPE',d1Writes:0,providerCalls:0});
 }
 assert.deepEqual(fs.readdirSync(m.base),before);
});

test('approved stored issuers publish through common cycle and resolve the same public directory without provider calls',async t=>{
 const m=fixture(t);
 const {buildStoredCompanyRegistry}=await import('../lib/company-stored-registry.mjs');
 const {companySubmissionsNamespace,readCompanySubmissions}=await import('../lib/ionq-submissions-public.mjs');
 const {COMPANY_DIRECTORY_KEY,readCompanyPublicDirectory,mergeCompanyPublicDirectory}=await import('../lib/company-public-directory.mjs');
 const {resolveCompanyDetailRoute}=await import('../lib/company-detail-route.mjs');
 const dir=path.join(m.base,'manual-input','e1-r5','incoming','submissions');fs.mkdirSync(dir,{recursive:true});
 const records=['AAA','BBB','CCC'].map((ticker,n)=>{
  const cik=String(n+1).padStart(10,'0');
  const doc={...old,cik,name:ticker,tickers:[ticker],exchanges:['NASDAQ'],filings:{recent:{accessionNumber:[cik+'-26-000001'],filingDate:['2026-12-10'],form:['8-K'],primaryDocument:['filing.htm']},files:[]}};
  const bytes=Buffer.from(JSON.stringify(doc));fs.writeFileSync(path.join(dir,'CIK'+cik+'.json'),bytes);
  return {cik,bytes,readback:{cik,sha256:sha(bytes),checkedAt:new Date(now).toISOString()}};
 });
 const registry=buildStoredCompanyRegistry({records,asOf:'2026-12-11',allowCurrentReadback:true});
 assert.equal(registry.securities.length,3);
 const [a,b,c]=registry.securities;
 const approvedPublication=[a,b];
 const rows=new Map();let writes=0;
 const remote={query:async(db,sql,[key])=>{assert.equal(db,'fixture');assert.match(sql,/^SELECT /);return {results:rows.has(key)?[rows.get(key)]:[]};},request:async(db,[batch])=>{
  assert.equal(db,'fixture');assert.match(batch.sql,/^INSERT /);const [key,body,stored_at]=batch.params;assert.equal(rows.has(key),false);rows.set(key,{body,stored_at});writes++;
 }};
 const args={base:m.base,registry,approvedPublication,remote,coreDb:'fixture',now};
 const published=await publishCompanySubmissionsCycle(args);
 assert.equal(published.length,3);assert.ok(published.every(x=>x.publication.status==='VERIFIED'));
 assert.equal(writes,3);assert.equal(rows.has(companySubmissionsNamespace(c).key),false);
 assert.equal((await publishCompanyDirectoryCycle(args)).status,'VERIFIED');assert.equal(writes,4);
 const db={prepare(sql){assert.match(sql,/^SELECT /);return {bind(key){return {first:async()=>rows.get(key)??null};}};}};
 const directory=await readCompanyPublicDirectory(db,now);
 assert.equal(directory.entries.length,2);
 const entries=mergeCompanyPublicDirectory([{ticker:'IONQ',cik:identity.cik,exchange:'NYSE'}],directory);
 for(const i of [a,b]){
  const resolved=resolveCompanyDetailRoute(entries,'nasdaq-'+i.ticker.toLowerCase()+'-'+i.cik);
  assert.equal(resolved.identity.securityKey,i.securityKey);
  const filing=await readCompanySubmissions(db,resolved.identity,now);
  assert.equal(filing.cik,i.cik);assert.equal(filing.filings[0].accession,i.cik+'-26-000001');
 }
 assert.equal(resolveCompanyDetailRoute(entries,'nasdaq-ccc-'+c.cik),null);
 assert.ok(rows.has(COMPANY_DIRECTORY_KEY));
 assert.ok((await publishCompanySubmissionsCycle(args)).every(x=>x.publication.status==='UNCHANGED'));
 assert.equal((await publishCompanyDirectoryCycle(args)).status,'UNCHANGED');
 assert.equal(writes,4);assert.equal(m.calls,0);
});

test('RGTI retained scope is collection-only and preserves pilot on missing input',async t=>{
 const m=fixture(t);
 const {loadApprovedCoreCollectionScope,APPROVED_CORE_COLLECTION}=await import('../scripts/pc-writer/company-submissions-core-bridge.mjs');
 const at=Date.parse('2026-12-28T07:15:00Z');
 const dir=path.join(m.base,'manual-input','e1-r5','incoming','submissions');
 fs.mkdirSync(dir,{recursive:true});
 const [rgti]=APPROVED_CORE_COLLECTION;
 const target=path.join(dir,'CIK0001838359.json');
 const raw=JSON.stringify({...old,cik:1838359,tickers:['RGTI','RGTIW'],exchanges:['NASDAQ','NASDAQ']});
 fs.writeFileSync(target,raw);
 fs.writeFileSync(path.join(dir,'CIK0000000001.json'),JSON.stringify({...old,cik:1,tickers:['AAA'],exchanges:['NASDAQ']}));
 const scope=await loadApprovedCoreCollectionScope({base:m.base,now:at});
 assert.equal(scope.registry.counts.records,1);
 const work=resolveCompanySubmissionsCycleWork(scope);
 assert.deepEqual(work.collection,[identity,rgti]);
 assert.deepEqual(work.publication,[identity]);
 const results=await collectCompanySubmissionsCycle({base:m.base,...scope,secSharedGuard:true,guard,now:at,fetchImpl:async()=>{throw Error('unexpected provider call');}});
 assert.equal(results.length,2);
 assert.equal(results[1].initial.status,'ALREADY_STORED');
 assert.equal(results[1].refresh.status,'BEFORE_KST_18');
 assert.equal(fs.readFileSync(target,'utf8'),raw);
 fs.unlinkSync(target);
 assert.deepEqual(resolveCompanySubmissionsCycleWork(await loadApprovedCoreCollectionScope({base:m.base,now:at})).collection,[identity]);
});
