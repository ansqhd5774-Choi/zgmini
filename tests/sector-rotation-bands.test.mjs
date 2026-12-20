import test from 'node:test';
import assert from 'node:assert/strict';
import {rotationBands} from '../lib/market-score/sector-rotation-bands.mjs';
const rows=values=>values.map((score,i)=>({date:new Date(Date.UTC(2025,0,i+1)).toISOString().slice(0,10),score}));
test('confirmed extrema produce asymmetric min max mean bands',()=>{
 const highs=[63,65,71,81,65], lows=[20,25,30,22,28];
 const values=[35,36,37,38,39];
 for(let i=0;i<highs.length;i++){values.push(highs[i],45,44,43,42,41,lows[i],40,41,42,43,44);}
 const result=rotationBands(rows(values));
 assert.deepEqual(result.high,{min:63,max:81,mean:69,count:5});
 assert.deepEqual(result.low,{min:20,max:30,mean:25,count:5});
});
test('insufficient observations do not fabricate bands',()=>assert.deepEqual(rotationBands(rows([10,20,30])),{high:null,low:null}));
test('provisional and invalid observations are excluded',()=>assert.deepEqual(rotationBands([...rows([10,20,30]),{date:'2026-01-01',score:99,provisional:true},{date:'2026-01-02',score:null}]),{high:null,low:null}));
