import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {readOfficialIdentityReceipts,selectDirectoryCandidates} from '../scripts/research/company-official-identity-coverage.mjs';
test('receipt binding, snapshot date and candidate denominators are explicit',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'identity-receipt-'));
 try{
  const put=(key,name,text)=>{const bytes=Buffer.from(text);fs.writeFileSync(path.join(dir,name),bytes);fs.writeFileSync(path.join(dir,name+'.receipt.json'),JSON.stringify({source:key,sha256:createHash('sha256').update(bytes).digest('hex'),bytes:bytes.length,transportCalls:1,observedAt:'2026-12-04T00:00:00Z'}))};
  put('nasdaq','nasdaqlisted.txt','Symbol|Security Name|Test Issue|ETF\nAAA|Alpha|N|N\nA.B|Alpha class|N|N\nETF|Fund|N|Y\nFile Creation Time: 1203202612:11|||');
  const other='ACT Symbol|Security Name|Exchange|Test Issue|ETF\nA-B|Beta|N|N|N\nBBB|Beta|N|N|N\nCCC|Gamma|A|N|N\nDDD|Delta|P|N|N\nTEST|Test|N|Y|N\nFile Creation Time: 1203202614:01||||';
  put('other','otherlisted.txt',other);
  put('sec','company_tickers_exchange.json',JSON.stringify({fields:['cik','name','ticker','exchange'],data:[[1,'Alpha','AAA','Nasdaq']]}));
  const x=readOfficialIdentityReceipts(dir),p=selectDirectoryCandidates(x.directory);
  assert.equal(x.directory.date,'2026-12-03');assert.equal(x.directory.counts.raw,8);assert.equal(p.candidateRows,5);assert.equal(p.unresolvedIdentityRows,2);assert.equal(p.analyzableRows,3);assert.equal(p.byExchange.NYSE.unresolvedIdentity,1);assert.deepEqual(p.universe.map(x=>x.ticker),['AAA','BBB','CCC']);
  fs.appendFileSync(path.join(dir,'nasdaqlisted.txt'),'X');assert.throws(()=>readOfficialIdentityReceipts(dir),/IDENTITY_RECEIPT_MISMATCH/);
  put('nasdaq','nasdaqlisted.txt','Symbol|Security Name|Test Issue|ETF\nAAA|Alpha|N|N\nFile Creation Time: 1204202612:11|||');assert.throws(()=>readOfficialIdentityReceipts(dir),/DIRECTORY_SNAPSHOT_DATE_MISMATCH/);
 }finally{fs.rmSync(dir,{recursive:true,force:true})}
});
