import test from 'node:test';
import assert from 'node:assert/strict';
import {parseSeriesCsv,extractAum,downloadNport} from '../scripts/pc-writer/theme-expansion-sec-aum-batch.mjs';
test('CSV BOM, quoted commas and escaped quotes',()=>{
 const rows=parseSeriesCsv('\uFEFFClass Ticker,Series ID,Name\r\nABC,S000000001,"Fund, ""A"""\r\n');
 assert.deepEqual(rows,[{'Class Ticker':'ABC','Series ID':'S000000001',Name:'Fund, "A"'}]);
});
test('CSV rejects invalid headers, width and quotes',()=>{
 for(const input of ['Ticker,ID\nABC,S1','Class Ticker,Series ID\nABC','Class Ticker,Series ID\n"ABC,S1','Class Ticker,Series ID\n"ABC"x,S1'])assert.throws(()=>parseSeriesCsv(input));
});
test('ambiguous series fails closed',()=>{
 const mapping=parseSeriesCsv('Class Ticker,Series ID\nABC,S000000001\nABC,S000000002');
 assert.deepEqual(extractAum(['ABC'],mapping,[],[]).missing,[{ticker:'ABC',reason:'AMBIGUOUS_SERIES'}]);
});
test('select latest report and preserve amount',()=>{
 const mapping=parseSeriesCsv('Class Ticker,Series ID\nABC,S000000001');
 const ids=['0000000001-26-000001','0000000001-26-000002'];
 const funds=ids.map((id,i)=>({ACCESSION_NUMBER:id,SERIES_ID:'S000000001',SERIES_NAME:'Fund',NET_ASSETS:String(100+i),REGISTRANT_CIK:'1'}));
 const subs=ids.map((id,i)=>({ACCESSION_NUMBER:id,SUB_TYPE:'NPORT-P',REPORT_DATE:i?'2026-06-30':'2026-03-31',FILING_DATE:i?'2026-08-01':'2026-05-01'}));
 const result=extractAum(['ABC'],mapping,funds,subs);
 assert.equal(result.matched[0].aumUsd,101);assert.equal(result.matched[0].aumAsOf,'2026-06-30');
});
test('invalid quarter rejected before network',async()=>{await assert.rejects(downloadNport({quarter:'invalid'}),/INVALID_QUARTER/);});
