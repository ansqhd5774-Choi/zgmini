import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
for(const file of ['run.mjs','run-local.mjs'])test(file+' preserves previous Korea projection pending FSC approval',async()=>{
 const source=await readFile(new URL('../scripts/pc-writer/'+file,import.meta.url),'utf8');
 if(file==='run.mjs')assert.match(source,/if\(id==='koreaFearGreed'\)\{report\.projections\.push\(\{id,status:'PREVIOUS_RELEASE_PRESERVED'\}\);continue;\}/);
 if(file==='run-local.mjs'){
  const lane=source.slice(source.indexOf("if(id==='koreaFearGreed'){"),source.indexOf("const r10InputInstalled"));
  assert.match(lane,/if\(payload\?\.productionEligible!==true\|\|payload\?\.researchOnly!==false\|\|payload\?\.composite\?\.status!=='READY'\)/);
  assert.match(lane,/PREVIOUS_RELEASE_PRESERVED'\}\);return;/);
  assert.ok(lane.indexOf("PREVIOUS_RELEASE_PRESERVED")<lane.indexOf("projectionWriter(core).write"));
 }
 assert.doesNotMatch(source,/await calculateKorea\(/);
 assert.match(source,/FSC_PRIVATE_HISTORY_PUBLICATION_PENDING/);
});
