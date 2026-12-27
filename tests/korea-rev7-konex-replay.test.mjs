import test from 'node:test';
import assert from 'node:assert/strict';
import {candidateCorrelation,downsideValueShare,replayStoredKonex} from '../worker/korea-rev7-konex-replay.mjs';
test('KONEX correlation excludes missing pairs and handles tied ranks',()=>{
 const r=candidateCorrelation([[1,3],[1,3],[2,2],[3,1],[null,4]]);
 assert.equal(r.n,4);assert.ok(Math.abs(r.spearman+1)<1e-12);assert.ok(Math.abs(r.pearson+1)<1e-12);
 assert.equal(candidateCorrelation([[1,1],[1,2],[1,3]]).pearson,null);
 assert.equal(candidateCorrelation([[1,2],[2,3]]).spearman,null);
});
test('KONEX downside candidate rejects missing trade values and zero directional turnover',()=>{
 assert.equal(downsideValueShare([{tradeValue:30,changeAmount:-1},{tradeValue:70,changeAmount:1}]),0.3);
 assert.equal(downsideValueShare([{tradeValue:0,changeAmount:0}]),null);
 assert.equal(downsideValueShare([{changeAmount:1}]),null);
});
test('KONEX stored replay reports missing dates and fields and preserves prefixes',async()=>{
 const data=new Map();
 for(let i=0;i<260;i++){
  const date=new Date(Date.UTC(2024,0,1+i)).toISOString().slice(0,10).replaceAll('-','');
  const rows=i===259?[]:[{date,securityId:'A',close:100+i,high:101+i,low:99+i,changeAmount:1,shareVolume:10,tradeValue:1000,marketCap:10000+i,listedShares:100}];
  if(i===258)delete rows[0].tradeValue;
  data.set(date,{status:'SUCCESS',series:{date,ktbTotalReturn:100+i/10},marketInputs:{KONEX:{rows}}});
 }
 const r=await replayStoredKonex({dates:async()=>[...data.keys()].reverse(),getDate:async d=>data.get(d),getKofiaDate:async()=>null});
 assert.equal(r.tradingDates,260);assert.equal(r.missingDates,1);assert.equal(r.missingDateRate,1/260);assert.equal(r.uniqueSecurities,1);assert.equal(r.rows,259);assert.equal(r.missingFieldRates.tradeValue,1/259);assert.equal(r.prefixChecks,2);assert.equal(r.prefixPass,true);assert.equal(r.productionEligible,false);assert.equal(r.pointInTimeVerified,false);assert.equal(r.status,'RESEARCH_INCOMPLETE');
});

test('index failure evidence identifies the first cause without returning security IDs',async()=>{
 const make=(date,close,volume)=>({status:'SUCCESS',series:{date},marketInputs:{KONEX:{rows:[{date,securityId:'PRIVATE-IDENTIFIER',close,high:close+1,low:close-1,changeAmount:1,shareVolume:volume,tradeValue:10,marketCap:1000,listedShares:10}]}}});
 const rows=new Map([['20260101',make('20260101',100,1)],['20260102',make('20260102',110,0)]]);
 const r=await replayStoredKonex({dates:async()=>[...rows.keys()],getDate:async d=>rows.get(d),getKofiaDate:async()=>null});
 assert.deepEqual(r.index.firstFailure,{date:'20260102',code:'KONEX_ZERO_VOLUME_PRICE_CHANGE'});
 assert.equal(r.index.validDates,1);assert.equal(r.acceptance.scope,'KONEX_PUBLICATION_ONLY');
 assert.ok(r.acceptance.reasons.includes('KONEX_PUT_CALL_INPUT_NOT_CONNECTED'));assert.equal(JSON.stringify(r).includes('PRIVATE-IDENTIFIER'),false);
});
