import test from 'node:test';
import assert from 'node:assert/strict';
import {buildMarketDisplayProjection} from '../worker/korea-rev7-public-projection.mjs';
import {REV7_VERSION} from '../worker/korea-rev7-engine.mjs';
test('market display projection bounds history and rejects stale or missing scores',()=>{
 const history=Array.from({length:300},(_,i)=>({date:new Date(Date.UTC(2025,0,1+i)).toISOString().slice(0,10).replaceAll('-',''),status:'READY',composite:55,privateRaw:123}));
 const date=history.at(-1).date;
 const result=buildMarketDisplayProjection({methodologyVersion:REV7_VERSION,observationDate:date,markets:{KOSPI:{status:'READY',score:55,history:[...history,{date:'20990101',status:'READY',composite:99}]},KOSDAQ:{status:'WARMUP',score:55,history:[...history.slice(0,-1),{date,status:'WARMUP',composite:null}]}}});
 assert.equal(result.KOSPI.score,55);assert.equal(result.KOSPI.history.length,270);
 assert.equal(result.KOSPI.history.at(-1).date,date);
 assert.equal(result.KOSDAQ.score,null);assert.equal(result.KOSDAQ.history.at(-1).score,null);
 for(const m of Object.values(result)){assert.equal(m.productionEligible,false);assert.equal(m.researchOnly,true);assert.equal('privateRaw' in m.history[0],false);}
});
test('market projection rejects wrong methodology and invalid latest score',()=>{
 assert.throws(()=>buildMarketDisplayProjection({methodologyVersion:'other'}),/REV7_VERSION_MISMATCH/);
 const result=buildMarketDisplayProjection({methodologyVersion:REV7_VERSION,observationDate:'20260915',markets:{KOSPI:{status:'READY',score:101,history:[{date:'20260915',status:'READY',composite:101}]}}});
 assert.equal(result.KOSPI.score,null);assert.equal(result.KOSDAQ.score,null);
});
