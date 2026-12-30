import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('collect-local guards collectKorea with !explicitJob so priority jobs cannot starve koreaRev7', () => {
  const src = fs.readFileSync(path.join(ROOT, 'scripts', 'pc-writer', 'collect-local.mjs'), 'utf8');

  assert.match(src, /const explicitJob=job!==null;/);
  assert.match(src, /job\?\?=await overdueRateJob\(core,now\);/);
  assert.match(src, /job\?\?=dueCollectionRecovery\(base,now\);/);
  assert.match(src, /if\(lane==='core'&&!explicitJob\)\{\s*try\{const k=await collectKorea\(\);/);
  assert.doesNotMatch(src, /if\(lane==='core'&&!job\)\{\s*try\{const k=await collectKorea\(\);/);
});
