import test from 'node:test';
import assert from 'node:assert/strict';
import {blendRotationActivity,evaluateRetainedActivityBlend} from '../scripts/pc-writer/sector-rotation-r2-activity-blend-readonly.mjs';
const rows=(n,fn)=>Array.from({length:n},(_,i)=>({date:new Date(Date.UTC(2026,0,i+1)).toISOString().slice(0,10),score:fn(i)}));
test('minimum history and ties',()=>{const a=blendRotationActivity(rows(41,()=>50));assert.equal(a[39].score,null);assert.equal(a[40].percentile,50);assert.equal(a[40].score,50);});
test('bounds and trailing 60 only',()=>{const a=blendRotationActivity(rows(62,i=>i===0?100:i===61?90:10));assert.equal(a[61].percentile,100);assert.equal(a[61].score,93);const b=blendRotationActivity(rows(41,i=>i===40?0:100));assert.equal(b[40].score,0);});
test('future data does not change earlier scores',()=>{const a=rows(80,i=>i%100);assert.deepEqual(blendRotationActivity(a).slice(0,50),blendRotationActivity(a.slice(0,50)));});
test('reject invalid scores and duplicate dates',()=>{assert.throws(()=>blendRotationActivity(rows(1,()=>NaN)));assert.throws(()=>blendRotationActivity(rows(1,()=>101)));assert.throws(()=>blendRotationActivity([{date:'2026-01-01',score:1},{date:'2026-01-01',score:2}]));});
test('retained candidate selection',()=>{const daily=rows(41,()=>50);const r=evaluateRetainedActivityBlend({value:{candidates:[{roll:7,weightIndex:2,normalization:'attainable',daily}]}});assert.equal(r.rows[40].score,50);assert.equal(r.operationalWrites,0);assert.equal(r.publicationAllowed,false);assert.throws(()=>evaluateRetainedActivityBlend({candidates:[]}));});
