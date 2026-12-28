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
