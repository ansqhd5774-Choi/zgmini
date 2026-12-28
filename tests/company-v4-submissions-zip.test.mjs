import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {crc32} from 'node:zlib';
import {readStoredSubmission} from '../scripts/research/company-v4-targeted.mjs';
const cik='0001824920',name='CIK'+cik+'.json';
const doc={cik,tickers:['IONQ'],filings:{recent:{accessionNumber:[]}}};
function zip(value){
 const n=Buffer.from(name),b=Buffer.from(JSON.stringify(value)),h=Buffer.alloc(30),d=Buffer.alloc(46),e=Buffer.alloc(22);
 h.writeUInt32LE(0x04034b50);h.writeUInt16LE(20,4);h.writeUInt32LE(crc32(b),14);h.writeUInt32LE(b.length,18);h.writeUInt32LE(b.length,22);h.writeUInt16LE(n.length,26);
 d.writeUInt32LE(0x02014b50);d.writeUInt16LE(20,6);d.writeUInt32LE(crc32(b),16);d.writeUInt32LE(b.length,20);d.writeUInt32LE(b.length,24);d.writeUInt16LE(n.length,28);
 e.writeUInt32LE(0x06054b50);e.writeUInt16LE(1,8);e.writeUInt16LE(1,10);e.writeUInt32LE(d.length+n.length,12);e.writeUInt32LE(h.length+n.length+b.length,16);
 return Buffer.concat([h,n,b,d,n,e]);
}
test('stored submissions ZIP fallback and fail closed',()=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'v4-sub-'));
 try{
 fs.writeFileSync(path.join(root,'submissions.zip'),zip(doc));
 assert.deepEqual(readStoredSubmission(root,cik,'IONQ'),doc);
 assert.throws(()=>readStoredSubmission(root,cik,'RGTI'),/IDENTITY_MISMATCH/);
 fs.mkdirSync(path.join(root,'submissions'));
 const f=path.join(root,'submissions',name);
 fs.writeFileSync(f,JSON.stringify({...doc,sic:'1234'}));
 assert.equal(readStoredSubmission(root,cik,'IONQ').sic,'1234');
 fs.writeFileSync(f,'invalid');
 assert.throws(()=>readStoredSubmission(root,cik,'IONQ'),SyntaxError);
 fs.unlinkSync(f);
 fs.unlinkSync(path.join(root,'submissions.zip'));
 assert.throws(()=>readStoredSubmission(root,cik,'IONQ'),/V4_SUBMISSION_MISSING/);
 }finally{fs.rmSync(root,{recursive:true,force:true});}
});

function zip64(value){
 const classic=zip(value),e=Buffer.from(classic.subarray(-22)),body=classic.subarray(0,-22);
 const z=Buffer.alloc(56),loc=Buffer.alloc(20);
 z.writeUInt32LE(0x06064b50);z.writeBigUInt64LE(44n,4);z.writeUInt16LE(45,12);z.writeUInt16LE(45,14);
 z.writeBigUInt64LE(1n,24);z.writeBigUInt64LE(1n,32);z.writeBigUInt64LE(BigInt(e.readUInt32LE(12)),40);z.writeBigUInt64LE(BigInt(e.readUInt32LE(16)),48);
 loc.writeUInt32LE(0x07064b50);loc.writeBigUInt64LE(BigInt(body.length),8);loc.writeUInt32LE(1,16);
 e.writeUInt16LE(65535,8);e.writeUInt16LE(65535,10);
 return Buffer.concat([body,z,loc,e]);
}
test('ZIP64 submissions directory validates locator and entry count',()=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'v4-sub64-'));
 try{
 const file=path.join(root,'submissions.zip'),good=zip64(doc);
 fs.writeFileSync(file,good);
 assert.deepEqual(readStoredSubmission(root,cik,'IONQ'),doc);
 const bad=Buffer.from(good);bad.writeUInt32LE(2,bad.length-22-20+16);
 fs.writeFileSync(file,bad);
 assert.throws(()=>readStoredSubmission(root,cik,'IONQ'),/ZIP64_LOCATOR_INVALID/);
 const mismatch=Buffer.from(good);mismatch.writeBigUInt64LE(2n,mismatch.length-22-20-56+32);
 fs.writeFileSync(file,mismatch);
 assert.throws(()=>readStoredSubmission(root,cik,'IONQ'),/ZIP64_EOCD_INVALID/);
 }finally{fs.rmSync(root,{recursive:true,force:true});}
});

import {createHash} from 'node:crypto';
import {withSubmissionsArchiveProvenance} from '../lib/company-facts-archive-readonly.mjs';
test('ZIP provenance hashes exact uncompressed bytes and rejects CRC corruption',()=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'v4-prov-'));
 try{
 const file=path.join(root,'submissions.zip'),good=zip64(doc),raw=Buffer.from(JSON.stringify(doc));
 fs.writeFileSync(file,good);
 const record=withSubmissionsArchiveProvenance(file,read=>read(cik));
 assert.deepEqual(record.document,doc);
 assert.equal(record.entry,name);
 assert.equal(record.sha256,createHash('sha256').update(raw).digest('hex'));
 assert.equal(record.bytes,raw.length);
 assert.equal(record.crc32,crc32(raw));
 const bad=Buffer.from(good);bad[30+Buffer.byteLength(name)]^=1;fs.writeFileSync(file,bad);
 assert.throws(()=>withSubmissionsArchiveProvenance(file,read=>read(cik)),/ENTRY_CRC_OR_LENGTH/);
 }finally{fs.rmSync(root,{recursive:true,force:true});}
});
