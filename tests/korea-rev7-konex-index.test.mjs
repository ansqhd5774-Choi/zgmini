import test from 'node:test';
import assert from 'node:assert/strict';
import {buildKonexIndex} from '../worker/korea-rev7-konex-index.mjs';
const row=(securityId,close,marketCap,shareVolume=1)=>({securityId,close,marketCap,shareVolume});
const day=(date,rows)=>({series:{date},marketInputs:{KONEX:{rows}}});
test('prior capitalization weights and unchanged nontrading price',()=>{
 const x=buildKonexIndex([day('20260101',[row('A',100,300),row('B',100,100)]),day('20260102',[row('A',110,330),row('B',100,100,0)])]);
 assert.ok(Math.abs(x[1].close-1075)<1e-9);
});
test('entry and exit do not introduce artificial return',()=>{
 const x=buildKonexIndex([day('20260101',[row('A',100,300),row('B',100,100)]),day('20260102',[row('A',100,300),row('C',500,500)])]);
 assert.equal(x[1].close,1000);
});
test('missing and invalid observations fail closed',()=>{
 for(const rows of [[],[row('A',null,300)],[row('A',110,330,0)],[row('B',100,100)]]){
 const x=buildKonexIndex([day('20260101',[row('A',100,300)]),day('20260102',rows),day('20260103',[row('A',120,360)])]);
 assert.equal(x[1].close,null);assert.equal(x[2].close,null);
 }
});
test('duplicate date rejected',()=>{const d=day('20260101',[row('A',100,300)]);assert.throws(()=>buildKonexIndex([d,d]),/DUPLICATE/);});

test('share count changes block unadjusted corporate action returns',()=>{
 const a={...row('A',100,1000),listedShares:10};const b={...row('A',50,1000),listedShares:20};
 assert.equal(buildKonexIndex([day('20260101',[a]),day('20260102',[b])])[1].close,null);
});
test('full replay of corrected missing observation restores chain',()=>{
 const a=day('20260101',[row('A',100,1000)]),b=day('20260102',[]),c=day('20260103',[row('A',120,1200)]);
 assert.equal(buildKonexIndex([a,b,c])[2].close,null);
 const fixed=buildKonexIndex([a,day('20260102',[row('A',110,1100)]),c]);assert.ok(Math.abs(fixed[2].close-1200)<1e-9);
});
