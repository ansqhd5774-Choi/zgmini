import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const panel=fs.readFileSync(new URL('../app/market-breadth-paid-r2-panel.tsx',import.meta.url),'utf8');
const chart=fs.readFileSync(new URL('../app/market-breadth-r2-history-chart.tsx',import.meta.url),'utf8');
const css=fs.readFileSync(new URL('../app/market-breadth-strip.module.css',import.meta.url),'utf8');
const cnn=fs.readFileSync(new URL('../app/fear-greed/usa/cnn-panel.tsx',import.meta.url),'utf8');

test('US uses paid full-market percent reader; legacy IEX/free source not used',()=>{
  assert.match(cnn,/PaidUsBreadthR2Panel period=\{selectedPeriod\}/);
  assert.doesNotMatch(panel,/\/api\/market-breadth\?market=usa&phase=confirmed-r2/);
  assert.match(panel,/\/api\/market-breadth-r2-history\?market=usa/);
  assert.doesNotMatch(panel,/MARKETPARQUET_PAID_SPLIT_ADJUSTED_DAILY|v\.source\s*===/);
  assert.doesNotMatch(panel,/\/api\/market-breadth\?market=usa&phase=provisional/);
  assert.doesNotMatch(panel,/MARKETPARQUET_FREE_SAMPLE/);
  assert.doesNotMatch(panel,/ALPACA_IEX/);
});
test('paid percent history reuses signed net bars and observed five-session SMA without fabricated counts',()=>{
  assert.match(panel,/MarketBreadthHistoryChart key=\{period\} history=\{history\} period=\{period\}/);
  assert.match(panel,/checkedHistory\(payload\)/);
  assert.doesNotMatch(panel,/pathFor\(|<svg\b/);
  assert.match(chart,/record\.risingPct - record\.fallingPct/);
  assert.match(chart,/historyNetPositiveBar/);
  assert.match(chart,/historyNetNegativeBar/);
  assert.match(chart,/historyMidline/);
  assert.match(chart,/trailingFiveSessionBreadthMean\(history\.points\.map/);
  assert.match(chart,/indexByDate\.get\(day\)/);
  assert.match(chart,/records\[0\]\.date/);
  assert.match(chart,/records\.at\(-1\)!\.date/);
  assert.doesNotMatch(panel+chart,/eligibleCount\s*[:=]|counts\s*[:=]|rawPrices\s*[:=]/);
  assert.doesNotMatch(chart,/fetch\(/);
});
test('summary colors cover symbols and percentages and redundant visible captions are removed',()=>{
  assert.match(panel,/className=\{[^}]*styles\.stat[^}]*\}[^}]*styles\[key\]/);
  assert.match(css,/\.up, \.rising \{ color: var\(--zg-positive\); \}/);
  assert.match(css,/\.flat, \.unchanged \{ color: var\(--zg-text-meta\); \}/);
  assert.match(css,/\.down, \.falling \{ color: var\(--zg-danger\); \}/);
  for(const label of ['미국 전체 시장 확정 등락 비율</strong>','기준일 {dateLabel','실관측 {points.length}','전일 종목 가격 결손은 승인된 보합 분류 정책 적용'])
    assert.equal(panel.includes(label),false,label);
  assert.match(chart,/5일 이동평균/);
  assert.match(panel,/확정 등락 이력을 제공할 수 없습니다/);
  assert.match(chart,/기간에 보관된 확정치 이력이 없습니다/);
});
test('unverified current score remains missing and history retains its real date',()=>{
  assert.match(panel,/setCurrent\(checkedCurrent\(payload\)\?payload:null\)/);
  assert.match(panel,/setHistory\(checkedHistory\(payload\)\?payload:null\)/);
  assert.match(panel,/available\?\.risingPct/);
  assert.match(panel,/h\.lastDate===h\.observationDate/);
  assert.match(panel,/h\.historyComplete===\(h\.points\.length===250\)/);
  assert.match(chart,/history\.lastDate/);
});

test('current and history consume the same snapshot; visible date identifies the confirmed value',()=>{
  assert.doesNotMatch(panel,/Promise\.all|연결 예정/);
  assert.match(panel,/currentLoading\?"조회 중":"미제공"/);
  assert.match(panel,/setCurrentLoading\(false\)/);
  assert.equal((panel.match(/void load\(/g)||[]).length,1);
  assert.match(panel,/load\("\/api\/market-breadth-r2-history\?market=usa"\)\.then\(payload=>/);
  assert.match(panel,/setCurrent\(checkedCurrent\(payload\)\?payload:null\)/);
  assert.match(panel,/setHistory\(checkedHistory\(payload\)\?payload:null\)/);
  assert.match(panel,/<time dateTime=\{available\.date\}/);
  assert.match(panel,/확정일 \$\{available\.date\}/);
});
