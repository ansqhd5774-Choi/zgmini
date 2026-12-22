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
 const r=evaluateRegimeSeries(p,{lag:1,requireLineage:true});
 assert.deepEqual(r.points.map(x=>x.run),[1,2,1,2]);
});
test('calendar gap resets run and requires full window',()=>{
 const p=series();for(let i=4;i<p.length;i++)p[i].date=new Date(Date.UTC(2026,0,i+2)).toISOString().slice(0,10);
 assert.deepEqual(evaluateRegimeSeries(p,{lag:1}).points.map(x=>x.run),[1,2,1,2]);
});

import {stabilizeRegimeSignals,evaluateStableRegimeSeries} from '../lib/market-score/market-regime-2525-candidate.mjs';
const signals=(states)=>states.map((state,i)=>state===null?null:{date:new Date(Date.UTC(2026,0,i+1)).toISOString().slice(0,10),lineage:'a',enter:state,retain:state});
for(const n of [2,3])test('confirmation '+n+' consecutive days',()=>{
 const r=stabilizeRegimeSignals(signals([8,8,8,10,10,10]),{confirmationDays:n});
 assert.equal(r.points[n-1].state,8);
 assert.equal(r.points[3+n-1].state,10);
 assert.equal(r.points[3+n-1].delay,n-1);
 assert.equal(r.transitions,1);
});
test('single day reversal does not confirm',()=>{
 assert.deepEqual(stabilizeRegimeSignals(signals([8,8,10,8])).points.map(p=>p.state),[null,8,8,8]);
});
test('weaker retention threshold holds confirmed state',()=>{
 const s=signals([8,8,10,10]);s[2].retain=8;s[3].retain=8;
 assert.equal(stabilizeRegimeSignals(s).points.at(-1).state,8);
});
test('missing clears pending and confirmed state',()=>{
 assert.deepEqual(stabilizeRegimeSignals(signals([8,8,10,null,10,10])).points.map(p=>p.state),[null,8,8,null,10]);
});
test('lineage and calendar discontinuity reset',()=>{
 const s=signals([8,8,10,10,10]);s[3].lineage='b';s[4].lineage='b';
 assert.deepEqual(stabilizeRegimeSignals(s).points.map(p=>p.state),[null,8,8,null,10]);
 const g=signals([8,8,10,10]);g[3].date='2026-01-06';
 assert.equal(stabilizeRegimeSignals(g).points.at(-1).state,null);
});
test('stable evaluator rejects invalid parameters and missing scores',()=>{
 assert.throws(()=>evaluateStableRegimeSeries(series(),{entryThreshold:.5,exitThreshold:1}),RangeError);
 const p=series();p[4].scores=null;
 const r=evaluateStableRegimeSeries(p,{lag:1});
 assert.deepEqual(r.points.map(x=>x.state),[null,8,null]);
});

test('stored final scores need no methodology lineage',()=>{
 const p=series();for(let i=0;i<p.length;i++)p[i].lineage=i<4?undefined:'changed';
 assert.deepEqual(evaluateRegimeSeries(p,{lag:1}).points.map(x=>x.run),[1,2,3,4,5,6]);
 assert.equal(evaluateStableRegimeSeries(p,{lag:1}).points.at(-1).run,5);
});
test('invalid score and invalid date break full window',()=>{
 for(const mutate of [p=>p.scores=null,p=>p.scores[0]=101,p=>p.date='2026-02-30']){
  const p=series();mutate(p[4]);
  assert.deepEqual(evaluateRegimeSeries(p,{lag:1}).points.map(x=>x.run),[1,2,1]);
 }
});
test('future appended observations cannot alter past classification',()=>{
 const p=series();p[7].scores=Array(12).fill(99);p[7].l=99;p[7].c=99;
 assert.deepEqual(evaluateRegimeSeries(p,{lag:1}).points.slice(0,-1),evaluateRegimeSeries(p.slice(0,-1),{lag:1}).points);
 assert.deepEqual(evaluateStableRegimeSeries(p,{lag:1}).points.slice(0,-1),evaluateStableRegimeSeries(p.slice(0,-1),{lag:1}).points);
});
