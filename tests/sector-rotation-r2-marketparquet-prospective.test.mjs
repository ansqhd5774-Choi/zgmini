import test from 'node:test';
import assert from 'node:assert/strict';
import {inspectR2MarketParquetProspective} from '../scripts/pc-writer/sector-rotation-r2-marketparquet-prospective-readonly.mjs';

test('MarketParquet prospective validator is import-safe and accepts a single data-root argument',()=>{
 assert.equal(typeof inspectR2MarketParquetProspective,'function');
 assert.equal(inspectR2MarketParquetProspective.length,1);
});
