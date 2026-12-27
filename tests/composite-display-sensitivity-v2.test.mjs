import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  COMPOSITE_DISPLAY_TANH_K_V2,
  scaleCompositeDisplayScoreV2,
  scaleCompositeDisplayTrendV2,
} from '../lib/market-score/composite-display-sensitivity-r1.mjs';

test('tanh V2 display scaling fixes neutral at 50 and matches ZGMINI reference points', () => {
  assert.equal(COMPOSITE_DISPLAY_TANH_K_V2, 14.5);
  assert.equal(scaleCompositeDisplayScoreV2(50), 50);
  assert.ok(Math.abs(scaleCompositeDisplayScoreV2(57.07) - 72.6) < 0.2);
  assert.ok(Math.abs(scaleCompositeDisplayScoreV2(44.90) - 33.1) < 0.2);
  assert.ok(Math.abs(scaleCompositeDisplayScoreV2(51.82) - 56.2) < 0.2);
});

test('tanh V2 display scaling preserves tails without hard clipping and stays strictly monotonic', () => {
  const s25 = scaleCompositeDisplayScoreV2(25);
  const s35 = scaleCompositeDisplayScoreV2(35);
  const s50 = scaleCompositeDisplayScoreV2(50);
  const s65 = scaleCompositeDisplayScoreV2(65);
  const s80 = scaleCompositeDisplayScoreV2(80);
  assert.ok(s25 > 0 && s25 < s35 && s35 < s50 && s50 < s65 && s65 < s80 && s80 < 100);
});

test('tanh V2 display scaling rejects invalid inputs and filters trend arrays', () => {
  for (const bad of [null, undefined, NaN, -1, 101]) {
    assert.equal(scaleCompositeDisplayScoreV2(bad), null);
  }
  const scaled = scaleCompositeDisplayTrendV2([
    { label: '2026-01-01', value: 50 },
    { label: '2026-01-02', value: null },
    { label: '2026-01-03', value: 57.07 },
  ]);
  assert.equal(scaled.length, 2);
  assert.equal(scaled[0].value, 50);
  assert.ok(Math.abs(scaled[1].value - 72.6) < 0.2);
});

test('dashboard-ui and market-regime-2525 wire tanh V2 scaling for CM-V2 without removing R1 paths', () => {
  const ui = fs.readFileSync(new URL('../app/dashboard-ui.tsx', import.meta.url), 'utf8');
  assert.match(ui, /cmV2\?scaleCompositeDisplayScoreV2\(overallRawScore\):overallRawScore===null\?null:amplifyCompositeDisplayScore\(overallRawScore\)/);
  assert.match(ui, /cmV2\?marketTrendWindowR1\(scaleCompositeDisplayTrendV2\(cmV2CleanOverallHistory\)/);
  assert.match(ui, /0\.51\*p\.value\+0\.49\*c/);
  assert.match(ui, /const leading=scaleCompositeDisplayScoreV2\(p\.value\),lagging=scaleCompositeDisplayScoreV2\(c\)/);
  assert.match(ui, /const clippedBand=state\?\.q1===0&&state\?\.q3===100/);

  const regime = fs.readFileSync(new URL('../lib/market-score/market-regime-2525.mjs', import.meta.url), 'utf8');
  assert.match(regime, /leading:body\.modelVersion==='CM-V2'\?scaleCompositeDisplayScoreV2\(l\):regimeDisplayScore\(l\)/);
  assert.match(regime, /lagging:body\.modelVersion==='CM-V2'\?scaleCompositeDisplayScoreV2\(c\):regimeDisplayScore\(c\)/);
  assert.match(regime, /q1:body\.modelVersion==='CM-V2'\?scaleCompositeDisplayScoreV2\(q1\):regimeDisplayScore\(q1\)/);
  assert.match(regime, /q3:body\.modelVersion==='CM-V2'\?scaleCompositeDisplayScoreV2\(q3\):regimeDisplayScore\(q3\)/);
});

test('legacy CM-R1 reconstruction and snapshot merges are skipped for CM-V2', () => {
  const store = fs.readFileSync(new URL('../worker/market-operational-store.mjs', import.meta.url), 'utf8');
  assert.match(store, /publicBody\.modelVersion!=='CM-V2'&&Array\.isArray\(publicBody\.overall\?\.trend\)&&store\.readReconstruction/);
  const writer = fs.readFileSync(new URL('../scripts/pc-writer/run-local.mjs', import.meta.url), 'utf8');
  assert.match(writer, /body\?\.overall\?\.status==='READY'&&body\?\.modelVersion!=='CM-V2'/);
  const refresh = fs.readFileSync(new URL('../worker/market-operational-refresh.mjs', import.meta.url), 'utf8');
  assert.match(refresh, /body\?\.overall\?\.status==='READY'&&body\?\.modelVersion!=='CM-V2'&&typeof store\.readScoreHistory==='function'/);
});
