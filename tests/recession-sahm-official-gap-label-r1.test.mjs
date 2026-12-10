import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const source=readFileSync(new URL('../app/recession/recession-panel.tsx',import.meta.url),'utf8');
const expression=source.match(/const officialSahmGap=([^;]+);/)?.[1];
assert.ok(expression);
const classify=(indicatorId,date,asOf)=>vm.runInNewContext(expression,{indicatorId,date,asOf});
test('documented gap period only',()=>{
 for(let i=0;i<14;i++){
  const asOf=new Date(Date.UTC(2025,9+i,1)).toISOString().slice(0,10);
  assert.equal(classify('sahmGap','2025-09-01',asOf),true);
 }
 for(const asOf of ['2025-09-01','2026-12-01',undefined,'2026-13-01','2026-11-15'])
  assert.equal(classify('sahmGap','2025-09-01',asOf),false);
});
test('unrelated indicators and changed observation dates remain unaffected',()=>{
 assert.equal(classify('nfp','2025-09-01','2026-11-01'),false);
 assert.equal(classify('sahmGap','2026-01-01','2026-11-01'),false);
});
test('desktop and mobile retain original observation date and generic delay fallback',()=>{
 assert.equal((source.match(/<ObservationDate date=\{row\?\.observationDate\} asOf=\{payload\?\.asOfDate\} indicatorId=\{id\}\/>/g)||[]).length,2);
 assert.match(source,/공식 결측 영향/);
 assert.match(source,/lag>240/);
 assert.match(source,/관측 지연/);
 assert.match(source,/dateLabel\(date\)/);
 assert.match(source,/www\.bls\.gov\/cps\/methods\/2025-federal-government-shutdown-impact-cps\.htm/);
});
