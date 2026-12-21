import test from 'node:test';
import assert from 'node:assert/strict';
import {buildFundingCore8} from '../lib/market-score/fund-flow-core8-funding.mjs';
const ids=['sofrSpread','sofrVolatility','srf','ofrLe30','ofrG30'];
const rows=Array.from({length:250},(_,i)=>({observationDate:new Date(Date.UTC(2026,0,1+i)).toISOString().slice(0,10),value:i}));
const components=Object.fromEntries(ids.map(id=>[id,rows]));
const options={asOf:rows.at(-1).observationDate+'T12:00:00Z',mode:'phase1',weights:Object.fromEntries(ids.map(id=>[id,.2]))};
test('high pressure reduces C8 without double reversal',()=>{
 const r=buildFundingCore8({},components,options);
 assert.ok(Math.abs(r.score-.2)<1e-10);
});
test('missing component or weights does not fabricate a score',()=>{
 assert.equal(buildFundingCore8({},components,{...options,weights:null}).score,null);
 assert.equal(buildFundingCore8({}, {...components,srf:[]},options).score,null);
});

import {deriveSofrPressure,FUNDING_WEIGHTS} from '../lib/market-score/fund-flow-core8-funding.mjs';
test('default C8 blend matches explicit approved weights',()=>{
 assert.ok(Math.abs(Object.values(FUNDING_WEIGHTS).reduce((a,b)=>a+b,0)-1)<1e-12);
 assert.deepEqual(buildFundingCore8({},components,{...options,weights:undefined}),buildFundingCore8({},components,{...options,weights:FUNDING_WEIGHTS}));
});
test('SOFR spread uses same-day IORB and trailing sample deviation',()=>{
 const sofr=rows.slice(0,21).map((r,i)=>({...r,value:4+i/100}));
 const iorb=sofr.map(r=>({...r,value:4}));
 const p=deriveSofrPressure(sofr,iorb,{asOf:sofr[19].observationDate});
 assert.equal(p.sofrSpread.length,20);
 assert.ok(Math.abs(p.sofrSpread.at(-1).value-19)<1e-9);
 assert.equal(p.sofrVolatility.length,1);
 assert.ok(Math.abs(p.sofrVolatility[0].value-Math.sqrt(35))<1e-9);
});
