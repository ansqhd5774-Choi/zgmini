import test from 'node:test';
import assert from 'node:assert/strict';
import {parseCore8Ofr,parseCore8Sofr,secCore8Components} from '../lib/market-score/fund-flow-core8-parsers.mjs';
const asOf='2026-12-21';
test('OFR candidate tuple contract sorts and retains unknown release date',()=>{
 assert.deepEqual(parseCore8Ofr([['2026-12-18',2],['2026-12-17',1]],asOf),[
 {observationDate:'2026-12-17',value:1,releaseDate:null},{observationDate:'2026-12-18',value:2,releaseDate:null}]);
 assert.throws(()=>parseCore8Ofr({data:[]},asOf),/SCHEMA/);
 assert.throws(()=>parseCore8Ofr([['2026-12-22',1]],asOf),/INVALID_POINT/);
 assert.throws(()=>parseCore8Ofr([['2026-12-18',1],['2026-12-18',2]],asOf),/CONFLICTING/);
});
test('SOFR candidate contract rejects unknown shape and invalid rates',()=>{
 assert.deepEqual(parseCore8Sofr({refRates:[{effectiveDate:'2026-12-18',percentRate:3.5}]},asOf),[{observationDate:'2026-12-18',value:3.5,releaseDate:null}]);
 assert.throws(()=>parseCore8Sofr({rates:[]},asOf),/SCHEMA/);
 assert.throws(()=>parseCore8Sofr({refRates:[{effectiveDate:'2026-12-18',percentRate:'bad'}]},asOf),/INVALID_POINT/);
});
test('SEC components retain ratios and do not bridge missing months',()=>{
 const row=(observationDate,allNetRatio)=>({observationDate,allNetRatio,indexNetRatio:2,nonIndexNetRatio:-1,allOutflowRatio:4});
 const rows=secCore8Components([row('2026-08-01',1),row('2026-09-01',3),row('2026-11-01',5)],asOf);
 assert.deepEqual(rows.map(r=>r.allNetMoM),[null,2,null]);
 assert.equal(rows[1].indexNonIndexNet,1);
 assert.equal(rows[1].allOutflow,4);
 assert.equal(rows[1].unit,'PERCENT_OF_LAGGED_NET_ASSETS');
});

import {parseSecCore8Usd} from '../lib/market-score/fund-flow-core8-parsers.mjs';
test('SEC Table 3.1 USD parser converts signed dollars and rejects duplicate months',()=>{
 const points=[{name:'2026-10',x:Date.UTC(2026,9,1),y:-2000000000},{name:'2026-11',x:Date.UTC(2026,10,1),y:3500000000}];
 const payload={'Section.3_Flows_Table.3.1':{metadata:{title:'Aggregate Inflows, Outflows, and Net Flows of Index and Non-Index Funds (USD)'},data:{'all-data':[{name:'All - Net',data:points}]}}};
 assert.deepEqual(parseSecCore8Usd(payload,'2026-11-30'),[{observationDate:'2026-10-01',value:-2},{observationDate:'2026-11-01',value:3.5}]);
 points.push(points[0]);
 assert.throws(()=>parseSecCore8Usd(payload,'2026-11-30'),/CORE8_SEC_USD_POINT/);
});
