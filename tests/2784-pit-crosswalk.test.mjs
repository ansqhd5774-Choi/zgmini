import test from 'node:test';
import assert from 'node:assert/strict';
import {crosswalk} from '../scripts/research/2784-pit-crosswalk.mjs';
const cutoff='2025-05-07T20:00:00Z';
const interval={sectorId:'technology',dateAdded:'2024-01-01',dateRemoved:null};
const issuer=(cik,tickers,acceptedAt='2025-01-01T00:00:00Z')=>({cik,tickers,filing:{latestFiling:{acceptedAt},sourceSha256:'a'.repeat(64)}});
test('historical membership and SEC filing intersect without asserting historical identity',()=>{
 const r=crosswalk({byTicker:{A:[interval],B:[{...interval,dateRemoved:'2025-05-07'}],C:[{...interval,dateAdded:'2026-01-01'}],D:[interval]}},[issuer('1',['A']),issuer('2',['B']),issuer('3',['C']),issuer('4',['D'],'2026-01-01T00:00:00Z')],cutoff);
 assert.deepEqual(r.candidates.map(x=>x.ticker),['A']);assert.equal(r.candidates[0].historicalIdentityVerified,false);assert.equal(r.eligiblePeers,0);
});
test('ticker collisions, overlapping intervals and multiple securities of one issuer are excluded',()=>{
 const r=crosswalk({byTicker:{A:[interval],B:[interval,interval],C:[interval],D:[interval]}},[issuer('1',['A']),issuer('2',['A']),issuer('3',['B']),issuer('4',['C','D'])],cutoff);
 assert.deepEqual(r.ambiguous,['A','B']);assert.deepEqual(r.duplicateCiks,['4']);assert.equal(r.candidates.length,0);
});
