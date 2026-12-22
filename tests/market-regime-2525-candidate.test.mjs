import test from 'node:test';
import assert from 'node:assert/strict';
import {classifyRegime,evaluateRegimeSeries} from '../lib/market-score/market-regime-2525-candidate.mjs';
const base={l:55,c:55,spread:0,dl:0,dc:0,ds:0,al:0,ac:0,di:0,up:0,down:0};
const cases=[
[1,{l:40,c:40,dl:-1,dc:-1,al:-1,ac:-1}],
[2,{l:40,c:40,dl:-1,dc:-1}],
[3,{dl:-1,dc:-1,di:-1,down:.5}],
[4,{l:45,c:51,spread:-6,dl:-1,ds:-1}],
[5,{l:50,c:50,spread:0,ds:-1}],
[6,{l:55,c:50,spread:5,dl:-1,ds:-1}],
[7,{l:55,c:50,spread:5,ds:-1}],
[8,{}],
[9,{l:45,c:45,dl:-.5,al:1}],
[10,{l:45,c:50,spread:-5,dl:1,ds:1}],
[11,{spread:0,ds:1}],
[12,{l:55,c:50,spread:5,dl:1,ds:1}],
[13,{l:45,c:45,dl:1,dc:1,di:-1,up:.5}],
[14,{dl:1,dc:1}],
[15,{l:55,c:50,spread:5,dl:2,dc:1,ds:1}],
[16,{dl:1,dc:1,al:1,ac:1}]
];
for(const [state,fields] of cases)test('regime '+state+' reachable',()=>assert.equal(classifyRegime({...base,...fields}),state));
test('priority and inclusive boundaries',()=>{
 assert.equal(classifyRegime({...base,l:40,c:40,dl:-1,dc:-1,al:-1,ac:-1,di:-1,down:.5}),1);
 assert.equal(classifyRegime({...base,dl:-1,dc:-1,di:-1,down:.499}),8);
 assert.equal(classifyRegime({...base,dl:1,dc:1,al:.999,ac:1}),14);
 assert.equal(classifyRegime({...base,l:50,c:50,dl:1,dc:1}),14);
});
test('missing and invalid threshold',()=>{
 for(const key of Object.keys(base))assert.equal(classifyRegime({...base,[key]:undefined}),null);
 for(const t of [0,-1,NaN,Infinity])assert.equal(classifyRegime(base,t),null);
});
const series=()=>Array.from({length:8},(_,i)=>({date:new Date(Date.UTC(2026,0,i+1)).toISOString().slice(0,10),lineage:'a',l:50,c:50,iqr:0,scores:Array(12).fill(50)}));
test('lineage change resets run and requires full window',()=>{
 const p=series();for(let i=4;i<p.length;i++)p[i].lineage='b';
 const r=evaluateRegimeSeries(p,{lag:1});
 assert.deepEqual(r.points.map(x=>x.run),[1,2,1,2]);
});
test('calendar gap resets run and requires full window',()=>{
 const p=series();for(let i=4;i<p.length;i++)p[i].date=new Date(Date.UTC(2026,0,i+2)).toISOString().slice(0,10);
 assert.deepEqual(evaluateRegimeSeries(p,{lag:1}).points.map(x=>x.run),[1,2,1,2]);
});
