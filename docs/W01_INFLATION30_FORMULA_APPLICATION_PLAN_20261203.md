# W01 물가 30개 산식 교체 — 최종 실행 계획
2026-12-03 KST · 사용자 지시: 산식만 변경, 기존 UI 및 운영 구조 유지.

## 1. 목표·범위·현재 상태
- 저장소 `ansqhd5774-Choi/zgmini`, 기존 전담 브랜치 `fix/economic12-inflation-legacy4-r35-20261021` (계획 작성 직전 HEAD 80a89a096658c0a3de5437f50a870d8975a8c3e6). 최신 main 기준으로 관련 변경만 비교·통합하고 기존 커밋 보존. 추가 브랜치 생성, reset/rebase/force push, 무관한 변경 병합 금지.
- 대상 https://zgmini.kr/economic-indicators/inflation/ 의 기존 4요소 물가 점수를 30요소 `CM_INFLATION_30_V1`로 교체하고 현재 점수 및 기존 차트/기간 비교용 데이터를 동일 산식으로 계산·저장·게시한다. 기존 UI 컴포넌트·디자인·문구·표·지표 목록·색상 기준·레이아웃·차트 표현 방식 그대로 유지. 기존 UI 데이터 반환 검증기만 필수 범위 수정.
- 기존 수집기/공급자/API 호출/예약/DB 스키마/API 경로/Controller/Runner/Watchdog/DNS/배포 구조 변경 금지. 별도 위험지표 /inflation/ (Inflation R2), 기존 4요소 위험 진단 자체 및 다른 11개 경제 영역 산식 변경 금지. 종합 시장점수의 물가 비중 8% 유지; 물가 변경에 따른 종합 결과의 자연 변동만 허용.
- 기본 산식 파일은 이미 작성됨: [commit f12e0ea5](https://github.com/ansqhd5774-Choi/zgmini/commit/f12e0ea5fcb37ffbb498ab149b7c6e938be16d16), blob c7b676dec456d5f84ae94ab126af838837957883, `lib/market-score/inflation30-v1.mjs`. 이전 별도 브랜치는 산식 원본 참조용으로만 사용; 해당 파일만 기존 전담 브랜치로 이관하며 별도 브랜치를 더 만들지 않는다. 이전 브랜치 통째로 병합하지 않는다.
- 기본 합계 100%, 30개, 결측 null, 목표점 및 달러 방향은 합성 입력으로 점검됨. 운영 입력 연결·실제 계산·설치·게시 미완료. 시뮬레이션 74점 등 가정값은 운영 데이터로 사용 금지.
- 과거 W01 5/5 완료 이력은 유지하며 신규 산식 작업의 진척과 분리한다.

## 2. 적용할 공통 정본과 성공 경로
- [본체 AGENTS](https://github.com/ansqhd5774-Choi/zgmini/blob/main/AGENTS.md), [제어 AGENTS](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/main/AGENTS.md), [GENERAL_CHAT_START](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/main/docs/GENERAL_CHAT_START.md), [GENERAL_CHAT_PREWORK](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/main/docs/GENERAL_CHAT_PREWORK.md), [PC_AUTOMATION_STANDARD](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/main/docs/PC_AUTOMATION_STANDARD.md), [Owner 승인 정책](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/main/docs/operations/owner-approval-policy.md), [GitHub 기능별 대체 경로](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/main/docs/operations/github-capability-fallback.md), [무료 도구 기준](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/main/docs/FREE_TOOL_FALLBACK_RUNBOOK.md).
- 기존 [W01 5단계 원장](INFLATION_5_STAGE_PROGRESS_LOG_R1_20261121.md) 2026-11-23 5/5 DONE 및 최종 CI 결과 재사용. 증거가 바뀐 범위만 확인. 기존 성공 요청을 재실행하거나 재설치하지 않는다.
- 운영 호스트 PC 한 대, 기존 설치 경로/설정 우선. 무료 GitHub 연결 → 기존 인증 gh CLI → 등록된 고정 Issue 경로(해당 기능에서 지원 확인된 범위). 유료 도구/RDC 금지. 연결 도구 기능 미지원은 전체 연결 장애가 아니다.
- A는 등록된 operation/schema의 고유 requestId 단회, 원본 status/code/실행 SHA/JSON·TXT 회수. B는 정확 파일 manifest/해시·현재 preimage CAS·lease·백업·복구·단회 Claim·실제 설치 영수증. 2026-12-02 Owner 정책에 따라 일반 코드·A/B에 중복 Owner 승인 추가 금지; 기존 보안/권리 보호 유지. 승인되지 않은 임의 원격 명령·SQL·경로 실행 금지.
- 역사적 성공 증거(현재 상태로 복사하지 않음):

| 원본 | 확인된 효과 | 재사용 범위 |
|---|---|---|
| [#2009](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/2009#issuecomment-6947180283), Run 44077269668 | A401_PRIVATE23_SOURCE_READBACK_VERIFIED, 23/23 | 원자료 조회 방식. 전체 역사 이력 증명 아님 |
| [#2716](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/2716), Run 45015935303 | 후보 원자료 및 checkpoint 확인 | 7개 원자료 연결 |
| [#2717](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/2717#issuecomment-7078270219), Run 45015985293 | D1 7/7 READY | 후보 공개 결과 검증 |
| [#2878](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/2878#issuecomment-7094387304), Run 45131450648 | D1 19/19 READY, localMatches=true | 기존 공개 결과 검증 |
| [#2791](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/2791) | 기존 Core/Writer 자연 실행, 변경 없는 정상 분기 | 기존 주기와 게시기 유지 |
| [#1328](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/1328#issuecomment-6830664260), Run 43267690493 | WRITER_APPROVED_PREIMAGE_READONLY | 설치 전 현재 CAS 조회 방식 |
| [#2728](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/2728#issuecomment-7078499371), Run 45017438158 | WRITER_B_INSTALLED_VERIFIED, LOCAL_OVERLAY 2파일 | 정확 파일 선택 설치 방식만 재사용 |
| [#2786](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/2786#issuecomment-7088907211), Run 45092797706 | R2 로컬/D1/차트 마지막 점 일치 | 검증 방법만 재사용; R2 산식/키 변경 금지 |
| [공개 CI 45139418016](https://github.com/ansqhd5774-Choi/zgmini/actions/runs/45139418016), [UI CI 45142308760](https://github.com/ansqhd5774-Choi/zgmini/actions/runs/45142308760) | 기존 7/19 공개 및 R2 PC·모바일 검증 | 기존 무료 검증 방식 재사용, UI 수정 없음 |
| [#3306](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/3306#issuecomment-7128554019), Run 45373166159 | CF_ACTIVE_DEPLOYMENT_READONLY_VERIFIED | 필요 시 기존 공식 배포 읽기 |

## 3. 산식 및 30개 입력 연결 계약
지표 ID는 기존 카탈로그 원본 번호를 유지한다. 화면 번호나 배열 순서를 ID로 간주하지 않는다. 4요소 + 19 + 7의 내부 계산 입력 총 30개이며 현재 화면 표시 목록은 변경하지 않는다.

| ID | 시계열 | 가중치 % | 변환 |
|---|---|---:|---|
| corePce | PCEPILFE | 14 | YoY, 목표 2 |
| coreCpi | CPILFESL | 10 | YoY, CPI-PCE 차이 보정 |
| cpi | CPIAUCSL | 6 | YoY, CPI-PCE 차이 보정 |
| inflationExpectations | EXPINF5YR | 9 | % 원값, CPI 환산 목표 |
| 31 | NY_FED_SCE_ONE_YEAR_MEDIAN | 5 | % 원값, 조사 편향 보정 |
| 12 | CES0500000003 | 4 | YoY+3M (SA 확인) |
| 13 | ECIALLCIV | 5 | 전년 동분기 대비 |
| 14 | PRS85006111 | 4 | 전년 동분기 대비 |
| 24 | WPSFD4 | 4 | YoY+3M (SA 확인) |
| 25 | WPUID61 | 2 | YoY |
| 5 | WPU1017 | 1 | YoY |
| 6 | WPU102502 | 1 | YoY |
| 7 | WPU081 | 1 | YoY |
| 8 | WPU061 | 1 | YoY |
| 9 | WPU012 | 1 | YoY |
| 10 | WPU0221 | 1 | YoY |
| 11 | WPU029 | 1 | YoY |
| 22 | CUSR0000SEHA | 4 | YoY+3M (SA 확인) |
| 23 | CUSR0000SEHC01 | 4 | YoY+3M (SA 확인) |
| 1 | MCOILWTICO | 3 | 월간 YoY |
| 3 | DHHNGSP | 2 | 월평균 YoY |
| 2 | EMM_EPMR_PTE_NUS_DPG | 2 | 월평균 YoY |
| 4 | EIA_INDUSTRIAL_US | 1 | YoY |
| 19 | IREXFUELS | 3 | YoY |
| 21 | NY_FED_GSCPI | 2 | 원래 표준화 지수 |
| 18 | DTWEXBGS | 2 | 월평균 YoY, 방향 반전 |
| 16 | MTS_TABLE_4_CUSTOMS_DUTIES_405 | 1 | 연속 12개월 누적액 YoY |
| 26 | DPCERA3M086SBEA | 3 | YoY+3M (SA 확인) |
| 29 | GMF | 2 | 실질 PCE YoY - 제조업 생산 YoY |
| 28 | MTM/TI | 1 | 생산 YoY - PPI 근사 실질재고 YoY |
| 합계 | 30개 | 100 | |

산식: 목표 접근도 S=clip(100-30*max(x-T,0)-50*max(T-x,0),0,100). 일반 압력 z=(x-median(H))/(1.4826*MAD(H)), S=clip(75-25*z,0,100). SA 확인된 월간은 z=0.6*zYoY+0.4*z3M; 기타는 YoY. GSCPI는 native z, 달러는 부호 반전. 실질재고 YoY=100*((1+nominalYoY/100)/(1+finalDemandPpiYoY/100)-1). 가중합 I=sum(w_i*S_i)/100, w_i는 표의 % 숫자. 0~100 범위, 계산 중 반올림 금지.
- YoY는 정확한 전년 동기(월 12개월/분기 4분기), 3M=100*((X_t/X_(t-3))^4-1). 주/일간 월평균은 완결된 비교 가능한 월만 사용. 누락 기간·중복·분모 0/부적절한 부호는 null; WTI 등 부호 문제에 임의 절댓값 사용 금지.
- 기준 확정 계획: 기존 `buildInflationBatchA`의 coreCpi/headlineCpi target 계열 재사용(기존 60개 최소 paired wedge); 해당 평가 시점에 실제 가용한 자료만 사용. 5년 기대 목표는 CPI 환산 기준, SCE는 조사별 역사적 편향 보정. 구체적 역사창/보정은 기존 자료/정의 확인 후 명시적 고정값으로 결정. 앞선 제안은 월 60개월/분기 20분기이며 확정 운영 값이 아니다. 현재 함수의 최소 12개 기준만으로 무조건 정상이라고 판정하지 않는다. MAD=0, 이력 부족, 단위/빈티지 불일치, 가용일 미확인 시 해당 요인 미산출. 관세 순수납은 실효관세율이 아닌 대리지표이며 12개월 누적 분모 비양수는 미산출. 가중치 재배분·가짜 50점 금지.
- 실제 PIT를 주장하려면 observationDate뿐 아니라 당시 availableAt/vintage 증거 필요. 현재 빈티지 과거값을 초기 발표값으로 소급하지 않는다. 현재 산식 코드가 READY만 신뢰하므로 호출측에서 가용일/정의/최신성 검증을 반드시 수행. 신규 산식/기준 고정 전 실제 운영값 전환 금지.

## 4. 최소 코드 작업 순서 및 완료조건
1. **이관**: 위 원본 blob을 기존 담당자 브랜치에 그대로 이관. 최신 main과 비교하여 필요한 파일만 통합하고 무관한 기존 브랜치 차이를 PR에 포함하지 않는다. 기존 PR/작업 충돌 확인.
2. **PC 원자료 연결**: `worker/inflation-history-reader.mjs::loadStoredInflationSeries` (PCEPILFE/PCEPI/CPILFESL/CPIAUCSL/EXPINF5YR) 및 `scripts/pc-writer/inflation-causal-public-preview-r1.mjs`의 readPpi/readGasElectric/readSce/readSupply/readPit/readMacroSeries와 `inflation-causal-candidates-public-7-preview-r1.mjs`의 readSource/readObservations/provenance 검사를 재사용. 비공개 함수는 필요할 때만 최소 내부 조회 인터페이스로 연결. 기존 공개 projection의 summarize/project 함수는 13개 제한 그대로 유지하고 계산에는 요약 전 전체 관측 배열을 사용. PC의 기존 native read-only/query_only/일관된 읽기 트랜잭션을 재사용. 원자료 외부 게시 금지.
   - 기존 root 설정 우선(기본 E:\ZGmini\data\pc-writer). `storage/core.sqlite`의 기존 api_history_snapshots_v1/chunks 및 market_input_batches_v1; `inflation-causal-r1/bls-ppi8.json`, `gas-dhhngsp.json`, `electricity-industrial-eia.json`; `supply-r10/gscpi.json`, `DPCERA3M086SBEA.json`; `inflation-causal/sce31/latest.json` 및 기존 해시 파일.
   - 후보 폴더 `inflation-causal-candidates-r1/`: eia-us-regular-gasoline-weekly.json, treasury-mts-customs-duties.json, bls-cpi-ppi3.json, census-m3-manufacturing-inventories.json, fed-g17-manufacturing-ip.json. 기존 source/provenance 계약 보존.
   - 결과: ID·단위·시점·유효 이력·기준값을 가진 30개 입력. 부족한 항목만 원인 명시, 신규 수집/공급자 변경 없이 미산출 유지. 26개 공개 READY 역사 증거는 기준 기간 충분성의 증거가 아니다.
3. **계산 연결**: `scripts/pc-writer/market.mjs::calculateMarket` 기존 PC 실행에서 신규 `calculateInflation30({rows})` 결과를 전달. `worker/market-score-r1.mjs::createMarketScoreR1Handler/composeMarketSnapshot`의 `publicDomains.inflation:buildLegacyMarketInflationDomain(diagnostic,asOf)`에 신규 결과를 버전별로 연결. 비PC 방문자 GET에서 계산 금지; 기존 legacy 진단은 보존. `buildCmR1DomainResults`와 `buildCompositeMarketScore` 기존 계약 그대로. 신규 30개 완전하지 않을 때 기존 정상 점수/날짜/버전 그대로 보존, 신규 점수로 오표시 금지; 다른 영역 정상 처리 막지 않음.
4. **과거 계산**: 기존 차트 기간/날짜 배열을 사용하여 각 가용 시점의 신규 산식 결과 계산. PIT 미확인 구간은 결측 유지; 현재 빈티지 값을 당시 가용값으로 주장하지 않는다. 이전 산식의 과거 저장본을 보존하고 신규 버전 이력과 혼합하지 않는다. 기존 기간 비교 데이터 역시 동일 신규 산식만 사용. 마지막 점=현재값 및 기준일 일치.
5. **표시 연결**: `lib/economic-inflation-stored-display-r4.mjs::verifiedEconomicInflationScore/verifiedEconomicInflationChart`의 legacy 4개 전용 조건을 신규 버전 인식으로 최소 확장. 30개 고유 ID, 고정 가중치, 유효 점수, 가중합/관측일/이력 버전 확인. 기존 4요소 정상 표시 경로 보존. 기존 함수 반환 형태 유지. app UI 파일, 표/목록/문구/스타일/차트 컴포넌트 수정 금지.
6. **기존 저장·게시**: `scripts/pc-writer/run-local.mjs` → `local-market-result.json`, `local-market-ledger.json` → `publish.mjs::publishMarket` → 기존 `market_public_snapshots_v1/current` → `worker/market-operational-store.mjs::storedMarketResponse` → `app/api/market-score/route.ts::GET`. 기존 계약으로 수용 가능하면 파일 변경 0. 신규 API/테이블/Writer/예약 없음. 정확한 신규 method/version, 30개 점수 및 기존 호환 공개 결과만 저장.
7. **운영 적용**: 관련 회귀만 기존 CI로 검증 → 기존 전담 브랜치에서 승인된 변경만 PR → main. Writer 파일 변경은 현재 설치 원본 CAS/manifest/backup/lease 확인 후 기존 선택 설치 경로(#1328/#2728 방식). 설치 SHA·실행 SHA·main SHA·Cloudflare 배포 SHA 구분. 기존 정규 PC 계산/게시 경로 사용, 동일 효과 중복 실행 금지. Git Integration 자동 배포, 직접 Wrangler 배포/DNS 변경 금지.
8. **완료 검증**: 실제 30개 원자료 계산값, 로컬 저장 결과, D1 current의 inflation, /api/market-score, 대상 페이지 점수 및 차트 끝점 값·날짜·버전 일치. 기존 8% 및 다른 11개 산식/R2/UI 유지. 필요한 관련 회귀(가중치·경계·결측·중복·시간/버전·역사 이력)만 기존 검사에 반영하고 새 검사 체계/워크플로우 없음. 관련 경로 실패 시 정확 실패 입력·조건 최소 수정 후 재검증; 무관한 실패를 전역 차단으로 확대하지 않는다.

## 5. 진행 기록 및 종료
- [x] 기본 산식 코드 작성(이전 별도 브랜치, 합성 입력 검증).
- [ ] 기존 전담 브랜치 이관.
- [ ] 실제 저장 이력·기준 확정 및 30개 입력 연결.
- [ ] 신규 PC 산식 및 현재/과거 계산 연결.
- [ ] 기존 표시 검증기 호환 및 관련 회귀.
- [ ] 관련 변경 PR/main 및 선택 설치.
- [ ] 기존 계산/게시 및 D1/API/페이지 값 검증.
- [ ] 변경 범위 최종 확인 및 실행 이슈 종료.

계획 등록 자체는 산식 운영 완료가 아니다. 현재 미확인: 30개 전체 실제 역사 자료, PIT/현재 빈티지 구분, 기대물가 기준 및 역사창 확정, 실제 설치·계산·게시. 원자료 조회가 실패하면 해당 요인만 명시하고 가짜 값을 만들지 않는다. 최종 완료는 실제 신규 값이 기존 페이지에 표시되고 차트와 일치하는 상태이다. 현재 요청은 계획 및 실행 이슈 등록까지이며 이 커밋에서 산식 이관이나 운영 변경은 하지 않는다.

## 2026-12-03 — 설치 대상 정합화 및 기존 독립 B PR 충돌 해소
- 기존 #5492 STOP과 #5437 보호 원장의 ABSENT 기록을 재사용. 후보 b550089a의 `scripts/pc-writer/market.mjs` 및 `inflation30-stored-domain-v1.mjs`가 `lib/economic-inflation-stored-display-r4.mjs`를 직접 import하므로 해당 파일은 PC 설치 필수이며 제외하지 않는다. A scope의 digest 및 보호 원장의 expectedEffect와 B effect change 동치 검사가 있어 기존 A 또는 effect만 변경할 수 없다.
- 기존 제어 브랜치 `approval/inflation-candidate-seven-source-writer-b-20261108`의 [#5482](https://github.com/ansqhd5774-Choi/zgmini-pc-control/pull/5482)에 [새 불변 A scope R2](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/a2c397c9f3877936c5d65f80a5b944854d453fcb/approvals/writer-preimage/w01-inflation30-1832-r2.json) 추가, commit a2c397c9, blob 1e7460779348e8d701e1f56d1071ae27df860801. 동일 10경로에서 해당 1개 M→A, 6M/4A; 나머지 9개 및 원본 #5437과 기존 명세 보존. 다른 9개 현재 상태는 보호 원장과 실제 조회로 확인해야 한다.
- #5482 기존 독립 B 구현의 이전 HEAD 17544fa7 CI 13/13 SUCCESS. Main 6683441d와 겹친 3경로를 3-way 통합(동일 문서 삽입은 양쪽 보존, 소스 수정은 비중첩), 두 부모의 merge commit [22dd8b3c](https://github.com/ansqhd5774-Choi/zgmini-pc-control/commit/22dd8b3c2bcd281510140d80c7e77e495c91ee2f), 기존 브랜치 non-force 전진. 비교 main 대비 behind=0, 14개 변경 경로, PR mergeable=true. 최신 HEAD CI 13개 진행 중으로 이전 CI를 새 HEAD 성공으로 간주하지 않는다. 새 브랜치/Workflow/운영 설치 없음.
- 다음: 정확 최신 HEAD CI 및 Main 반영 후 변경된 불변 scope R2에 대한 고유 A 조회 1회(기존 #5437 재실행이 아님), 정확 결과에 묶인 R2 effect 명세 작성 및 기존 독립 준비 실행. #5482 실제 Receiver/Watchdog 운영 적용과 고정 독립 B 지원 확인 후 단회 설치 및 실제 계산·게시·D1/API/UI 검증. 기존 보호/권한 및 원자료 계약 유지. 기존 8단계 기준 3/8 완료(산식·이관·표시 회귀), 3부분, 2미완료; 산식 운영 성과는 아직 없음.

## 2026-12-03 — 독립 B 소스 Main 및 R2 A/B 준비 연결
- #5482 HEAD 22dd8b3c 정확 CI 13/13 SUCCESS. 최신 Main 59292131과 추가 공통 watchdog 수정 비중첩 확인 후 기존 PR 병합 [3ae1e8e0](https://github.com/ansqhd5774-Choi/zgmini-pc-control/commit/3ae1e8e092801c2545ff989daeea8d5651124e42), Main A R2 blob 1e7460779348e8d701e1f56d1071ae27df860801 readback 일치. 운영 설치와 소스 병합 구분.
- 정정 R2 scope 바이트 SHA256 933708234e002419ea0af10b6eb5473f47131739599a018083026d38407ed063. 새 고유 [#5495](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5495) A 요청 1회 생성, 원본 #5437 재실행 0. 기존 등록 경로에서 두 Run 47005546072/47005546746 SUCCESS 및 JSON/TXT 4/4 readback PASS. 실행 SHA 17208f2eaf8a5c4b623e47860ab4210325f266d9, SUMMARY_ONLY 보호. 원본 결과 보존 및 #5495 CLOSED; 실제 파일별 상태는 공개 결과에서 확인 불가.
- R2 effect 1파일 [PR #5496](https://github.com/ansqhd5774-Choi/zgmini-pc-control/pull/5496), HEAD aec4b727 CI 3/3 SUCCESS, Main 병합 db682521, blob 9667a51f61c6edfc210b15aca70d4d80e288d9bb 확인. 10개 목표 해시 보존, 6M/4A, A #5495 정확 연결, PREPARATION_ONLY. 기존 A/B 명세 변조 0.
- 기존 고정 독립 준비 [#5497](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5497) 신규 R2 효과로 1회 접수. 현재 결과 미회수. 이전 #5492 또는 동일 요청 반복 금지.
- 독립 B 실행기 운영 설치는 미완료. 기존 Receiver handoff #5439 PASS, 설치 목표 e3b25d1 확인(최신 실제 상태는 별도 확인 필요). e3b25d1→3ae1e8e0 비교에서 7파일 설치 대상 중 maintenance-agent/contract/update 변경 확인; 다른 담당자 변경 포함 가능하므로 정확 최신 installed bytes 및 기존 handoff/독립 bundle 검증 계약으로 최소 통합. 별도 Runner/Workflow/권한 추가 없이 기존 경로만 사용. 준비 성공 뒤에도 B 운영 반영 확인 이전에는 설치 요청 제출 금지.
- 전체 3/8 완료 유지. 운영 설치, 실제 산식 계산, 게시 및 D1/API/UI 검증 미실행.

## 2026-12-03 — W01 최소 PC 후보 R3 구성
- #5502 및 증거 PR #5505의 실제 Task fallback/Receiver dca2fd35 PASS를 재사용. #5503은 Task 통과 후 `WRITER_B_IMPORT_MISSING_DEPENDENCY_STOP`: growth-r2-saved-factor-history.mjs와 d05-final-score-local-readback-r1.mjs 부재. 다른 기능의 파일 설치/공통 실행기 수정 없음.
- 공개 GitHub 원본 55b83b8394244fb8d510dadedcca3aaafaa57a75의 run-local SHA256 fdc641e3…에서 기존 승인 W02 delta/R44 readback, WiFi, taxonomy, paid composite, core092, W01 R2, W05 sidecars, W06 CNN의 9개 순차 insertion manifest를 재현. 각 전후 SHA256 10단계 일치, 최종 92d98c3cbc115ddef3773e19c3cd200653d35c2f6d16caee495fe08e68d8a13f. 과거 #45881462406 sourceIdentity EXACT_GIT_BLOB 증거와 일치. #4871 이후 최신 확인된 운영 HEAD 728ec299…은 4개 다른 파일의 실제 설치 기록이며 이를 현재 HEAD로 단정하지 않음.
- 기존 #1836의 W01 전용 2개 변경 hunk만 위 재현 파일에 적용, 역변환으로 원본 전체 동일 및 literal import 목록 불변 확인. 신규 목표 SHA256 20bbe6e74cfd8035ace27956aea4f4dc92ad9da9b90fd86ddbc4771687202768. [PC 전용 후보 67478f24](https://github.com/ansqhd5774-Choi/zgmini/commit/67478f248173cce18f9d1f8bd028163bd3642937), blob 2deba310f650ef6ca0d1c6625c19551b578ab660. 나머지 9개 대상 Git blob은 기존 b550089a와 동일. **이 run-local 파일은 운영 PC 선택 설치 전용 후보이며 Main 전체 파일로 병합하지 않는다.** 기존 Main의 W01 웹 코드 보존.
- 기존 read-only insertion preview를 현행 원본 일치 확인에 재사용할 [PR #5507](https://github.com/ansqhd5774-Choi/zgmini-pc-control/pull/5507) 생성, R3 baseline spec 및 동일 6M/4A 새 불변 A scope만 포함. preview의 메모리상 comment/after digest는 설치 후보가 아니며 before identity만 증명. 현재 실제 PC 원본 일치, 새 candidate-bound A, R3 effect, 준비/설치와 관련 런타임 회귀는 미완료. 기존 #5495와 #5503 재실행하지 않음. 정적 해시/역변환/신규 import 검사는 실행한 것만 기록, Node 테스트/CI를 실행했다고 간주하지 않음.
- 다음: #5507 정확 HEAD CI/Main→기존 preview에서 실제 운영 HEAD/원본 SHA 확인→변경된 후보에 묶이는 신규 A→R3 effect 및 독립 준비→실제 Writer 설치·계산·게시·D1/API/UI 검증. 현재 3/8 완료 유지. 운영 파일 쓰기 0.

## 2026-12-03 — R3 실제 원본 일치 및 후보-bound A 완료
- [#5507](https://github.com/ansqhd5774-Choi/zgmini-pc-control/pull/5507) CI 3/3 SUCCESS, Main 2e23164bbd49c3fe36a7772f85098aae1101a0af. [#5508](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5508#issuecomment-7364832288), Run 47015027886 SUCCESS, 원격 JSON/TXT 2/2 PASS_READONLY: 현행 HEAD=config 728ec29988eb9da58ee232b8d800fc37bf075809 및 run-local 원본 SHA256 92d98c3c… 일치. 원본 실제 확인으로 R3 재현 기준 확정. 메모리 preview after digest는 설치 대상 아님. #5508 CLOSED, 운영 쓰기 0.
- 새 불변 R3 A [#5509](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5509) 1회 생성, 후보 67478f248173cce18f9d1f8bd028163bd3642937, 기존 담당 branch 지정. 실제 승인 A Job 2/2 SUCCESS, JSON/TXT 4/4 PASS readback, 실행 SHA 17208f2e…; Run 47015592908 SUCCESS, Run 47015592593 전체 FAILURE는 별도 public-readonly-intake의 SOURCE_BRANCH(main-only 소스 검토)이며 public-approved-a는 SUCCESS. 소스 전용 observer에 운영 승인 권한 없음, 검사 변경/우회 없음. #5509 CLOSED, SUMMARY_ONLY 보호 원장은 독립 준비에서 재검증.
- [R3 effect PR #5510](https://github.com/ansqhd5774-Choi/zgmini-pc-control/pull/5510), HEAD 17a6d61b5f4c1847732d7c79bca07624045c54c8. 정확 10경로 6M/4A, 나머지 9개 target 해시 유지, run-local만 20bbe6e7…, 후보 branch/SHA와 A #5509 결합. 현재 CI 진행 중, 병합 및 독립 준비 결과 미확인. 기존 #5437/#5495/#5503 재실행 없음.
- 다음: #5510 CI/Main readback 후 독립 준비 단회, 성공 시 실제 운영 B 실행 계약으로 설치·계산·저장·게시·D1/API/UI 검증. 전체 3/8 완료 유지. 후보 Node 런타임 시험 및 실제 설치 미완료.
- #5510 후속: CI 3/3 SUCCESS, Main 병합 f285c1ecc812adb33b46746de459fede5a4ca3cf, R3 effect blob e97b28ec3780cbd1949ea36e2c76bfc648cd10eb readback 일치. [#5511 독립 준비](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5511) 1회 접수, requestId pc-18320000-5509-4c9d-8e21-202612030003, 현재 회신 미확인. 기존 #5509 A 재사용, 설치/계산/게시 미실행.

## 2026-12-03 — R3 준비 PASS 및 독립 B 실제 접수
- [#5511](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5511#issuecomment-7364998105): PASS / PREPARED_NOT_AUTHORIZED, 정확 A #5509, control f285c1ec, 10파일, effect SHA256 ceb5af6f72d32d09b6b7683e819f05f4cb1f32c8916f0817b78e5fa34fe1edac, manifest SHA256 2070b29feca9e13d960f518b2485e4cfd5e54672473824724a4d792263c1275f, 운영 쓰기 0. 기존 파일 부재/Task 추적/신규 import STOP 해소. 준비 자체는 설치가 아님.
- 운영 Receiver dca2fd35의 설치/실행 소스 검증 PASS 및 정확 7필드 독립 B 계약 재사용. [#5512](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5512) requestId 18320000-5511-4db6-9c31-202612030004, 3개 라벨 생성 시 지정, 정확 R3 effect에 한정해 단회 요청. 독립 접수 QUEUED (7365027193), 실제 Receiver 고유 claim 검증 ACK (7365040918). 별도 shared-resource/issue-admission.mjs의 기존 6필드 Writer Workflow schema 검사에 따른 REQUEST_MANIFEST_OR_IDENTITY_INVALID 댓글(7365028885)은 독립 B 7필드 경로의 실행 거부가 아님. 실제 claim ACK 이후 재제출/Issue 본문 변경 금지. 최종 독립 결과/영수증 미확인. 공통 도구/검증 코드 변경 0.
- 다음: #5512의 기존 요청 최종 실행 결과 및 실제 설치 영수증 회수, 설치 PASS면 실제 자연 Core/Writer 계산·저장·D1/API/UI 확인. 전체 3/8 유지, 설치·게시 완료 미입증.

## 2026-12-03 — R3 운영 설치 완료
- [#5512 실제 최종 영수증](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5512#issuecomment-7365062706), JSON/TXT 2/2 재조회 일치. SUCCEEDED / WRITER_B_INSTALLED_VERIFIED, INDEPENDENT_MAINTENANCE_RECEIVER, 10파일, 후보 67478f248173cce18f9d1f8bd028163bd3642937, 실제 운영 overlay SHA 7f2e18d575870da7fc5785d03f853df90bf6af01. effect ceb5af6f… 및 준비 manifest 2070b29f… 일치, automaticRetryAllowed=false. 원본 결과의 protectedStateUnchanged/workflowEnabled는 null(미검증) 그대로 보존. 설치 성공을 실제 계산·게시 성공으로 확대하지 않음. #5512 설치 범위 종료, #1832 본래 작업은 계속. 재설치 없음.
- 기존 공개 API 직전 조회의 overall asOfDate 2026-12-01; 새 물가 30개 결과, 실행 source, 로컬 원장, D1 및 UI 일치는 아직 미확인. 별도 검증 기능 개발/Controller 변경 없이 기존 원장과 공개 조회 경로 우선. 단계 4/8(50%): 산식 작성·이관·표시 회귀·Main/설치 완료. 실제 입력/계산·게시/화면·최종 종결 미완료.

## 2026-12-03 — 현행 지침 재대조 및 설치 이후 실행 원장 관측
- 양 저장소 Main AGENTS, GENERAL_CHAT_START/PREWORK, PC_AUTOMATION_STANDARD, FREE_TOOL_FALLBACK_RUNBOOK, github-capability-fallback, 독립 A/B/C, 단일 PC 정본, Owner 정책, Cloudflare 공식 읽기 표준 및 기존 Writer B 운영 계약의 현행 관련 범위를 대조. 본체 AGENTS §10/11/14의 유료 TinyFish/Firecrawl 금지 및 무료 공식 경로 우선이 명시됨. 앞선 TinyFish 호출은 담당자의 지침 위반으로 인정하며 재호출하지 않음. 별도 검증기/Controller/Workflow/예약 변경 0.
- 기존 #5512 설치 완료/종결과 #5426 원자료 A PASS(SUMMARY_ONLY) 재사용. 신규 설치 이후 자연 실행 checkpoint 확인에 필요한 기존 등록 A/light core-status를 독립 Watchdog [#5516](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5516)로 단회 접수. 현재 공개 결과는 미확인; 실제 체크포인트 상세는 보호 원장에 유지. 기존 공개 정책은 상태만 반환하므로 A PASS를 30개 계산/게시 PASS로 해석하지 않음. #5516은 신규 검증기나 종료 Gate가 아님.
- 무료 기본 Web의 공개 API/페이지 직접 열기 불가 및 격리 실행 환경 공식 HTTPS GET의 DNS 해석 실패 확인. 해당 도구 실패를 운영 사이트 장애로 분류하지 않음. 기존 앱 Workflow 목록에는 W06 전용 자동 실행은 있으나 W01 전용 요청 등록 증거 없음; 다른 기능 경로 우회/신규 실행 구조 추가 안 함. 설치된 W01 코드에서 실제 local-writer-last-run.json의 inflation30 status/missingFactors/reasons 기록, 30개 완전성 실패 시 이전 정상값 보존, current-vintage 과거 PIT 임의 생성 금지 확인. 정확한 현재 계산 결과와 local/D1/UI는 미회수. 기존 인증된 운영 환경에서 해당 Writer 원장과 승인 공개 결과만 조회해야 함. 전체 4/8(50%) 유지.
- #5516 후속: [실제 독립 A PASS](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5516#issuecomment-7365410295), actualExecutionSha 17208f2eaf8a5c4b623e47860ab4210325f266d9, RESULT_REDACTED. 해당 조회의 성공만 확인, 운영 checkpoint 상세/신규 Writer 산식 계산/저장/게시 여부 미입증. 신규 Core 요청 반복 금지. 조회 이슈 범위 종료; #1832는 OPEN.

## 2026-12-03 — 사용자 승인 V2 혼합 빈도 산식 및 통합
- 사용자 승인: 일 2 / 주 1 / 월 25 / 분기 2 독립 관측 주기, backward as-of, 정상 미발표 시 유효값 유지. 30개 기존 가중치·평가함수·직접 비교 기간 정렬 유지. 기존 V1 설치 영수증 보존, V2와 구분. 새 브랜치 및 수집/예약/DB/Controller/UI 변경 없음.
- [V2 순수 후보 및 6/6 격리 회귀](https://github.com/ansqhd5774-Choi/zgmini/commit/4b6125f7bf4a5edf0af1e43f6d6ac3bb19b62c82); 일간 동일 전년 달력일 이전 7일 이내, 주간 정확 52주, 원래 주기 5년 reference, 12 distinct months 이상. 사용자 승인 정책을 유지.
- 기존 Writer 진입점에서 V2를 선택하고 실제 reader로 확보된 저장시각 기반 최신 스냅샷과 기존 SQLite 날짜별 조회를 활용해 1년 평가일을 계산. 기존 동일 V2 이력 보존, 이전 V1 fallback의 날짜/버전 보존. 현재 확보한 비legacy reader는 최신 snapshot만 노출하므로 과거 원본 증거가 없는 날은 null; 추가 archive 실제 회수/연결 범위는 미완료. 과거 자료 미입증은 현재 READY를 막지 않음. V2 표시 허용, 같은 버전 과거 trend에서 기존 비교 함수 재사용. 실제 Node CI, 운영 적용/계산/게시 미완료.

- Main 통합: PC 전용 overlay 포함 후보 [da65d294](https://github.com/ansqhd5774-Choi/zgmini/commit/da65d294618129b98eb91aeb34806e0c06bcac1b) 불변 보존. main fa10752ad87c17095b1f8de05ae80559c2033d4f의 전체 파일을 보존하고 W01 변경만 적용한 정상 merge commit으로 전담 브랜치를 전진한다. run-local.mjs는 main 원문에 V2 조건 1개만 적용; PC 전용 overlay를 Main에 반입하지 않는다. 운영 적용은 기존 실제 설치본과 선택 파일 CAS/manifest 계약을 사용하며 아직 운영 파일을 변경하지 않음.
- 정확 Git 원문 기반 통합 격리 JS 회귀 13/13 PASS. 정규 Node CI 및 실제 운영 검증과 별개.
