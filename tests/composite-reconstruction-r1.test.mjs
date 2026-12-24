import test from 'node:test';
import assert from 'node:assert/strict';
import {mergeReconstruction,projectReconstruction,PREFIX} from '../lib/market-score/composite-reconstruction-r1.mjs';
const date='2026-12-02',key=PREFIX+date;
const body={date,version:'COMPOSITE_RECONSTRUCTION_R1',modelVersion:'CM-R1',score:50,source:'MIXED_HISTORICAL_RECONSTRUCTION',actualObservation:false,lookAheadSafe:false};
const row={snapshot_key:key,body:JSON.stringify(body)};
test('actual point wins',()=>{const actual={label:date,value:42};assert.deepEqual(mergeReconstruction([actual],[row]),[actual]);});
test('missing point marked as reconstructed',()=>{const result=mergeReconstruction([],[row,row]);assert.equal(result.length,1);assert.equal(result[0].value,50);assert.equal(result[0].actualObservation,false);});
test('reject invalid records',()=>{assert.throws(()=>projectReconstruction(key,{...body,score:101}));assert.throws(()=>projectReconstruction(key,{...body,actualObservation:true}));});
