import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
for(const file of ['run.mjs','run-local.mjs'])test(file+' preserves previous Korea projection pending FSC approval',async()=>{
 const source=await readFile(new URL('../scripts/pc-writer/'+file,import.meta.url),'utf8');
 assert.match(source,/if\(id==='koreaFearGreed'\)\{report\.projections\.push\(\{id,status:'PREVIOUS_RELEASE_PRESERVED'\}\);continue;\}/);
 assert.doesNotMatch(source,/await calculateKorea\(/);
 assert.match(source,/FSC_PRIVATE_HISTORY_PUBLICATION_PENDING/);
});
