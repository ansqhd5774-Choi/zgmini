import test from 'node:test';
import assert from 'node:assert/strict';
import {selectRegisteredCompanyWork} from '../lib/company-registered-work.mjs';
const id=(ticker,cik='0000000001')=>({status:'RESOLVED',ticker,exchange:'NASDAQ',cik,securityKey:'NASDAQ|'+ticker,issuerKey:'SEC:'+cik,sourceSymbols:[ticker],asOf:'2026-12-10'});
const a=id('AAA'),b=id('AAB'),c=id('CCC','0000000002');
const candidate=i=>({...i,sourceSha256:'a'.repeat(64),evidence:'CURRENT_READBACK_ONLY',asOf:'2026-12-11'});
const registry={schema:'ZGMINI_STORED_COMPANY_REGISTRY_CANDIDATE_V1',publicationAllowed:false,securities:[a,b,c].map(candidate)};
test('candidate discovery alone grants no execution authority',()=>{
 const r=selectRegisteredCompanyWork({registry});
 assert.deepEqual(r.collection,[]);assert.deepEqual(r.publication,[]);assert.equal(r.counts.candidates,3);
});
test('independent scopes preserve approved identities and deduplicate securities',()=>{
 const r=selectRegisteredCompanyWork({registry,approvedCollection:[a,b,a],approvedPublication:[c,b]});
 assert.deepEqual(r.collection,[a,b]);assert.deepEqual(r.publication,[c,b]);assert.equal(r.counts.collectionIssuers,1);
 assert.equal(r.collection[0].asOf,'2026-12-10');assert.equal(r.providerCalls,0);
});
test('wrong issuer, missing candidate and ambiguous candidate key cannot dispatch',()=>{
 const r=selectRegisteredCompanyWork({registry:{...registry,securities:[...registry.securities,candidate(id('AAA','0000000003'))]},approvedCollection:[a,id('AAB','0000000003'),id('DDD')],approvedPublication:[c]});
 assert.equal(r.collection.length,0);assert.deepEqual(r.publication,[c]);
});
test('invalid registry contract is rejected',()=>assert.throws(()=>selectRegisteredCompanyWork({registry:{...registry,publicationAllowed:true}})));
