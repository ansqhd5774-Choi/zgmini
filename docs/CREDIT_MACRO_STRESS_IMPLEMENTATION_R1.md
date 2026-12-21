# Credit 거시·신용 스트레스 구현 계약 (#2307)

사용자 2026-12-22: 계획서를 바탕으로 실제 기능 구현 승인. 원본 계획서는
`CREDIT_MACRO_STRESS_EXECUTION_PLAN_R1_20261215.md`에 보존한다.

## 경계

- 기존 Credit 종합점수·4요인·가중치·방향·정규화·과거 점수는 변경하지 않는다.
- 새 자료는 별도 모니터링용 37개 공식 계열과 20개 단순 파생계열이다.
- PC SQLite의 `credit_macro_sources_meta`, `credit_macro_raw_observations`,
  `credit_macro_derived_metrics`만 새로 사용한다. 기존 Core lifecycle/공유 잠금을 재사용한다.
- D1에는 기존 `market_public_snapshots_v1`의 고정 key
  `detail:credit-macro-stress:v1`로 공개용 bounded projection만 게시한다.
- `/api/credit-macro-stress/` GET은 저장 결과만 읽는다. 수집·외부 API·산식 실행 없음.
- FRED key는 기존 PC provider loader로만 전달하며 로그·응답·Git에 넣지 않는다.

## 원문 확인 (2026-12-22)

| 자료 | 실제 원천·확정 형식 |
| --- | --- |
| OFR FSI | 공식 form의 `/financial-stress-index/data/fsi.csv`; `Date,OFR FSI,Credit,Equity valuation,Safe assets,Funding,Volatility,United States,Other advanced economies,Emerging markets`, ISO date |
| EBP | `https://www.federalreserve.gov/econres/notes/feds-notes/ebp_csv.csv` HTTP 200; `date,gz_spread,ebp,est_prob`; 침체확률 원문은 0~1 |
| CMT | Treasury 공식 `/resource-center/data-chart-center/interest-rates/pages/xml`; `NEW_DATE`, `BC_3MONTH/2YEAR/5YEAR/10YEAR/30YEAR`; 1990년부터 연도별 재개 가능한 백필 |
| HQM | `hqm_qh_pars.xls`/`hqmeom_qh_pars.xls`: Sheet1, A7부터 월 라벨, C~F=2/5/10/30년. 월평균/월말 Par 제목을 각각 검사. `hqm_24_28.xls`: 4행 연도, 5행 월, A열 만기인 Spot 행렬 |
| CP | FRED API의 RIFSPPNAAD30NB, RIFSPPNA2P2D30NB, DCPN3M, RIFSPPNA2P2D90NB |
| IORB | FRED IORB, Daily 7-Day. 기존 계획의 H.15와 IORB 동일 계열이라는 가정은 적용하지 않는다. IORB의 공식 FRED release는 Interest Rate on Reserve Balances다 |
| H.8 | FRED TOTCI(계절조정), TOTCINSA(비계절조정), 전체 상업은행 C&I, 십억 달러, 수요일 종료 주간. 미확정 CILACBW027SBOG 추정 ID를 사용하지 않는다 |
| SLOOS | FRED DRTSCILM, 분기·비계절조정·Percent |

FRED 8개 계열 모두 공식 metadata와 `public domain: citation requested` tag를 직접 확인했다.
OFR의 공개 FSI/기여도와 Treasury 자체 공개 HQM만 사용하며, 구성 원시 민간 시계열은 수집하지 않는다.
SheetJS CE 0.20.3을 공식 CDN에서 byte/hash 고정·Apache-2.0 고지와 함께 동봉했다.
구형 npm xlsx 및 Windows Excel COM 설치에 의존하지 않는다.

## 실행·보존·품질

- 기존 Core의 다음 회차가 07:00 KST 1차/09:00 KST 실패·미갱신 재시도 슬롯을 처리한다.
  정확한 분 단위 실행을 위해 기존 Task 간격을 변경하거나 새 Runner/Task를 추가하지 않는다.
  최초 설치의 데이터 부재는 시각에 관계없이 1회 bootstrap한다.
- 09:00 슬롯은 실패·STALE·PARTIAL source만 처리하며 같은 슬롯은 중복 실행하지 않는다.
- CMT 전체 이력은 45초 bounded chunk, 연도별 commit/checkpoint로 재개한다.
  과거 이력 삽입은 현재 원천 freshness를 바꾸지 않는다. 원문 오류는 기존 값/날짜를 보존한다.
- 경제 관측일, 수집 as-of date, 성공/실패 시각을 구분한다. 공표일·당시 입수 가능 시각은
  원천 증거 없이 생성하지 않는다. 전체 자료는 CURRENT_VINTAGE_ONLY다.
- 0과 결측을 구분한다. 비영업일 보간·선행 값 채우기·임의 대체값 없음.
- 일간 7일, EBP/HQM 75일, H.8 21일, SLOOS 160일의 보수적 표시 신선도 상한을 적용한다.
  OFR T-2, CP 지연, 월간/주간/분기 주기를 표시하며 오래된 값을 최신처럼 표시하지 않는다.
- 원본의 단순 차이 ×100은 bp. HQM 월평균은 동월 CMT 평균, 월말은 동월 마지막 유효 CMT와
  비교한다. Spot을 Par 대신 사용하지 않는다. H.8은 정확 7/364일 전 분모가 유효할 때만 계산한다.
- H.8 전주 ±0.5% 초과는 공식 각주 검토 표시다. NLP 보정·자동 외부 메시지·자체 예측 없음.
- 은행 시차 표는 현재 빈티지의 사후 비교다. 미래 분기·입수 가능 시각을 추정하지 않는다.
- 2021-12-06 Treasury 방법론 단절을 고정 표시한다. 장기 국채 금리차 그래프는 월별 마지막
  실제 관측값을 선택해 공개하며 그 sampling을 명시한다. 단기 추이는 원 관측 빈도다.
- 3일 연속 무오류 요건은 실제 1차 실행과 source/백필 성공 원장으로만 집계한다.
  fixture 날짜를 실제 실적으로 사용하지 않는다. 설치 직후 3일 검증을 완료로 선언하지 않는다.

## 게시 및 UI

공개 전 schema/크기/기간을 검사하고 동일 key에 CAS 게시 후 실제 D1 readback으로 확인한다.
불확실한 응답은 readback으로 회수하며 쓰기를 맹목 재시도하지 않는다. 더 최신 게시물을 보존한다.
최신 사용자 지시에 따라 기존 Credit 표에 보조 지표 행만 추가한다. 계획서의 별도 패널·요약 카드
구성은 적용하지 않는다. 기존 4개 구성 지표와 점수 계산을 보존하며 표의 10개 열·색상·배치·
미니차트·모바일 표시 컴포넌트를 그대로 재사용한다. 원자료와 파생 자료는 점수 미포함으로
표시하며 임의의 판단 점수를 부여하지 않는다. 새 고정 광고·iframe·공식 로고를 추가하지 않는다.
DDP를 사용하지 않으므로 DDP 임시 의존을 전제로 한 향후 알림 등록은 N/A다.

## 검증 상태 구분

원문 파서/저장 fixture/저장 실데이터 검산/실제 운영 수집·게시/API/PC·모바일 화면/3일 운영은
각각 별도 증거로 #2307에 기록한다. Source PR·CI·배포 성공은 운영 완료와 다르다.
