import test from 'node:test';
import assert from 'node:assert/strict';
import {serializeForm4V4,readForm4V4} from '../lib/company-analysis-v4/public-read.mjs';
const cik='0000000123',asOf='2026-12-27';
const row={cik,as_of_date:asOf,status:'READY',buy_count:1,sell_count:2,buy_shares:10,sell_shares:30,owners:['private'],xml:'private'};
test('allowlist only',()=>assert.deepEqual(serializeForm4V4(row,cik,asOf),{as_of_date:asOf,status:'READY',buy_count:1,sell_count:2,buy_shares:10,sell_shares:30,buy_pct:25}));
test('PIT and invalid values',()=>{for(const r of [{...row,as_of_date:'2026-12-28'},{...row,cik:'0000000124'},{...row,buy_count:1.5},{...row,sell_shares:-1}])assert.equal(serializeForm4V4(r,cik,asOf),null);});
test('missing and zero are distinct',()=>{assert.equal(serializeForm4V4({...row,status:'MISSING',buy_count:null,sell_count:null,buy_shares:null,sell_shares:null},cik,asOf).buy_count,null);assert.equal(serializeForm4V4({...row,buy_count:0,sell_count:0,buy_shares:0,sell_shares:0},cik,asOf).buy_pct,null);});
test('bound read and failure',async()=>{const db={prepare(sql){assert.match(sql,/company_form4_v4/);return {bind(...args){assert.deepEqual(args,[cik,asOf]);return {first:async()=>row};}};}};assert.equal((await readForm4V4(db,cik,asOf)).buy_pct,25);assert.equal(await readForm4V4(null,cik,asOf),null);});
