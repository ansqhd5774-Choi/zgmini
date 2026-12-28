import test from 'node:test';
import assert from 'node:assert/strict';
import {filingCutoffs} from '../scripts/research/2784-sec-quarter-backcast.mjs';
const from='2025-01-01T00:00:00Z',through='2025-05-01T23:59:59Z';
const submissions={cik:1824920,filings:{recent:{accessionNumber:['0001824920-25-000001','0001824920-25-000002','0001824920-25-000003'],acceptanceDateTime:['2025-03-01T12:00:00Z','2025-05-02T12:00:00Z','2025-04-01T12:00:00Z'],form:['10-K','10-K/A','8-K'],filingDate:['2025-03-01','2025-05-02','2025-04-01']}}};
test('future amendment and nonperiodic filing are excluded at cutoff',()=>{
 assert.deepEqual(filingCutoffs(submissions,from,through).map(([a])=>a),['0001824920-25-000001']);
 assert.equal(filingCutoffs(submissions,from,'2025-05-02T12:00:00Z').length,2);
});
test('reject invalid identity and ambiguous date-only cutoff',()=>{
 assert.throws(()=>filingCutoffs({...submissions,cik:1},from,through),/BACKCAST_INPUT_INVALID/);
 assert.throws(()=>filingCutoffs(submissions,from,'2025-05-01'),/BACKCAST_INPUT_INVALID/);
});

import {inspectPitMembership} from '../scripts/research/2784-sec-quarter-backcast.mjs';
test('SP500 membership cannot certify V4 industry or peers',()=>{
 const csv='symbol,sector,date_added,date_removed\n'+Array.from({length:500},(_,i)=>'T'+i+',information_technology,2020-01-01,').join('\n')+'\nIONQ,information_technology,2025-01-01,2026-01-01';
 const r=inspectPitMembership(csv);
 assert.equal(r.intervals.length,1);
 assert.equal(r.intervals[0].dateRemoved,'2026-01-01');
 assert.equal(r.v4PeerUniverseVerified,false);
 assert.equal(r.v4IndustryVerified,false);
});

import {createHash} from 'node:crypto';
import {verifySubmissions} from '../scripts/research/2784-sec-quarter-backcast.mjs';
test('retained submissions require exact hash and identity',()=>{
 const bytes=Buffer.from(JSON.stringify(submissions)),hash=createHash('sha256').update(bytes).digest('hex');
 assert.deepEqual(verifySubmissions(bytes,hash,from,through),submissions);
 assert.throws(()=>verifySubmissions(bytes,'0'.repeat(64),from,through),/SHA_MISMATCH/);
 const bad=Buffer.from(JSON.stringify({...submissions,cik:1}));
 assert.throws(()=>verifySubmissions(bad,createHash('sha256').update(bad).digest('hex'),from,through),/BACKCAST_INPUT_INVALID/);
 assert.throws(()=>verifySubmissions(bytes,hash,'2024-01-01T00:00:00Z','2024-12-31T23:59:59Z'),/NO_VALID_ACCEPTANCE/);
});
