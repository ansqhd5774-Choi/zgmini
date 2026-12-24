import test from 'node:test';
import assert from 'node:assert/strict';
import {spliceOfrTenors,restoreSecRatioMetadata} from '../scripts/pc-writer/fund-flow-core8-funding-storage.mjs';
import {assertCore8Url} from '../scripts/pc-writer/fund-flow-core8-provider.mjs';
test('OFR splice retains old dates and joins only matching replacement observations',()=>{
 const row=(observationDate,value)=>({observationDate,value});
 assert.deepEqual(spliceOfrTenors([row('2025-08-13',10)],[row('2025-08-15',4),row('2025-08-18',7)],[row('2025-08-15',6)]),[row('2025-08-13',10),row('2025-08-15',10)]);
 assert.throws(()=>spliceOfrTenors([], [row('2025-08-15',4)],[]),/CORE8_OFR_SPLIT_MISSING/);
 for(const id of ['REPO-DVP_OV_B27-P','REPO-DVP_OV_B830-P'])assert.doesNotThrow(()=>assertCore8Url('https://data.financialresearch.gov/v1/series/timeseries?mnemonic='+id));
});
test('SEC restore is scoped to verified workbook and complete rows',()=>{
 const summary={status:'READY_CURRENT_VINTAGE_RAW',sourceUrl:'https://www.sec.gov/files/im-investment-registered-fund-statistics-xlsx-202606.xlsx',unit:null,sourceReleaseDate:null};
 const rows=Array.from({length:87},(_,i)=>({observationDate:new Date(Date.UTC(2019,3+i,1)).toISOString().slice(0,10),allNetRatio:1,indexNetRatio:2,nonIndexNetRatio:-1,allOutflowRatio:-3,value:1}));
 assert.equal(restoreSecRatioMetadata(summary,rows).unit,'PERCENT_OF_LAGGED_NET_ASSETS');
 assert.equal(restoreSecRatioMetadata(summary,rows).sourceReleaseDate,null);
 assert.equal(summary.unit,null);
 assert.equal(restoreSecRatioMetadata(summary,rows.slice(1)).unit,null);
 assert.equal(restoreSecRatioMetadata({...summary,sourceUrl:'https://example.com/'},rows).unit,null);
 assert.equal(restoreSecRatioMetadata(summary,[...rows.slice(1),rows[1]]).unit,null);
});
