# 다우 공포·탐욕 개발 원장

## 2026-12-04 사용자 지시 — 현행 완료 기준 정정 (이 절 우선)

나스닥 완료 원장과 동일하게 **공개 기능 완료와 내부 증거 회수를 분리**한다. 아래 기존 계획/진행률 5/10·대기 순서는 역사 기록이며 현행 필수 단계가 아니다.

- 공개 기능 개발·운영 적용: COMPLETE. #1886 Main 병합 및 CI 4/4, #5651 6파일 실제 설치, #1895 Run 47174493998 HTTP200 READY 24.2/250 및 390/1440 화면 70관측 성공을 재사용한다. 공개 기능 완료율 100%.
- 추가 Controller 갱신(#68/#5657), 판독기 운영 해시, 보호 원장 재조회, 별도 753일 원자료 재검증·경험적 민감도·최초 D1 CAS 직접 영수증·정확 deployment ID 확보는 #1884 공개 기능 종료의 선행조건에서 제외한다. 기존 #5543에 미확인 증거를 남긴다. 원자료/이용권·직접 D1 검증을 PASS로 변경하지 않는다.
- 기존 승인된 데이터 이용권, 산식, runtime 저장 검증·CAS/readback, 보안 및 공개 계약은 변경하지 않는다. 실제 원자료 재검증, 계산·설치·게시 재실행, 새 전용 검증기/Workflow/DB/수집기, 공용 갱신 반복 조회 금지. 실제 새 오류나 상충 증거가 발생하면 해당 범위만 별도로 해결한다.
- 남은 기능 담당 작업은 이 정정의 원격 반영과 #1884 종료뿐이다. 공통 진단의 실제 인수/완료는 추정하지 않는다. 러셀도 동일한 성공 경로와 완료 범위만 재사용한다.


원본 Issue: https://github.com/ansqhd5774-Choi/zgmini/issues/1884

## 목표
나스닥 완료 원장 기반 다우(DJIA) ETF-only 공포·탐욕 개발 및 적용. [나스닥 정본](https://github.com/ansqhd5774-Choi/zgmini/blob/codex/w06-nasdaq-fear-greed-completion-20261204/docs/W06_NASDAQ_FEAR_GREED_COMPLETION_20261204.md)의 검증된 계산/수집/게시/UI/설치 경로를 재사용한다. 기준 Main 3b47b296aaf5bf989d13a1078df2fe46b6113205; 작업 브랜치 codex/w06-dow-fear-greed-20261204. 나스닥·CNN·러셀의 기존 값/산식/선택/공개 상태는 변경하지 않는다.

## 산식 후보 (다우 전용 R1, 아직 확정/실자료 검증 전)
DIA(다우 30 가격가중 추종), EDOW(동일가중 다우 30), DJD(배당수익률 가중 다우), IEF(7~10년 미국 국채). ETF-only 방식 및 7요인 가중치 20/15/15/15/15/10/10, 125/252/20/252 거래일 기준 재사용 후보.
- momentum DIA / 125일 평균 -1; priceStrength DIA 252일 범위 위치; volumePressure DIA 20일 방향별 ETF 거래량; participationProxy EDOW/DIA 20일 상대수익률; realizedVolatility DIA 20일 연율화 로그수익률 변동성(역방향); riskAppetite DIA/DJD 20일 상대수익률(배당 성향 대비 위험선호 대리값, 성장주 직접 측정 아님); safeHaven DIA/IEF 20일 상대수익률.
- 최초 504거래일, 250점 753거래일. 분할조정 종가(배당 미반영) 및 ETF 거래량. 기존 Nasdaq riskAppetite QQQJ/QQQ를 다우에 그대로 복제하지 않음; 후보의 배당락/중복요인 민감도와 실제 자료 적합성 평가 후 확정.
- 공식 ETF 근거: [DIA](https://www.ssga.com/us/en/intermediary/etfs/state-street-spdr-dow-jones-industrial-average-etf-trust-dia), [EDOW](https://www.ftportfolios.com/retail/Etf/Etfsummary.aspx?Ticker=EDOW), [DJD](https://www.invesco.com/us/en/financial-products/etfs/invesco-dow-jones-industrial-average-dividend-etf.html), [IEF](https://www.ishares.com/us/products/239456/ishares-7-10-year-treasury-bond-etf-ief).
- 실제 4종 유료 저장 영수증과 기간/권리 아직 미확인. 기존 이용권 원장 및 구매 날짜 범위 확인. 무료 입력/누락 값 합성/미확인 데이터 게시 금지.

## 작업 원장
- [x] 1. 나스닥 원장·현행 ETF 모델·권리 대장 확인 및 다우 후보 정의
- [ ] 2. 기존 승인 유료 ETF archive의 4종 753세션 실자료 재고/영수증 확인 (원자료 재수집 전 기존 재고 확인)
- [ ] 3. 다우 산식 적합성 시뮬레이션 및 확정, 시장별 독립 revision
- [ ] 4. 기존 모델의 시장별 설정 확장, Nasdaq 회귀·결측·경계 테스트
- [ ] 5. 기존 공용 Core/40파일 한도 및 저장 reader 재사용, D1 별도 key CAS/readback 및 API
- [ ] 6. READY 조건 다우 UI 활성화, 단일/복수 및 1W 경계 공통 처리, 1D 비활성
- [ ] 7. 기존 CI 및 Main 병합
- [ ] 8. 기존 A preimage→B 선별 설치(필요시 insert-only), 실제 250점 계산 및 공개 게시
- [ ] 9. 실제 운영 D1/GET/PC·모바일 390/1440, 세 시장 선택 조합/기간/실선 확인
- [ ] 10. 최종 원장/관련 이슈·PR 정리 및 종료

## 보호 원칙
신규 전용 수집기/Task/DB table/Workflow/전역 Gate 없음. 승인된 기존 paid archive와 단일 공유 40-file 예산 사용; 날짜별 archive는 모든 ETF가 공유하므로 시장마다 중복 다운로드 금지. 기존 Nasdaq의 정상 기능·공통 Core 반환 및 예외를 보존. 운영 local-cycle Main 전체 덮어쓰기 금지; 나스닥 #5522/#5588 STOP과 #5600 insert-only 성공 선례 재사용. 기존 W06 공식 fixed-workflow-run 관측 이용, 동일 실행 중복 금지. #1854 보호 내부 원장 회수 미확인과 별개의 다우 작업이며 해당 작업을 강제 선행조건으로 만들지 않는다. 현재 진행률 1/10(10%); 제품 코드, 운영 설치/게시 미실행.

## 실행 정본 R2 — 나스닥 실성공 경로를 재사용하는 상세 작업 지시 (2026-12-04 KST)

상단 10단계의 순서/완료 정의를 아래로 구체화한다. 과거 성공 증거는 재사용할 계약의 근거이지 다우 신규 작업의 PASS가 아니다. 모든 신규 source/hash/ID는 실행 시 실제 값으로 확정한다. 아래 JSON의 `<...>`는 작성 위치를 나타내는 비실행 템플릿이다. 옛 요청을 복사하여 재실행하지 않는다.

### 1. 작업 시작 및 기준 고정 — 완료 (1/10)
- 본체 Main 3b47b296aaf5bf989d13a1078df2fe46b6113205, Nasdaq archive `fc8306fecc4263b17f32e39a89484122babe0c03`의 [완료·재사용 원장](https://github.com/ansqhd5774-Choi/zgmini/blob/fc8306fecc4263b17f32e39a89484122babe0c03/docs/W06_NASDAQ_FEAR_GREED_COMPLETION_20261204.md). 이 원장의 본체 PR 17/Issue 9, 제어 PR 16/Issue 18 및 선례를 전체 참고한다.
- 기존 [#1846 ETF R2](https://github.com/ansqhd5774-Choi/zgmini/pull/1846), [#1851 공통 paid hook](https://github.com/ansqhd5774-Choi/zgmini/pull/1851), [#1869 공용 차트](https://github.com/ansqhd5774-Choi/zgmini/pull/1869), [#1881 주간 경계](https://github.com/ansqhd5774-Choi/zgmini/pull/1881)의 실제 소스를 출발점으로 한다. 브랜치와 Main drift 비교 후 필요한 최소 파일만 수정한다.
- 산식/공급자 권리: [AGENTS.md](https://github.com/ansqhd5774-Choi/zgmini/blob/main/AGENTS.md), [API_SOURCE_RIGHTS_REGISTRY.md](https://github.com/ansqhd5774-Choi/zgmini/blob/main/docs/API_SOURCE_RIGHTS_REGISTRY.md). 기존 유료 아카이브의 구매 날짜·허용된 파생 점수 이용권 재사용. 무료 공개 거절에 대한 반복 문의, 신규 공급자/구매, 원가격 공개 금지.

### 2. 저장 ETF 자료 확보 — 기존 자료 우선, 실자료 미확인
정확한 소스 경로:
- [marketparquet-paid-store.mjs](https://github.com/ansqhd5774-Choi/zgmini/blob/3b47b296aaf5bf989d13a1078df2fe46b6113205/scripts/pc-writer/marketparquet-paid-store.mjs): `paidDates(base,'etf_daily')`, `readPaidEtfSeries(base,{symbols,dates})`, `collectPaidDaily`.
- [etf-market-fear-greed-stored-r2.mjs](https://github.com/ansqhd5774-Choi/zgmini/blob/3b47b296aaf5bf989d13a1078df2fe46b6113205/scripts/pc-writer/etf-market-fear-greed-stored-r2.mjs): `planPaidEtfMarketHistory`, `calculateStoredEtfMarketHistory`, `backfillPaidEtfMarketHistory` 및 기존 완료 거래일 달력. 현재 Nasdaq 기본 market을 유지하면서 Dow 인수를 전달할 후보.
- 운영 승인 PC sourceRoot: `projects/zgmini-earnings-history-pc-release`, 실제 root/base는 승인 runtime 설정에서 조회. Windows 경로 추정·Main 전체 동기화 금지.
- 최근 완료 거래일을 기준으로 753개 거래일을 계산한다(최초 504). 2025-01-09 예외 유지. 4개 ETF는 날짜별 공용 etf_daily 파일을 읽는다. 날짜별 영수증 SHA256, source=MARKETPARQUET_PAID, priceMode=SPLIT_ADJUSTED_DAILY_CLOSE, 중복 없는 날짜/유효 close·volume 검증. 각 종목의 missingDates/missingSymbols 및 753일 연속성을 집계한다.
- 기존 archive가 753일 모두 존재한다면 공급자 신규 호출 0. 실제 누락 날짜가 있을 때에만 현재 공용 수집기의 targetDates 및 365일 manifest 분할 사용. 파일 수 예산은 stock 우선 소비 후 남은 최대 40파일/회이며 ETF 날짜 단위로 1회 공유한다. Nasdaq와 Dow에 별도 40파일 부여 금지. 날짜 파일 내부 특정 ETF가 누락된 경우 동일 파일 무조건 재다운로드하거나 다른 원가격 합성 금지: 기존 paid receipt/실제 provider 제공 여부 진단.
- 나스닥 성공 소스: [#1859](https://github.com/ansqhd5774-Choi/zgmini/pull/1859) Main 5c49811753f4107fb8f1ef7ca530d31cae535b83 → [제어 #5576](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5576) 2파일 설치. 첫 결측 연속구간 반복으로 이후 구간 정체되는 방식 금지.
- 운영 읽기 경로: 기존 인증된 `core-status` 및 승인된 저장 reader/보호 원장. [제어 #5515](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5515), [#5538](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5538)는 실제 조회 PASS이나 SUMMARY_ONLY, 전체 기간 및 ETF별 재고 원격 회수 성공이 아니다. 따라서 이 요청을 반복하지 않으며 그것만으로 Dow 753일 존재를 가정하지 않는다. [제어 #5564](https://github.com/ansqhd5774-Choi/zgmini-pc-control/pull/5564)의 Nasdaq 보호 조회 소스와 [#5543](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5543)/[#5559](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5559) 공통 회수 계약이 현재 실제 지원하는 데이터만 재사용한다. Dow 4종 전체 재고가 기존 허용 반환 범위에 없다면 해당 관측값만 UNVERIFIED로 남겨 원담당의 승인된 PC 내부 reader에서 확인한다. 신규 임의 command/원문 외부 반출 금지. 별도로 순수 산식 fixture 및 소스 설계는 진행 가능하며 공통 원장 전체 회수를 전역 선행조건으로 만들지 않는다.
- 완료 증거: 실제 날짜/ETF별 유효 건수와 결측, 구매 범위·receipt 검증 결과. 실제 확인 없이 753/753 PASS 또는 수집 필요로 단정 금지.

### 3. 산식 확정 및 시뮬레이션 — 후보 검증
- 기존 [lib/etf-market-fear-greed-r2.mjs](https://github.com/ansqhd5774-Choi/zgmini/blob/3b47b296aaf5bf989d13a1078df2fe46b6113205/lib/etf-market-fear-greed-r2.mjs)의 `computeEtfMarketRaw`, `normalizeEtfMarketScore`, `calculateEtfMarketHistory`, `requiredEtfSessions` 재사용. 산식 후보 DIA/EDOW/DJD/IEF와 상단 7요인 기준.
- 현행 Nasdaq riskAppetite=relative(growth,large)이므로 Dow는 그 필드에 DJD를 그대로 넣어 부호가 뒤집히지 않도록 설계한다. 시장별 명시 numerator/denominator 설정(또는 동일 의미의 작은 분기)으로 DIA/DJD 방향을 표현하며 Nasdaq의 QQQJ/QQQ는 그대로 보존한다. distinct symbols는 4개. Dow revision 후보 DOW_ETF_FG_R1, Nasdaq revision NASDAQ_ETF_FG_R2 유지.
- 동일 252일 raw window, 직전 252개 raw percentile(동률 half rank, 변동성 방향 반전), 동일 가중치 및 소수 1자리. 배당 미반영 split-adjusted close의 배당락 영향과 배당성향·상대강도 요인 상관성 확인. 대리지표임을 명확히 한다. 현재 선택은 후보이며 실제 데이터 검증/정의 확정 전 운영 게시 금지.
- 기존 [tests/nasdaq-fear-greed-candidate-r1.test.mjs](https://github.com/ansqhd5774-Choi/zgmini/blob/3b47b296aaf5bf989d13a1078df2fe46b6113205/tests/nasdaq-fear-greed-candidate-r1.test.mjs) 확장: 입력 독립성, 방향성, 동률·0/100, warm-up 503/504/753, 누락 날짜/종목/무효 값, 미래일 제외, 과거 값 재작성 방지. Nasdaq 원본 출력 exact parity. fixture는 실데이터 백테스트와 구분.
- 완료 증거: 다우 정의 확정, 순수 함수 테스트/실제 입력 결과와 누락 상태, 기존 Nasdaq 비교 PASS.

### 4~5. 공통 계산·저장·게시 확장 — 후보 설계
- 순수 registry에 시장별 symbol/revision 추가; 기존 default Nasdaq과 호출자 반환 계약 불변. 기존 stored adapter에 market 전달, 753일 날짜 공유, one backfill per Core cycle, 동일 영수증 재사용. [#1855](https://github.com/ansqhd5774-Choi/zgmini/pull/1855) finally/예산 null에서도 저장 계산 허용, [#1857](https://github.com/ansqhd5774-Choi/zgmini/pull/1857) checkpoint, [#1859](https://github.com/ansqhd5774-Choi/zgmini/pull/1859) targetDates, [#1864](https://github.com/ansqhd5774-Choi/zgmini/pull/1864) nonblocking Core outcome 개선을 기본 소스로 삼는다.
- [us-breadth-paid-r2-cycle.mjs](https://github.com/ansqhd5774-Choi/zgmini/blob/3b47b296aaf5bf989d13a1078df2fe46b6113205/scripts/pc-writer/us-breadth-paid-r2-cycle.mjs) 기존 paid Core hook에서 시장별 실패 격리. Dow 계산 오류가 Nasdaq 계산, 기존 US return/throw 또는 Core 종료 상태를 바꾸지 않도록 한다. 기존 Core/공용 archive/40-file budget 유지. 새 독립 Task/Workflow/DB schema 금지.
- [etf-market-fear-greed-cycle-r2.mjs](https://github.com/ansqhd5774-Choi/zgmini/blob/3b47b296aaf5bf989d13a1078df2fe46b6113205/scripts/pc-writer/etf-market-fear-greed-cycle-r2.mjs)의 checkApprovedPcRuntime → exact preimage → calculateStoredEtfMarketHistory → private immutable byte readback → D1 CAS/readback을 공유. `runPaidEtfNasdaqCycle` 기존 외부 호출 이름과 의미 보존. 시장별 key 및 revision 분리, 기존 Nasdaq key/history 손대지 않는다.
- Dow 신규 후보 (아직 미구현): private `marketparquet-paid/derived/dow-etf-r1-<sha256>.json`, checkpoint `marketparquet-paid/dow-last-run.json`, 기존 Core report.dow 안전 상태. D1 기존 `public_feed_snapshots_v1`의 kind=output, feed_key=`fear-greed:dow:etf-r1`, snapshot_key=current, schema=`ZGMINI_DOW_ETF_FG_PUBLIC_V1`, revision=`DOW_ETF_FG_R1`. 기존 [worker/nasdaq-fg-public-r1.mjs](https://github.com/ansqhd5774-Choi/zgmini/blob/3b47b296aaf5bf989d13a1078df2fe46b6113205/worker/nasdaq-fg-public-r1.mjs) 공개 검증 계약을 공유/최소 확장하고 기존 Nasdaq export 보존. 신규 GET 후보 `app/api/fear-greed/dow/route.ts` → /api/fear-greed/dow; 기존 [Nasdaq route](https://github.com/ansqhd5774-Choi/zgmini/blob/3b47b296aaf5bf989d13a1078df2fe46b6113205/app/api/fear-greed/nasdaq/route.ts)처럼 저장 전용, no-store, 원가격/receipt/raw 데이터 미노출.
- 250/250 CANDIDATE, private SHA256 byte 일치 후에만 공개 후보. 같은/과거 날짜 preserve, 신규 날짜 정확 CAS, stored_at/body readback, unknown outcome 재시도 금지. 실제 READY가 아니면 503 UNAVAILABLE; stale 및 invalid 구분. 과거 Nasdaq 공개 결과는 그대로 보존. PUBLIC API 성공과 직접 D1 receipt/보호 원장 회수는 별도로 기록.
- 완료 증거: existing unit/contract regression, 기존 Nasdaq 상태/값 동일, 실제 운영 적용 전에는 소스 완료로만 기록.

### 6. UI 연결 — 이미 성공한 공통 렌더러 사용
- [market-selector.tsx](https://github.com/ansqhd5774-Choi/zgmini/blob/3b47b296aaf5bf989d13a1078df2fe46b6113205/app/fear-greed/usa/market-selector.tsx), [cnn-panel.tsx](https://github.com/ansqhd5774-Choi/zgmini/blob/3b47b296aaf5bf989d13a1078df2fe46b6113205/app/fear-greed/usa/cnn-panel.tsx), [sector-sentiment-chart.tsx](https://github.com/ansqhd5774-Choi/zgmini/blob/3b47b296aaf5bf989d13a1078df2fe46b6113205/components/sector-sentiment-chart.tsx)와 기존 단일 카드/period rail을 그대로 확장. Dow 초록 #22c55e 유지. 기존 4개 텍스트·색점, 균등 배치, 밝기로 선택 구분, 추가 장식 금지. Dow API READY일 때만 활성화, unavailable시 해당 선택만 제외하고 최소 1개 유지, Russell 비활성 유지. 일봉 시장 포함 시 1D 비활성.
- [#1848](https://github.com/ansqhd5774-Choi/zgmini/pull/1848)/[#1849](https://github.com/ansqhd5774-Choi/zgmini/pull/1849) 카드/6-button rail 유지 → [#1869](https://github.com/ansqhd5774-Choi/zgmini/pull/1869)/[#1873](https://github.com/ansqhd5774-Choi/zgmini/pull/1873) 개별 토글/최소 한 개 선택 → [#1875](https://github.com/ansqhd5774-Choi/zgmini/pull/1875) plot 정렬 → [#1878](https://github.com/ansqhd5774-Choi/zgmini/pull/1878) embeddedMarket connectNulls → [#1881](https://github.com/ansqhd5774-Choi/zgmini/pull/1881) 1W 실제 선행 행 → [#1882](https://github.com/ansqhd5774-Choi/zgmini/pull/1882) 운영 SVG 좌표 회수. 실패/미병합 #1867/#1874 대신 최종 병합 소스 사용.
- 단일 선택은 해당 시장 gauge/기간/최고·최저, 복수 선택은 기존 LineChart 중첩 및 극값 숨김. 비교 gauge는 기존 USA+Nasdaq 계약 유지, USA가 없는 복수 조합(Nasdaq+Dow)의 기준은 명시적이고 안정적으로 결정하여 확인. 세 개 시장 선택 조합 7개(USA, Nasdaq, Dow, USA+Nasdaq, USA+Dow, Nasdaq+Dow, USA+Nasdaq+Dow)를 검사. 실제 날짜 합집합, 1W 시작 행 보정, 중간 실선, 최신 미발표 점수 연장 금지. 정상 기간 및 섹터/테마 변경 금지.
- 완료 증거: 기존 CSS/geometry, 토글/READY/1D, 점수·기간·tooltip·극값 및 7개 조합 회귀.

### 7. CI와 Main 병합 — 기존 경로
- GitHub 변경 파일/정확 HEAD/remote main 비교, 기존 Node.js CI(ESLint/Build/Typecheck/Regression), CodeQL, Source Secret Scan 사용. 변경에 해당하는 기존 W06 관측만 사용. 일반 Mocked UI CI에 실제 신규 게시 여부를 전역 실패 조건으로 추가하지 않는다([#1844](https://github.com/ansqhd5774-Choi/zgmini/pull/1844) PENDING 분리 선례).
- PR exact HEAD PASS 및 scope 확인 후 병합. Main SHA와 main push 검사를 기록. [#1881](https://github.com/ansqhd5774-Choi/zgmini/pull/1881) CI 3/3·Main 5/5, [#1882](https://github.com/ansqhd5774-Choi/zgmini/pull/1882) 4/4 성공 선례. 병합과 운영 설치 및 공개 배포는 구분한다. Cloudflare Git integration 자동 배포 사용; direct Wrangler/다른 배포 브랜치 금지. 정확 deployment ID 미조회 시 명시.

### 8. 실제 Writer A→B 설치 — 최초부터 성공 경로 사용
기준은 Nasdaq의 성공한 `#5525 → #5526 → #5528 → #5530` 및 `#5585 → #5586 → #5599 → #5600`이다. 아래는 다우 신규 실행의 정확한 형식이며 아직 접수하지 않았다.

**8-A. 선별 원본 조회 명세 (제어 저장소)**

1. 본체 Main 병합 후 정확 candidate SHA 및 변경된 runtime 파일/의존성 closure를 확인한다. UI 전용 파일은 PC 설치 목록에 포함하지 않는다. 변경하지 않은 파일 재설치 없음. 제어 PR로 `approvals/writer-preimage/w06-dow-<scope>-<date>.json` 작성 후보. 실경로는 [#5525 정본](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/a00a6b45ed2958db54151c1925dc2257e0fe9519/approvals/writer-preimage/w06-nasdaq-etf-existing-hooks-20261203.json) 및 [#5585 정본](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/1fdd77069af4be13087ea640904bda1f01885d18/approvals/writer-preimage/w06-nasdaq-core-outcome-20261203.json)을 재사용. schema ZGMINI_WRITER_PREIMAGE_SCOPE_APPROVAL_V1, status APPROVED_A_READONLY, scope PC_WRITER_APPROVED_SOURCE_PREIMAGE, sourceRoot projects/zgmini-earnings-history-pc-release, files 실제 path와 A/M, allowOtherPaths=false.
2. 제어 PR CI 및 Main 반영 후 해당 명세 bytes의 SHA256을 산출. Git blob SHA1과 혼동 금지.
3. 제어 저장소 일반 Issue 제목 `pc-job`, 기존 계약의 `pc-job` 라벨을 사용. 실행된 성공 원본 [#5526](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5526), [#5550](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5550), [#5574](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5574), [#5586](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5586). 독립 A #5549는 PASS였지만 이 B 계약의 preimage 입구로 비호환이었으므로 같은 실수를 반복하지 않는다.

```json
{
  "schema": "ZGMINI_PC_JOB_V1",
  "requestId": "<new unique A request>",
  "chatId": "<Dow task identity>",
  "operation": "writer-install-preimage-readonly",
  "sourceRepository": "ansqhd5774-Choi/zgmini",
  "sourceBranch": "main",
  "sourceSha": "<exact merged candidate SHA>",
  "preimageManifestPath": "<merged Dow scope path>",
  "preimageManifestSha256": "<actual manifest SHA256>"
}
```

4. A 원본 댓글, 원격 JSON/TXT, requestId, actualExecutionSha, PASS 및 closed/label 계약 확인. #5586 실제 Run [47046540841](https://github.com/ansqhd5774-Choi/zgmini-pc-control/actions/runs/47046540841), actualExecutionSha 4b96d79b30e56e3f8afad146bf28ed1243f1fcd8, SUMMARY_ONLY. 보호 원본은 PC 내부에서 기존 준비기가 확인한다. 원격 요약으로 파일별 해시를 아는 척하지 않는다. 동일 A 효과 중복 실행 금지.

**8-B. 효과 명세 및 선별 설치**

5. 기존 `approvals/writer-effects/w06-dow-<scope>-<date>.json` 후보 작성. [#5599 실제 성공 효과 원문](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/3faf3c253e2f68d87eec40a81a655899b06ec531/approvals/writer-effects/w06-nasdaq-core-outcome-20261203.json) 재사용. schema ZGMINI_WRITER_B_PREPARATION_EFFECT_V1, status PREPARATION_ONLY, sourceRepository/sourceBranch, candidateSourceSha, preimageIssueNumber, preimageRequestId, preimageManifestPath/Sha256, preimageExecutionSha, files, protectedPaths. 실제 A와 정확 candidate 고정. 일반 A/M 교체는 afterSha256 정확 후보 bytes 필수.
6. **운영 local-cycle.mjs 전체 교체 금지.** Nasdaq #5522 및 #5588의 WRITER_B_IMPORT_MISSING_DEPENDENCY_STOP을 반복하지 않는다. 기존 paid hook 수정만으로 가능하면 local-cycle을 건드리지 않는다. 필요한 최소 연결은 기존 [#5592](https://github.com/ansqhd5774-Choi/zgmini-pc-control/pull/5592), [#5596](https://github.com/ansqhd5774-Choi/zgmini-pc-control/pull/5596), [#5599](https://github.com/ansqhd5774-Choi/zgmini-pc-control/pull/5599) 성공 계약의 candidateSha256 및 고유 anchor/position/text 삽입 목록을 사용. `afterSha256:null`은 결정적 삽입에만 허용되고 보호 A+candidate+삽입으로 준비 시 AFTER를 계산, 설치기에서 다시 해시 검증한다. 전체 교체/A의 null 금지. 기존 #5599의 4 anchors/7줄은 Nasdaq 역사이므로 문자 그대로 재삽입하지 않는다. 실제 운영 anchor 유일성, import closure 및 기존 변경 보존 검증.
7. 효과 PR의 CI/Main 및 실제 effect SHA256을 확인. 기존 독립 B 경로에서 제어 Issue 제목 `pc-writer-source-install`, 본문 다음 계약. 원본 [#5530](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5530), [#5553](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5553), [#5576](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5576), [#5600](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5600)의 요청/영수증 참조.

```json
{
  "schema": "ZGMINI_PC_WRITER_INDEPENDENT_B_REQUEST_V1",
  "requestId": "<new unique B request>",
  "chatId": "<Dow task identity>",
  "operation": "pc-writer-source-install",
  "controlRepository": "ansqhd5774-Choi/zgmini-pc-control",
  "preimageIssueNumber": "<actual closed compatible A issue number: integer>",
  "effectSha256": "<actual merged effect SHA256>"
}
```

8. 실제 독립 maintenance receiver의 SUCCEEDED / WRITER_B_INSTALLED_VERIFIED 및 REPORT_UPLOAD VERIFIED, requestId/effect/manifest/candidate/actual Writer source/fileCount를 JSON/TXT/원본 댓글에서 일치 확인. #5530 6/6, #5553 1파일, #5561 1파일, #5576 2파일, #5600 2파일 성공. 특히 [#5600 영수증](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5600#issuecomment-7371344701): candidate b49d539cccbaec47bff93e724f4a613e81c0f0e3, actual Writer 9f3545659db2546a9ebbbe52ec36d3da6ac7eb72, effect b305a4ab23ed3b266ddf3ef94c8d963dd9dbb1c2c17d46fc7858413d39f8c7ad. 이 값은 역사적 증거이며 Dow 요청에 재사용 금지.
9. 설치 성공은 계산/게시 성공이 아니다. 기존 자연 Core의 승인된 publish 경로로 250점 계산, private SHA·D1 CAS/readback 및 report.dow 상태 확인. 원본 수집/설치 반복하지 않는다. PROTECTED_STATE_UNCHANGED/WORKFLOW_ENABLED가 UNVERIFIED이면 그대로 기록. 기존 운영 상태·스케줄·source pin은 별도 실증.
10. 오류시 원본 상태와 실제 first fail/receipt 확보. missing dependency STOP은 누락 경로·효과 closure를 특정하고 insert-only 등 검증 경로로 수정. 503만으로 원자료 부족/D1 row 부재를 단정하지 않는다. B 결과 불명/자동 retry 금지 상태에서는 재요청하지 않는다. 기존 인증·CAS·잠금·백업/복구 보호를 약화하지 않는다.

### 9. 운영 공개 검증 — 성공한 W06 고정 경로
- 나스닥 [#1866](https://github.com/ansqhd5774-Choi/zgmini/issues/1866) → [Run 47060603140](https://github.com/ansqhd5774-Choi/zgmini/actions/runs/47060603140) 3/3, HTTP200 READY 22.5/250; [#1877](https://github.com/ansqhd5774-Choi/zgmini/issues/1877) → [Run 47141296203](https://github.com/ansqhd5774-Choi/zgmini/actions/runs/47141296203); [#1879](https://github.com/ansqhd5774-Choi/zgmini/issues/1879) → [Run 47153702593](https://github.com/ansqhd5774-Choi/zgmini/actions/runs/47153702593); [PR #1882 Run 47156432382](https://github.com/ansqhd5774-Choi/zgmini/actions/runs/47156432382) 실제 PC1440/모바일390 시작좌표 각각 28/28, 8/8, SVG M=1, extrema=0, artifact 15751217682.
- [기존 검증 스크립트](https://github.com/ansqhd5774-Choi/zgmini/blob/3b47b296aaf5bf989d13a1078df2fe46b6113205/tests/w06-cnn-production-1d-viewport-readonly-r1.mjs)의 observeMarketSelection에 Dow GET/선택/조합/주간 좌표·경로 및 스크린샷을 최소 확장. 기존 1D CNN·Nasdaq 검사/관측 범위 그대로; 새 필수 gate/워크플로우 없음. PR-trigger 실제 결과가 동일 배포에서 요구 범위를 이미 검증했다면 이를 재사용.
- [공통 실행 정본](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/main/docs/operations/github-capability-fallback.md): 인증 CLI가 있으면 `gh workflow run w06-cnn-production-viewport-readonly.yml --repo ansqhd5774-Choi/zgmini --ref main -f mode=full`. 일반챗에 dispatch/CLI가 없으면 본체 Issue 제목 `fixed-workflow-run`, 라벨 불필요. 본문에는 JSON만, 신규 UUID v4. 두 경로 동시 제출 금지.

```json
{
  "schema": "ZGMINI_FIXED_WORKFLOW_REQUEST_V1",
  "workflow": "w06-cnn-production-viewport-readonly",
  "requestId": "<new UUID v4>",
  "inputs": {"mode":"full"}
}
```

- 기존 #1813 성공처럼 claim RUNNING은 접수일 뿐이다. 동일 requestId 최종 댓글 SUCCESS 및 admit-issue/cnn-live-ui/report-issue, 정확 실행 소스 SHA, Run 링크, `w06-cnn-production-1d-readonly` artifact를 대조. API와 화면 실제 조회에서 Dow 200 READY, 250점/최신 완료 거래일/0~100, D1 공개 결과와 일치, 기존 Nasdaq 및 CNN 정상 유지. 실제 단일/복수 7개 조합, 1W/1M/3M/6M/1Y, leadingDelta=0 (실제 시작 앵커 존재 시), 중간 선 M=1, 복수 extrema=0, 단일 최고·최저 및 기존 geometry, 미발표 끝점 미연장. 실제 데이터 없는 경우 그 상태를 보고하고 수치 생성 금지. 이전 Nasdaq의 plot 162×54/357×124는 참고 실측값이며 화면 viewport/CSS 변경에 관계없이 절대 수치 강제하는 새로운 gate를 만들지 않는다.
- 명시적으로 실제 확인하지 않은 조합/기간/스크린샷/내부 원장/Cloudflare deploy ID를 PASS로 확대하지 않는다. 보호 상세 조회가 공개 성공과 별개일 경우 미확인 상태와 원본 담당자를 남긴다.

### 10. 완료 원장 및 이슈 종료
- 각 단계에서 실제 파일·commit·PR 정확 HEAD/CI·merge SHA, A/B issue/manifest/effect hash, 실제 운영 source·실행 결과, 공개 GET/차트 Run/artifact, 실패/재사용 이력 기록.
- 공개 기능 완료와 내부 저장·계산 영수증 확인 상태 구분. 자료·검증 불충분 시 해당 단계만 미완료 유지. 정상 기능을 보호 원장 회수만으로 재설치하지 않는다. #1884 및 관련 Issue/PR은 실제 범위 완료에 맞추어 종결하며, 원래 Nasdaq 이슈 상태는 변경하지 않는다.
- 이후 Russell도 검증된 공용 모델/운영 경로를 재사용할 수 있도록 다우 완료 브랜치/원장 작성. 현재는 계획 정밀화 완료, 개발 진행률 **1/10 (10%) 유지**. 신규 다우 제품 코드/PC 조회·설치·D1 게시·운영 실행은 이번 계획 수립에서 미실행.

### 즉시 다음 실행
1. 기존 paid archive에서 DIA/EDOW/DJD/IEF의 753 거래일 저장·권리·영수증 상태를 기존 승인 read-only 경로의 실제 지원 범위에서 확인.
2. 실제 재고 확인과 독립적으로 순수 함수의 시장별 설정·revision·위험선호 방향 설계 및 fixture 검산 준비. 실제 저장값이 부족하면 누락만 기존 targetDates로 확보한다.
3. 준비된 실제 결과로 2·3단계 판정 후 정확 scope의 소스 PR로 진행. 기존 Nasdaq 보호 원장 회수 문제를 다우 개발의 전역 차단 조건으로 사용하지 않는다.

## 실행 기록 — 2026-12-04: 공통 엔진 후보 및 저장 조회 범위 확인

- Main d1c838515f5204deb1ead27a8a095468e21e48ae와 작업 기준의 차이는 별개 물가 산식 3파일뿐; 수정 대상 3파일 blob이 최신 Main과 동일함을 직접 확인. 해당 물가 변경 미수정.
- 단계 2: 기존 제어 `controller/us-breadth-r2-private-readonly.mjs` 실제 원문 확인. WINDOW=251, receiptDates/firstDate/lastDate와 metadata 검사만 제공, fullHistoryVerified/sourceShaReadbackVerified/calendarContinuityVerified=false. Nasdaq last-run 전용이며 다우 753일 종목별 조회 기능 없음. #5543/#5559 실제 최신 댓글도 보호 상세 회수 미완료. 동일 core-status 요청 반복하지 않음. 실제 753일 재고/구매 범위는 UNVERIFIED.
- 단계 3~4 일부: 후보 코드 `lib/etf-market-fear-greed-r2.mjs` (9dcee268594aa0c2e12e7b62408cf3d08e4ff9b7), `scripts/pc-writer/etf-market-fear-greed-stored-r2.mjs` (37dcf0483ae577a33d0439c879067e8df5f9d730), 기존 `tests/nasdaq-fear-greed-candidate-r1.test.mjs` (ef0eaee61e4efc238b925aed61cc6ecf7963b7df). Dow DIA/EDOW/DJD/IEF와 DOW_ETF_FG_R1, DIA/DJD 명시 분자·분모. Nasdaq symbol 순서/revision/기존 계산 보존. 미등록 Russell 차단.
- 실제 후보 함수 및 기존 달력 함수의 JS fixture 실행: 2023-12-01~2026-12-02 753세션; 기존/개선 Nasdaq 250점 전체 JSON 동일, Dow 250/250, 위험선호 양방향, 마지막 결측 249/250, 503세션 부족, 기존 paid adapter mock 250/250 및 providerCalls=0/d1Writes=0/publicationAllowed=false. 실제 데이터 백테스트 및 Node.js CI는 별도 미실행/미확인. 이 기록은 synthetic 증거이며 실제 paid archive 존재 증거 아님.
- 운영 연결/게시/API/UI는 미변경. 산식 확정 및 데이터 기반 검증 전 후보 유지. 다음: 현행 승인된 PC 내부 reader의 실제 지원 범위에서 4종 원자료 및 이용권 확인, 독립 소스 회귀 CI, 이후 공통 게시/UI 확장. 기존 보호 회수 문제를 전역 개발 차단으로 만들지 않는다.
- 단계 완료율 1/10(10%) 유지; 2~4단계 부분 진행. 재고/산식 실자료 검증·정식 CI 미완료를 완료로 계산하지 않음.

## 실행 기록 — 게시/API 후보 연결
- 이전 HEAD 2a70dc83df456235ff9d7e2b282f679c763fddc9 정확 CI 3/3 SUCCESS: Node 47163017900, CodeQL 47163017826, Secret 47163017864.
- 공용 reader와 기존 PC publisher를 시장별 고정 contract로 확장, 기존 Nasdaq export/key/Revision 및 호출 경로 보존. Dow D1 key fear-greed:dow:etf-r1, schema ZGMINI_DOW_ETF_FG_PUBLIC_V1, revision DOW_ETF_FG_R1, private file dow-etf-r1-<sha256>.json. Dow READY는 250개 모두 유효한 점수 필요. 기존 Nasdaq 허용 범위 변경 없음. 신규 저장 전용 GET app/api/fear-greed/dow/route.ts. 기존 scheduled Core는 아직 Nasdaq만 호출. 실제 Dow 운영 게시 활성화 없음.
- 후보 reader 실제 함수 fixture: Nasdaq 기존/개선 6/6 동일, Dow READY/격리/결측/미승인/stale 5/5. 실제 publisher 함수 본문에 fs/D1/paid-reader 모의 의존성 주입: Nasdaq 기존/개선 전체 결과·읽기/쓰기 trace 동일, Dow 독립 key CAS_READBACK_VERIFIED, PARTIAL 쓰기 0, D1 응답 불명 단회 쓰기 시도 후 NO_RETRY. 실제 DB/PC/공급자 호출 0. 시뮬레이션이지 운영 영수증 아님.
- 변경 커밋 05fef4e85138a53ab2019b38391e39cf2e25f1f2, dfe1f275471f9fb4b99361e68a856e3416b6a8d2, a30b5534a4ae0c6dc9e1de3e511542b540732e1b, d889528dfa4859bbc2646d4515435f0abc2c9846. 최신 HEAD 정식 CI 별도 확인.
- 실제 753거래일 ETF별 재고 및 empirical validation 미확인. 단계 4 계산 엔진 CI 완료, 단계 1 완료로 전체 정식 완료율 2/10(20%); 단계 2/3/5 부분 진행. 다음: 기존 Core hook 공유 예산/실패 격리/시장별 checkpoint 및 UI 연결의 소스 설계, 실제 paid 자료 검증 병행. Main 병합, 설치, 운영 API 게시 미실행.

## 실행 기록 — Core 및 공통 UI 후보 연결
- 이전 exact HEAD 35b192e16a478ff606c30e02acc553f449dbbd2d CI 3/3 SUCCESS (Node 47164187846, CodeQL 47164187939, Secret 47164187858).
- 시장 selector 및 기존 ETF 단일 카드/섹터 overlay 재사용. READY+identity Dow만 활성, Russell disabled 유지. 7개 조합 실제 선택 조건 fixture PASS; USA 우선 gauge, Nasdaq+Dow는 Nasdaq gauge; 선택한 시장의 실제 날짜 행만 사용. 1D 일봉 시장 포함 시 비활성, 기존 디자인/공유 chart CSS 변경 0. 실제 브라우저 미검증.
- 기존 runPaidUsR2StoredCycle finally 내 Nasdaq 이후 Dow 독립 lane. 추가 takeRemainingPaidCoreBudget/backfill/provider call 없음. 기존 Nasdaq의 753일 날짜 수집 재사용. Dow 별도 checkpoint marketparquet-paid/dow-last-run.json, onDowOutcome 제공. 운영 local-cycle 전체 교체 방지를 위해 기존 entrypoint 파일은 이번에 건드리지 않음. report.dow callback 실제 연결은 아직 미구현이며 보호 checkpoint와 별도. 필요성/최소 삽입을 운영 scope에서 판단.
- 기존 Core 테스트 확장; 모의 함수 실제 본문 실행: 승인 config 부재·계산 성공/예외·checkpoint 실패·observer 실패 5/5 격리; UI 7조합, Dow 불가 fallback, 교육 페이지 분리 PASS. 실제 PC/D1 쓰기 0. 커밋 f2eb0749dc5f4d506b6f68dece5906846b374c18, 15a6556fe66db529b42fda91be4e903f79e59099, e7b7c7d2d8dc4b6ffada0496e71dcd49702f3da2, f575f82c357500f6cbdbae62537d32863110463f. 최신 HEAD CI/실제 운영 미검증.
- 단계 1,4 완료 2/10(20%) 유지; 단계 5/6 소스 후보 연결, 정식 CI 및 실자료 검증 미완료. #1886 draft 유지. 다음: 정확 HEAD CI와 기존 운영 보호 경로에서 실제 4종 753세션/산식 적합성 검증, 필요한 기존 live observer 보완. 실제 자료 확보 및 계약 확정 전 Main 병합/설치/게시 금지. 신규 Workflow/DB/수집기 없음.

## 실행 기록 — 기존 통합 원장 및 실제 화면 관측 보완
- 이전 exact HEAD 97089b899631ebee04468fbe142191c097e60121 CI 3/3 SUCCESS (Node 47165370596, CodeQL 47165370586, Secret 47165370682). 단계 6 UI 소스/기존 CI 완료; 실제 운영 검증은 단계 9로 분리.
- `local-cycle.mjs` 후보: 기존 Nasdaq/US 호출 및 반환/종료 유지, Dow nonBlocking 기본 상태·onDowOutcome·report.dow 3개 최소 연결. 기존 Core hook regression 확장. Main/운영에는 아직 미적용. 운영 적용은 #5599/#5600 성공 계약대로 실제 원본 A와 삽입 효과를 대조하며 전체 교체 금지. 후보의 직접 수정이 실제 운영 삽입 승인 증거는 아님. 초기 문자열 anchor 불일치로 쓰기 전 중단 후 고유 anchor를 다시 확인하여 855b1702a56ce37799747455f08f9cf3705a8571 및 6686084ce73865c834a51a7f6125f9e3e2129ca9 반영.
- 기존 `tests/w06-cnn-production-1d-viewport-readonly-r1.mjs`의 동일 실행에 Dow GET과 실제 화면 7개 조합×5기간 관측 추가(ac309a52c301d1e2dec45f045e17f7b91dfcc901). 390/1440 gauge·SVG series·극값·1D·시작 좌표·스크린샷 기록. 미게시/관측 불가를 별도로 기록하고 기존 CNN gate를 추가 차단하지 않음. 신규 Workflow 없음. 실제 화면 실행/검증은 아직 아님.
- 기존 유료 권리 대장: 2026-11-20 Complete Archive/Keep Current 사용자 승인 확인, 구매 날짜 범위의 비복원성 0~100점 허용. 실제 4종 receipt/구매 날짜 coverage 미확인. 제어 #5543 기존 인계에 승인된 저장 reader에서 753세션·종목별 유효/누락 집계 확인 요청(comment 7387069760). 조회 성공이 아니라 지원 요청이며 추가 운영 실행/설치 없음. #5559 범위/스케줄 변경, 중복 #5515/#5538 조회 금지.
- 단계 1,4,6 소스 완료 3/10(30%). 단계 2/3/5 부분 진행, 최신 HEAD CI/실자료 산식/운영 적용 미완료. #1886 draft 유지. 다음: 정확 최신 CI와 보호 저장 집계 회수 → 실제 입력 기반 산식 확인 → 후보 최종 판정 → Main/Writer A/B 선별 설치.

## 실행 기록 — 2026-12-04: CI 완료 및 운영 준비 범위 확정
- 정확 후보 HEAD 15233c5557ba2ed33ae95230547e8f6e984d7508: CI 4/4 SUCCESS. Node [47166473583](https://github.com/ansqhd5774-Choi/zgmini/actions/runs/47166473583), CodeQL [47166473594](https://github.com/ansqhd5774-Choi/zgmini/actions/runs/47166473594), Secret [47166473574](https://github.com/ansqhd5774-Choi/zgmini/actions/runs/47166473574), 기존 W06 live [47166473635](https://github.com/ansqhd5774-Choi/zgmini/actions/runs/47166473635).
- 실제 job 144467928470 로그: 390px USA/Nasdaq startX 8/8, 1440px 28/28, M=1 및 extrema=0. 다우 공개 GET 두 화면 모두 HTTP404, selector disabled=true. 신규 후보는 미배포 상태이므로 정상적인 미적용 관측이지 다우 READY/차트 성공 증거가 아니다. 기존 production 조회 중복 실행하지 않는다.
- 단계 5의 공통 게시/Core 연결 소스와 정식 CI 완료. 단계 1/4/5/6 소스 단계 완료로 4/10(40%); 단계 2/3 실제 자료·실자료 산식, 7~10 미완료. 최신 문서 커밋과 기능 검증 HEAD는 구분한다.

### 실제 자료 검증의 범위와 담당
- 제어 #5543에 이미 자료 조회 요청(7387069760) 존재, 신규 결과 없음. #5559 최신 정본은 4/5(80%) 공통 소스 개선 완료, 운영 적용 미완료. 등록 `config/operations.json` 및 `controller/operations.mjs` 대조: `w06-fixed-receipt-readonly`는 고정 과거 원장 조회, `source-inventory-runtime-readonly`는 SQLite 전용, `core-status`는 251일 메타데이터 및 Nasdaq checkpoint. 다우 전용 753일 실제 ETF Reader 원격 실행 기능은 확인되지 않음. 이 기능 누락을 PC 장애 전체 또는 데이터 부족으로 해석하지 않는다. 동일 요청 반복, 임의 operation, 보호 원문 공개, 새 공통 Workflow 금지.
- 아래는 현재 승인된 운영 PC와 인증된 로컬 Codex 세션에서 기존 Reader를 직접 사용하는 **읽기 전용 검증 절차**. 현재 일반챗에서 해당 PC 세션을 직접 실행할 수 없으므로 아직 실행하지 않았다. #5543/#1884 기존 인계에서 활용하고 사용자에게 수동 CMD 실행을 요구하지 않는다. GitHub 후보를 격리된 검증 checkout에서 정확 HEAD로 확보하고, 의존성 hyparquet가 기존 정상 환경에서 사용 가능함을 확인. 운영 checkout을 변경하거나 새 패키지를 임의 설치하지 않는다. 실제 운영 Core에 설정된 ZGMINI_PC_HOME을 안전하게 내부에서 사용하며 값 자체를 출력하지 않는다. 환경을 알 수 없으면 실행하지 않고 미확인 기록. 후보 Reader는 `readPaidDaily`에서 paid full plan·실제 raw SHA256·바이트 길이 확인, `readPaidEtfSeries`에서 실제 parquet decode·날짜/종목/가격/거래량 유효성 확인. `calculateStoredEtfMarketHistory`는 기존 receipt 검사 및 공통 산식 수행, 공급처 호출 및 D1 쓰기 없음.

```js
// 승인된 격리 후보 checkout에서 Node ESM으로 실행할 본문.
// ZGMINI_PC_HOME은 실제 운영 Core의 승인된 기존 data root.
import {calculateStoredEtfMarketHistory} from './scripts/pc-writer/etf-market-fear-greed-stored-r2.mjs';
const base=process.env.ZGMINI_PC_HOME;
if(!base)throw Error('APPROVED_PC_HOME_UNVERIFIED');
try {
 const result=await calculateStoredEtfMarketHistory(base,{market:'dow'});
 const points=(result.points??[]).filter(p=>typeof p.score==='number'&&Number.isFinite(p.score));
 const summary={
  market:'dow',revision:result.revision??null,status:result.status,
  firstDate:result.firstInputDate??result.firstDate??null,
  lastDate:result.lastInputDate??result.lastDate??null,
  required:result.required??753,
  missingDates:result.missingDates?.length??null,
  missingSymbols:result.missingSymbols??null,
  receiptCount:result.sourceReceipts?.length??null,
  ready:result.ready??null,
  scoreMin:points.length?Math.min(...points.map(p=>p.score)):null,
  scoreMax:points.length?Math.max(...points.map(p=>p.score)):null,
  scoreMean:points.length?Math.round(10*points.reduce((s,p)=>s+p.score,0)/points.length)/10:null,
  providerCalls:0,d1Writes:0,publicationAllowed:false
 };
 console.log(JSON.stringify(summary));
} catch(e) {
 const code=typeof e?.code==='string'&&/^MP_PAID_[A-Z0-9_]{1,96}$/.test(e.code)?e.code:'DOW_READONLY_VALIDATION_FAILED';
 console.log(JSON.stringify({market:'dow',status:'UNVERIFIED',code,providerCalls:0,d1Writes:0,publicationAllowed:false}));
}
```

- 753 receipts / 4종 missingSymbols=0 / ready=250 및 구매 날짜 범위를 실제 로컬 승인 자료와 대조한다. 입력 날짜 누락 시 adapter가 decode 전에 멈추므로 receiptCount/missingSymbols=null은 미확인이지 0이 아니다. 실제 점수 분포·배당락/요인 민감도는 내부 자료에서 별도 분석하며 이 요약 하나만으로 경험적 산식 검증을 완료하지 않는다. 내부 원본, 경로, 자격증명, raw 가격, receipt hash는 외부 반출하지 않는다.

### Writer B 선별 적용 후보 — 총 6파일, 새로운 승인/실행 아님
| 경로 | 후보 효과 |
|---|---|
| lib/etf-market-fear-greed-r2.mjs | M: 시장별 ETF 모델 |
| scripts/pc-writer/etf-market-fear-greed-stored-r2.mjs | M: 독립 revision |
| scripts/pc-writer/etf-market-fear-greed-cycle-r2.mjs | M: 공용 게시기 |
| scripts/pc-writer/us-breadth-paid-r2-cycle.mjs | M: 독립 Dow lane / 공유 수집 |
| worker/nasdaq-fg-public-r1.mjs | M: 공용 public projection |
| scripts/pc-writer/local-cycle.mjs | M: 최소 삽입만 |
- 모두 실제 Nasdaq 설치 이력에 있었던 파일이며 신규 import 파일 없음. 현재 6개는 예상 scope이며 실제 A 조회에서 PRESENT/의존성/운영 원본 drift 대조 후 확정. UI/API/tests/docs는 PC 설치에서 제외. Main 전체 덮어쓰기 금지.
- 성공 #5600의 실제 Writer source 9f3545659db2546a9ebbbe52ec36d3da6ac7eb72는 원격 본체 GitHub에서 404로 조회되지 않아 실제 운영 local-cycle 원문을 원격에서 확인할 수 없다. 기존 효과 원문 [#5599](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/3faf3c253e2f68d87eec40a81a655899b06ec531/approvals/writer-effects/w06-nasdaq-core-outcome-20261203.json)만 확정 참조. 실제 A 원본에서 anchor 및 유일성을 확인 후 `dowOutcome` 초기화·기존 callback 확장·`report.dow`의 최소 삽입 효과를 만든다. 기존 Nasdaq의 4개 anchor를 무검증 재사용하지 않는다. 후보가 최종 병합되기 전 A/B 접수 또는 hash 명세 확정하지 않는다.
