import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {validateKonexBackfill} from '../scripts/pc-writer/konex-backfill-input.mjs';

const date='20230126';
function fixture(t){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'konex-backfill-'));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const row={basDt:date,mrktCtg:'KONEX',isinCd:'TEST1',clpr:'100',hipr:'110',lopr:'90',vs:'-2',trqu:'10',trPrc:'1000',mrktTotAmt:'100000',lstgStCnt:'1000'};
 const payload={date,market:'KONEX',source:'FSC',publicationAllowed:false,collectedAt:'2026-12-26T00:00:00Z',rowCount:1,rows:[row]};
 const file=path.join(dir,date+'.json');
 const write=()=>fs.writeFileSync(file,JSON.stringify(payload));
 write();
 return {payload,row,file,write,read:(n=1)=>validateKonexBackfill(dir,[date],{expectedDates:1,expectedRows:n})};
}
test('KONEX backfill validates and maps all eight fields and hashes exact bytes',t=>{
 const f=fixture(t),r=f.read();
 assert.deepEqual(r.inputs.get(date).rows,[{date,securityId:'TEST1',close:100,high:110,low:90,changeAmount:-2,shareVolume:10,tradeValue:1000,marketCap:100000,listedShares:1000}]);
 assert.equal(r.manifest[0].sha256,createHash('sha256').update(fs.readFileSync(f.file)).digest('hex'));
 assert.equal(r.publicationAllowed,false);
 assert.equal(r.totalRows,1);
});
test('KONEX backfill rejects missing date file',t=>{const f=fixture(t);fs.unlinkSync(f.file);assert.throws(()=>f.read(),/KONEX_FILE_COVERAGE/);});
test('KONEX backfill rejects malformed mandatory field',t=>{const f=fixture(t);f.row.clpr='';f.write();assert.throws(()=>f.read(),/KONEX_FIELD/);});
test('KONEX backfill rejects duplicate security',t=>{const f=fixture(t);f.payload.rows.push({...f.row});f.payload.rowCount=2;f.write();assert.throws(()=>f.read(2),/KONEX_ROW_ID/);});
test('KONEX backfill byte changes alter manifest fingerprint',t=>{const f=fixture(t),a=f.read();f.row.clpr='101';f.write();const b=f.read();assert.notEqual(a.manifestSha256,b.manifestSha256);assert.notEqual(a.manifest[0].sha256,b.manifest[0].sha256);});
test('KONEX backfill rejects wrong total count',t=>{const f=fixture(t);assert.throws(()=>f.read(2),/KONEX_ROW_COUNT/);});
