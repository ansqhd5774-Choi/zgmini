import test from 'node:test';import assert from 'node:assert/strict';
import fs from 'node:fs';import {createHash} from 'node:crypto';
import {parseOfrFsi,parseEbp,parseTreasuryCmt,parseCreditMacroFred} from '../lib/credit-macro-parsers.mjs';
import {creditMacroDate,creditMacroNumber} from '../lib/credit-macro-registry.mjs';
import {parseCreditMacroHqm} from '../scripts/pc-writer/credit-macro-hqm.mjs';
import {ofrFixture,ebpFixture,cmtFixture,hqmFixture,AS_OF} from './credit-macro-fixtures.mjs';
test('official fixed CSV schemas preserve 0, negative values, monthly dates and missing values',()=>{
 const ofr=parseOfrFsi(ofrFixture,AS_OF);assert.equal(ofr.length,9);assert.equal(ofr.find(r=>r.seriesId==='OFR_FSI').value,0);assert.equal(ofr.find(r=>r.seriesId==='OFR_CREDIT').value,-.1);
 const ebp=parseEbp(ebpFixture,AS_OF);assert.equal(ebp.length,3);assert.equal(ebp.find(r=>r.seriesId==='EBP_RECESSION_PROB').value,.2);
 assert.equal(parseOfrFsi(ofrFixture.replace(',0,-0.1',',.,-0.1'),AS_OF).find(r=>r.seriesId==='OFR_FSI').value,null);
});
test('unapproved headers, invented dates, conflicting duplicates, booleans and probabilities reject',()=>{
 for(const input of[ofrFixture.replace('OFR FSI','rawToken'),ofrFixture.replace('2026-12-17','2026-02-30'),ofrFixture.replace(',0,-0.1',',false,-0.1'),ofrFixture+ofrFixture.split('\n')[1].replace(',0,-0.1',',1,-0.1')])assert.throws(()=>parseOfrFsi(input,AS_OF));
 assert.throws(()=>parseEbp(ebpFixture.replace(',0.2',',1.2'),AS_OF));assert.throws(()=>parseEbp(ebpFixture.replace('2026-11-01','2026-11-02'),AS_OF));
 for(const x of[false,[],{},'','Infinity','0x10'])assert.equal(creditMacroNumber(x),null);assert.equal(creditMacroNumber('0'),0);assert.equal(creditMacroDate('2026-02-30'),false);
});
test('Treasury XML selects explicit maturities, rejects entities and preserves missing 30Y',()=>{
 const rows=parseTreasuryCmt(cmtFixture(),AS_OF);assert.equal(rows.length,5);assert.equal(rows.find(r=>r.seriesId==='CMT_3M').value,4);assert.equal(rows.find(r=>r.seriesId==='CMT_10Y').value,4.3);
 const text=cmtFixture().replace(/<d:BC_30YEAR.*?<\/d:BC_30YEAR>/,'<d:BC_30YEAR m:null="true" />');assert.equal(parseTreasuryCmt(text,AS_OF).find(r=>r.seriesId==='CMT_30Y').value,null);
 assert.throws(()=>parseTreasuryCmt('<!DOCTYPE feed>'+text,AS_OF));assert.throws(()=>parseTreasuryCmt(text.replace('2026-12-18','2026-02-31'),AS_OF));
});
test('FRED raw fixed series refuse transformed/malformed data and keep explicit missing',()=>{
 const p={units:'lin',observations:[{date:AS_OF,value:'0'},{date:'2026-12-18',value:'.'}]};assert.deepEqual(parseCreditMacroFred(p,'IORB',AS_OF).map(r=>r.value),[null,0]);
 assert.throws(()=>parseCreditMacroFred({...p,units:'pc1'},'IORB',AS_OF));assert.throws(()=>parseCreditMacroFred(p,'PRIVATE',AS_OF));
});
for(const kind of['AVG','EOM','SPOT'])test('HQM '+kind+' parses actual BIFF layout and period semantics',()=>{
 const rows=parseCreditMacroHqm(hqmFixture(kind),kind,AS_OF);assert.equal(rows.length,4);assert.ok(rows.every(r=>r.observationDate==='2026-11-30'));assert.ok(rows.some(r=>r.seriesId==='HQM_'+kind+'_30Y'));
});
test('HQM workbook drift and non-XLS payloads fail closed',()=>{
 assert.throws(()=>parseCreditMacroHqm(hqmFixture('AVG',true),'AVG',AS_OF));assert.throws(()=>parseCreditMacroHqm(hqmFixture('EOM'),'AVG',AS_OF));assert.throws(()=>parseCreditMacroHqm(Buffer.from('not xls'),'AVG',AS_OF));
});
test('the vendored XLS reader matches the reviewed official version bytes',()=>{
 assert.equal(createHash('sha256').update(fs.readFileSync(new URL('../scripts/pc-writer/vendor/sheetjs-0.20.3.mjs',import.meta.url))).digest('hex'),'1a0fb062ee9781b13f6687371b202aaefc53b6ce55b530c027e01f9c087b77db');
});
