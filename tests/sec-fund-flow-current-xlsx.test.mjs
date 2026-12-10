import test from "node:test";
import assert from "node:assert/strict";
import {parseSecFundFlowCurrentMatrix} from "../lib/market-score/sec-fund-flow-xlsx-r1.mjs";
const serial=(y,m)=>(Date.UTC(y,m-1,1)-Date.UTC(1899,11,30))/86400000;
const fixture=()=>[
 ["Fund Type","Flow Type",...Array.from({length:87},(_,i)=>serial(2019,4+i))],
 ["All","Net",...Array(86).fill(0),.0027],
 ["All","Outflow",...Array(86).fill(-.03),-.0369],
 ["Index","Net",...Array(86).fill(.005),.006],
 ["Non-Index","Net",...Array(86).fill(0),-.0012]
];
test("full history, explicit dates, fraction to percent, zero and sign",()=>{
 const rows=parseSecFundFlowCurrentMatrix(fixture(),{periodEnd:"2026-06-30"});
 assert.equal(rows.length,87);
 assert.equal(rows[0].observationDate,"2019-04-01");
 assert.equal(rows[0].value,0);
 const last=rows.at(-1);
 assert.equal(last.observationDate,"2026-06-01");
 for(const [k,v] of Object.entries({value:.27,allNetRatio:.27,indexNetRatio:.60,nonIndexNetRatio:-.12,allOutflowRatio:-3.69}))assert.ok(Math.abs(last[k]-v)<1e-12);
});
test("reject missing month, missing value, duplicate series, period mismatch",()=>{
 const a=fixture();a[0][3]=a[0][2];
 assert.throws(()=>parseSecFundFlowCurrentMatrix(a,{periodEnd:"2026-06-30"}));
 const b=fixture();b[1][3]=null;
 assert.throws(()=>parseSecFundFlowCurrentMatrix(b,{periodEnd:"2026-06-30"}));
 const c=fixture();c.push(c[1]);
 assert.throws(()=>parseSecFundFlowCurrentMatrix(c,{periodEnd:"2026-06-30"}));
 assert.throws(()=>parseSecFundFlowCurrentMatrix(fixture(),{periodEnd:"2026-03-31"}));
});

test("sparse spreadsheet slots fail closed",()=>{
 const a=fixture();delete a[0][4];
 assert.throws(()=>parseSecFundFlowCurrentMatrix(a,{periodEnd:"2026-06-30"}));
 const b=fixture();delete b[1][4];
 assert.throws(()=>parseSecFundFlowCurrentMatrix(b,{periodEnd:"2026-06-30"}));
});
