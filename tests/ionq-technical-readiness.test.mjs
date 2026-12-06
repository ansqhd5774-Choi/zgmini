import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {inspectIonqTechnicalReadiness,buildTechnicalCandidates} from '../scripts/research/ionq-technical-readiness.mjs';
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

test('private candidate math, calendar integrity and invalid inputs',()=>{
 const dates=Array.from({length:254},(_,i)=>new Date(Date.UTC(2026,0,1)+i*86400000).toISOString().slice(0,10));
 const rows=dates.map((date,i)=>({date,close:i+1,volume:100+i}));
 const calc=r=>buildTechnicalCandidates(r,dates);
 const m=Object.fromEntries(calc(rows).metrics.map(x=>[x.id,x.value]));
 const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9);
 assert.equal(m.RSI14,100);
 near(m.SMA20,244.5);near(m.SMA50,229.5);near(m.SMA200,154.5);near(m.VOLUME20,343.5);
 for(const n of [20,60,120,250])near(m['RETURN'+n],100*(254/(254-n)-1));
 assert.equal(calc(rows.map(r=>({...r,close:10}))).metrics[0].value,50);
 assert.equal(calc(rows.map((r,i)=>({...r,close:254-i}))).metrics[0].value,0);
 for(const bad of [rows.slice(1),rows.map((r,i)=>i===1?rows[0]:r),rows.map((r,i)=>i===1?{...r,close:0}:r),rows.map((r,i)=>i===1?{...r,volume:-1}:r),rows.map((r,i)=>i===1?{...r,close:Infinity}:r)]){
  const result=calc(bad);assert.equal(result.status,'INVALID');assert.ok(result.metrics.every(m=>m.value===null));
 }
});
