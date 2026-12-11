import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {buildStoredCompanyRegistry} from '../lib/company-stored-registry.mjs';
const asOf='2026-12-11',observedAt='2026-12-10T10:00:00Z';
const doc=(cik,tickers=['AAA'],exchanges=['NASDAQ'])=>({cik:Number(cik),name:'Fixture',tickers,exchanges,filings:{recent:{accessionNumber:['0001193125-26-000001'],filingDate:['2026-12-09'],form:['8-K'],primaryDocument:['filing.htm']},files:[]}});
const record=(cik,document=doc(cik))=>{const bytes=Buffer.from(JSON.stringify(document));return {cik,bytes,receiptVerified:true,receipt:{cik,observedAt,sha256:createHash('sha256').update(bytes).digest('hex')}};};
const build=records=>buildStoredCompanyRegistry({records,asOf});
const a='0000000001',b='0000000002';
test('multiple securities share one issuer without market-price dependency or publication authority',()=>{
 const r=build([record(a,doc(a,['AAA','AAA.B','AAA-B'])),record(b,doc(b,['BBB'],['NYSE']))]);
 assert.equal(r.counts.securities,3);assert.equal(r.counts.issuers,2);
 assert.deepEqual(r.issuers[0].securityKeys,['NASDAQ|AAA','NASDAQ|AAA-B']);
 assert.deepEqual(r.securities[1].sourceSymbols,['AAA-B','AAA.B']);
 assert.equal(r.securities[0].asOf,'2026-12-10');
 assert.equal(r.publicationAllowed,false);assert.equal(r.listingStatusVerified,false);assert.equal(r.providerCalls,0);
});
test('unverified receipt, wrong hash and future observation are excluded',()=>{
 const x=record(a),y=record(b),z=record('0000000003');
 x.receiptVerified=false;y.receipt.sha256='0'.repeat(64);z.receipt.observedAt='2026-12-12T00:00:00Z';
 const r=build([x,y,z]);assert.equal(r.counts.unverifiedReceipt,3);assert.equal(r.securities.length,0);
});
test('duplicate issuer records are both rejected',()=>{
 const r=build([record(a),record(a,doc(a,['BBB']))]);
 assert.equal(r.counts.duplicateIssuer,2);assert.equal(r.issuers.length,0);
});
test('ambiguous exchange and same security across issuers are rejected',()=>{
 const r=build([record(a),record(b),record('0000000003',doc('0000000003',['CCC'],['NYSE','NASDAQ']))]);
 assert.equal(r.counts.ambiguousSecurity,2);assert.equal(r.counts.ambiguousExchange,1);assert.equal(r.securities.length,0);
});
test('filing after real observation date and filename issuer mismatch are rejected',()=>{
 const d=doc(a);d.filings.recent.filingDate=['2026-12-11'];
 const r=build([record(a,d),record(b,doc(a))]);
 assert.equal(r.counts.invalidFiling,1);assert.equal(r.counts.invalid,1);assert.equal(r.securities.length,0);
});
test('invalid input date and oversized population are rejected',()=>{
 assert.throws(()=>buildStoredCompanyRegistry({records:[],asOf:'2026-02-30'}),/REGISTRY_INPUT_INVALID/);
 assert.throws(()=>build(Array(30001).fill(null)),/REGISTRY_INPUT_INVALID/);
});

test('explicit current readback retains unknown historical observation without granting publication',()=>{
 const x=record(a);
 x.receipt=null;x.receiptVerified=false;
 x.readback={cik:a,sha256:createHash('sha256').update(x.bytes).digest('hex'),checkedAt:'2026-12-11T06:00:00Z'};
 assert.equal(build([x]).securities.length,0);
 const r=buildStoredCompanyRegistry({records:[x],asOf,allowCurrentReadback:true});
 assert.equal(r.counts.currentReadbackOnly,1);
 assert.equal(r.securities.length,1);
 assert.equal(r.securities[0].observedAt,null);
 assert.equal(r.securities[0].checkedAt,x.readback.checkedAt);
 assert.equal(r.securities[0].evidence,'CURRENT_READBACK_ONLY');
 assert.equal(r.publicationAllowed,false);
 assert.equal(r.listingStatusVerified,false);
 assert.equal(r.providerCalls,0);
});
test('contradictory historical receipt and mismatched readback cannot enter current lane',()=>{
 const x=record(a),y=record(b,doc(b,['BBB']));
 x.receipt.sha256='0'.repeat(64);
 x.readback={cik:a,sha256:createHash('sha256').update(x.bytes).digest('hex'),checkedAt:'2026-12-11T06:00:00Z'};
 y.receipt=null;y.receiptVerified=false;y.readback={cik:b,sha256:'0'.repeat(64),checkedAt:'2026-12-11T06:00:00Z'};
 const r=buildStoredCompanyRegistry({records:[x,y],asOf,allowCurrentReadback:true});
 assert.equal(r.counts.unverifiedReceipt,2);assert.equal(r.securities.length,0);
});

test('reports rejection categories and distinct rejected issuers without relaxing validation',()=>{
 const x=doc(a,['AAA','AAA.B']);x.filings.recent.filingDate=['2026-12-11'];
 const y=doc(b,['BBB']);y.filings.files=[{name:'invalid',filingCount:1}];
 const r=build([record(a,x),record(b,y)]);
 assert.equal(r.counts.invalidFiling,3);
 assert.equal(r.rejectedIssuerCount,2);
 assert.deepEqual(r.validationRejections,{RECENT_ROW_CONTRACT:{securities:2,issuers:1},OLDER_FILE_CONTRACT:{securities:1,issuers:1}});
 assert.equal(r.securities.length,0);
});
