import test from 'node:test';
import assert from 'node:assert/strict';
import {buildRelativeRanks,buildR2,validateSectorRotationR2FrozenSources} from '../scripts/pc-writer/sector-rotation-r2-frozen-validation-readonly.mjs';

const tickers=['SPY','XLK','XLC','XLY','XLI','XLF','XLU','XLV','XLB','XLE','XLP','XLRE'];
const dates=['2026-08-26','2026-08-27','2026-08-28','2026-08-31','2026-09-01'];
function priceMaps(){
 const maps=Object.fromEntries(tickers.map(t=>[t,new Map()]));
 for(let j=0;j<tickers.length;j++){
  const ticker=tickers[j];
  for(let i=0;i<dates.length;i++){
   if(dates[i]==='2026-08-27')continue;
   const base=ticker==='SPY'?100:100+j*3;
   maps[ticker].set(dates[i],base*(1+(i*(j+1))/1000));
  }
 }
 return maps;
}

test('frozen validation export keeps the two-position argument contract',()=>{
 assert.equal(validateSectorRotationR2FrozenSources.length,2);
});

test('missing fixed session is not filled and invalidates the next one-day return',()=>{
 const rows=buildRelativeRanks(priceMaps(),dates,1);
 assert.deepEqual(
  {valid:rows[1].valid,reason:rows[1].reason},
  {valid:false,reason:'CURRENT_PRICE_DATE_MISSING'}
 );
 assert.deepEqual(
  {valid:rows[2].valid,reason:rows[2].reason},
  {valid:false,reason:'LOOKBACK_PRICE_DATE_MISSING'}
 );
 assert.equal(rows[3].valid,true);
 assert.equal(rows[3].top3Replacement,undefined);
 assert.equal(rows[3].rankMovement,undefined);
 assert.equal(rows[4].valid,true);
 assert.ok(Number.isFinite(rows[4].top3Replacement));
 assert.ok(Number.isFinite(rows[4].rankMovement));
});

test('rolling score remains N/A while a missing price observation is inside its window',()=>{
 const rows=buildRelativeRanks(priceMaps(),dates,1);
 const scores=buildR2(rows,{roll:2});
 const rowByDate=new Map(scores.map(x=>[x.date,x]));
 assert.equal(rowByDate.get('2026-08-28').status,'N/A');
 assert.equal(rowByDate.get('2026-08-28').reason,'INCOMPLETE_PRICE_WINDOW');
 assert.equal(rowByDate.get('2026-08-31').status,'N/A');
 assert.equal(rowByDate.get('2026-08-31').reason,'INCOMPLETE_PRICE_WINDOW');
 assert.equal(rowByDate.get('2026-09-01').status,'N/A');
 assert.equal(rowByDate.get('2026-09-01').reason,'INSUFFICIENT_DISPERSION_HISTORY');
});

test('a multi-session return may use valid endpoints but does not invent daily turnover across a gap',()=>{
 const rows=buildRelativeRanks(priceMaps(),dates,2);
 assert.equal(rows[2].valid,true);
 assert.equal(rows[2].priceWindowStart,'2026-08-26');
 assert.equal(rows[2].priceWindowEnd,'2026-08-28');
 assert.equal(rows[2].top3Replacement,undefined);
 assert.equal(rows[3].valid,false);
 assert.equal(rows[3].reason,'LOOKBACK_PRICE_DATE_MISSING');
});
