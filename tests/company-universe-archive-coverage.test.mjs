import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {crc32,deflateRawSync} from 'node:zlib';
import {runOffline} from '../scripts/research/company-universe-coverage.mjs';
import {withCompanyFactsArchive} from '../scripts/research/company-facts-archive-readonly.mjs';

function zipFile(file,docs){
 const local=[],central=[];let off=0;
 for(const {doc,corrupt=false} of docs){
  const name=Buffer.from('CIK'+String(doc.cik).padStart(10,'0')+'.json'),raw=Buffer.from(JSON.stringify(doc)),packed=deflateRawSync(raw),crc=corrupt?(crc32(raw)^1)>>>0:crc32(raw);
  const h=Buffer.alloc(30),c=Buffer.alloc(46);h.writeUInt32LE(0x04034b50);h.writeUInt16LE(20,4);h.writeUInt16LE(8,8);h.writeUInt32LE(crc,14);h.writeUInt32LE(packed.length,18);h.writeUInt32LE(raw.length,22);h.writeUInt16LE(name.length,26);
  c.writeUInt32LE(0x02014b50);c.writeUInt16LE(20,4);c.writeUInt16LE(20,6);c.writeUInt16LE(8,10);c.writeUInt32LE(crc,16);c.writeUInt32LE(packed.length,20);c.writeUInt32LE(raw.length,24);c.writeUInt16LE(name.length,28);c.writeUInt32LE(off,42);
  local.push(h,name,packed);central.push(c,name);off+=h.length+name.length+packed.length;
 }
 const cd=Buffer.concat(central),end=Buffer.alloc(22);end.writeUInt32LE(0x06054b50);end.writeUInt16LE(docs.length,8);end.writeUInt16LE(docs.length,10);end.writeUInt32LE(cd.length,12);end.writeUInt32LE(off,16);fs.writeFileSync(file,Buffer.concat([...local,cd,end]));
}
test('existing ZIP joins listed securities, distinguishes missing and corrupt CIKs, and counts recent valid facts',()=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'stock-archive-coverage-'));
 try{
  const put=(name,value)=>{const p=path.join(root,name);fs.writeFileSync(p,JSON.stringify(value));return p};
  const factsZip=path.join(root,'companyfacts.zip'),submissionsDir=path.join(root,'submissions');fs.mkdirSync(submissionsDir);
  const doc={cik:1,facts:{'us-gaap':{Assets:{units:{USD:[{val:0,end:'2026-09-30',filed:'2026-11-01'}]}},Revenues:{units:{USD:[{val:3,end:'2024-09-30',filed:'2024-11-01'},{val:5,end:'2026-09-30',filed:'2026-12-05'}]}},NetIncomeLoss:{units:{shares:[{val:4,end:'2026-09-30',filed:'2026-11-01'}]}}}}};
  zipFile(factsZip,[{doc},{doc:{cik:2,facts:{}},corrupt:true}]);
  const universeFile=put('universe.json',['AAA','AAB','BBB','CCC','DDD'].map(ticker=>({ticker,exchange:'NYSE'})));
  const secMappingFile=put('sec.json',{fields:['cik','ticker','exchange'],data:[[1,'AAA','NYSE'],[1,'AAB','NYSE'],[2,'BBB','NYSE'],[3,'CCC','NYSE']]});
  const stockFile=put('stock.json',{sha256:'a'.repeat(64),rows:[{symbol:'AAA',date:'2026-12-02',close:3,volume:0}]});
  const receiptFile=put('receipt.json',{schema:'ZGMINI_MP_PAID_FILE_V1',plan:'full',assetType:'stock_daily',sha256:'a'.repeat(64),projectionSha256:createHash('sha256').update(fs.readFileSync(stockFile)).digest('hex'),rows:1,date:'2026-12-02'});
  fs.writeFileSync(path.join(submissionsDir,'CIK0000000001.json'),JSON.stringify({cik:1,sic:'1234',filings:{}}));
  const input={universeFile,secMappingFile,stockFile,receiptFile,factsZip,submissionsDir,asOf:'2026-12-03'};
  const before=createHash('sha256').update(fs.readFileSync(factsZip)).digest('hex'),res=runOffline(input),t=res.total;
  assert.equal(res.factsSource,'CRC_CIK_VERIFIED_ARCHIVE');assert.equal(t.securities,5);assert.equal(res.uniqueMatchedIssuers,3);assert.equal(t.cikMatched,4);assert.equal(t.cikMissing,1);
  assert.equal(t.factsAvailable,2);assert.equal(t.factsInvalid,1);assert.equal(t.factsMissing,1);assert.equal(t.priceAvailable,1);
  assert.equal(t.fields.assets,2);assert.equal(t.recentFields.assets,2);assert.equal(t.fields.revenue,2);assert.equal(t.recentFields.revenue,0);assert.equal(t.fields.netIncome,0);assert.equal(res.bySic['1234'].securities,2);
  assert.equal(createHash('sha256').update(fs.readFileSync(factsZip)).digest('hex'),before);
  assert.throws(()=>runOffline({...input,factsDir:root}),/EXACTLY_ONE_FACTS_SOURCE_REQUIRED/);
  const dir=path.join(root,'facts');fs.mkdirSync(dir);fs.writeFileSync(path.join(dir,'CIK0000000001.json'),JSON.stringify(doc));
  const extracted=runOffline({...input,factsZip:undefined,factsDir:dir});assert.equal(extracted.factsSource,'EXTRACTED_DIRECTORY');assert.equal(extracted.total.fields.assets,2);
 }finally{fs.rmSync(root,{recursive:true,force:true})}
});
test('archive rejects duplicate CIK and invalid ZIP instead of treating them as missing facts',()=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'stock-archive-invalid-'));
 try{const file=path.join(root,'facts.zip'),doc={cik:1,facts:{}};zipFile(file,[{doc},{doc}]);assert.throws(()=>withCompanyFactsArchive(file,()=>null),/ZIP_DUPLICATE_CIK/);fs.writeFileSync(file,'invalid');assert.throws(()=>withCompanyFactsArchive(file,()=>null),/ARCHIVE_UNSAFE/)}finally{fs.rmSync(root,{recursive:true,force:true})}
});
