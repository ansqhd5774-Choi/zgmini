import test from 'node:test';
import assert from 'node:assert/strict';
import {inspectR2MarketParquetFullHistory} from '../scripts/pc-writer/sector-rotation-r2-marketparquet-full-history-readonly.mjs';

test('full MarketParquet ETF history validator is import-safe and accepts one data-root argument',()=>{
 assert.equal(typeof inspectR2MarketParquetFullHistory,'function');
 assert.equal(inspectR2MarketParquetFullHistory.length,1);
});
