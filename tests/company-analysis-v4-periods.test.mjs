import test from 'node:test';
import assert from 'node:assert/strict';
import {serializeFinancialPeriodV4,readFinancialPeriodsV4,readPeerAxesV4} from '../lib/company-analysis-v4/public-read.mjs';
const cik='0001824920',asOf='2026-12-27';
const row={cik,period_kind:'Q',period_start:'2026-07-01',period_end:'2026-09-30',filed_date:'2026-11-01',accession:'0001824920-26-000001',sec_public_facts_json:JSON.stringify({revenue:100,stock_based_compensation:20,market_cap:999,price:999})};
test('SEC allowlist and fiscal duration',()=>{assert.deepEqual(serializeFinancialPeriodV4(row,cik,asOf,'Q').facts,{revenue:100,stock_based_compensation:20});assert.equal(serializeFinancialPeriodV4(row,cik,asOf,'Y'),null);});
test('future and wrong issuer rejected',()=>{assert.equal(serializeFinancialPeriodV4({...row,filed_date:'2026-12-28'},cik,asOf,'Q'),null);assert.equal(serializeFinancialPeriodV4({...row,cik:'0000000001'},cik,asOf,'Q'),null);});
test('latest available amendment and bound query',async()=>{const latest={...row,filed_date:'2026-11-02',sec_public_facts_json:'{"revenue":110}'};const db={prepare(sql){assert.match(sql,/filed_date<=\?/);return {bind(...args){assert.deepEqual(args,[cik,'Q',asOf]);return {all:async()=>({results:[latest,row]})};}};}};assert.equal((await readFinancialPeriodsV4(db,cik,asOf,'Q'))[0].facts.revenue,110);});
test('peer axes exact date and range',async()=>{const db={prepare(){return {bind(){return {first:async()=>({cik,as_of_date:asOf,engine_version:'v4.0.0',axis_g:70,axis_p:101,weight:999})};}};}};const p=await readPeerAxesV4(db,cik,asOf);assert.equal(p.axis_g,70);assert.equal(p.axis_p,null);assert.equal(Object.hasOwn(p,'weight'),false);assert.equal(await readPeerAxesV4(db,cik,'2026-12-26'),null);});
