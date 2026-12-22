# Credit 거시·신용 스트레스 구현 계약 (#2307)

사용자 2026-12-22: 계획서를 바탕으로 실제 기능 구현 승인. 원본 계획서는
`CREDIT_MACRO_STRESS_EXECUTION_PLAN_R1_20261215.md`에 보존한다.

## 경계

- 기존 Credit 종합점수·4요인·가중치·방향·정규화·과거 점수는 변경하지 않는다.
- 새 자료는 별도 모니터링용 37개 공식 계열과 20개 단순 파생계열이다.
- 기존 PC SQLite `public_feed_snapshots_v1`의 `kind=credit-macro-private-v1` 전용 영역에
  원자료·메타데이터·파생 이력을 저장한다. 신규 테이블이나 스키마 변경은 없다.
  기존 Core lifecycle/공유 잠금을 재사용한다. 공개 input/output feed와 분리되며 원자료를 D1에 게시하지 않는다.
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
HQM은 기존 `nyfed-worldbank-adapters.mjs`의 OLE/SST/RK 구현을 재사용하는 bounded BIFF8
읽기 경로를 사용한다. 문자열·숫자 및 수식의 저장된 숫자 결과만 읽으며 HTML 변환·수식 평가·
매크로 실행은 없다. 범용 SheetJS 번들은 제거했으며 외부 패키지·Windows Excel COM에 의존하지 않는다.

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

## 2026-12-22 현행 진행 점검 및 개편 작업 계획·지시문

> 본 절은 위 초기 계약의 "3일 연속 무오류 운영 검증" 게이트를 대체하며, 2026-12-22 실측 기준의 실제 CI 차단 요인과 최신 운영 설치·실행 절차를 반영한다.

### 1. 현행 진행 상태 실측 (2026-12-22 기준)

| 항목 | 실측 결과 |
| --- | --- |
| 이슈 | `#2307` (`OPEN`), CI 실패 이슈 `#2488` (`OPEN`) |
| PR | `#2486` (`OPEN` / Draft / `MERGEABLE`) |
| 작업 브랜치 / Head SHA | `codex/2307-credit-macro-stress-20261222` / `7093c7ef326372394adf23f897245438547a3091` |
| PR Base SHA / 최신 `main` SHA | `43ad1e2aa6282d6ad8ee9d6ddf178d6d37219068` / `d22b6d8ca6a805f24910b841f3ac4357a2375811` |
| 변경 규모 | 26개 파일, 4개 커밋 (`4e006e7`, `03370aa`, `958ace2`, `7093c7e`) |
| **CI 전체 결과 (`7093c7ef`)** | **3/5 PASS, 2 FAIL** (이전 "3/4 통과, CodeQL PASS" 보고 정정) |
| 통과 체크 | `contracts` (SUCCESS), `scan` (SUCCESS), `analyze` (SUCCESS) |
| 실패 체크 | **`check` (`Node.js CI` Run `50883752218`, `#2488`)**, **`CodeQL` (`check-run 157063839177`)** |

현재는 "초기 검수 10%(1/10)" 단계가 아니며, **구현(26파일)은 완료된 상태에서 아래 CI 차단 요인 2건 해소 → `main` 병합 → Native Core 설치·실측 검증**만 남은 상태다.

### 2. 실제 CI 차단 요인 2건 (정정 반영)

#### (1) `Node.js CI / check` — 회귀 테스트 5건 실패 (`#2488`, Run `50883752218`)
원인: `app/economic-indicators/economic-detail-panel.tsx`에서 기존 `displayObservations` 선택식을 직접 변경해 기존 도메인 계약 정규식·검증과 불일치.

1. `tests/economic-12-factor-rank-disjoint-r2.test.mjs:19:1` — `/const displayObservations=id==="inflation"\?researchRows:id==="employment"\?employmentListRows\(employmentData\?\.indicators\?\?\[\]\):observations;/` 불일치
2. `tests/economic12-four-issues-r8.test.mjs:22:1` — `employment fallback preserves 29 approved IDs` 실패
3. `tests/inflation-research-inline-ui-r1.test.mjs:8:1` — `/displayObservations=id==="inflation"\?researchRows:id==="employment"\?employmentListRows\(employmentData\?\.indicators\?\?\[\]\):observations/` 불일치
4. `tests/inflation-research-inline-ui-r1.test.mjs:16:1` — 동일 정규식 불일치
5. `tests/r4-economic-employment-stored-display-50.test.mjs:102:1` — `/id==="employment"\?employmentListRows\(employmentData\?\.indicators\?\?\[\]\):observations/` 불일치

조치 원칙: **기존 테스트를 약화·수정하지 말고**, `const displayObservations=id==="inflation"?researchRows:id==="employment"?employmentListRows(employmentData?.indicators??[]):observations;` 계약을 원형 그대로 유지한 채 Credit 보조행만 별도 변수(예: `creditDisplayRows` / 렌더링 분기)로 결합한다.

#### (2) `CodeQL` — 고위험 알림 15건 전량 벤더 번들 내부 (`check-run 157063839177`)
- **자체 작성 코드 알림: 0건**
- **15건 전량 파일:** `scripts/pc-writer/vendor/sheetjs-0.20.3.mjs`
- **행 번호:** `4041`, `8417`(×2), `8419`, `8810`, `10512`, `10761`, `12467`, `12675`, `12883`, `12944`, `17605`, `17905`, `18675`, `22872`
- **유형:** `Incomplete multi-character sanitization`(11건), `Incomplete string escaping or encoding`(3건), `Double escaping or unescaping`(1건)

조치 원칙: 우선 `scripts/pc-writer/credit-macro-hqm.mjs`가 실제로 필요로 하는 HQM `.xls`(BIFF8) 최소 읽기 범위로 벤더 번들(`sheetjs-0.20.3.mjs`)을 제거·대체하거나, 저장소의 승인된 기존 파서 경로로 전환하는 방안을 우선 검토한다. CodeQL 검사 우회·무시 처리로 덮는 방식은 지양하며, 정식 의존성/경량 파서 대체가 불가능한 기술적 근거가 있을 때만 사용자에게 보고하고 확인을 받는다.

### 3. 개편 완료 계획 (6단계 — "3일 연속 운영 검증" 제외)

| 단계 | 작업 | 완료 기준 |
| --- | --- | --- |
| 1 | 최신 `main`(`d22b6d8c...`) 동기화 | 브랜치 충돌 0건, 기존 26파일 변경 의도 보존 |
| 2 | `economic-detail-panel.tsx` 회귀 5건 수정 | 기존 테스트 0건 수정으로 5건 전부 PASS |
| 3 | `CodeQL` 15건(`sheetjs-0.20.3.mjs`) 해소 | `CodeQL` 알림 0건(우회 없이 정석 해결 우선) |
| 4 | 전체 CI **5/5** 통과 및 PC·모바일 UI 확인 | `check`, `analyze`, `contracts`, `scan`, `CodeQL` 전부 SUCCESS + PC/모바일 렌더링 정상 |
| 5 | PR `#2486` Ready 전환 및 `main` squash 병합 | 최신 `main` 반영 완료 |
| 6 | 정규 Native Core B 설치 → 자동 1회 Idle 실행 검증 → 종결 | `zgmini-pc-control` 정규 설치(64자 SHA-256) 후 `shared-ops-pc-watcher.mjs`의 Idle 1회 자동 실행(`zgmini#2482`) 결과로 SQLite/D1/`/api/credit-macro-stress/`/`/economic-indicators/credit/` 정상 확인 뒤 `#2307`·`#2488` 종결 |

> **제외 항목:** 이전 보고의 "10단계 3일 연속 운영 검증"은 사용자 미요청 장기 게이트이므로 제외한다. 운영 검증 완료 후 이슈를 닫고, 이후 실운영 이상이 발생하면 신규 이슈로 처리한다.

### 4. 작업 지시문 (복사·전달용)

```text
대상: ansqhd5774-Choi/zgmini #2307 / PR #2486 (브랜치: codex/2307-credit-macro-stress-20261222)
연관 CI 실패 이슈: #2488

[전제 정정]
- 기존 구현 26파일/4커밋은 이미 완료됨(초기 검수 10% 아님).
- 실제 CI는 3/5 PASS, 2 FAIL (CodeQL PASS 아님):
  1) Node.js CI / check (Run 50883752218, #2488): economic-detail-panel.tsx 수정으로 회귀 테스트 5건 실패
     - tests/economic-12-factor-rank-disjoint-r2.test.mjs:19:1
     - tests/economic12-four-issues-r8.test.mjs:22:1
     - tests/inflation-research-inline-ui-r1.test.mjs:8:1
     - tests/inflation-research-inline-ui-r1.test.mjs:16:1
     - tests/r4-economic-employment-stored-display-50.test.mjs:102:1
  2) CodeQL (check-run 157063839177): scripts/pc-writer/vendor/sheetjs-0.20.3.mjs 내부 15건 전량 실패
     - 행: 4041, 8417(x2), 8419, 8810, 10512, 10761, 12467, 12675, 12883, 12944, 17605, 17905, 18675, 22872
     - 자체 작성 코드 알림은 0건.
- "3일 연속 운영 검증" 단계는 제외한다.

[수행 단계]
1. 격리 워크트리에서 codex/2307-credit-macro-stress-20261222를 최신 main(d22b6d8c...)과 동기화하고 충돌 여부를 확인한다.
2. 기존 테스트 파일을 수정·약화하지 말고 app/economic-indicators/economic-detail-panel.tsx의 기존 displayObservations 선택식을 원형 그대로 복원한 뒤, Credit 보조행만 별도 변수/분기로 결합해 5건 회귀를 해결한다.
3. scripts/pc-writer/vendor/sheetjs-0.20.3.mjs의 CodeQL 15건을 해결한다(HQM .xls 최소 읽기 경량 파서 대체 등 정석 해결 우선; 단순 예외 처리로 덮지 말고 대체 불가 시 근거와 선택지를 보고하고 STOP).
4. PR #2486 최신 Head에서 GitHub CI 5/5(check, analyze, contracts, scan, CodeQL) 전부 SUCCESS 확인 + PC/모바일 화면 깨짐 없음 확인.
5. PR #2486을 Ready로 전환하고 main 병합 후, 정규 zgmini-pc-control Native Core B 설치 경로(64자 SHA-256)로 설치 요청을 제출한다.
6. 설치 후 shared-ops-pc-watcher.mjs의 Idle 1회 자동 Core 실행 결과로 SQLite / D1 / /api/credit-macro-stress/ / /economic-indicators/credit/ 정상 반영을 확인한 뒤 #2307, #2488을 정리한다.

[절대 금지 / 운영 환경 규칙]
- 운영 체크아웃(E:\ZGmini\VScode\zgmini) 및 보호 경로(E:\ZGmini\automation\pc-control, pc-maintenance, pc-watchdog, shared-ops-8074, data\pc-writer) 직접 수정 금지.
- #8074 게시기/워처 설정 변경 및 수동 덮어쓰기 금지.
- PowerShell 5.1 사용 시 $ErrorActionPreference='Continue', $LASTEXITCODE 확인, &&/|| 금지, gh --body-file은 UTF-8 no-BOM 사용, Node/Git/gh는 절대 경로 사용.
- 비밀키/토큰 출력·커밋 금지, 기존 Credit 종합점수·4요인·가중치·과거 점수 변경 금지.
- Source/CI 통과를 운영 완료로 혼동 보고하지 말고, Source·CI·설치·자동실행·라이브 API/UI를 각각 구분해 보고할 것.

[STOP 조건]
- CodeQL 15건 해결에 공식 승인 없는 외부 패키지 추가 또는 보안 규칙 예외가 필요한 경우
- 최신 main 동기화 중 기존 점수 계산/타 도메인 UI 계약 충돌이 발생한 경우
- 동일 명령·동일 오류가 2회 연속 재현되는 경우
```


## 2026-12-22 진행 원장 갱신 (최신 지시 우선)

- 대상 #2307 / PR #2486 / 브랜치 `codex/2307-credit-macro-stress-20261222`.
- 갱신 직전 원격 Head: `38462439fad5a80004c600085973ea46096cb734`.
- #8266은 별도 작업으로 종료. #8267/#8269 병합, #8270 SUCCEEDED, 설치 SHA `231819afa831308993ed3d521bf271cec881a669`, #8272 실PC PASS. 추가 Controller 설치/Manifest 작업 금지.
- #8273은 원격 확보 및 적용 성공, 시험 실패. 기존 map 호출 계약 위반을 수정.
- #8274 Verify PASS (Run 50917939098), #8275 Publish PASS (Run 50918091326), pushed:true / BRANCH_PUSHED. 원격 Head와 게시 커밋 `38462439fad5a80004c600085973ea46096cb734` 일치 확인. 기존 회귀시험 파일 변경 0건, 운영 쓰기 0건.
- displayObservations 복원 작업 완료. 전체 GitHub CI 5/5는 아직 미확정.
- HQM 경량 파서: 원본 및 시험 계약 분석 완료, 구현 0%, Verify/Publish 미제출. CodeQL 15건 해결 미확정.
- 다음 작업: 외부 패키지 없이 CFB/BIFF8 최소 읽기 파서 및 독립 XLS fixture 구현, 기존 기능 검증 유지, SheetJS 소스 대체. 기존 파일 내용 교체 계약 활용; 삭제 지원은 미확인. 보안 검사 우회 금지. 격리 Verify PASS 후 Publish, 원격 커밋 및 CodeQL 검증.
- 최신 사용자 범위는 위 두 수정 작업 및 Verify/Publish까지. Main 병합/운영 설치는 별도 지시 전 실행하지 않는다. 3일 운영 검증 제외 유지. 임의 merge/rebase 금지.
- 원장 갱신은 문서만 변경하며 코드 시험 성공이나 운영 완료를 의미하지 않는다.

## 2026-12-22 재개 후 수정

- 최신 PR 원격 `295964f14948fc389ef3c9bd355cbcdec4bed907`의 기존 선택식 복원 작업을
  보존했다. 지표 표 JSX를 원래 구역 위치에 유지하여 구역 순서 회귀를 수정했다.
  기존 도메인 회귀 테스트·CSS·표의 10개 열은 변경하지 않았다.
- 이미 검증된 OLE/SST/RK 파서를 재사용하는 `readBoundedBiff8Sheet`를 추가했다.
  2MB·1,200행·64열 상한, BIFF8/Sheet1 확인, 손상된 allocation chain·레코드·SST 거부,
  Unicode/CONTINUE·mini stream·NUMBER/RK/MULRK·저장된 수식 숫자 결과를 처리한다.
  RK의 음수 부동소수점 상위 워드를 unsigned로 복원한다. 기존 GSCPI 호출 계약은 유지한다.
- SheetJS 소스·라이선스·설명 및 해당 파일의 ESLint 예외를 제거했다.
  CodeQL 설정·검사 범위·경고 판정은 완화하지 않았다. 시험용 XLS도 독립 fixture writer로 생성한다.
- 저장된 공식 HQM 월평균/월말/Spot 파일 3개의 관측값 4,260개를 이전 검산 SQLite와
  정확 대조했다. 기존 원문을 재사용했고 Production DB 쓰기·공급자 재호출은 없었다.
- 관련 계약·GSCPI 회귀 61/61, 기존 화면 회귀를 포함한 별도 검사 29/29 PASS.
  최종 원격 CI·빌드·PC/모바일 검증은 결과가 확보된 뒤 별도로 기록한다.
- Main 병합·Cloudflare 배포·Native 설치는 미실행이며 보류 기록을 유지한다.

## 실제 운영 반영 중 저장 계약 조정

- 사용자 지시로 제품 #2486을 Main에 병합하고 자동 배포했다. Native B #8279는
  `WRITER_NATIVE_DATA_CONTRACT_CHANGE_USE_MAINTENANCE`로 설치 전 차단됐다.
  `automaticRetryAllowed=false`인 원본 요청을 재실행하지 않는다.
- DB 스키마 변경을 없애고 기존 PC SQLite 테이블의 전용 private kind를 재사용한다.
  원자료는 `raw:<series_id>`/관측일, 파생 자료는 `derived:<metric_id>`/관측일,
  메타데이터는 `meta`/고정 ID로 저장한다. 기존 PK·batch transaction·공개 읽기 경계를 유지한다.
- 실행 중에는 기존 테이블 유무를 읽기만 확인한다. 기본 테이블 부재 시 실패하며 스키마를 생성하지 않는다.
  값 변경 시에만 원자료·파생 자료를 UPSERT하며 source metadata는 같은 transaction으로 저장한다.
- 관련 검증은 기존 값/실패 보존·백필 freshness·0/결측 외에 기존 feed 불변, 공개 input/output에서
  private 행 미노출, 실제 transaction rollback, 기본 스키마 부재 시 변경 없음까지 포함한다.
- 산식·공개 projection/API/UI 계약은 동일하다. Controller 보호 검사와 설치기 코드는 변경하지 않는다.
