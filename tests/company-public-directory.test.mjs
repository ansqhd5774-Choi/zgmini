import test from 'node:test';
import assert from 'node:assert/strict';
import {COMPANY_DIRECTORY_KEY,projectCompanyPublicDirectory,parseCompanyPublicDirectory,readCompanyPublicDirectory,mergeCompanyPublicDirectory} from '../lib/company-public-directory.mjs';
import {companySubmissionsNamespace,projectCompanySubmissions} from '../lib/ionq-submissions-public.mjs';
import {resolveCompanyDetailRoute} from '../lib/company-detail-route.mjs';
const asOf='2026-12-11',now=Date.parse(asOf+'T12:00:00Z');
const id=(ticker,cik)=>({status:'RESOLVED',ticker,cik,exchange:'NASDAQ',securityKey:'NASDAQ|'+ticker,issuerKey:'SEC:'+cik});
const a=id('AAA','0000000001'),b=id('BBB','0000000002');
const pilot=[{id:'IONQ',nameKo:'아이온큐',ticker:'IONQ',cik:'0001824920',exchange:'NYSE',logoPath:null,score:null}];
function row(i){
 const body=projectCompanySubmissions({cik:i.cik,tickers:[i.ticker],exchanges:[i.exchange],filings:{recent:{accessionNumber:['0000000001-26-000001'],filingDate:[asOf],form:['8-K'],primaryDocument:['filing.htm']}}},asOf,i);
 assert.ok(body);
 return {snapshot_key:companySubmissionsNamespace(i).key,body:JSON.stringify(body),stored_at:now};
}
test('approved published rows alone become directory entries, never raw candidates',()=>{
 const rows=[row(a),row(b)];
 assert.deepEqual(projectCompanyPublicDirectory({readbacks:rows,asOf}).entries,[]);
 const d=projectCompanyPublicDirectory({approvedPublication:[a],readbacks:rows,asOf});
 assert.deepEqual(d.entries,[{ticker:a.ticker,cik:a.cik,exchange:a.exchange}]);
 const entries=mergeCompanyPublicDirectory(pilot,d);
 assert.deepEqual(entries[0],pilot[0]);assert.equal(entries[1].score,null);
 assert.equal(resolveCompanyDetailRoute(entries,'nasdaq-aaa-0000000001').identity.cik,a.cik);
 assert.equal(resolveCompanyDetailRoute(entries,'nasdaq-bbb-0000000002'),null);
});
test('invalid, duplicate, mismatched and future readbacks are excluded',()=>{
 const valid=row(a);
 for(const readbacks of [[valid,valid],[{...valid,body:row(b).body}],[{...valid,stored_at:now+86400000}],[{...valid,body:'{}'}]]){
  assert.deepEqual(projectCompanyPublicDirectory({approvedPublication:[a],readbacks,asOf}).entries,[]);
 }
 assert.deepEqual(projectCompanyPublicDirectory({approvedPublication:[a,id('AAA','0000000003')],readbacks:[valid],asOf}).entries,[]);
});
test('strict public directory readback, no provider or write operation',async()=>{
 const d=projectCompanyPublicDirectory({approvedPublication:[a,b],readbacks:[row(b),row(a)],asOf});
 assert.deepEqual(parseCompanyPublicDirectory(d,asOf),d);
 assert.equal(parseCompanyPublicDirectory({...d,entries:[...d.entries,d.entries[0]]},asOf),null);
 assert.equal(parseCompanyPublicDirectory({...d,entries:d.entries.map(e=>({...e,score:99}))},asOf),null);
 const db={prepare(sql){assert.equal(sql,'SELECT body,stored_at FROM market_public_snapshots_v1 WHERE snapshot_key=?');return {bind(key){assert.equal(key,COMPANY_DIRECTORY_KEY);return {first:async()=>({body:JSON.stringify(d),stored_at:now})};}};}};
 assert.deepEqual(await readCompanyPublicDirectory(db,now),d);
 assert.equal(await readCompanyPublicDirectory(db,now-1),null);
 assert.deepEqual(mergeCompanyPublicDirectory(pilot,await readCompanyPublicDirectory(null,now)),pilot);
});
