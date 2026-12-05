import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {inspectIonqTechnicalReadiness} from '../scripts/research/ionq-technical-readiness.mjs';
test('real hex digest passes; corrupted digest and duplicate IONQ are distinguished',t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'ionq-ready-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const d='2026-12-02',base=path.join(dir,d+'.parquet'),raw='a'.repeat(64);
 const write=(rows,overrides={})=>{
  const bytes=JSON.stringify({sha256:raw,rows});
  fs.writeFileSync(base+'.rows.json',bytes);
  fs.writeFileSync(base+'.json',JSON.stringify({schema:'ZGMINI_MP_PAID_FILE_V1',plan:'full',assetType:'stock_daily',date:d,priceMode:'SPLIT_ADJUSTED_DAILY_CLOSE',rawPublished:false,rows:rows.length,bytes:100,sha256:raw,projectionSha256:createHash('sha256').update(bytes).digest('hex'),...overrides}));
 };
 const row={symbol:'IONQ',date:d,close:10,volume:100};
 const check=()=>inspectIonqTechnicalReadiness(dir,d,d);
 write([row]);assert.equal(check().valid,1);
 write([row],{sha256:'g'.repeat(64)});assert.equal(check().observations[0].status,'MISMATCH_RAW_SHA_FORMAT');
 write([row],{projectionSha256:'0'.repeat(64)});assert.equal(check().observations[0].status,'MISMATCH_PROJECTION_SHA');
 write([row,row]);assert.equal(check().observations[0].status,'IONQ_DUPLICATE');
 write([{...row,close:0}]);assert.equal(check().observations[0].status,'IONQ_INVALID');
 write([row]);fs.unlinkSync(base+'.json');assert.equal(check().observations[0].status,'MISSING_PAIR');
});
