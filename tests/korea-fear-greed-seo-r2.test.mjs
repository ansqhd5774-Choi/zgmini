import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read=path=>readFileSync(path,'utf8');

test('Korea fear-greed page targets the Korean market search intent',()=>{
  const page=read('app/fear-greed/korea/page.tsx');
  const engine=read('worker/korea-rev7-engine.mjs');
  assert.match(engine,/REV7_SCORE_WINDOW = 504/);
  assert.match(engine,/REV7_FACTORS = Object\.freeze\(\[\s*'momentum','strength','breadth','putCall','volatility','safeHaven','junkBond'/);
  assert.match(page,/한국 공포탐욕지수·공탐 지수 \| 코스피·국내 주식 투자심리 - ZGmini/);
  assert.match(page,/최근 점수·관측일·1년 차트와 코스피·코스닥·코넥스 구성시장 점수/);
  assert.match(page,/전일 상장시가총액 비중/);
  assert.match(page,/alt:"ZGmini 한국 공포탐욕지수 · 코스피 투자심리"/);
  assert.match(page,/aria-label="한국 공포탐욕지수 소개"/);
  assert.match(page,/DATA-DRIVEN KOREA MARKET SENTIMENT/);
  assert.match(page,/세 시장의 투자심리를 0~100으로 읽는 한국 종합 지표/);
  assert.match(page,/코스피 등 국내 주식시장의 위험 선호와 위험 회피 흐름을 0~100 점수로 보여주는 ZGmini 자체 지표/);
  assert.match(page,/개별 시장의 7팩터 계산은 그대로 유지/);
  assert.match(page,/3<\/strong><small[^>]*>MARKETS/);
  assert.match(page,/전일<\/strong><small[^>]*>CAP WEIGHT/);
  assert.match(page,/0–100<\/strong><small[^>]*>INDEX/);
  assert.match(page,/KR<\/strong><small[^>]*>MARKET/);
  assert.match(page,/CNN 미국 지수와 산출 방식이 다릅니다/);
  assert.match(page,/금융위원회 공공데이터와 금융투자협회 통계/);
});

test('Korea fear-greed content update has a truthful sitemap lastmod',()=>{
  const sitemap=read('public/sitemap.xml');
  assert.match(sitemap,/https:\/\/zgmini\.kr\/fear-greed\/korea\/<\/loc><lastmod>2026-12-28<\/lastmod>/);
  assert.match(sitemap,/https:\/\/zgmini\.kr\/fear-greed\/usa\/<\/loc><lastmod>2026-10-25<\/lastmod>/);
});
