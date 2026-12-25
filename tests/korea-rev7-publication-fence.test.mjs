import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
for(const file of ['run.mjs','run-local.mjs'])test(file+' preserves previous Korea projection pending FSC approval',async()=>{
 const source=await readFile(new URL('../scripts/pc-writer/'+file,import.meta.url),'utf8');
 if(file==='run.mjs')assert.match(source,/if\(id==='koreaFearGreed'\)\{report\.projections\.push\(\{id,status:'PREVIOUS_RELEASE_PRESERVED'\}\);continue;\}/);
 if(file==='run-local.mjs'){
  const lane=source.slice(source.indexOf("if(id==='koreaFearGreed'){"),source.indexOf("const r10InputInstalled"));
  assert.match(lane,/if\(payload\?\.methodologyVersion!=='kr-fg-kofia-r7-1.0.0'\|\|payload\?\.productionEligible!==true\|\|payload\?\.researchOnly!==false\|\|payload\?\.composite\?\.status!=='READY'\)/);
  assert.match(lane,/PREVIOUS_RELEASE_PRESERVED'\}\);return;/);
  assert.ok(lane.indexOf("PREVIOUS_RELEASE_PRESERVED")<lane.indexOf("projectionWriter(core).write"));
 }
 assert.doesNotMatch(source,/await calculateKorea\(/);
 assert.match(source,/FSC_PRIVATE_HISTORY_PUBLICATION_PENDING/);
});

test('Native Core Korean collection is isolated and legacy lane retired',async()=>{
 const source=await readFile(new URL('../scripts/pc-writer/collect-local.mjs',import.meta.url),'utf8');
 assert.match(source,/if\(lane==='korea'\)result=\{status:'RETIRED_LEGACY_KOREA_LANE'\}/);
 assert.match(source,/if\(lane==='core'&&!job\)\{\s*try\{const k=await collectKorea\(\)/);
 assert.match(source,/catch\{koreaRev7=\{status:'FAILED_PRESERVE_EXISTING'\}/);
 for(const key of ['core8Fred','core8Tic','core8Funding','core8SecUsd','companySubmissions','koreaRev7'])assert.ok(source.includes('report.'+key+'='));
 const publish=await readFile(new URL('../scripts/pc-writer/run-local.mjs',import.meta.url),'utf8');
 assert.match(publish,/onCore8Evidence:e=>\{report.fundFlowCore8=e;\}/);
 assert.match(publish,/projectMarketRegime\(storedHistory,body,now\)/);
});
