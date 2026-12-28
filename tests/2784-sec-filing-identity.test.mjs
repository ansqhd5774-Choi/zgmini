import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {extractHistoricalIdentity} from '../scripts/research/2784-sec-filing-identity.mjs';
const raw=Buffer.from('<SEC-HEADER>\nACCESSION NUMBER: 0000000001-25-000001\nCOMPANY CONFORMED NAME: TEST INC\nCENTRAL INDEX KEY: 1\nSTANDARD INDUSTRIAL CLASSIFICATION: TEST [3571]\n</SEC-HEADER><ix:nonNumeric name="dei:EntityCentralIndexKey">1</ix:nonNumeric><ix:nonNumeric name="dei:EntityRegistrantName">TEST INC</ix:nonNumeric><ix:nonNumeric name="dei:TradingSymbol">TEST</ix:nonNumeric><ix:nonNumeric name="dei:SecurityExchangeName">NYSE</ix:nonNumeric>');
const hash=b=>createHash('sha256').update(b).digest('hex');
const opts={cik:'0000000001',accession:'0000000001-25-000001',acceptedAt:'2025-01-01T00:00:00Z',cutoff:'2025-02-01T00:00:00Z',expectedSha256:hash(raw)};
test('extract SEC header and cover evidence without listing approval',()=>{const r=extractHistoricalIdentity(raw,opts);assert.equal(r.identityMatched,true);assert.equal(r.headerName,'TEST INC');assert.equal(r.sic,'3571');assert.deepEqual(r.symbols,['TEST']);assert.deepEqual(r.exchanges,['NYSE']);assert.equal(r.eligible,false);});
test('reject tampering and future filing; multiple filer identity fails closed',()=>{assert.throws(()=>extractHistoricalIdentity(raw,{...opts,expectedSha256:'0'.repeat(64)}),/SHA/);assert.throws(()=>extractHistoricalIdentity(raw,{...opts,cutoff:'2024-01-01T00:00:00Z'}),/SCOPE/);const b=Buffer.from(raw.toString().replace('</SEC-HEADER>','\nCENTRAL INDEX KEY: 2\n</SEC-HEADER>'));assert.equal(extractHistoricalIdentity(b,{...opts,expectedSha256:hash(b)}).identityMatched,false);});
