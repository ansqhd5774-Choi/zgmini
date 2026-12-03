# W06 나스닥 공포·탐욕 R2 — 완료·재사용 원장 (2026-12-04 KST)

## 0. 범위 및 판정

- 본체 기준 소스: [3b47b296aaf5bf989d13a1078df2fe46b6113205](https://github.com/ansqhd5774-Choi/zgmini/tree/3b47b296aaf5bf989d13a1078df2fe46b6113205). 이 보존 브랜치는 해당 Main 전체 코드 이력을 보유한다. 원본 커밋·PR·Issue·댓글·Run은 아래 링크가 정본이며 복제 실행하거나 병합 이력을 바꾸지 않는다.
- **공개 기능/UI: COMPLETE.** Nasdaq HTTP 200 READY, 2026-12-02 22.5점, 250개 일봉; PC/모바일 실선 및 1W 시작선 검증 완료. 1M/3M/6M/1Y는 사용자 화면 확인. 최신 날짜가 아직 미발표인 경우 오른쪽 임의 연장 금지.
- **보호된 내부 저장·계산 원장 직접 회수: UNVERIFIED/OPEN.** 본체 #1854 및 제어 #5543/#5559 원본 범위 유지. 공개 READY는 내부 원장 전체 및 정확 D1 write receipt, 공급자 원자료, 이후 자연 Core 성공의 독립 증거가 아니다. 별도 Cloudflare exact deployment ID 미확인. 원장 미회수만으로 기능을 재설치하거나 공개 검사를 반복하지 않는다.
- 이번 보존 작업은 문서/소스 스냅샷만이며 새 수집/설치/배포·원자료/비밀값 복사·권한 확대·새 검증기 없음.

## 1. 사용자 결정과 산식 정본

2026-12-03 R1 stock/PIT/외부 지수/옵션 후보를 폐기하고 ETF-only R2 확정. R1 후보 커밋·댓글은 [PR #1846](https://github.com/ansqhd5774-Choi/zgmini/pull/1846)에서 역사로 보존. 이전 754일 요구를 현행 R2에 혼용 금지. MarketParquet 기존 유료 ETF 일봉 (split-adjusted close, 배당 재투자 미반영); ETF 대리지표이며 전체 종목 breadth 또는 옵션 직접 측정이 아님. 현재 등록 market은 nasdaq 하나뿐이다.

| 역할 | ETF |
|---|---|
| benchmark | ONEQ |
| large | QQQ |
| equal | QQQE |
| growth | QQQJ |
| treasury | IEF |

| 요인 | 가중치 | 원시 산식 |
|---|---:|---|
| momentum | 20% | ONEQ 종가 / 최근 125거래일 평균 - 1 |
| priceStrength | 15% | (종가 - 252일 최저)/(252일 최고 - 최저), 동일하면 0.5 |
| volumePressure | 15% | 최근 20 수익률 방향별 ETF 거래량 (상승-하락)/(상승+하락), 분모 0이면 0; 총거래량 0은 결측 |
| participationProxy | 15% | 20거래일 QQQE / QQQ 상대수익률: 각각 기간말/기간초 비율의 몫 - 1 |
| realizedVolatility | 15% | 20개 로그수익률의 모집단 표준편차 × sqrt(252); 역방향 정규화 |
| riskAppetite | 10% | 20거래일 QQQJ / QQQ 상대수익률 |
| safeHaven | 10% | 20거래일 ONEQ / IEF 상대수익률 |

각 원시값을 직전 252개 유효 원시 관측과 비교해 100×(작은 값 수+동률 수/2)/252; 변동성만 부호 반전. 가중합 소수 1자리 반올림. 252일 raw window + 252일 prior + outputDays - 1 = 최초 504 거래일, 250점은 753 거래일. 누락/불완전 입력은 null/PARTIAL/UNAVAILABLE, 값 생성 금지. 2025-01-09 특별 휴장 예외는 stored 어댑터에 국소 적용.

## 2. 소스 및 운영 흐름

| 정본 파일 (고정 Main SHA) | 역할 |
|---|---|
| [lib/etf-market-fear-greed-r2.mjs](https://github.com/ansqhd5774-Choi/zgmini/blob/3b47b296aaf5bf989d13a1078df2fe46b6113205/lib/etf-market-fear-greed-r2.mjs) | ETF_MARKETS, METRICS, raw/normalize/history 순수 함수 |
| [scripts/pc-writer/etf-market-fear-greed-stored-r2.mjs](https://github.com/ansqhd5774-Choi/zgmini/blob/3b47b296aaf5bf989d13a1078df2fe46b6113205/scripts/pc-writer/etf-market-fear-greed-stored-r2.mjs) | paidDates/readPaidEtfSeries, 거래일·영수증 SHA 검증, targetDates backfill |
| [scripts/pc-writer/marketparquet-paid-store.mjs](https://github.com/ansqhd5774-Choi/zgmini/blob/3b47b296aaf5bf989d13a1078df2fe46b6113205/scripts/pc-writer/marketparquet-paid-store.mjs) | 기존 공용 paid archive/collector |
| [scripts/pc-writer/us-breadth-paid-r2-cycle.mjs](https://github.com/ansqhd5774-Choi/zgmini/blob/3b47b296aaf5bf989d13a1078df2fe46b6113205/scripts/pc-writer/us-breadth-paid-r2-cycle.mjs) | stock 우선, 잔여 예산, Nasdaq 독립 처리 및 보호 결과 |
| [scripts/pc-writer/local-cycle.mjs](https://github.com/ansqhd5774-Choi/zgmini/blob/3b47b296aaf5bf989d13a1078df2fe46b6113205/scripts/pc-writer/local-cycle.mjs) | 기존 Core entrypoint 및 onNasdaqOutcome |
| [scripts/pc-writer/etf-market-fear-greed-cycle-r2.mjs](https://github.com/ansqhd5774-Choi/zgmini/blob/3b47b296aaf5bf989d13a1078df2fe46b6113205/scripts/pc-writer/etf-market-fear-greed-cycle-r2.mjs) | 승인 runtime, private immutable readback, D1 CAS·readback |
| [worker/nasdaq-fg-public-r1.mjs](https://github.com/ansqhd5774-Choi/zgmini/blob/3b47b296aaf5bf989d13a1078df2fe46b6113205/worker/nasdaq-fg-public-r1.mjs) | R2 public projection (파일명 R1은 유지) |
| [app/api/fear-greed/nasdaq/route.ts](https://github.com/ansqhd5774-Choi/zgmini/blob/3b47b296aaf5bf989d13a1078df2fe46b6113205/app/api/fear-greed/nasdaq/route.ts) | 저장 전용 GET |
| [app/fear-greed/usa/market-selector.tsx](https://github.com/ansqhd5774-Choi/zgmini/blob/3b47b296aaf5bf989d13a1078df2fe46b6113205/app/fear-greed/usa/market-selector.tsx) | 선택 UI와 색상/READY |
| [app/fear-greed/usa/cnn-panel.tsx](https://github.com/ansqhd5774-Choi/zgmini/blob/3b47b296aaf5bf989d13a1078df2fe46b6113205/app/fear-greed/usa/cnn-panel.tsx) | 기존 USA/Nasdaq 단독 카드와 복수 날짜 합집합 |
| [components/sector-sentiment-chart.tsx](https://github.com/ansqhd5774-Choi/zgmini/blob/3b47b296aaf5bf989d13a1078df2fe46b6113205/components/sector-sentiment-chart.tsx) | 공통 LineChart·embeddedMarket·weekly anchor |
| [app/market-card-shared.ts](https://github.com/ansqhd5774-Choi/zgmini/blob/3b47b296aaf5bf989d13a1078df2fe46b6113205/app/market-card-shared.ts) | 기간 계약 7/31/93/186/366일 |
| [tests/nasdaq-fear-greed-candidate-r1.test.mjs](https://github.com/ansqhd5774-Choi/zgmini/blob/3b47b296aaf5bf989d13a1078df2fe46b6113205/tests/nasdaq-fear-greed-candidate-r1.test.mjs) | ETF 산식/공개 projection 회귀 |
| [tests/us-breadth-paid-r2-cycle.test.mjs](https://github.com/ansqhd5774-Choi/zgmini/blob/3b47b296aaf5bf989d13a1078df2fe46b6113205/tests/us-breadth-paid-r2-cycle.test.mjs) | Core 격리/결과 회귀 |
| [tests/us-breadth-paid-r2-core-hook.test.mjs](https://github.com/ansqhd5774-Choi/zgmini/blob/3b47b296aaf5bf989d13a1078df2fe46b6113205/tests/us-breadth-paid-r2-core-hook.test.mjs) | Core hook 계약 |
| [tests/w06-cnn-production-1d-viewport-readonly-r1.mjs](https://github.com/ansqhd5774-Choi/zgmini/blob/3b47b296aaf5bf989d13a1078df2fe46b6113205/tests/w06-cnn-production-1d-viewport-readonly-r1.mjs) | 기존 PC/모바일 실제 공개 관측 |

공통 흐름: 기존 유료 저장기 → 기존 Core stock 우선 및 공유 최대 40 신규 파일/회 → 잔여 ETF targetDates(최초 연속 결측 구간 반복 금지) → 저장 receipt SHA 검증 및 순수 산식 → 250/250 CANDIDATE → immutable private 결과 파일 byte readback → D1 기존 preimage CAS 및 byte/time readback → 저장 GET → UI.
- 기존 Core stock 실패/예산 null이 저장 ETF 계산을 차단하지 않도록 finally/독립 처리. 예산 불명일 때 새 공급자 수집 0. 기존 US return/throw 보존.
- private 파일: marketparquet-paid/derived/nasdaq-etf-r2-<sha256>.json; checkpoint: marketparquet-paid/nasdaq-last-run.json; Core 결과 원장 local-cycle-last-run.json report.nasdaq. 보호 파일 원문·비밀정보는 공개 금지.
- D1 기존 public_feed_snapshots_v1, kind=output, feed_key=fear-greed:nasdaq:etf-r2, snapshot_key=current. schema ZGMINI_NASDAQ_ETF_FG_PUBLIC_V2, revision NASDAQ_ETF_FG_R2. 동일/과거 날짜 기존 점수 보존. 공개 projection은 score/history/date/status 등만 반환, 원가격·영수증·계정정보 미노출. 유효성/최신성 위반은 503 UNAVAILABLE. 별도 신규 DB table/Task/Workflow 없음.
- 승인 계약: [공급자 이용권 원장](https://github.com/ansqhd5774-Choi/zgmini/blob/3b47b296aaf5bf989d13a1078df2fe46b6113205/docs/API_SOURCE_RIGHTS_REGISTRY.md), [공통 GitHub 실행 경로](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/main/docs/operations/github-capability-fallback.md). 기존 라이선스 재사용; 다른 시장 확대 시 승인된 데이터와 정의를 확인하고 별도 공급처를 임의 구매하지 않는다.

## 3. UI 최종 계약

미국시장 #fbbf24, 나스닥 #3b82f6, 다우 #22c55e, 러셀 #a855f7. 네 문구와 색 점, 균등 배치, 추가 박스/배경/밑줄/문구 금지. 선택 밝기만, 미준비 다우·러셀 disabled. READY 전 Nasdaq disabled. 최소 1개 선택 유지, 단일 기존 카드 및 최고/최저, 복수 기존 섹터 LineChart 중첩 및 극값 숨김. 기존 gauge/rail/plot 크기 유지; Nasdaq 포함 시 1D disabled (일봉 모델). 
- #1878: embeddedMarket만 connectNulls=true, 다른 섹터/테마/provisional 경로는 기존 값. 중간 휴장 결측은 실측점 사이 실선, 값 생성 없음.
- #1881: 1W(7일) 복수 선택에서 첫 행에 일부 시리즈 결측이면 해당 시리즈의 직전 실제 관측 행을 포함. 전체 기간에 실제 값이 없거나 직전 관측값이 없으면 기존 결측 유지. 필요 시 표시 범위가 7일보다 길어지는 의도된 경계 보정; 실제 날짜/tooltip 보존. 나머지 기간 불변.
- 실제 원인: 11/26 추수감사절 CNN 21.342857..., Nasdaq null; 11/25 Nasdaq 24.7, 11/27 23.2. 12/03 당시 아직 장중, 마지막 완료일 12/02 22.5. 1W에 11/25를 포함해 좌측 시작선 정렬, 오른쪽 미발표점수 연장 없음.

## 4. 실제 설치와 검증 증거

| 제어 원본 | 실제 Writer source | 후보 Main | 결과 |
|---|---|---|---|
| [#5530](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5530) | 337ca3bc597b2965c53a45a80e691829152a93c3 | 47b3128a16f23eb19fab819bac11e2600bcf095b | 6/6 설치 |
| [#5553](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5553) | 25757fddb924545c1d54f1bd13a9443fadacb7dd | 7a6e1f2c158cc4c169fb2eef270ac7d03282b8de | 1파일 설치 |
| [#5561](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5561) | bcaed301f70d4794f9fdfd1b43ab802172a8c5aa | b503d1bd0ea0d4cc4568cfd1a29632a2f13c3a25 | 1파일 설치 |
| [#5576](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5576) | 790ff57e2090d4b45ee4becfb3b4447844dee82e | 5c49811753f4107fb8f1ef7ca530d31cae535b83 | 2파일 설치 |
| [#5600](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5600) | 9f3545659db2546a9ebbbe52ec36d3da6ac7eb72 | b49d539cccbaec47bff93e724f4a613e81c0f0e3 | 2파일 선별 삽입 성공 |

실제 #5522/#5588 IMPORT_MISSING_DEPENDENCY_STOP. 과거 [#4871](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/4871) insert-only 선례와 #5592/#5596 하위 호환, #5599 4-anchor 7줄 삽입으로 성공. 설치 영수증상 보호 상태/Workflow 활성 여부 UNVERIFIED 유지. Main 전체 파일로 운영 local-cycle 교체 금지. #5600의 실제 설치와 이후 공개 READY는 서로 다른 증거이며 이전 503의 단일 근본 원인까지 확정하지 않는다.

| Run | 관측 결과 | Artifact ID |
|---|---|---|
| [47029989178](https://github.com/ansqhd5774-Choi/zgmini/actions/runs/47029989178) | #1852 CNN 1D 실측; Nasdaq 미관측 | 원본 Run 참조 |
| [47030821756](https://github.com/ansqhd5774-Choi/zgmini/actions/runs/47030821756) / [47031389691](https://github.com/ansqhd5774-Choi/zgmini/actions/runs/47031389691) | 초기 Nasdaq 503 | 원본 Run 참조 |
| [47035229362](https://github.com/ansqhd5774-Choi/zgmini/actions/runs/47035229362) | #1856 503 | 15684843076 |
| [47041777011](https://github.com/ansqhd5774-Choi/zgmini/actions/runs/47041777011) | #1858 503 | 15686989710 |
| [47060603140](https://github.com/ansqhd5774-Choi/zgmini/actions/runs/47060603140) | #1866 최초 READY, 22.5/250, 치수 delta 0 | 원본 Run 참조 |
| [47131541468](https://github.com/ansqhd5774-Choi/zgmini/actions/runs/47131541468) | 이전 복수 plot 차이 -2/+4 px (역사) | 원본 Run 참조 |
| [47141296203](https://github.com/ansqhd5774-Choi/zgmini/actions/runs/47141296203) | #1877 단일 plot 일치, 복수 Line 2/extrema 0 | 15744748314 |
| [47152329142](https://github.com/ansqhd5774-Choi/zgmini/actions/runs/47152329142) | #1878 병합 전 32일 날짜별 API 점검 | 15750451779 |
| [47153702593](https://github.com/ansqhd5774-Choi/zgmini/actions/runs/47153702593) | #1879 3/3 SUCCESS, 실제 날짜/READY | 15750631456 |
| [47156432382](https://github.com/ansqhd5774-Choi/zgmini/actions/runs/47156432382) | #1882 실제 1W 시작선 관측 SUCCESS | 15751217682 |

최종 증거 Job 144431605620: 모바일390 plotX=8, USA/Nasdaq startX=8/8; PC1440 plotX=28, startX=28/28. leadingDelta=0, 두 시리즈 각각 M 명령 1개, extremaCount=0. 1W 모바일 blue path M8,50.662L62,51.472L89,52.498L116,52.822L143,51.85; PC M28,99.372L147,101.232L206.5,103.588L266,104.332L325.5,102.1. 이미지 artifact 보존, 직접 픽셀 열람 주장하지 않음. #1881 PR 3/3, Main push 5/5; #1882 정확 HEAD 1d038e81690d0ea8203626d7f06bb714f11324bc PR 4/4. 증거 원본 [#1881 완료 댓글](https://github.com/ansqhd5774-Choi/zgmini/pull/1881#issuecomment-7385803204), [#1882 완료 댓글](https://github.com/ansqhd5774-Choi/zgmini/pull/1882#issuecomment-7385804336).

## 5. 본체 PR 전체 확인 목록 (직접 개발 17건)

| PR | 변경 범위 | 상태/merge SHA |
|---|---|---|
| [#1846](https://github.com/ansqhd5774-Choi/zgmini/pull/1846) | R1 후보 폐기, ETF-only R2 산식/공개 reader/공통 paid archive | 병합 [b04d8bb1](https://github.com/ansqhd5774-Choi/zgmini/commit/b04d8bb1992b6a05d937dba924f49345e31c69af) |
| [#1848](https://github.com/ansqhd5774-Choi/zgmini/pull/1848) | 기존 USA 카드·차트 크기 보존 | 병합 [98d35bcb](https://github.com/ansqhd5774-Choi/zgmini/commit/98d35bcb663a6b08db23aa60c0e06a88efebd5dc) |
| [#1849](https://github.com/ansqhd5774-Choi/zgmini/pull/1849) | 6개 기간 rail 유지, Nasdaq 1D 비활성 | 병합 [fa10752a](https://github.com/ansqhd5774-Choi/zgmini/commit/fa10752ad87c17095b1f8de05ae80559c2033d4f) |
| [#1851](https://github.com/ansqhd5774-Choi/zgmini/pull/1851) | 운영 Core 전체 교체 철회, 기존 paid hooks 재사용 | 병합 [47b3128a](https://github.com/ansqhd5774-Choi/zgmini/commit/47b3128a16f23eb19fab819bac11e2600bcf095b) |
| [#1853](https://github.com/ansqhd5774-Choi/zgmini/pull/1853) | 기존 운영 관측기에 API/치수 관측 | 병합 [a1a378fd](https://github.com/ansqhd5774-Choi/zgmini/commit/a1a378fdde361feda123786acd05e992ebde6a28) |
| [#1855](https://github.com/ansqhd5774-Choi/zgmini/pull/1855) | stock 실패와 저장 ETF 계산 격리 | 병합 [7a6e1f2c](https://github.com/ansqhd5774-Choi/zgmini/commit/7a6e1f2c158cc4c169fb2eef270ac7d03282b8de) |
| [#1857](https://github.com/ansqhd5774-Choi/zgmini/pull/1857) | 기존 Core Nasdaq 결과 보호 checkpoint 보존 | 병합 [b503d1bd](https://github.com/ansqhd5774-Choi/zgmini/commit/b503d1bd0ea0d4cc4568cfd1a29632a2f13c3a25) |
| [#1859](https://github.com/ansqhd5774-Choi/zgmini/pull/1859) | 최초 결측 구간 기아 방지, targetDates | 병합 [5c498117](https://github.com/ansqhd5774-Choi/zgmini/commit/5c49811753f4107fb8f1ef7ca530d31cae535b83) |
| [#1864](https://github.com/ansqhd5774-Choi/zgmini/pull/1864) | 사전검사 결과 기존 Core 원장 전달 | 병합 [b49d539c](https://github.com/ansqhd5774-Choi/zgmini/commit/b49d539cccbaec47bff93e724f4a613e81c0f0e3) |
| [#1867](https://github.com/ansqhd5774-Choi/zgmini/pull/1867) | 초기 다중 선택 설계, #1869/#1873 대체 | 미병합 종결(후속 대체) |
| [#1869](https://github.com/ansqhd5774-Choi/zgmini/pull/1869) | 검증된 섹터 LineChart 재사용 | 병합 [ddd33063](https://github.com/ansqhd5774-Choi/zgmini/commit/ddd33063b4c1b2f2e3f9343083343185d9690973) |
| [#1873](https://github.com/ansqhd5774-Choi/zgmini/pull/1873) | 최소 한 시장 선택 유지/READY fallback | 병합 [d338d8d3](https://github.com/ansqhd5774-Choi/zgmini/commit/d338d8d3fea5d6fcdcd04be7f25aa9dbac71820e) |
| [#1874](https://github.com/ansqhd5774-Choi/zgmini/pull/1874) | 초기 관측 정렬, #1875 등 후속 대체 | 미병합 종결(후속 대체) |
| [#1875](https://github.com/ansqhd5774-Choi/zgmini/pull/1875) | 공통 plot geometry 정렬 | 병합 [15bad505](https://github.com/ansqhd5774-Choi/zgmini/commit/15bad505ee543a4ce28bd35895bdaf50a4dc5d9d) |
| [#1878](https://github.com/ansqhd5774-Choi/zgmini/pull/1878) | embeddedMarket에만 connectNulls 실선 연결 | 병합 [85624223](https://github.com/ansqhd5774-Choi/zgmini/commit/856242231824c06fd552526ac5c503280920d576) |
| [#1881](https://github.com/ansqhd5774-Choi/zgmini/pull/1881) | 1W 첫 결측 때 직전 실측 행 포함 | 병합 [4ca103f5](https://github.com/ansqhd5774-Choi/zgmini/commit/4ca103f50529abf9369f36678585a4af4048f73f) |
| [#1882](https://github.com/ansqhd5774-Choi/zgmini/pull/1882) | 기존 운영 관측기에 1W 실제 SVG 시작 좌표 기록 | 병합 [3b47b296](https://github.com/ansqhd5774-Choi/zgmini/commit/3b47b296aaf5bf989d13a1078df2fe46b6113205) |

## 6. 본체 Issue 목록 (직접·연계 9건)

| Issue | 범위 | 조회 당시 상태 |
|---|---|---|
| [#1854](https://github.com/ansqhd5774-Choi/zgmini/issues/1854) | 최초 실데이터 계산·게시 원본; 공개 READY 완료, 보호 내부 원장 미회수 | OPEN |
| [#1852](https://github.com/ansqhd5774-Choi/zgmini/issues/1852) | 기존 CNN 검사 성공; Nasdaq 미관측 | CLOSED |
| [#1856](https://github.com/ansqhd5774-Choi/zgmini/issues/1856) | 설치 이후 503 관측; 요청 종료 | CLOSED |
| [#1858](https://github.com/ansqhd5774-Choi/zgmini/issues/1858) | 503 재관측; 요청 종료 | CLOSED |
| [#1863](https://github.com/ansqhd5774-Choi/zgmini/issues/1863) | PENDING != READY CI 사건; #1844 분리 | CLOSED |
| [#1865](https://github.com/ansqhd5774-Choi/zgmini/issues/1865) | 동 CI 사건; 운영 원인 단정 금지 | CLOSED |
| [#1866](https://github.com/ansqhd5774-Choi/zgmini/issues/1866) | 최초 공개 READY 250점, 22.5 | CLOSED |
| [#1877](https://github.com/ansqhd5774-Choi/zgmini/issues/1877) | 단일 치수·복수 Line 2개 확인 | CLOSED |
| [#1879](https://github.com/ansqhd5774-Choi/zgmini/issues/1879) | 1878 이후 실제 운영 조회 및 날짜 증거 | CLOSED |

공통 기반 참조: [#1820 W06 완료 정본](https://github.com/ansqhd5774-Choi/zgmini/pull/1820), [#1844 CI 분리](https://github.com/ansqhd5774-Choi/zgmini/pull/1844), [#1811 고정 실행](https://github.com/ansqhd5774-Choi/zgmini/pull/1811), [#1813 실제 성공](https://github.com/ansqhd5774-Choi/zgmini/issues/1813), [#1845 CI 원본](https://github.com/ansqhd5774-Choi/zgmini/issues/1845). 해당 선행 W06 전체 사업을 Nasdaq 신규 범위로 합산하지 않는다.

## 7. PC 제어 PR 목록 (직접·호환 16건)

| PR | 변경 범위 | 상태/merge SHA |
|---|---|---|
| [#5519](https://github.com/ansqhd5774-Choi/zgmini-pc-control/pull/5519) | 5파일 A 조회 범위 | 병합 [e097a923](https://github.com/ansqhd5774-Choi/zgmini-pc-control/commit/e097a923548e6e9d918e787ccb5afa909d9307ff) |
| [#5521](https://github.com/ansqhd5774-Choi/zgmini-pc-control/pull/5521) | 5파일 준비 효과 | 병합 [fcaa70d8](https://github.com/ansqhd5774-Choi/zgmini-pc-control/commit/fcaa70d8fbe225a98cbf2d6a3458a530ee119542) |
| [#5525](https://github.com/ansqhd5774-Choi/zgmini-pc-control/pull/5525) | 6파일 A 조회 범위, Core 보존 | 병합 [a00a6b45](https://github.com/ansqhd5774-Choi/zgmini-pc-control/commit/a00a6b45ed2958db54151c1925dc2257e0fe9519) |
| [#5528](https://github.com/ansqhd5774-Choi/zgmini-pc-control/pull/5528) | 6파일 설치 효과 | 병합 [a006cd13](https://github.com/ansqhd5774-Choi/zgmini-pc-control/commit/a006cd13cef711873b971a63551a9f4aaec1a401) |
| [#5548](https://github.com/ansqhd5774-Choi/zgmini-pc-control/pull/5548) | 1파일 격리 preimage | 병합 [09395d71](https://github.com/ansqhd5774-Choi/zgmini-pc-control/commit/09395d71704b29d6a56dfdd0d51a3baa1a01f12f) |
| [#5552](https://github.com/ansqhd5774-Choi/zgmini-pc-control/pull/5552) | 1파일 격리 설치 효과 | 병합 [7a93a809](https://github.com/ansqhd5774-Choi/zgmini-pc-control/commit/7a93a8095507dd29ddc102b7fd543feeca4e60ca) |
| [#5557](https://github.com/ansqhd5774-Choi/zgmini-pc-control/pull/5557) | checkpoint 1파일 preimage | 병합 [53c279e5](https://github.com/ansqhd5774-Choi/zgmini-pc-control/commit/53c279e5ff0637d50d3248b04a4dd39554d7c07c) |
| [#5560](https://github.com/ansqhd5774-Choi/zgmini-pc-control/pull/5560) | checkpoint 설치 효과 | 병합 [9ba9670f](https://github.com/ansqhd5774-Choi/zgmini-pc-control/commit/9ba9670fcefc21075ad126cdfd053599516d054f) |
| [#5564](https://github.com/ansqhd5774-Choi/zgmini-pc-control/pull/5564) | 보호 core-status 조회 소스 | 병합 [2c8a384f](https://github.com/ansqhd5774-Choi/zgmini-pc-control/commit/2c8a384f51d551fa47057fb60ca7c48aa226f682) |
| [#5572](https://github.com/ansqhd5774-Choi/zgmini-pc-control/pull/5572) | 2파일 missing-range preimage | 병합 [dd149dbf](https://github.com/ansqhd5774-Choi/zgmini-pc-control/commit/dd149dbfeca8de93f340e77eaa453bf66b365417) |
| [#5575](https://github.com/ansqhd5774-Choi/zgmini-pc-control/pull/5575) | 2파일 missing-range 효과 | 병합 [8c5017fe](https://github.com/ansqhd5774-Choi/zgmini-pc-control/commit/8c5017fe43d31a3ede81dbeebbb7254f35a02619) |
| [#5585](https://github.com/ansqhd5774-Choi/zgmini-pc-control/pull/5585) | Core outcome preimage | 병합 [1fdd7706](https://github.com/ansqhd5774-Choi/zgmini-pc-control/commit/1fdd77069af4be13087ea640904bda1f01885d18) |
| [#5587](https://github.com/ansqhd5774-Choi/zgmini-pc-control/pull/5587) | Core outcome 전체 교체 효과(실패 이력 #5588) | 병합 [5d5441a7](https://github.com/ansqhd5774-Choi/zgmini-pc-control/commit/5d5441a7555a324af7678efa50142c5af497d839) |
| [#5592](https://github.com/ansqhd5774-Choi/zgmini-pc-control/pull/5592) | 공통 최소 삽입/의존성 진단 호환 | 병합 [f3d955ab](https://github.com/ansqhd5774-Choi/zgmini-pc-control/commit/f3d955abef0780dfc75e0bf199df10daa1cdbc0e) |
| [#5596](https://github.com/ansqhd5774-Choi/zgmini-pc-control/pull/5596) | 결정적 삽입 준비 호환 | 병합 [45090e3b](https://github.com/ansqhd5774-Choi/zgmini-pc-control/commit/45090e3b7458ded44a9197e9a075b2a126f0d7c8) |
| [#5599](https://github.com/ansqhd5774-Choi/zgmini-pc-control/pull/5599) | Core 4-anchor 7줄 insert-only 효과 | 병합 [3faf3c25](https://github.com/ansqhd5774-Choi/zgmini-pc-control/commit/3faf3c253e2f68d87eec40a81a655899b06ec531) |

## 8. PC 제어 Issue 목록 (직접·연계 18건)

| Issue | 범위 | 조회 당시 상태 |
|---|---|---|
| [#5515](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5515) | 초기 paid inventory PASS 요약만, 세부 미회수 | OPEN |
| [#5520](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5520) | 5파일 preimage A PASS | CLOSED |
| [#5522](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5522) | 5파일 prepare IMPORT_MISSING_DEPENDENCY_STOP | CLOSED |
| [#5526](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5526) | 6파일 preimage A | CLOSED |
| [#5530](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5530) | 6파일 독립 B 설치 성공 | CLOSED |
| [#5538](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5538) | postinstall core-status PASS, SUMMARY_ONLY | OPEN |
| [#5543](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5543) | 보호 상세 원장 회수 지원 | OPEN |
| [#5549](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5549) | 독립 A PASS이나 기존 B 입구와 비호환 | CLOSED |
| [#5550](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5550) | 기존 ordinary A preimage | CLOSED |
| [#5553](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5553) | 1파일 stock 격리 설치 성공 | CLOSED |
| [#5558](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5558) | checkpoint preimage | CLOSED |
| [#5559](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5559) | 공통 상세 회수 담당, 타 경고 독립 범위 | OPEN |
| [#5561](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5561) | checkpoint 1파일 설치 성공 | CLOSED |
| [#5574](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5574) | missing-range preimage | CLOSED |
| [#5576](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5576) | missing-range 2파일 설치 성공 | CLOSED |
| [#5586](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5586) | Core outcome preimage | CLOSED |
| [#5588](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5588) | 전체 교체 IMPORT_MISSING_DEPENDENCY_STOP | CLOSED |
| [#5600](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5600) | 2파일 선별/insert-only 설치 성공 | CLOSED |

기존 공통 병목 [#5513](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5513) 및 insert-only 선례 [#4871](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/4871) 참조. 원본 [#1854 전체 댓글](https://github.com/ansqhd5774-Choi/zgmini/issues/1854)에는 각 설치 source/effect/manifest hash와 정확한 순서, 실패 및 성공 영수증이 보존돼 있다. 보호 결과 회수 #5543/#5559와 원본 조회 #5515/#5538은 상태를 바꾸지 않는다. 관련 여부는 Nasdaq/W06 검색, #1846 및 #1854 원본 댓글의 명시 참조, 최신 Main/PR 소스 대조에 근거한다. 검색에 노출되지 않은 다른 사건까지 완전 포괄한다고 단정하지 않는다.

## 9. 다우·러셀 재사용 계획 (미착수)

1. 현행 Nasdaq 순수 ETF 산식, 등록 구조, 기존 paid archive와 UI 선택 계약을 참조. 다우·러셀 실제 benchmark/대체 ETF·가중치 및 공개 권리를 사용자 승인된 정의로 확정; Nasdaq의 ETF 및 revision을 그대로 복사해 다른 지수라고 게시하지 않는다.
2. 승인된 기존 저장소에서 해당 ETF/거래일/영수증 범위 확인. 40-file 공통 한도·stock 우선·실패 격리 유지. 새 Scheduler/Workflow/DB 추가 금지.
3. 저장 데이터 기반 계산·private readback·시장별 공개 key/계보·D1 CAS 및 GET 설계. 기존 Nasdaq 및 CNN 결과 보존.
4. READY일 때 기존 selector 활성화, 단일/복수/1W 시작선 및 모든 기간 공통 코드 재사용. 일봉뿐이면 1D 비활성.
5. 기존 CI와 공개 read-only 실제 화면 및 운영 evidence 재사용. 검증되지 않은 운영 원장·배포 ID·공급자 권리는 미확인으로 분리. 기존 #1854 보호 결과 회수 지원만 공통 담당자와 연결; 원본 설치/조회 재실행 금지.
