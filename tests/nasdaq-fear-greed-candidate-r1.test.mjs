import test from 'node:test';
import assert from 'node:assert/strict';
import {METRICS,LOOKBACK,calculateNasdaqFearGreed,computeNasdaqDailyBreadth} from '../lib/nasdaq-fear-greed-candidate-r1.mjs';

const values=v=>Object.fromEntries(METRICS.map(([key])=>[key,v]));
const history=Array.from({length:LOOKBACK},(_,i)=>({date:new Date(Date.UTC(2025,0,i+1)).toISOString().slice(0,10),values:values(50)}));
const current={date:'2026-12-02',values:values(50)};
test('candidate scoring uses fixed weights and percentile ties',()=>{
 assert.equal(METRICS.reduce((n,[,w])=>n+w,0),100);
 assert.equal(calculateNasdaqFearGreed(current,history).score,50);
 assert.equal(calculateNasdaqFearGreed({...current,values:{...values(100),putCall:0,volatility:0}},history).score,100);
 assert.equal(calculateNasdaqFearGreed({...current,values:{...values(0),putCall:100,volatility:100}},history).score,0);
});
test('missing data and duplicate dates cannot create a candidate score',()=>{
 assert.equal(calculateNasdaqFearGreed(current,history.slice(1)).score,null);
 assert.equal(calculateNasdaqFearGreed({...current,values:{...values(50),putCall:null}},history).score,null);
 assert.equal(calculateNasdaqFearGreed(current,[...history,history[0]]).score,null);
});
test('future observations never change earlier scores',()=>{
 assert.deepEqual(calculateNasdaqFearGreed(current,[...history,{date:'2026-12-03',values:values(100)}]),calculateNasdaqFearGreed(current,history));
});
test('breadth uses only explicit dated members and real volume',()=>{
 const args={date:'2026-12-02',previousDate:'2026-12-01',members:['A','B'],current:[{date:'2026-12-02',symbol:'A',close:11,volume:300},{date:'2026-12-02',symbol:'B',close:9,volume:100},{date:'2026-12-02',symbol:'C',close:11,volume:10000}],previous:[{date:'2026-12-01',symbol:'A',close:10,volume:1},{date:'2026-12-01',symbol:'B',close:10,volume:1},{date:'2026-12-01',symbol:'C',close:10,volume:1}]};
 assert.equal(computeNasdaqDailyBreadth(args).volumeBreadth,0.5);
 assert.equal(computeNasdaqDailyBreadth({...args,members:['A','MISSING']}).status,'UNAVAILABLE');
 assert.equal(computeNasdaqDailyBreadth({...args,members:['A','A']}).status,'UNAVAILABLE');
});
