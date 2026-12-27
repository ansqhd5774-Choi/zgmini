import test from 'node:test';
import assert from 'node:assert/strict';
import {DOMAIN_WEIGHTS,buildCompositeMarketScore} from '../lib/market-score/composite-model-r1.mjs';
import {buildCompositeMarketScoreV2} from '../lib/market-score/composite-model-v2.mjs';
const leadIds=new Set(['rates','credit','liquidity','fundFlows','breadth','dollarFx']);
const updatedAt='2026-12-25';
const options={updatedAt};
const fixture=()=>DOMAIN_WEIGHTS.map(d=>({id:d.id,status:'READY',score:leadIds.has(d.id)?80:20,freshness:'STORED_ONLY',trend:[{label:'2026-12-23',value:40},{label:'2026-12-24',value:60},{label:'2026-12-26',value:99}]}));
test('canonical weights and READY parity',()=>{
  assert.equal(DOMAIN_WEIGHTS.filter(d=>leadIds.has(d.id)).reduce((s,d)=>s+d.weight,0),51);
  assert.equal(DOMAIN_WEIGHTS.filter(d=>!leadIds.has(d.id)).reduce((s,d)=>s+d.weight,0),49);
  const rows=fixture(), v2=buildCompositeMarketScoreV2(rows,options);
  assert.equal(v2.lead.score,80);assert.equal(v2.lag.score,20);
  assert.ok(Math.abs(v2.overall.score-buildCompositeMarketScore(rows,options).overall.score)<1e-12);
  assert.equal(v2.dataQuality.reweighted,false);
});
test('missing domain normalizes available weights',()=>{
  const v2=buildCompositeMarketScoreV2(fixture().filter(d=>d.id!=='rates'),options);
  assert.equal(v2.lead.score,80);assert.equal(v2.lag.score,20);assert.ok(Math.abs(v2.overall.score-50.6)<1e-12);assert.equal(v2.dataQuality.coverage.weight,90);
  assert.ok(v2.dataQuality.missingDomains.includes('rates'));
});
test('explicit stale carries prior valid score and preserves freshness',()=>{
  const rows=fixture().map(d=>d.id==='rates'?{...d,status:'STALE'}:d);
  const v2=buildCompositeMarketScoreV2(rows,options);
  assert.ok(Number.isFinite(v2.overall.score));assert.ok(v2.dataQuality.staleDomains.includes('rates'));assert.ok(v2.dataQuality.carriedDomains.includes('rates'));
  assert.equal(v2.domains.find(d=>d.id==='rates').freshness,'STORED_ONLY');
});
test('invalid READY score uses prior valid value',()=>{
  const v2=buildCompositeMarketScoreV2(fixture().map(d=>d.id==='rates'?{...d,score:101}:d),options);
  assert.ok(Number.isFinite(v2.overall.score));assert.ok(v2.dataQuality.carriedDomains.includes('rates'));assert.equal(v2.domains.find(d=>d.id==='rates').status,'PARTIAL');
});
test('common anchors exclude future and preserve historical parity',()=>{
  const rows=fixture(), v2=buildCompositeMarketScoreV2(rows,options);
  const labels=['2026-12-23','2026-12-24','2026-12-25'];
  for(const axis of [v2.lead,v2.lag,v2.overall])assert.deepEqual(axis.trend.map(p=>p.label),labels);
  const baseline=buildCompositeMarketScore(rows,options);
  for(let i=0;i<labels.length;i++)assert.ok(Math.abs(v2.overall.trend[i].value-baseline.overall.trend[i].value)<1e-12);
});
test('historical explicit stale preserves earlier valid score',()=>{
  const rows=fixture().map(d=>d.id==='rates'?{...d,trend:[{label:'2026-12-23',value:40},{label:'2026-12-24',value:60,status:'STALE'}]}:d);
  const v2=buildCompositeMarketScoreV2(rows,options);
  assert.ok(Math.abs(v2.trend.find(p=>p.label==='2026-12-24').score-58)<1e-12);
});

test('empty axis preserves other axis and all missing returns null',()=>{
 const v=buildCompositeMarketScoreV2(fixture().filter(d=>leadIds.has(d.id)),options);
 assert.equal(v.lead.score,80);assert.equal(v.lag.score,null);assert.equal(v.overall.score,80);
 assert.equal(buildCompositeMarketScoreV2([],options).overall.score,null);
});
test('future trend cannot fill missing current domain',()=>{
 const rows=fixture().map(d=>d.id==='rates'?{...d,status:'UNAVAILABLE',score:null,trend:[{label:'2026-12-26',value:99}]}:d);
 const v=buildCompositeMarketScoreV2(rows,options);
 assert.ok(v.dataQuality.unresolvedDomains.includes('rates'));assert.equal(v.lead.score,80);
});
