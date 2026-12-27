import test from 'node:test';import assert from 'node:assert/strict';
import {calculateKonexResearch,konexResearchReturns} from '../worker/korea-rev7-konex-research.mjs';
import {inspectKonexIndex,buildKonexIndex} from '../worker/korea-rev7-konex-index.mjs';
const row=(id,close,cap=100,volume=1,shares=10)=>({securityId:id,close,high:close+1,low:close-1,marketCap:cap,shareVolume:volume,listedShares:shares,changeAmount:1,tradeValue:10});
const day=(date,rows)=>({status:'SUCCESS',series:{date,ktbTotalReturn:100},marketInputs:{KONEX:{rows:rows.map(r=>({...r,date}))}}});
test('research excludes unexplained zero-volume price moves without inventing returns',()=>{
 const data=[day('20260101',[row('A',100,99),row('B',100,1)]),day('20260102',[row('A',110,99),row('B',200,1,0)])];
 const r=konexResearchReturns(data);assert.equal(r[0].return,null);assert.ok(Math.abs(r[1].return-0.1)<1e-12);assert.equal(r[1].weightCoverage,.99);assert.equal(r[1].excludedPairs,1);
 assert.equal(konexResearchReturns(data,{minimumWeightCoverage:1})[1].return,null);
 assert.equal(inspectKonexIndex(data).firstFailure.code,'KONEX_ZERO_VOLUME_PRICE_CHANGE');assert.deepEqual(inspectKonexIndex(data).history,buildKonexIndex(data));
});
test('an unverified date is local and cannot poison every subsequent return',()=>{
 const data=[day('20260101',[row('A',100)]),day('20260102',[row('A',200,100,0)]),day('20260103',[row('A',210)])];
 const r=konexResearchReturns(data);assert.equal(r[1].return,null);assert.ok(Math.abs(r[2].return-.05)<1e-12);
});
test('research rejects unsupported policies and duplicate securities',()=>{
 assert.throws(()=>konexResearchReturns([],{minimumWeightCoverage:2}),/POLICY/);assert.throws(()=>calculateKonexResearch([],{liquidityVariant:'PCR_PROXY'}),/VARIANT/);
 assert.throws(()=>konexResearchReturns([day('20260101',[row('A',1),row('A',2)])]),/DUPLICATE_SECURITY/);
});
test('seven distinct research factors retain equal weights and no publication authority',()=>{
 const data=Array.from({length:780},(_,i)=>day(new Date(Date.UTC(2023,0,1+i)).toISOString().slice(0,10).replaceAll('-',''),[row('A',100+i/10+Math.sin(i/8),1000+i,i%11?10:0)]));
 const before=JSON.stringify(data),r=calculateKonexResearch(data),p=calculateKonexResearch(data.slice(0,760));
 assert.deepEqual(p.history,r.history.slice(0,760));assert.equal(JSON.stringify(data),before);
 assert.equal(Object.keys(r.weights).length,7);assert.ok(Object.values(r.weights).every(v=>v===1/7));
 assert.equal(r.productionEligible,false);assert.equal(r.publicationAllowed,false);
 assert.equal(r.history[0].score,null);assert.ok(r.history.every(p=>p.score===null||p.score>=0&&p.score<=100));
 assert.equal('putCall' in r.history[0].factors,false);assert.equal('junkBond' in r.history[0].factors,false);
});
import {evaluateKonexStress} from '../worker/korea-rev7-konex-research.mjs';
test('stress threshold is fixed by earlier calibration, not future outcomes',()=>{
 const model={returns:Array.from({length:40},(_,i)=>({return:i===0?null:(i<30?.001:-.02)})),history:Array.from({length:40},(_,i)=>({score:i<30?70:20}))};
 const a=evaluateKonexStress(model,{calibrationSize:30});model.returns[39].return=-.9;const b=evaluateKonexStress(model,{calibrationSize:30});assert.equal(a.threshold20d,b.threshold20d);assert.equal(a.groups.stress.observations,10);assert.equal(a.groups.stress.meanScore,20);assert.equal(a.interpretation,'CONCURRENT_SANITY_CHECK_NOT_PREDICTIVE_ACCURACY');
});
