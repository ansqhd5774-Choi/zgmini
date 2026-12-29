import test from 'node:test';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';
import {reviewRetainedSubmissionR3,decodeSecUuAttachment} from '../lib/market-score/earnings-e1-r5-guidance-submission-r3.mjs';
const hash=b=>createHash('sha256').update(b).digest('hex');
function fixture(accepted='20260225090316'){
 const primary="<?xml version='1.0'?>\n<!-- retained prefix -->\n<html><body>Guidance</body></html>\n";
 const text=`<SEC-DOCUMENT>0000000001-26-000001.txt\n<SEC-HEADER>header\n<ACCEPTANCE-DATETIME>${accepted}\nACCESSION NUMBER:\t0000000001-26-000001\nPUBLIC DOCUMENT COUNT:\t2\nCENTRAL INDEX KEY:\t0000000001\n</SEC-HEADER>\n<DOCUMENT>\n<TYPE>8-K\n<SEQUENCE>1\n<FILENAME>primary.htm\n<TEXT>\n<XBRL>\n${primary}</XBRL>\n</TEXT>\n</DOCUMENT>\n</SEC-DOCUMENT>\n`;
 const bytes=Buffer.from(text);return {bytes,sha256:hash(bytes),cik:'0000000001',accession:'0000000001-26-000001',primaryDocument:'primary.htm',primary};
}
test('retained parent hash and exact byte spans recover original HTML without its HTTP alterations',()=>{
 const f=fixture(),r=reviewRetainedSubmissionR3(f),d=r.documents[0];assert.equal(r.status,'VERIFIED_ENVELOPE');
 assert.equal(d.bytes.toString(),f.primary);assert.equal(d.sourceHash,hash(Buffer.from(f.primary)));
 assert.deepEqual(d.bytes,f.bytes.subarray(d.byteStart,d.byteEnd));assert.equal(d.parentSourceHash,f.sha256);
 assert.equal(r.acceptedAt,'2026-02-25T14:03:16.000Z');assert.equal(r.inventoryComplete,false);
 assert.equal(r.observations[0].reason,'HEADER_COUNT_DIFFERS_FROM_EMBEDDED');
});
test('existing Eastern conversion handles summer and rejects ambiguous or invalid clocks',()=>{
 assert.equal(reviewRetainedSubmissionR3(fixture('20260715090316')).acceptedAt,'2026-07-15T13:03:16.000Z');
 const ambiguous=reviewRetainedSubmissionR3(fixture('20261101013000'));assert.equal(ambiguous.acceptedAt,null);assert.equal(ambiguous.status,'INCOMPLETE');
 assert.equal(reviewRetainedSubmissionR3(fixture('20260230090316')).acceptedAt,null);
});
test('mismatched parent hash or identity cannot be recovered by HTML cleanup',()=>{
 const f=fixture();assert.throws(()=>reviewRetainedSubmissionR3({...f,sha256:'a'.repeat(64)}),/HASH_OR_BYTES/);
 assert.throws(()=>reviewRetainedSubmissionR3({...f,cik:'0000000002'}),/IDENTITY_MISMATCH/);
 const bytes=Buffer.from(f.bytes.toString().replace('</TEXT>',''));const r=reviewRetainedSubmissionR3({...f,bytes,sha256:hash(bytes)});assert.equal(r.status,'INCOMPLETE');
});
test('SEC binary envelope decodes exact bytes and rejects wrong filename, length and terminator',()=>{
 const bytes=Buffer.from('begin 644 demo.bin\n#0V%T\n`\nend\n');
 assert.equal(decodeSecUuAttachment(bytes,'demo.bin').toString(),'Cat');
 assert.throws(()=>decodeSecUuAttachment(bytes,'other.bin'),/ENVELOPE_INVALID/);
 assert.throws(()=>decodeSecUuAttachment(Buffer.from('begin 644 demo.bin\n#0V%TAAAA\n`\nend\n'),'demo.bin'),/LENGTH_INVALID/);
 assert.deepEqual(decodeSecUuAttachment(Buffer.from('begin 644 demo.bin\n#\n\nend\n'),'demo.bin'),Buffer.from([0,0,0]));
 assert.throws(()=>decodeSecUuAttachment(Buffer.from('begin 644 demo.bin\n#0V%T\nend\n'),'demo.bin'),/TERMINATOR/);
});
