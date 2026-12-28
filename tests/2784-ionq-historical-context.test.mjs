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
