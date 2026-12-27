import test from 'node:test';
import assert from 'node:assert/strict';
import {parseTreasuryRateXml,appendTreasuryRateTail,collectRateR2Inputs} from '../lib/market-score/rate-r2-provider.mjs';

const entry=(date,a='4.46',b='4.85',c='5.04')=>`<entry><d:NEW_DATE>${date}T00:00:00</d:NEW_DATE><d:BC_3MONTH>${a}</d:BC_3MONTH><d:BC_2YEAR>${b}</d:BC_2YEAR><d:BC_10YEAR>${c}</d:BC_10YEAR></entry>`;
const feed=rows=>`<feed xmlns:d="urn:treasury">${rows}</feed>`;
test('Treasury actual dated rows preserve zero and negative values and exclude future observations',()=>{
 const x=parseTreasuryRateXml(feed(entry('2026-12-24','0','-0.1')+entry('2026-12-29')),'2026-12-28');
 assert.deepEqual(x.DGS3MO,[{observationDate:'2026-12-24',value:0}]);
 assert.equal(x.DGS2[0].value,-0.1);assert.equal(x.DGS10[0].value,5.04);
});
test('Treasury missing values remain missing and conflicting duplicate days reject',()=>{
 assert.throws(()=>parseTreasuryRateXml(feed(entry('2026-12-24','')),'2026-12-28'),/TREASURY_NO_VALID_ROWS/);
 assert.throws(()=>parseTreasuryRateXml(feed(entry('2026-12-24')+entry('2026-12-24','9')),'2026-12-28'),/TREASURY_DUPLICATE_CONFLICT/);
 assert.throws(()=>parseTreasuryRateXml('<!DOCTYPE feed>'+feed(entry('2026-12-24')),'2026-12-28'),/TREASURY_XML_INVALID/);
});
test('Treasury real yield uses TC_10YEAR and preserves null as absent',()=>{
 const xml=feed('<entry><d:NEW_DATE>2026-12-24T00:00:00</d:NEW_DATE><d:TC_10YEAR>2.87</d:TC_10YEAR></entry>');
 assert.deepEqual(parseTreasuryRateXml(xml,'2026-12-28',{kind:'real'}),{DFII10:[{observationDate:'2026-12-24',value:2.87}]});
 assert.throws(()=>parseTreasuryRateXml(xml.replace('>2.87<',' m:null="true">2.87<'),'2026-12-28',{kind:'real'}),/TREASURY_NO_VALID_ROWS/);
});
test('only newer official Treasury days append without changing accepted H15 history or missing baseline',()=>{
 const baseline=[{observationDate:'2026-12-22',value:4.45}],series={DGS3MO:baseline};
 const result=appendTreasuryRateTail(series,{DGS3MO:[{observationDate:'2026-12-22',value:9},{observationDate:'2026-12-24',value:4.46}],DGS10:[{observationDate:'2026-12-24',value:5.04}]});
 assert.deepEqual(baseline,[{observationDate:'2026-12-22',value:4.45}]);
 assert.deepEqual(series.DGS3MO,[...baseline,{observationDate:'2026-12-24',value:4.46}]);
 assert.equal(series.DGS10,undefined);assert.deepEqual(result,{sourceKinds:{DGS3MO:'TREASURY_XML'},added:{DGS3MO:1}});
});
test('failed baseline providers do not trigger Treasury requests or fabricate history',async()=>{
 const urls=[];const x=await collectRateR2Inputs({asOf:'2026-12-28',fetchImpl:async url=>{urls.push(String(url));return new Response('',{status:503});}});
 assert.equal(urls.length,3);assert.equal(x.rateR2.status,'PARTIAL');assert.deepEqual(x.rateR2.treasuryChecks,[]);
});
const nominal='Time Period,RIFLGFCM03_N.B,RIFLGFCY02_N.B,RIFLGFCY10_N.B\n2026-12-22,4.45,4.85,5.02\n';
const real='Time Period,RIFLGFCY10_XII_N.B\n2026-12-22,2.86\n';
const effr=JSON.stringify({refRates:[{effectiveDate:'2026-12-23',type:'EFFR',percentRate:3.88,targetRateFrom:3.75,targetRateTo:4}]});
const fixtureFetch=(urls,treasuryStatus=200)=>async url=>{
 const u=new URL(String(url));urls.push(u.href);
 if(u.hostname==='markets.newyorkfed.org')return new Response(effr);
 if(u.hostname==='home.treasury.gov')return new Response(u.searchParams.get('data')==='daily_treasury_real_yield_curve'?feed('<entry><d:NEW_DATE>2026-12-24T00:00:00</d:NEW_DATE><d:TC_10YEAR>2.87</d:TC_10YEAR></entry>'):feed(entry('2026-12-24')),{status:treasuryStatus});
 assert.equal(u.hostname,'www.federalreserve.gov');
 return new Response(u.searchParams.get('series')==='0b98a66d3ff5e1ea0fbf88adc59b387f'?real:nominal);
};
test('collector appends independently published nominal and real Treasury days with bounded official requests',async()=>{
 const urls=[],x=await collectRateR2Inputs({asOf:'2026-12-28',fetchImpl:fixtureFetch(urls)});
 assert.equal(x.rateR2.status,'READY');assert.equal(urls.length,5);
 assert.equal(x.providerSummary.rateR2.requestCount,5);
 assert.deepEqual(x.rateR2.series.DGS3MO.at(-1),{observationDate:'2026-12-24',value:4.46});
 assert.equal(x.rateR2.series.DFII10.at(-1).value,2.87);
 assert.equal(x.rateR2.sourceKinds.DGS3MO,'TREASURY_XML');
 assert.deepEqual(x.rateR2.series.DGS3MO[0],{observationDate:'2026-12-22',value:4.45});
 assert.equal(x.rateR2.series.EFFR.at(-1).observationDate,'2026-12-23');
});
test('optional Treasury transport failure preserves valid baseline and reports the actual check failure',async()=>{
 const urls=[],x=await collectRateR2Inputs({asOf:'2026-12-28',fetchImpl:fixtureFetch(urls,503)});
 assert.equal(x.rateR2.status,'READY');assert.equal(urls.length,5);
 assert.equal(x.rateR2.series.DGS3MO.at(-1).observationDate,'2026-12-22');
 assert.deepEqual(x.rateR2.sourceKinds,{});assert.equal(x.rateR2.treasuryChecks.length,2);
 assert.ok(x.rateR2.treasuryChecks.every(r=>r.status!=='READY'));
});
