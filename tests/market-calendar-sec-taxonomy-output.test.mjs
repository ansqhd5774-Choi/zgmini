import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {refreshSavedSecCalendarTaxonomy} from '../scripts/pc-writer/market-calendar-sec-taxonomy-output.mjs';
import {SEC_CALENDAR_TAXONOMY_KEY} from '../lib/market-calendar-sec-taxonomy.mjs';
test('saved-only SEC output preserves previous snapshot on incomplete read and never calls a provider',async()=>{
 const home=fs.mkdtempSync(path.join(os.tmpdir(),'sec-taxonomy-'));
 const root=path.join(home,'manual-input','e1-r5','incoming','submissions');
 let saved=null,writes=0;
 const store={async readOutput(key){assert.equal(key,SEC_CALENDAR_TAXONOMY_KEY);return saved;},async writeOutput(key,body,storedAt){assert.equal(key,SEC_CALENDAR_TAXONOMY_KEY);writes++;saved={body,storedAt};}};
 const run=now=>refreshSavedSecCalendarTaxonomy({store,pcHome:home,now});
 try{
  assert.equal((await run(1)).status,'SOURCE_MISSING');
  fs.mkdirSync(root,{recursive:true});
  const put=(cik,ticker)=>fs.writeFileSync(path.join(root,'CIK'+cik+'.json'),JSON.stringify({cik:Number(cik),tickers:[ticker],exchanges:['NYSE'],sic:'5331',sicDescription:'Retail-Variety Stores'}));
  put('0000000001','AAA');put('0000000002','BBB');
  const first=await run(2);assert.equal(first.status,'READY_OUTPUT');assert.equal(first.classifiedCount,2);assert.equal(first.providerCalls,0);
  assert.equal((await run(3)).status,'UNCHANGED');
  fs.writeFileSync(path.join(root,'CIK0000000002.json'),'{invalid');
  assert.equal((await run(4)).status,'PREVIOUS_PRESERVED');assert.equal(writes,1);
  assert.equal(saved.body.classifiedCount,2);
 }finally{fs.rmSync(home,{recursive:true,force:true});}
});
