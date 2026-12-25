import test from 'node:test';
import assert from 'node:assert/strict';
import {DOMAIN_WEIGHTS} from '../lib/market-score/composite-model-r1.mjs';
import {buildCompositeMarketScoreV2} from '../lib/market-score/composite-model-v2.mjs';
import {assertCompleteMarket} from '../scripts/pc-writer/market-publication-safety.mjs';
import {projectMarketRegime} from '../lib/market-score/market-regime-2525.mjs';
const date='2026-12-25',updatedAt=date+'T12:00:00Z';
function fixture(){
 const domains=DOMAIN_WEIGHTS.map(d=>({...d,status:d.id==='rates'?'PARTIAL':'READY',score:d.id==='rates'?null:50,trend:[{label:'2026-12-23',value:50},{label:'2026-12-24',value:50}]}));
 return {status:'SUCCESS',asOfDate:date,...buildCompositeMarketScoreV2(domains,{updatedAt})};
}
test('partial composite survives publication and retains three aligned trends',()=>{
 const body=fixture();
 assert.equal(body.overall.score,50);
 assert.ok(body.dataQuality.carriedDomains.includes('rates'));
 assert.doesNotThrow(()=>assertCompleteMarket(body));
 for(const axis of [body.lead,body.lag])assert.deepEqual(axis.trend.map(p=>p.label),body.overall.trend.map(p=>p.label));
 const regime=projectMarketRegime([],body,Date.parse(updatedAt));
 assert.ok(regime.points.some(p=>p.date===date&&p.leading===50&&p.lagging===50));
});
test('tampered composite cannot pass publication',()=>{
 const body=fixture();body.overall.score=99;
 assert.throws(()=>assertCompleteMarket(body));
});
