# #2028 전체 콘텐츠 날짜축·유지선 호환성 원장 — 2026-12-07

기준 저장소: ansqhd5774-Choi/zgmini
기준 브랜치: codex/controller-ops-chart-time-window-2028
기준 HEAD: 28d4405ba995189c4c4ac0d6eb855f194150c17c
기준 main: fd05de86d1dd86e5ab072e622702552dcc221028
범위: 30개 분석 계열의 실제 소비 화면 → 표시 어댑터 → API/저장 프로젝션 → producer → 기존 회귀검사 연결 추적.
이 문서는 route/source를 확인한 정도와 날짜축 동작이 실제로 검증된 정도를 분리한다. 코드 경로 발견만으로 PASS 처리하지 않는다.

## 1. 상태 정의

- VERIFIED: 현재 브랜치에서 해당 화면의 전용 adapter/계약과 관련 회귀검사가 확인됨. 이는 fixture/code 수준 결과이며 Production 완료를 뜻하지 않는다.
- PARTIAL: 일부 화면·기간·source 상태만 연결되었거나 검증됨. 나머지 범위는 미완료.
- PENDING: 현재 날짜 기준 공통 표시창 또는 source/availability 계약이 연결·입증되지 않음.
- EXEMPT: 실제 날짜형 점수 계열이 아닌 기간형 재무자료·예약 일정·명시적 demo 등으로, 적용 제외 근거를 기록함.

## 2. 공통 불변 계약

1. score observation date, publication/available date, evaluation asOfDate, UI displayDay는 서로 다른 값이다. 하나를 다른 값으로 덮어쓰지 않는다.
2. current displayDay는 사용자의 KST 달력일이다. 미국 거래소/시장 데이터의 거래일 또는 NY session day를 KST day로 치환하지 않는다.
3. 유지선은 실제 관측이 아니다. 별도 retention metadata로 표현하며 latestPoint, tooltip, extrema, period comparison, raw observation, 저장 원장에는 추가하지 않는다.
4. 실제 null/공식 결측/미발표/시장 휴장/수집 실패/상태 불명은 구분한다. 확인되지 않은 source state는 UNKNOWN으로 남기고 verified hold로 승격하지 않는다.
5. current-vintage 재계산, PIT 저장 점수, accepted prior score, provisional/latest candidate는 서로 다른 vintage다. 같은 series/methodology/vintage임을 입증하지 못하면 연결·비교하지 않는다.
6. 0점은 정상 숫자이며 null/missing과 다르다. 0 또는 null을 대체값으로 쓰지 않는다.
7. 선택 기간의 calendar/session boundary를 명시한다. 데이터 개수 N개로 기간을 근사하거나 마지막 관측일을 자동으로 기간 종료일로 삼지 않는다.
8. 기존 8-day freshness/rights 보호, formula/weights, producer schedule, API/DB schema, TTL, collection/publish 경로를 변경하지 않는다.

## 3. 30개 analytical group — active route / producer / test ledger

| # | 계열 | Active consumer 및 현재 표시 경로 | API / stored projection / producer | 관련 기존 테스트 | 상태 및 미완료 증거 |
|---:|---|---|---|---|---|
| 01 | 경제 물가 | app/economic-indicators/economic-detail-panel.tsx id=inflation; economic-inflation-stored-display-r4.mjs; economic-ready-calendar-display-r1.mjs | /api/market-score → market-operational-store → market_public_snapshots_v1; worker/market-score-r1.mjs; inflation30 stored-domain writer | r4-economic-inflation-stored-display-49; economic-score-trend-calendar-day-r62; inflation30-inputs-v2 | PARTIAL — READY calendar adapter 연결. current-vintage Backcast는 차트 전용이며 30-factor current score의 결측을 READY로 바꾸지 않는다. 실제 Production source readback/PC·모바일은 별도 |
| 02 | 경제 고용 | economic-detail-panel.tsx id=employment; economic-employment-stored-display-r4.mjs; readyEconomicCalendarDisplayWindow | /api/market-score → worker/market-score-r1.mjs; employment R54 stored candidate | r4-economic-employment-stored-display-50; economic-score-trend-calendar-day-r62 | PARTIAL — READY 경로 adapter/fixture 확인, source unavailable/expired와 UI 실제 readback는 미완료 |
| 03 | 경제 금리 | economic-detail-panel.tsx id=rates; economic-rate-stored-display-r4.mjs | /api/market-score → buildRateR3 → stored market snapshot | r4-economic-rate-stored-display-51; economic-score-trend-calendar-day-r62 | PARTIAL — READY adapter 연결, native rate input cadence/availability별 실경로 검증 미완료 |
| 04 | 경제 신용 | economic-detail-panel.tsx id=credit; economic-credit-stored-display-r4.mjs | /api/market-score → buildCreditR2 / stored market snapshot | r4-economic-credit-stored-display-52; economic-score-trend-calendar-day-r62 | PARTIAL — READY adapter 연결, source vintage/readback 및 expired/error matrix 미완료 |
| 05 | 경제 성장 | economic-detail-panel.tsx id=growth; economic-growth-stored-display-r4.mjs | /api/market-score → loadStoredGrowthR2PublicDomainR1 | r4-economic-growth-stored-display-53; economic-score-trend-calendar-day-r62 | PARTIAL — READY adapter 연결, growth observation/availability matrix 미완료 |
| 06 | 경제 소비 | economic-detail-panel.tsx id=consumption; economic-consumption-stored-display-r4.mjs; consumption-accepted-display-window.mjs | /api/market-score → loadStoredConsumptionR5; PC SQLite accepted + pending inputs → stored public projection | r4-economic-consumption-stored-display-54; economic-score-trend-calendar-day-r62; chart-calendar-consumption-browser-r1.mjs; w01-official-consumption-gap-publication | PARTIAL — separate accepted headline/current-vintage trend와 OFFICIAL_GAP retention adapter 연결. accepted 2026-09-01 점수와 current-vintage 2026-10 PARTIAL은 서로 다르다. 실제 PC/Production 최신 readback 미완료 |
| 07 | 경제 실적 | economic-detail-panel.tsx id=earnings; economic-earnings-stored-display-r4.mjs | /api/market-score → stored earnings evidence / worker/market-score-r1.mjs | r4-economic-earnings-stored-display-55; economic-score-trend-calendar-day-r62 | PARTIAL — READY adapter 연결. revised/current vintage와 actual release availability 대조 미완료 |
| 08 | 경제 유동성 | economic-detail-panel.tsx id=liquidity; economic-liquidity-stored-display-r4.mjs | /api/market-score → buildLiquidityActivePublicDomainR1 / selectLiquidityPublicDomainR1 | r4-economic-liquidity-stored-display-56; economic-score-trend-calendar-day-r62 | PARTIAL — READY adapter 연결. high-frequency vs monthly input/session/availability별 source coverage 미완료 |
| 09 | 경제 자금흐름 | economic-detail-panel.tsx id=fundFlows; economic-fund-flow-stored-display-r4.mjs | /api/market-score → buildFundFlowR54 | r4-economic-fund-flow-stored-display-57; economic-score-trend-calendar-day-r62 | PARTIAL — READY adapter 연결. 공급자별 비동기 관측 및 missing/outage matrix 미완료 |
| 10 | 경제 시장폭 | economic-detail-panel.tsx id=breadth; economic-breadth-stored-display-r4.mjs; economic-breadth-calendar-display-r1.mjs | /api/market-score → readBreadthB1R5StoredPublicDomainR1 | r4-economic-breadth-stored-display-58; economic-score-trend-calendar-day-r62 | PARTIAL — separate breadth calendar adapter 연결. NY session/market-close/holiday 실제 source boundary readback 미완료 |
| 11 | 경제 달러·환율 | economic-detail-panel.tsx id=dollarFx; economic-dollar-fx-stored-display-r4.mjs | /api/market-score → buildDollarFxR54 | r4-economic-dollar-fx-stored-display-59; economic-score-trend-calendar-day-r62 | PARTIAL — READY adapter 연결. FX trading-day/holiday/source state 검증 미완료 |
| 12 | 경제 원자재 | economic-detail-panel.tsx id=commodities; economic-commodity-stored-display-r4.mjs | /api/market-score → buildCommoditiesK1R2 | r4-economic-commodity-stored-display-60; economic-score-trend-calendar-day-r62 | PARTIAL — READY adapter 연결. 개별 원자재 시장의 비동기 거래세션/휴장 구분 미완료 |
| 13 | 시장 종합 점수 + toolbox | app/dashboard-ui.tsx; market-trend-window-r1.mjs; mini-trend-geometry.mjs; dashboard-summary-chart.tsx | /api/market-score/observations 및 /api/market-score → market-operational-store → market_public_snapshots_v1; composite-model-r1; stored observed archive | market-score-mini-chart-ui; dashboard-history-browser-r5; dashboard-continuous-sparklines-r1 | PENDING — 현재 marketTrendWindowR1(...includeBoundaryCarry:false)는 마지막 observation 기준. daily/archive/current point 전 기간 동일 source/methodology/vintage 입증 전 달력축·횡보 연결 금지 |
| 14 | CNN 공포·탐욕 | app/fear-greed/usa/cnn-panel.tsx; cnn-period-chart-r1.mjs; observed archive precedence | /api/fear-greed → public-feed-store; /api/fear-greed/observations → stored observed archive; public-feed-collectors / fear-greed collector | cnn-period-chart-r1; cnn-current-session-verified-checks-browser-r12; cnn-period-source-precedence-r4; cnn-observed-archive-r1 | PARTIAL — 1D 24-hour actual-session contract는 별도 보존. long-period archive, CNN+ETF mixed selection의 same-vintage/availability 연결 미완료 |
| 15 | NASDAQ fear/greed | cnn-panel.tsx EtfMarketView; etf-market-calendar-display-r1.mjs | /api/fear-greed/nasdaq; nasdaq-fg-public-r1 readPreferredEtfScore | etf-market-calendar-display-r1.test.mjs; dashboard-history-browser-r5.mjs | PARTIAL — branch candidate single-market calendar adapter 연결. approved revision/producer readback과 actual Production 390/1440 비교 미완료 |
| 16 | DOW fear/greed | cnn-panel.tsx EtfMarketView; etf-market-calendar-display-r1.mjs | /api/fear-greed/dow; exact active reader/producer handoff needs per-route confirmation | etf-market-calendar-display-r1.test.mjs; dashboard-history-browser-r5.mjs | PARTIAL — display adapter pilot 연결, Dow-specific stored source/version lineage 및 Production readback 미완료 |
| 17 | Russell fear/greed | cnn-panel.tsx EtfMarketView; etf-market-calendar-display-r1.mjs | /api/fear-greed/russell; exact active reader/producer handoff needs per-route confirmation | etf-market-calendar-display-r1.test.mjs; dashboard-history-browser-r5.mjs | PARTIAL — display adapter pilot 연결, Russell-specific stored source/version lineage 및 Production readback 미완료 |
| 18 | 한국 Rev7 composite | app/korea-composite-view.tsx; korea-rev7-display-day-r4.mjs; useChartCalendarDay | /api/indicators/korea-funds → korea-funds-store; koreaFearGreed projection; korea-rev7-public-projection / PC writer publication | korea-rev7-display-day-r4.test.mjs; korea-rev7-public-date-guard-r4-37; korea-rev7-public-status-r4-37 | PARTIAL — display-day adapter wiring/fixture 연결. historyMode=RECONSTRUCTED_CURRENT_VINTAGE, pointInTimeVerified=false를 실제 공개 상태와 대조하고 Production PC/mobile 확인 필요 |
| 19 | 섹터 fear/greed | app/sector-fear-greed/sector-detail-charts.tsx; components/sector-sentiment-chart.tsx | /api/sector-fear-greed → worker/sector-fear-greed-r3-public.mjs; PC sector R3 local cycle | sector-fear-greed-r3-operational-wiring; sector-fear-greed-r3-public; sector-fear-greed-r3-rolling; sector-mobile-screenshot-parity-r1 | PENDING — periodRows는 마지막 저장일 기준. series별 provisionalFrom/actual availability와 date-key inspection, common display-day adapter가 연결되지 않음 |
| 20 | 테마 fear/greed | app/theme-fear-greed/theme-detail-charts.tsx; latestVisibleThemeDay; validThemeChartDay | /api/theme-fear-greed → theme-paid-public / theme-etf-only-public; /api/theme-configured; D1 paid/ETF projections | theme-chart-day-r62; theme-visible-asof-r1; theme-visible-asof-browser-r1 | PARTIAL — latest-visible-day helper와 provisional boundaries는 존재. theme별 date coverage / source revision / no-release vs outage와 공통 period/retention geometry 연결 미완료 |
| 21 | 위험: 경기침체 | app/recession/recession-panel.tsx; recessionVerifiedDisplayTrend; recession-stored-display-r4.mjs | /api/recession-detail → publicProjectionStore detail:recession:v1; worker/projection-builders/recession.ts | r4-recession-stored-display-42; recession-stored-history-r3; recession-full-parity-ui-r2 | PENDING — 저장 trend는 최대 13개 관측/월별 points, calendar displayDay/retention adapter 미연결 |
| 22 | 위험: Inflation R2 | app/inflation/inflation-panel.tsx; inflationR2VisibleTrend; app/inflation/inflation-r2-trend-display-r1.mjs | /api/inflation-detail → worker/inflation-r2-reader.mjs → worker/projection-builders/inflation.mjs; stored PIT/PC1 inputs only | w06-inflation-r2-trend-date-display-41; w01-inflation-r2-current-asof-trend-r1; inflation-r2-domain-r1 | VERIFIED (separate contract) — producer computes prior completed month-ends plus actual evaluation asOfDate from stored PIT, no live provider fallback. UI only relabels future month-end row when it matches READY current score; this is not generic flat carry and must not be confused with economic inflation ID=inflation in group 01 |
| 23 | 위험: 유동성 위기 | app/liquidity-crisis/liquidity-crisis-panel.tsx | /api/liquidity-crisis-detail → stored liquidity public projection; worker diagnostic/projection path | liquidity-crisis-ui-parity-r2; liquidity-stored-history-r2; liquidity-r2-refresh-r1 | PENDING — month-bucket trend, release calendar is supplementary. No common calendar display adapter/source-state matrix |
| 24 | 위험: 신용 | app/credit-risk/credit-risk-panel.tsx; creditVerifiedDisplayTrend; credit-risk-stored-display-r4.mjs | /api/credit-risk-detail → worker/projection-builders/creditRisk.ts; diagnostics8 creditRiskDefense | r4-credit-risk-stored-display-44; credit-current-score-anchor-r1; credit-risk-full-parity-r2 | PARTIAL — verified current point appended only on exact current score match; no general calendar/retention adapter or source failure matrix |
| 25 | 위험: 실적침체 | app/earnings-recession/earnings-risk-only-panel.tsx; EARNINGS_RISK_HISTORY_KIND; fiscal reconstruction path | /api/earnings-recession-detail; /api/earnings-recession-risk-four-raw; worker/projection-builders/earningsRecession.ts; separate BEA/SEC supplemental endpoints | earnings-risk-independent-history-r1; earnings-risk-only-panel-r1; earnings-risk-production-contract-r3 | PENDING — fiscalPeriodEnd/quarterEnd are genuine financial period boundaries. Preserve fiscal bars/null quarters; no generic daily hold. Distinguish risk score evaluation from supplemental financial-period charts before adapter |
| 26 | 위험: 자산버블 | app/asset-bubble/asset-bubble-panel.tsx; assetBubbleVerifiedDisplayTrend; asset-bubble-stored-display-r4.mjs | /api/asset-bubble-detail → stored asset bubble R10 projection; worker/projection builder | r4-asset-bubble-stored-display-46; asset-bubble-r10-history-archive-r4; asset-bubble-full-parity-r1 | PENDING — quarterly observations/current vintage and archive merge require explicit asOf/source-vintage proof before current-day tail |
| 27 | 위험: 부채 | app/debt-risk/debt-risk-panel.tsx; debtVerifiedDisplayTrend; debt-risk-stored-display-r4.mjs | /api/debt-risk-detail → worker/projection-builders/debtRisk.ts; stored R7 history | r4-debt-risk-stored-display-47; debt-risk-full-parity-r1; debt-stored-history | PENDING — source latest-at-or-before date and quarterly BIS vs monthly BEA periods need same-evaluation proof; no calendar adapter |
| 28 | 위험: 공급충격 | app/supply-shock/supply-shock-panel.tsx; supplyR10VerifiedDisplayTrend; supply-r10-stored-display-r4.mjs | /api/supply-shock-detail → stored Supply R10 projection; worker/projection builder | r4-supply-r10-stored-display-48; supply-shock publication/inputs tests | PENDING — multi-frequency input availability and verified current score anchor must be confirmed before retention |
| 29 | 스태그플레이션 | app/stagflation-risk/stagflation-panel.tsx plus independent stagflation-latest-panel.tsx | /api/stagflation-risk-detail → worker/stagflation-public.mjs; provisional /api/stagflation-risk-provisional is separate | stagflation-public; stagflation-publication; stagflation-latest-publication; stagflation-composite-isolation | PENDING — confirmed monthly trend and latest provisional observation are independent channels. Never hold/proclaim provisional as confirmed |
| 30 | 이란 공개 진행·뉴스 차트 | components/iran-published-chart.tsx; lib/iran-progress/chart-history.mjs | /api/iran-progress → worker/iran-progress-public.mjs (stored D1 read only); publication/news routes separate | iran-axis-calendar-r60; iran-daily-chart; iran-published-chart-compact-design-r1; iran-r5-publication-runtime-r1 | PENDING — chart end derives from last published event/time. No current-day continuation until published-news/source outage/no-new-publication state is independently proven |

## 4. 별도 경계 — 30개 분모에 중복 집계하지 않음

- /economic-indicators/inflation/ is the economic 30-factor domain in row 01. /inflation/ is the separate 7-axis Inflation R2 risk domain in row 22. Their scoring, producer, historical method and tests are different.
- app/companies/ionq/financial-history.tsx and other quarterly/annual/cumulative/TTM accounting charts are genuine financial periods, not daily rolling score series. Keep actual period-end dates and null quarters; no flat daily carry.
- app/page.tsx contains some explicitly labeled sample/demo sector/theme series. Demo status is not a substitute for the active public sector/theme feed.
- components/dashboard-favorite-preview.ts and favorites APIs render snapshot previews rather than a single shared rolling time series. Keep observation/asOf date and stale status visible; do not move preview dates to current displayDay.
- Release calendar/scheduled events are event dates, not score observations. Market 1D is an intraday session, distinct from the 1W/1M calendar window.
- Stock price/technical rolling charts require their own active-route inventory before inclusion as score-window groups; financial history above is not a substitute.

## 5. Renderer and current-day behavior already verified

- app/market-fear-greed-chart-renderer.tsx has an opt-in numeric timeAxis path that changes X scale and must preserve date axis inspection/held touch. Existing categorical path remains the default.
- Numeric timeAxis must not be enabled globally. Keep existing gapGuides and lineSegments; the latter can change/hide the regular Area curve. Retention must remain additive metadata/geometry.
- 0/1 real point behavior is governed by the chart wrapper. Do not append dummy points to defeat it; a retention-only path must have an explicit rendering contract and no synthetic inspection.
- lib/chart-time-window-r1.mjs is a pure candidate helper. UNKNOWN produces unverified/dashed retention; only approved states and valid holdUntil may produce VERIFIED_HOLD. A missing point does not itself prove no release.
- Inflation R2 group 22 is a special proven current-asOf recalculation contract: worker/projection-builders/inflation.mjs constructs prior completed month-end dates plus asOfDate using stored PIT history and calculateInflationR2At; no live fallback. inflationR2VisibleTrend only remaps a future month-end point when its value exactly matches the READY current score. It does not authorize a generic hold for other groups.
- Economic inflation group 01 has a different 30-factor score and chart-only current-vintage backcast. verifiedEconomicInflationScore still requires the domain to be READY and all required indicator weights/rows to verify; inflationChartDisplay merges chart display points only. Backcast is CURRENT_VINTAGE_OBSERVATION_PERIOD_NOT_PIT, lookAheadSafe=false and must not enter headline/composite.
- Consumer group 06 has a separate accepted headline and CURRENT_VINTAGE_ONLY partial chart. The accepted 2026-09-01 score must not be spliced into current-vintage series as if one continuous series. OFFICIAL_GAP_RETAINED is distinct from VERIFIED_HOLD.
- Candidate helper wiring to economics/ETF/Korea is not proof that every route/source/readback/viewport is complete.

## 6. Exact-head verification at 28d4405ba995189c4c4ac0d6eb855f194150c17c

- Node.js CI run 47770387266: PASS.
- CodeQL run 47770387327: PASS.
- Source Secret Scan run 47770387361: PASS.
- Browser UI run 47770387340: COMPLETED WITH FAILURE. Steps 8–11 and 13–27 completed PASS, including CNN actual 1D/stale-session at 390/1440, dashboard period/newer snapshot, W05 BEA UI read-only, W06 touch/hover, inflation criteria, BLS gaps, risk responsive UI, theme latest day, Firefox/WebKit and axe. Step 12 "Verify Production first-party JavaScript assets with read-only Chromium" FAILED. The job log retrieval returned BlobNotFound; root cause and relationship to #2028 are not proven. Do not call Browser UI PASS and do not classify the failure as a chart defect without the log.
- Isolated R1 fixture: 46/46 PASS; compatibility fixture: 18/18 PASS. Synthetic-only evidence, not actual Production route data, React pointer events, or live source freshness.
- Branch: codex/controller-ops-chart-time-window-2028, 83 ahead / 0 behind main. The erroneous 63e1c401 chart-axis edit has been reverted exactly by 28d4405. No main/Production/DB/write operation performed.

## 7. Remaining ordered work

1. Complete route-to-producer/source-state mapping for every PARTIAL/PENDING row: confirm API binding/read key, stored projection writer, source snapshot/version, observedAt/availableAt/asOfDate/displayDay, release/market session state and exact existing tests. Do not infer producer lineage from a GET route.
2. Finish per-row date contract decisions. Daily, weekly, monthly, quarterly, intraday and event streams require separate boundaries. Define what "current" means for each before wiring common window logic.
3. For PARTIAL/PENDING rows, choose only an existing source-backed no-new-release/market-closed/official-gap state or UNKNOWN. Never derive verified hold from a missing row or response timestamp. Confirm actual point, null breaks, 0 score, one/no-point, period delta and comparison vintage.
4. Integrate by bounded content group using existing adapters and renderer. Preserve current successful CNN 1D/session, sector/theme categorical, fiscal financial history, actual tooltip and touch/hover. No broad renderer mode switch.
5. Re-run focused existing Node tests; use existing dashboard-history-browser-r5 harness and its existing Browser workflow for 390/768/1440/1920 fixture coverage. Mocked browser evidence is labeled fixture-only.
6. Actual PC/mobile screenshot and API/storage readback only through the existing approved project operational path. Do not use Browser Use, add workflows, create source requests, alter DB/TTL/formulas/weights/schedule, or deploy from this documentation update.
7. Keep #2028 OPEN and #2029 Draft until the 30 rows, route-level tests, actual runtime readback, and user-visible goal are complete. No estimated completion percentage.

## 8. Related files

- docs/research/CHART_TIME_WINDOW_R1_20261206.md
- docs/research/CHART_TIME_WINDOW_EXECUTION_20261206.md
- docs/research/chart-time-window-r1-results.json (46 synthetic checks)
- docs/research/chart-time-window-compatibility-results.json (18 synthetic checks)
- tests/chart-time-window-retention-r1.test.mjs
- tests/chart-calendar-consumption-browser-r1.mjs
- tests/etf-market-calendar-display-r1.test.mjs
- tests/multi-market-calendar-display-r1.test.mjs
- tests/korea-rev7-display-day-r4.test.mjs


## 9. 2026-12-07 execution evidence ledger refresh

This section supersedes stale HEAD/count snapshots elsewhere in this research note. It does not change the 30-group scope or silently promote source/fixture evidence to Production completion.

### Current source references
- Current main: `cfec773df58ecda97bef2e8a316a17c9595e3e96`.
- Current working branch: `codex/controller-ops-chart-time-window-2028`.
- Current branch exact HEAD at ledger refresh: `9c083f1564d1d7c10de1d1e9391a596178f9b1a0`.
- PR #2029: OPEN / DRAFT; its base is stale and the branch is diverged (96 commits ahead / 6 behind, 43 changed files at this observation). Do not merge the whole PR as a single bounded change.
- The out-of-plan RATE_R3 delta was removed from the branch: `lib/economic-ready-calendar-display-r1.mjs` restored to pre-rate blob `b10e28aa36ac5fc0bc1224ea72cdfb6d35970d37`; the self-authored `tests/economic-rate-calendar-display-2028.test.mjs` file was deleted. No force-push/reset, main merge, deployment or production write.

### Denominator A — 30 analytical groups
The canonical row states remain **1 VERIFIED / 19 PARTIAL / 10 PENDING** as defined in section 3. This is a compatibility-state count, not completed production content.

Important prior acceptance boundary:
- Economic Inflation group 01's existing V2 scoring/content implementation remains user-accepted DONE under W01 #1832. Do not reopen that accepted scoring/Writer/DB work. Its #2028 calendar-axis/current-display proof is a separate check and must not invalidate the user's prior acceptance.
- Economic Employment's prior R54 READY score path remains operationally accepted; #2028 date-window proof is separate.
- Economic Rates is a preserve-existing-contract row; the independent RATE_R3 change was outside the approved execution plan and has been removed.
- Risk Inflation R2 group 22 is the single special VERIFIED contract. It is not the same content as economic Inflation group 01 and is not generic flat carry.

### Denominator B — 12 bounded execution units from the 2026-12-07 execution queue

| Unit | Scope | Latest evidence | Status | Remaining proof |
|---:|---|---|---|---|
| 1 | Market breadth | PR #2061 merged to Main at `c1bc19c69e95439bc5d25fea7683195251bc50c6` | SOURCE MERGED | Git Integration deployment and actual API + PC/mobile detail readback |
| 2 | Asset bubble | Existing R10 status probe PASS but SUMMARY_ONLY; current-Main Cloudflare read-only request #6323 returned PASS SUMMARY_ONLY twice | EVIDENCE LIMITED | Exact active Deployment/Version and D1 key `detail:asset-bubble:v1` stored_at/sourceVersion readback. Existing status probe is local Writer checkpoint only and explicitly does not read SQLite/D1; no supported exact-key readback operation was found |
| 3 | Economic credit | CREDIT_R2 asynchronous-history display adapter change and two regressions on branch; Node #47792828759 PASS (6,458 total / 6,448 pass / 0 fail / 7 skip / 3 todo); CodeQL #47792828645 PASS; Secret #47792828721 PASS | SOURCE + CI PASS | Browser UI #47792828702 failed at unrelated common connection-state assertion API_ONLY vs MATCH; production readonly job skipped; actual credit API/390/1440 UI remains unverified; do not merge broad PR #2029 |
| 4 | Economic consumption | Commit #2028 `cde45918c61f8c9fde4f556c17ebdaeec278a1bf` separates accepted Sep-01 headline from CURRENT_VINTAGE_ONLY history; `fc5e1cdbf96ce4d7445013d6726df1231b8ff00c` extends fixture for accepted Sep-01/current curve ending Aug-01. Node #47775897453 PASS; consumption-specific local browser fixture in #47775897446 passed before its separate common Production-assets failure. Exact later branch Node #47792828759 also PASS | SOURCE + FIXTURE/CI PARTIAL | Branch-only; Main/Production not updated. New approved read-only PC R5 checkpoint/event readback #6324 is OPEN/RUNNING, no result yet. Reconcile accepted/pending/local current/day with the last collection event, then prove deployed API and 390/1440 actual display. Preserve official Oct-2025 null, PARTIAL headline null, no imputation/reweight/TTL changes |
| 5 | Recession | No new execution evidence in this refresh | NOT STARTED | Use existing route/source/calendar/PC/publication lineage |
| 6 | Credit risk | No new execution evidence in this refresh | NOT STARTED | Active factor history, rights and mini-chart payload |
| 7 | Supply shock | No new execution evidence in this refresh | NOT STARTED | R10 vs diagnostics8 method/source separation |
| 8 | Economic growth (24 mini-series) | No new execution evidence in this refresh | NOT STARTED | 24 active factors' dates/counts/last values and real mini charts |
| 9 | Earnings (13 mini-series) | No new execution evidence in this refresh | NOT STARTED | 13 active factors' dates/counts/last values and real mini charts |
| 10 | Liquidity (4 mini-series) | No new execution evidence in this refresh | NOT STARTED | Four active factors' cadence/history/mini charts |
| 11 | Fund flow | No new execution evidence in this refresh | NOT STARTED | SEC report period vs release/collection/publication dates |
| 12 | Earnings recession | No new execution evidence in this refresh | NOT STARTED | Latest available fiscal quarter, stored evaluation and exact comparison endpoint |

### Separate status meanings
- The 30-group compatibility states (VERIFIED/PARTIAL/PENDING) do not replace the 12-unit work queue.
- Existing feature acceptance (e.g., economic Inflation and Employment) is retained separately from #2028 additional date-window work.
- A source merge, Node CI, CodeQL, Secret Scan or mocked browser fixture is not Production completion.
- #2028 actual user-visible end-to-end Production completions at this refresh: **0**. Unit 1 is Main-merged but not production-proven; units 3–4 have source/CI or fixture progress only.
- The open read-only PC request #6324 uses the pre-existing `pc-independent-research` operation and the exact historical read-only script from source SHA `8be0d3b3c72814b4567c02d327c1a8df744357cc`; it reads SQLite read-only plus approved local checkpoint/ledger/event files, makes no provider call or write. Request ID: `pc-20281207-consumption-r5-readback-01`. Do not resubmit while open.


## 10. 2026-12-07 — Unit 5 recession R13 calendar projection candidate

### Source boundary confirmed
- Active page: `app/recession/recession-panel.tsx`.
- API: `app/api/recession-detail/route.ts` is GET-only against stored key `detail:recession:v1`; it does not collect or calculate on visitor GET.
- Producer: `worker/projection-builders/recession.ts` → `buildRecessionDefenseR13` from existing PAYEMS/GDPC1/INDPRO/DPCERA3M086SBEA/UNRATE/RRSFS/DSPIC96 stored series.
- Sahm Gap is calculated inside approved R13 from three-month average unemployment minus the minimum three-month average over the preceding 12 months. It is not a separate live API/provider in the recession detail route.
- R13 trend is current-vintage monthly stored evaluations. GDP remains actual quarterly period anchors. The panel's existing score comparisons remain stored exact-month comparisons; no weekly point is invented.

### Bounded branch candidate
- Added `recessionCalendarDisplayWindow()` to `lib/recession-stored-display-r4.mjs`.
- Connected the approved R13 monthly series to the existing shared `calendarScoreDisplayWindow()` in `app/recession/recession-panel.tsx`.
- Eligibility requires an independently verified READY R13 current score, valid asOf/display dates, and a genuine latest stored point matching that R13 asOf and score. Otherwise the calendar adapter returns null and original rendering remains.
- When eligible, only the date-axis and a separate `UNKNOWN / UNVERIFIED_RETAINED` dashed segment extend to KST display day. The last real monthly point, score, R13 methodology, source inputs, current-vintage history and score comparisons are unchanged. The unverified tail cannot produce a period delta or become a source observation.
- Source-failure is kept distinct in the projection's tailState. No announcement/holiday is inferred from the absence of a new point.

### Code/test changes
- `lib/recession-stored-display-r4.mjs`: display-only calendar projection.
- `app/recession/recession-panel.tsx`: KST display day, timeAxis and retentionSegments wiring; existing score comparisons preserved.
- `tests/r4-recession-stored-display-42.test.mjs`: two targeted cases for UNKNOWN tail, immutability, null comparisons and fail-closed behavior.
- `tests/recession-expanded-visual-r1.test.mjs` and `tests/recession-full-parity-ui-r2.test.mjs`: existing source contracts updated to assert displayTrend plus timeAxis/retention metadata while preserving existing extrema and score comparison contracts.

### Exact-head verification
- First candidate run #47796185538 exposed two ESLint failures in the touched panel: the existing release calendar `any` type and an existing raw anchor `<a href="/">`. Both were corrected without changing release logic: explicit `ReleaseCalendarPayload` shape and Next `Link`.
- Latest exact HEAD: `9c8dfe478a5e721a722dd8297ea76120b4ac40d4`.
- Node #47796463898, CodeQL #47796463914, Browser #47796463959 and Secret #47796463894 are RUNNING at this ledger update. The earlier lint failure is not treated as PASS; only this latest exact HEAD result can establish validation.
- This remains branch-only. No Main merge, D1/SQLite write, provider call, Writer install or deployment. Actual recession API readback and 390/1440 Production UI are still unverified.


## 11. 2026-12-07 exact source/CI ledger refresh — HEAD fca23d26

This addendum supersedes earlier exact-HEAD, CI-running and denominator snapshots above. It does not promote branch candidates, local fixture success or general Browser UI checks to Production acceptance.

### Current source and exact validation
- Main: `cfec773df58ecda97bef2e8a316a17c9595e3e96`.
- Work branch: `codex/controller-ops-chart-time-window-2028`, exact tested source HEAD `fca23d26cce574db27fb490e8612b3414a77db6b`.
- Node.js CI #47810936228: **PASS**, 6,478 tests / 6,478 pass / 0 fail / 7 skipped / 3 todo. This included the calendar display regression suite and existing economic display tests.
- CodeQL #47810936243: **PASS**.
- Secret Scan #47810936287: **FAIL**, one Gitleaks finding. The workflow redacts and does not disclose path/line/commit; origin remains unclassified. No allowlist/exception/disable was added. A direct pattern review of changed source found no proven credential assignment, which is not equivalent to proving the redacted finding is false.
- Browser UI #47810936217: **FAIL** at `tests/production-assets-network-r1.mjs:128`, shared connection health assertion. 30/32 UI-job steps succeeded; `w06-production-readonly` was SKIPPED. Do not mark this as a chart-specific failure or as Production pass.

### Browser failure — exact observed distinction
- At 390x844 and 1440x900, the common connection-health surface showed API 13/14 normal, 1 failed; HTTP 29/31 normal, 2 failed. The aggregate popup showed HTTP 22/22 and classified the state `API_ONLY`; the regression expected `MATCH`.
- For `/debt-risk/`, `/supply-shock/`, `/inflation/`, and `/economic-indicators/inflation/`, document status was 200; first-party JavaScript 404 count 0; failed first-party JS count 0; pageErrors 0 at the checked 390/1440 views.
- Thus the observed failure is the shared API/HTTP aggregate classifier, not a missing first-party JS asset or a demonstrated chart-renderer failure. It does not provide an actual R13/R1/R10 detail-projection verification.
- Browser UI exercised a local/isolated test setup; it is not an approved D1/PC production readback. W06 Production readonly job was skipped.

### 30 analytical-group inventory
- Keep canonical compatibility classification **1 VERIFIED / 19 PARTIAL / 10 PENDING** until a row's exact active producer → stored projection → API → chart route and existing contract test are proven. No rows were promoted by the recent fixture-only display changes.
- Existing user-accepted Economic Inflation V2 and Employment R54 work remain accepted. Additional #2028 period-window proof is a separate scope. Risk Inflation R2 is its own special current-asOf/PIT contract. Rates remain preserve-existing-contract only; the out-of-plan rate-only delta and self-authored rate test were removed earlier.
- The 30-group count is not the 12-unit work queue and neither is an end-to-end Production completion count.

### 12 bounded execution units
| # | Unit | Exact latest state | Remaining acceptance evidence |
|---:|---|---|---|
| 1 | Market breadth | PR #2061 source merged to Main | Approved deployment plus real API/PC/mobile readback |
| 2 | Asset bubble | EVIDENCE_LIMITED; #6323 Cloudflare probe returned SUMMARY_ONLY | Active Deployment/Version and exact D1 key `detail:asset-bubble:v1` stored_at/sourceVersion; discovered read path cannot supply this |
| 3 | Economic credit R2 | Branch candidate + Node/CodeQL pass | Actual stored API and 390/1440 Production chart. Common Browser failed at API_ONLY vs MATCH; this does not prove the feature failed |
| 4 | Consumption R5 | Branch candidate + Node/local fixture pass | PC request #6324 still OPEN/no result; do not resubmit. Then reconcile current accepted/pending/local state and API/UI |
| 5 | Recession R13 | Branch candidate + Node/CodeQL pass | Actual `detail:recession:v1` readback and 390/1440 Production chart |
| 6 | Credit risk R1 | Branch candidate + Node/CodeQL pass | Actual R1 public projection/API/UI; preserve seven real mini-series; raw-history absence for aggregate bond volatility and NFCI stays explicit |
| 7 | Supply shock R10 | Branch candidate + Node/CodeQL pass | Actual R10 publication/API/UI. R10 G/E/O/P/I remains separate from diagnostics8/R9; no READY promotion across model boundary |
| 8 | Economic growth G16 24 | Existing strict 24/24 Main implementation and saved mini-series reused; Node regression pass | Actual 24-factor public payload and mini-chart UI/readback; no duplicate calculator |
| 9 | Economic earnings E1-R5 | Existing score/history contract and shared calendar adapter reused; Node regression pass | Actual 13-factor stored payload and Production chart |
| 10 | Liquidity D3 | Existing six-factor score/four public rows/mixed-frequency date contract reused; Node regression pass | Actual public projection and four source-backed mini charts |
| 11 | Fund flow SEC R54 | Existing four-factor monthly stored series and shared calendar adapter reused; Node regression pass | Actual latest SEC observation/public projection/API/UI |
| 12 | Earnings recession E1-R4/R5 | Risk-only fiscal/assessment calendar candidate + Node regression pass | Actual risk-only public payload, fiscal endpoint and 390/1440 Production UI |

### Completion counts and limits
- Main source-merged units: **1/12** (unit 1 only).
- Exact-HEAD source/Node/CodeQL candidate work on branch: units 3–12 are source/contract/test candidates or pre-existing implementation reuse; this is not a merge count.
- Evidence-limited: unit 2; unit 4 PC readback is still pending.
- Actual #2028 user-visible end-to-end Production completed units: **0/12**.
- PR #2029 remains OPEN/DRAFT, current branch is 159 commits ahead / 6 behind Main and 62 files differ. No whole-PR merge. No new Main merge, Cloudflare deployment, Writer install, D1/SQLite write, provider call or schedule change in this update.
- The prior out-of-plan RATE_R3 adapter change remains reverted; do not reintroduce it.

## 12. Clarification — generic D1 helper is not an approved Asset Bubble read operation (2026-12-07)

- A generic script exists in Main at scripts/pc-writer/read-publication-readback.mjs. It enumerates PUBLIC_PROJECTION_KEYS and issues a remote D1 query for each key, returning storedAt/sourceVersion/sourceStoredAt summaries.
- This script is not registered as an operation in zgmini-pc-control config/operations.json or dispatched by controller/operations.mjs. It performs remote network D1 access and credential lookup inside the script; it is not eligible for the networkless pc-independent-research contract and its module has top-level execution rather than a bounded exported inspection function.
- The registered asset-r10-publication-status operation remains a local Writer checkpoint/status inspector; its implementation does not query SQLite or D1 and reports productionD1Verified:false. Therefore there is still no approved exact-key D1 readback operation for detail:asset-bubble:v1. The earlier EVIDENCE_LIMITED classification is correct, but the reason is now precise: an unregistered network-capable helper exists, not an approved operation.
- Registered domain D1 readbacks do exist for selected scopes (for example sector R3, Employment R6, market R54, W05 five-key and Inflation); do not infer that their scope covers Asset Bubble, CREDIT_RISK_DIAGNOSTIC_R1, R13 recession, SUPPLY_SHOCK_R10 or G16 growth.
- Direct public URL reads for the relevant API JSON routes were attempted through the connected web read tool but were not accessible there. No Browser Use session, arbitrary SQL, credential forwarding or unregistered network script was used.

## 2026-12-08 — authoritative current execution refresh

Supersedes historical merge counts and next-action snapshots above; historical evidence remains unchanged.
- Main: `b72d2739445be67ff3059e3b20690e83cced62d9`; work branch pre-documentation HEAD: `af236b860c5fddcee64b4e4a5849c8c265c11892`. Broad PR #2029 remains draft; do not merge wholesale.

| Unit | PR | Source state | Merge SHA | Production |
|---|---|---|---|---|
| 1 | #2061 | MERGED | `c1bc19c69e95439bc5d25fea7683195251bc50c6` | PROD_PENDING |
| 5 | #2124 | MERGED | `9d868a9e6400b69954556cc5e2a1b71b58a76c36` | PROD_PENDING |
| 6 | #2126 | MERGED | `acf0d69c3b8dbacd1bfdd2a73affd543f803fa11` | PROD_PENDING |
| 7 | #2133 | MERGED | `7e5e84a377cd6db450563692f258e310ee57ba0f` | PROD_PENDING |
| 8–11 | #2134 | MERGED | `10ed8a5c9060ea9676d43987ae4c306008cc87a4` | PROD_PENDING |
| 4 | #2144 | MERGED | `b72d2739445be67ff3059e3b20690e83cced62d9` | PROD_PENDING |
| 2 Asset bubble | — | EVIDENCE_LIMITED | — | PROD_PENDING |
| 3 Economic credit R2 | — | MAIN_CODE_PRESENT / merge attribution pending | — | PROD_PENDING |
| 12 Earnings recession | — | MAIN_CODE_PRESENT / merge attribution pending | — | PROD_PENDING |

- Confirmed bounded source merges: **9/12 (75%)**; remaining attribution/evidence work **3/12 (25%)**. Production end-to-end **0/12**. These are not the 30-group compatibility counts (1 VERIFIED / 19 PARTIAL / 10 PENDING retained), nor the user's 20-content inventory.
- Consumption #2144 exact tested head 8cf60d619a2421096d1a6b9af875a14976a7705a: Node #47992532231 PASS, CodeQL #47992532248 PASS, Secret #47992532353 PASS; shared UI #47992532210 FAIL at #1980 API_ONLY vs MATCH. Normal squash merge succeeded. Detail and consumption-only dashboard PARTIAL/accepted adapter wired; READY consumption and actual runtime still require verification. No producer/DB/formula changes.
- #6324 readback remains without result at last check; do not duplicate. R13 #6334 local SQLite proof only. Asset bubble exact approved D1 readback remains limited. Existing economic inflation acceptance preserved.
- Next: identify credit and earnings recession Main merge/test provenance; verify asset bubble via approved route; verify consumption READY and actual deployment/API/chart; reconcile all remaining compatibility rows without duplicate implementation. No new Browser UI gate, unregistered SQL or broad merge.
- Issue evidence: https://github.com/ansqhd5774-Choi/zgmini/issues/2028#issuecomment-7506922630


## 2026-12-08 — merge attribution resolved (supersedes 9/12 snapshot)
- Unit 3 CREDIT_R2: PR #2138 merged `c0925d67a73f9178a94e63320c14f835eb77c0d7`; tested head `12372dc0c2278bba561a3f34c7cfb83ecc55c61f`; Node 47830022209, CodeQL 47830022317, Secret 47830022151 PASS; common UI 47830022379 FAIL.
- Unit 12 earnings recession: PR #2135 merged `6b60d99d2be89fb1b7dad76ced2cb0ab9a1448fc`; tested head `6c5f47a73401ce977b080725bdb62ee14b0fcf3c`; Node 47829352903, CodeQL 47829353014, Secret 47829353096 PASS; common UI 47829353050 FAIL.
- Both Main adapters already present; no duplicate implementation. Confirmed source merges **11/12 (91.7%)**, remaining unit 2 Asset Bubble **1/12**, Production **0/12**. 30-group classification unchanged. Next: asset bubble approved source/readback path and bounded code only if necessary, then actual production proof. No production acceptance inferred from CI.


## 2026-12-08 — Unit 2 asset bubble candidate
- PR #2148, HEAD ffe92286075ca97c159a498209d2e30c8efd713c, base b72d2739445be67ff3059e3b20690e83cced62d9. Active panel used categorical actual quarter ticks, not current calendar day. R10 verified completed-quarter score/history guard reused; shared calendar projection adds UNKNOWN/SOURCE_FAILED retention only. R9, six raw mini histories, saved comparisons, producer and DB unchanged. Three files; regression added, CI pending. Exact D1 readback remains limited. Source merged 11/12, candidate 12/12, Production 0/12. Next exact-head CI and bounded merge if eligible, then approved runtime proof.


## 2026-12-08 — Asset Bubble CI correction
- Initial Node 47994176391 lint failure: existing home anchor replaced with Next Link at 5f4e9b69. Node 47994473168 then failed TS2322 retention kind string vs MarketRetentionSegment union. CodeQL 47994473150 and Secret 47994473259 PASS. Corrected panel using existing recession chart typed retention contract and calendar inspection; regression assertion aligned. New head 7eaf714b8090bd615bd9c517e879abb250d0cb34; exact CI pending. No common renderer change or lint suppression. Main 11/12; Production 0/12.


## 2026-12-08 — all 12 bounded source units merged
- Asset Bubble unit 2 PR #2148 squash merged `cad5f9609279bd3a290b3c617f553f7fd5fad1db`; exact head `7eaf714b8090bd615bd9c517e879abb250d0cb34`: Node 47995103549 PASS, CodeQL 47995103541 PASS, Secret 47995103570 PASS. No bypass.
- Bounded source merges **12/12 (100%)**; remaining source merge 0/12. Actual Production acceptance **0/12**. 30-group compatibility inventory unchanged; broad #2029 must not merge wholesale. R10 only; R9 and raw mini history unchanged. Consumption READY, asset exact D1 and other runtime proofs outstanding.
- Next: establish deployed commit/version via approved existing deployment status path, recover existing #6324 readback, compare active stored/API/chart evidence per unit. No duplicate requests, new Browser UI gate, unregistered SQL, or speculative production claims.
