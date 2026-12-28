import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {extractObserved,readCurrentTheme,THEME_READ} from '../scripts/research/2784-ionq-historical-context.mjs';
const cutoff='2026-04-02T22:00:00Z';
const row={category:'themeFg',symbol:'IONQ',provenance:'OBSERVED_PUBLICATION',source:'fixture',sourceSha256:'a'.repeat(64),publishedAt:'2026-04-02T20:00:00Z',availableAt:'2026-04-02T21:00:00Z'};
const pack=rows=>{const bytes=Buffer.from(JSON.stringify(rows));return [bytes,createHash('sha256').update(bytes).digest('hex')];};
test('pinned archive rejects future and reconstructed records',()=>{
 const args=pack([row,{...row,provenance:'RECONSTRUCTED'},{...row,availableAt:'2026-04-03T00:00:00Z'},{...row,publishedAt:'2026-04-02'},{...row,symbol:'RGTI'}]);
 assert.deepEqual(extractObserved(...args,'themeFg',cutoff),[row]);
 assert.throws(()=>extractObserved(args[0],'0'.repeat(64),'themeFg',cutoff),/HASH_MISMATCH/);
});
test('current theme is never historical evidence',async()=>{
 const db={prepare(sql){assert.equal(sql,THEME_READ.sql);return {bind(...args){assert.deepEqual(args,['output','theme-fear-greed-paid-hourly-v1','current']);return {first:async()=>({body:'{}',stored_at:cutoff})};}};}};
 assert.equal((await readCurrentTheme(db)).historicalPublicationVerified,false);
});

import {readCompositeArchive,COMPOSITE_ARCHIVE_READ} from '../scripts/research/2784-ionq-historical-context.mjs';
test('archive calculation remains distinct from publication and excludes future points',async()=>{
 const body=JSON.stringify({version:'COMPOSITE_CALCULATED_SCORES_R1',date:'2026-04-02',points:[{calculatedAt:'2026-04-02T20:00:00Z',score:42},{calculatedAt:'2026-04-02T23:00:00Z',score:43}]});
 const db={prepare(sql){assert.equal(sql,COMPOSITE_ARCHIVE_READ);return {all:async()=>({results:[{snapshot_key:'composite-observed:2026-04-02',body,stored_at:Date.parse('2026-04-02T23:00:00Z')}]})};}};
 const result=await readCompositeArchive(db,cutoff);
 assert.equal(result.observations.length,1);
 assert.equal(result.observations[0].provenance,'OBSERVED_CALCULATION');
 assert.equal(result.historicalPublicationVerified,false);
 assert.equal(result.operationalWrites,0);
 assert.equal(result.observations[0].sourceSha256,createHash('sha256').update(body).digest('hex'));
});

import {inspectFilingReceipt,inspectRotationReceipt} from '../scripts/research/2784-ionq-historical-context.mjs';
test('filing readback is not a historical company score publication',()=>{
 const receipt={status:'VERIFIED',storedAt:Date.parse('2026-04-02T20:00:00Z'),body:'{}'};
 const bytes=Buffer.from(JSON.stringify(receipt));
 const result=inspectFilingReceipt(bytes,cutoff);
 assert.equal(result.status,'FILING_READBACK_VERIFIED');
 assert.equal(result.scorePublicationVerified,false);
 assert.equal(result.sourceSha256,createHash('sha256').update(bytes).digest('hex'));
 for(const change of [{status:'SUBMITTING'},{storedAt:Date.parse('2026-04-03T00:00:00Z')},{body:null}]){
 assert.equal(inspectFilingReceipt(Buffer.from(JSON.stringify({...receipt,...change})),cutoff).status,'UNVERIFIED');
 }
});
test('latest rotation receipt cannot establish historical publication',()=>{
 const receipt={at:'2026-04-02T20:00:00Z',rotationActivity:{status:'VERIFIED'}};
 const result=inspectRotationReceipt(Buffer.from(JSON.stringify(receipt)),cutoff);
 assert.equal(result.status,'LATEST_WRITER_VERIFIED');
 assert.equal(result.historicalPublicationVerified,false);
 for(const change of [{at:'2026-04-03T00:00:00Z'},{at:'2026-04-02'},{rotationActivity:{status:'BLOCKED'}}]){
 assert.equal(inspectRotationReceipt(Buffer.from(JSON.stringify({...receipt,...change})),cutoff).status,'UNVERIFIED');
 }
});
