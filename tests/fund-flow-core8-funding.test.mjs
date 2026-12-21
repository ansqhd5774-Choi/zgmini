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
 assert.equal(buildFundingCore8({},components,{...options,weights:undefined}).score,null);
 assert.equal(buildFundingCore8({}, {...components,srf:[]},options).score,null);
});
