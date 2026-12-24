import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../scripts/pc-writer/collect-local.mjs',import.meta.url),'utf8');
test('KOFIA historical coverage is checked before bounded backfill and Core8 lanes remain wired',()=>{assert.match(source,/if\(checked===955\)break/);assert.match(source,/if\(missing\)\{/);assert.match(source,/await backfillRev7Kofia\(store,/);for(const id of ['collectCore8Fred','collectCore8Tic','collectCore8Funding','fundFlowCore8SecUsd'])assert.ok(source.includes(id));assert.match(source,/never retry SEC HTTP/);});
