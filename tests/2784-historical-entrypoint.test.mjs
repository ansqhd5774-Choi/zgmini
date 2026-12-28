import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import {runHistoricalContextResearch} from '../scripts/research/2784-historical-entrypoint.mjs';
const hash=file=>createHash('sha256').update(fs.readFileSync(file)).digest('hex');
test('historical research inventory is read only and cannot authorize replay',async()=>{
 const base=fs.mkdtempSync(path.join(os.tmpdir(),'zg2784-'));
 try{
 fs.mkdirSync(path.join(base,'storage'));
 const file=path.join(base,'storage','core.sqlite');
 const db=new DatabaseSync(file);
 db.exec('CREATE TABLE public_feed_snapshots_v1(kind TEXT,feed_key TEXT,snapshot_key TEXT,body TEXT,stored_at INTEGER); CREATE TABLE market_public_snapshots_v1(snapshot_key TEXT,body TEXT,stored_at INTEGER)');
 db.close();
 const before=hash(file);
 const result=await runHistoricalContextResearch(base);
 assert.equal(result.missingHistoricalPublications.length,7);
 assert.equal(result.replayEligible,false);
 assert.equal(result.operationalWrites,0);
 assert.equal(result.publicationAllowed,false);
 assert.equal(result.filing.status,'MISSING');
 assert.equal(result.rotation.status,'MISSING');
 assert.equal(hash(file),before);
 }finally{fs.rmSync(base,{recursive:true,force:true});}
});
test('relative base is rejected',async()=>{await assert.rejects(runHistoricalContextResearch('relative'),/RESEARCH_ARGUMENT_INVALID/);});
