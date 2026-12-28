import test from 'node:test';
import assert from 'node:assert/strict';
import {matchInventory} from '../scripts/research/2784-corpus-inventory.mjs';
test('prior stored accession survives missing latest and future exclusion',()=>{const rows=matchInventory([{accession:'0000000001-25-000003',acceptedAt:'2025-03-01T00:00:00Z'},{accession:'0000000001-25-000002',acceptedAt:'2025-02-01T00:00:00Z'},{accession:'0000000001-25-000001',acceptedAt:'2025-01-01T00:00:00Z'}],new Set(['000000000125000001']),'2025-02-15T00:00:00Z');assert.deepEqual(rows.map(x=>x.stored),[false,true]);});
test('invalid cutoff fails closed',()=>assert.throws(()=>matchInventory([],new Set(),'invalid'),/INVALID_CUTOFF/));
