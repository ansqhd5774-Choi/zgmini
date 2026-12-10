import test from 'node:test';
import assert from 'node:assert/strict';
import {buildSecCalendarTaxonomy,validateSecCalendarTaxonomy,mergeSecCalendarRows,SEC_CREDIT_URL} from '../lib/market-calendar-sec-taxonomy.mjs';
const doc=(cik,ticker,sic,sicDescription,exchange='Nasdaq')=>({cik,document:{cik:Number(cik),tickers:[ticker],exchanges:[exchange],sic,sicDescription}});
const cost=doc('0000909832','COST','5331','Retail-Variety Stores');
const fds=doc('0001013237','FDS','7370','Services-Computer Programming, Data Processing, Etc.','NYSE');
const mu=doc('0000723125','MU','3674','Semiconductors & Related Devices');
test('SEC classifications do not depend on price or importance grades',()=>{
 const out=buildSecCalendarTaxonomy([cost,fds,mu]);
 assert.equal(out.classifiedCount,3);
 assert.equal(out.rows.COST.sector,'SEC SIC: Retail Trade');
 assert.equal(out.rows.FDS.sector,'SEC SIC: Services');
 assert.equal(out.rows.MU.industry,'Semiconductors & Related Devices');
 assert.equal(out.creditUrl,SEC_CREDIT_URL);
 assert.equal(validateSecCalendarTaxonomy(out),out);
 assert.ok(!JSON.stringify(out).includes('0000909832'));
});
test('conflicting ticker, wrong identity, unlisted and unsafe labels are omitted',()=>{
 const out=buildSecCalendarTaxonomy([cost,doc('0000000001','COST','5331','Retail-Variety Stores'),fds,mu,
 { ...mu,cik:'0000000002'},doc('0000000003','OTC','3674','Semiconductors','OTC'),
 doc('0000000004','BAD','3674','<script>')]);
 assert.deepEqual(Object.keys(out.rows),['FDS','MU']);
 assert.equal(validateSecCalendarTaxonomy({...out,classifiedCount:3}),null);
 assert.equal(validateSecCalendarTaxonomy({...out,creditUrl:'https://example.org'}),null);
});
test('fallback preserves existing classification and rejects invalid source',()=>{
 const old={rows:{MU:{sector:'Technology',industry:'Semiconductors'}}};
 const out=mergeSecCalendarRows(old,buildSecCalendarTaxonomy([cost,fds,mu]));
 assert.deepEqual(out.rows.MU,old.rows.MU);
 assert.equal(out.rows.COST.industry,'Retail-Variety Stores');
 assert.equal(Object.keys(old.rows).length,1);
 assert.equal(mergeSecCalendarRows(old,{status:'BAD'}),old);
 assert.equal(mergeSecCalendarRows(null,null),null);
});
