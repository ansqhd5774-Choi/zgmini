import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {auditBytes} from '../scripts/research/2784-retained-hash-audit.mjs';
const options={from:'2024-01-01T00:00:00Z',through:'2026-12-24T23:59:59Z'};
const doc={cik:1824920,tickers:['IONQ'],exchanges:['NYSE'],filings:{recent:{accessionNumber:['0001824920-26-000001'],form:['10-Q'],filingDate:['2026-04-02'],acceptanceDateTime:['2026-04-02T20:00:00Z']}}};
test('retained audit hashes exact bytes without fiscal metadata',()=>{
 const raw=Buffer.from(JSON.stringify(doc));const result=auditBytes(raw,options);
 assert.equal(result.sha256,createHash('sha256').update(raw).digest('hex'));assert.equal(result.filings.length,1);assert.equal(result.operationalWrites,0);
});
test('retained audit rejects wrong ticker and future cutoff',()=>{
 assert.throws(()=>auditBytes(Buffer.from(JSON.stringify({...doc,tickers:['OTHER']})),options),/IDENTITY_INVALID/);
 assert.throws(()=>auditBytes(Buffer.from(JSON.stringify(doc)),{...options,through:'2025-12-31T23:59:59Z'}),/NO_VALID_ACCEPTANCE/);
});
