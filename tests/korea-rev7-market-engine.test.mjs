import test from 'node:test';
import assert from 'node:assert/strict';
import {calculateRev7Markets,realizedVolatility20} from '../worker/korea-rev7-market-engine.mjs';
const fixtures=()=>Array.from({length:800},(_,i)=>{
 const date=new Date(Date.UTC(2022,0,1+i)).toISOString().slice(0,10).replaceAll('-','');
 const row=(id,n)=>({date,securityId:id,close:n,high:n+5,low:n-5,changeAmount:i%2?1:-1,shareVolume:1000+i});
 return {status:'SUCCESS',series:{date,vkospi200Close:20+i%7,putCallRatio:.7+i%5/10,ktbTotalReturn:15000+i,junkSpread:2+i%3/10},marketInputs:{KOSPI:{close:3000+i,rows:[row('A',100+i%20)]},KOSDAQ:{close:800+i%50,rows:[row('B',200+i%30)],volatilityClose:30+i%9,putCallRatio:1+i%7/10}}};
});
test('market-specific inputs yield independent ready scores',()=>{
 const s=fixtures(),a=calculateRev7Markets(s);
 assert.equal(a.KOSPI.status,'READY');assert.equal(a.KOSDAQ.status,'READY');
 assert.notEqual(a.KOSPI.score,a.KOSDAQ.score);
 s.at(-1).marketInputs.KOSDAQ.close=9999;
 const b=calculateRev7Markets(s);
 assert.deepEqual(a.KOSPI,b.KOSPI);assert.notEqual(a.KOSDAQ.score,b.KOSDAQ.score);
});
test('missing KOSDAQ derivatives do not borrow KOSPI values or publish stale score',()=>{
 const s=fixtures();delete s.at(-1).marketInputs.KOSDAQ.putCallRatio;s.at(-1).marketInputs.KOSDAQ.close=null;
 const a=calculateRev7Markets(s);
 assert.equal(a.KOSPI.status,'READY');assert.equal(a.KOSDAQ.status,'WARMUP');assert.equal(a.KOSDAQ.score,null);
 assert.equal(a.KOSDAQ.history.at(-1).factors.putCall.raw,null);assert.equal(a.KOSDAQ.history.at(-1).factors.volatility.raw,null);
});

test('RV20 uses twenty trailing returns and preserves missing prices',()=>{
 const series=Array.from({length:22},(_,i)=>({kospiClose:100+i%3}));
 const rv=realizedVolatility20(series);
 assert.equal(rv[19],null);assert.ok(rv[20]>0);
 series[21].kospiClose=null;
 assert.equal(realizedVolatility20(series)[20],rv[20]);
 assert.equal(realizedVolatility20(series)[21],null);
});

test('both markets retain seven equal weights and RV20 sample annualization',()=>{
 const markets=calculateRev7Markets(fixtures());
 for(const market of Object.values(markets)){assert.equal(Object.keys(market.weights).length,7);for(const weight of Object.values(market.weights))assert.equal(weight,1/7);}
 const series=Array.from({length:21},(_,i)=>({kospiClose:100*Math.exp(i%2?0.01:0)}));
 const expected=Math.sqrt(20*0.01**2/19*252);
 assert.ok(Math.abs(realizedVolatility20(series)[20]-expected)<1e-12);
 series[10].kospiClose=0;assert.equal(realizedVolatility20(series)[20],null);
});
