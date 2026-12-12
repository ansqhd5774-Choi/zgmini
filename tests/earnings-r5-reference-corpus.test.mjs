import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {inspectEarningsReferenceCorpus,inspectEarningsReferenceCorpusState} from '../scripts/pc-writer/earnings-r5-reference-corpus.mjs';
const hash=b=>createHash('sha256').update(b).digest('hex');
function fixture(t){
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'earnings-corpus-'));
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 const rel='documents/0000000001/000000000126000001/a.htm',bytes=Buffer.from('fixture guidance');
 const file=path.join(root,rel);fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,bytes);
 const ledger={version:'E1-R5-SEC-HISTORY-BACKFILL-R3',completed:{a:{sourceFiles:[{file:rel,sha256:hash(bytes)}]}}};
 const checkpoint={version:'E1-R5-R17-SEC-GUIDANCE-R1',completed:{a:{cik:'0000000001',accessionNumber:'0000000001-26-000001',sourceSha256:hash(bytes)}}};
 const save=()=>{fs.writeFileSync(path.join(root,'historical-backfill-r3.json'),JSON.stringify(ledger));fs.writeFileSync(path.join(root,'checkpoint.json'),JSON.stringify(checkpoint));};save();
 return {root,file,ledger,checkpoint,save};
}
test('verified corpus has stable identity and deduplicates shared files',t=>{const f=fixture(t);const a=inspectEarningsReferenceCorpus(f);assert.equal(a.verifiedFiles,1);assert.equal(a.ledgerRows,1);assert.equal(a.checkpointRows,1);assert.deepEqual(inspectEarningsReferenceCorpus(f),a)});
test('reject modified or missing source bytes',t=>{const f=fixture(t);fs.writeFileSync(f.file,'modified');assert.throws(()=>inspectEarningsReferenceCorpus(f),/CORPUS_CONTENT_HASH_MISMATCH/);fs.unlinkSync(f.file);assert.throws(()=>inspectEarningsReferenceCorpus(f))});
test('reject ledger path escape and conflicting reference hash',t=>{const f=fixture(t);const row=f.ledger.completed.a.sourceFiles[0];const original=row.file;row.file='../outside';f.save();assert.throws(()=>inspectEarningsReferenceCorpus(f),/CORPUS_PATH_ESCAPE/);row.file=original;f.ledger.completed.b={sourceFiles:[{file:original,sha256:'a'.repeat(64)}]};f.save();assert.throws(()=>inspectEarningsReferenceCorpus(f),/CORPUS_HASH_CONFLICT/)});
test('reject checkpoint with unmatched document digest',t=>{const f=fixture(t);f.checkpoint.completed.a.sourceSha256='a'.repeat(64);f.save();assert.throws(()=>inspectEarningsReferenceCorpus(f),/CHECKPOINT_DOCUMENT_HASH_MISMATCH/)});
test('reject empty or wrong version ledger',t=>{const f=fixture(t);f.ledger.version='wrong';f.save();assert.throws(()=>inspectEarningsReferenceCorpus(f),/CORPUS_CONTRACT_INVALID/);f.ledger.version='E1-R5-SEC-HISTORY-BACKFILL-R3';f.ledger.completed={};f.save();assert.throws(()=>inspectEarningsReferenceCorpus(f),/CORPUS_EMPTY/)});

test('fast writer identity matches fully verified corpus identity without content rehash',t=>{
 const f=fixture(t),full=inspectEarningsReferenceCorpus(f),fast=inspectEarningsReferenceCorpusState(f);
 assert.equal(fast.documentCorpusSha256,full.documentCorpusSha256);
 assert.equal(fast.r3LedgerSha256,full.r3LedgerSha256);
 assert.equal(fast.stateFiles,full.stateFiles);
 const before=fast.documentCorpusSha256;
 const old=fs.statSync(f.file);
 fs.writeFileSync(f.file,'fixture changed!');
 fs.utimesSync(f.file,old.atime,old.mtime);
 const changed=inspectEarningsReferenceCorpusState(f);
 assert.notEqual(changed.documentCorpusSha256,before,'ctime/inode/size metadata must invalidate the cached corpus identity');
});
