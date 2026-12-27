import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { aggregateSectors } from '../lib/market-score/commodities-v11-engine.mjs';
import { isEconomicRateComparisonUsable } from '../lib/economic-rate-stored-display-r4.mjs';

test('commodities aggregateSectors normalizes valid sectors when >= 50% weight is present', () => {
  // Missing precious metals (10% weight): remaining 4 sectors = 90% weight
  const r = aggregateSectors({
    SEC_E: 50,
    SEC_I: 50,
    SEC_P: null,
    SEC_F: 50,
    SEC_R: 50,
  });
  assert.equal(r.overheat, 50);
  assert.equal(r.marketFavorable, 50);

  // Exact weighted normalization check (SEC_E=0.25, SEC_I=0.25, SEC_F=0.30, SEC_R=0.10 => 0.90)
  const w = aggregateSectors({ SEC_E: 60, SEC_I: 40, SEC_P: null, SEC_F: 80, SEC_R: 50 });
  const expected = Math.round((((0.25 * 60 + 0.25 * 40 + 0.30 * 80 + 0.10 * 50) / 0.90) + Number.EPSILON) * 100) / 100;
  assert.equal(w.overheat, expected);
  assert.equal(w.marketFavorable, Math.round(((100 - expected) + Number.EPSILON) * 100) / 100);

  // Less than 50% weight returns null
  assert.deepEqual(aggregateSectors({ SEC_E: 50, SEC_P: 50, SEC_R: 50 }), { overheat: null, marketFavorable: null });
  assert.deepEqual(aggregateSectors({}), { overheat: null, marketFavorable: null });
});

test('rates comparison usability allows holiday lag up to 7d and 0.05 rounding diff', () => {
  assert.equal(
    isEconomicRateComparisonUsable([{ date: '2026-12-22', score: 13.036809 }], '2026-12-26', 13.037798),
    true,
  );
  // Reject > 7 days lag
  assert.equal(
    isEconomicRateComparisonUsable([{ date: '2026-12-18', score: 13.037 }], '2026-12-26', 13.037),
    false,
  );
  // Reject > 0.05 score diff
  assert.equal(
    isEconomicRateComparisonUsable([{ date: '2026-12-22', score: 13.2 }], '2026-12-26', 13.037),
    false,
  );
  // Reject future point
  assert.equal(
    isEconomicRateComparisonUsable([{ date: '2026-12-27', score: 13.037 }], '2026-12-26', 13.037),
    false,
  );
});

test('economic-detail-panel wires employment calendar window, rate comparison guard, and collision-free ticks', () => {
  const panel = fs.readFileSync(new URL('../app/economic-indicators/economic-detail-panel.tsx', import.meta.url), 'utf8');
  assert.match(panel, /employmentCalendarWindow=useMemo\(/);
  assert.match(panel, /rateComparisonUsable=useMemo\(/);
  assert.match(panel, /chartSpanDays<=45\?`\$\{p\.date\.slice\(5,7\)\}\.\$\{p\.date\.slice\(8,10\)\}`:p\.date\.slice\(5,7\)/);
  assert.match(panel, /if\(idx\.length>1&&\(n-1\)-idx\.at\(-1\)!<minEndGap\)idx\.pop\(\)/);
  assert.match(panel, /const periodSourceMismatch=id==="rates"\?Boolean\(score!==null&&lastSavedHistory&&Math\.abs\(lastSavedHistory\.value-score\)>0\.05\):Boolean\(score!==null&&lastSavedHistory&&Math\.abs\(lastSavedHistory\.value-score\)>1e-6\)/);
});
