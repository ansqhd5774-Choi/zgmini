import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {readStoredSubmissionIndex} from '../lib/company-stored-filing-source.mjs';
const opts={observedDate:'2026-12-09',asOf:'2026-12-09'};
function fixture(t){
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'zgmini-submission-'));
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 const base=path.join(root,'base'),extra=path.join(root,'extra');fs.mkdirSync(base);fs.mkdirSync(extra);
 function put(dir,cik,ticker,fiscalYearEnd='1231',exchange='NYSE'){
  const f=path.join(dir,'CIK'+String(cik).padStart(10,'0')+'.json');
  fs.writeFileSync(f,JSON.stringify({cik,tickers:[ticker],exchanges:[exchange],fiscalYearEnd,filings:{recent:{}}}));
  fs.utimesSync(f,new Date('2026-12-08T00:00:00Z'),new Date('2026-12-08T00:00:00Z'));return f;
 }
 return {base,extra,put};
}
const lookup=ticker=>({ticker,exchange:'NYSE'});
test('supplemental source adds issuer while preserving baseline',t=>{
 const {base,extra,put}=fixture(t);put(base,1,'AAA');const file=put(extra,2,'BBB');
 const idx=readStoredSubmissionIndex(base,{...opts,supplementalFiles:[file,file]});
 assert.equal(idx.counts.files,2);assert.equal(idx.counts.valid,2);
 assert.equal(idx.resolve(lookup('AAA')).identity.cik,'0000000001');
 assert.equal(idx.resolve(lookup('BBB')).identity.cik,'0000000002');
});
test('same security with different CIKs remains ambiguous',t=>{
 const {base,extra,put}=fixture(t);put(base,1,'AAA');const file=put(extra,2,'AAA');
 const idx=readStoredSubmissionIndex(base,{...opts,supplementalFiles:[file]});
 assert.equal(idx.resolve(lookup('AAA')).identity.status,'AMBIGUOUS');
});
test('same issuer conflicting fiscal metadata does not silently overwrite',t=>{
 const {base,extra,put}=fixture(t);put(base,1,'AAA');const file=put(extra,1,'AAA','0630');
 const x=readStoredSubmissionIndex(base,{...opts,supplementalFiles:[file]}).resolve(lookup('AAA'));
 assert.equal(x.identity.status,'RESOLVED');assert.equal(x.calendar.status,'CONFLICTING_FISCAL_METADATA');
});
test('same issuer identical metadata resolves without duplication',t=>{
 const {base,extra,put}=fixture(t);put(base,1,'AAA');const file=put(extra,1,'AAA');
 const idx=readStoredSubmissionIndex(base,{...opts,supplementalFiles:[file]});
 assert.equal(idx.keys.length,1);assert.equal(idx.resolve(lookup('AAA')).calendar.fiscalYearEnd,'1231');
});
test('missing supplemental file does not block unrelated issuer',t=>{
 const {base,extra,put}=fixture(t);put(base,1,'AAA');
 const idx=readStoredSubmissionIndex(base,{...opts,supplementalFiles:[path.join(extra,'CIK0000000002.json')]});
 assert.equal(idx.counts.invalid,1);assert.equal(idx.resolve(lookup('AAA')).identity.status,'RESOLVED');
});
