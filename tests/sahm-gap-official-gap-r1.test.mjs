import test from 'node:test';
import assert from 'node:assert/strict';
import {assessSahmGap} from '../docs/research/sahm-gap-official-gap-r1.mjs';
import {buildRecessionDefenseR13} from '../lib/diagnostic-layer/recession-r13-components.mjs';
const rows=Array.from({length:36},(_,i)=>({observationDate:new Date(Date.UTC(2024,i,1)).toISOString().slice(0,10),value:4+i%5/10}));
const missing='2025-10-01',u=rows.filter(r=>r.observationDate!==missing);
const date='2026-11-01',asOf='2026-12-01';
const ref=[{observationDate:date,value:-0.03}];
test('normal calculation exactly matches existing R13',()=>{
 const old=buildRecessionDefenseR13({unemployment:rows}).rows;
 for(const row of old.filter(r=>r.sahmGap!==null)){
 const a=assessSahmGap({date:row.observationDate,asOf:'2026-12-01',unemployment:rows});
 assert.equal(a.status,'R13_VALID');assert.equal(a.gap,row.sahmGap);assert.equal(a.score,row.unemploymentScore);
 }
});
test('official gap candidate is research only; no imputation',()=>{
 const a=assessSahmGap({date,asOf,unemployment:u,officialGapDates:[missing],reference:ref});
 assert.equal(a.status,'RESEARCH_REFERENCE_ONLY');assert.equal(a.score,100);assert.equal(a.productionEligible,false);
 assert.deepEqual(a.missing,[missing]);
});
test('unverified gaps never use reference',()=>{
 assert.equal(assessSahmGap({date,asOf,unemployment:u,reference:ref}).status,'UNVERIFIED_INPUT_GAP');
});
test('absent reference stays absent',()=>{
 assert.equal(assessSahmGap({date,asOf,unemployment:u,officialGapDates:[missing]}).status,'REFERENCE_UNAVAILABLE');
});
test('natural recovery retains R13',()=>{
 const a=assessSahmGap({date:asOf,asOf,unemployment:u,officialGapDates:[missing],reference:ref});
 assert.equal(a.status,'R13_VALID');assert.equal(a.source,'UNRATE');
});
test('future dates and conflicting inputs rejected',()=>{
 assert.equal(assessSahmGap({date:'2027-01-01',asOf}).status,'INVALID_DATE');
 assert.throws(()=>assessSahmGap({date,asOf,unemployment:[...u,{...u[0],value:99}]}),/CONFLICTING_OBSERVATION/);
});
