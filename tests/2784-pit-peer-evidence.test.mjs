import test from 'node:test';
import assert from 'node:assert/strict';
import {eligiblePeerEvidence,evaluateHistoricalQuarter} from '../scripts/research/2784-pit-peer-evidence.mjs';
import {calculateFcfRunwayMonths,calculateTargetPriceV4} from '../lib/company-analysis-v4/target-price.mjs';
import {evaluateUniverse} from '../lib/company-analysis-v4/engine.mjs';
const cutoff='2026-05-07T20:00:00Z';
const evidence=i=>({cik:String(i+1).padStart(10,'0'),profile:'GENERAL',sector:'technology',exchange:'NYSE',observedAt:'2025-01-01T00:00:00Z',validFrom:'2024-01-01T00:00:00Z',sourceSha256:'a'.repeat(64)});
const facts={cik:'0001824920',profile:'GENERAL',sector:'technology',revenue:100,prior_revenue:80,total_assets:500,cash:200,ocf:-20,capex:10,shares_diluted:10,operating_income:-20};
const market={ev:1000};
const peers=Array.from({length:30},(_,i)=>({evidence:evidence(i),facts:{...facts,cik:evidence(i).cik},market,asOf:cutoff}));
test('future observations, expired listing and duplicate CIK excluded',()=>{
 assert.equal(eligiblePeerEvidence([{...evidence(0),observedAt:'2027-01-01T00:00:00Z'},{...evidence(1),validUntil:cutoff},evidence(2),evidence(2),evidence(3)],cutoff).length,1);
});
test('29 peers block score and target; runway matches existing engine',()=>{
 const r=evaluateHistoricalQuarter({facts,market,peers:peers.slice(0,29),cutoff});
 assert.equal(r.score,null);assert.equal(r.target,null);assert.equal(r.fcfRunway,calculateFcfRunwayMonths(facts));assert.equal(r.replayEligible,false);
});
test('30 peer research result matches existing engines without replay approval',()=>{
 const r=evaluateHistoricalQuarter({facts,market,peers,cutoff});
 const evaluation=evaluateUniverse([{facts,market},...peers.map(p=>({facts:p.facts,market:p.market}))])[0];
 assert.equal(r.peerCount,30);assert.equal(r.score,evaluation.finalScore);
 assert.equal(r.target,calculateTargetPriceV4({facts,evaluation,peerMultiples:{evToSalesMedian:10,evToEbitdaMedian:null},asOf:cutoff.slice(0,10)}).target_price);
 assert.equal(r.fcfRunway,calculateFcfRunwayMonths(facts));assert.equal(r.replayEligible,false);
});
