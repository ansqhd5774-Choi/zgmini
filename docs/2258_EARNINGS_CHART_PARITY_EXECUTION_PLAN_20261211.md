> **현재 판정:** 이 계획서는 2026-12-11 이후의 구현 의사결정·시험·운영 관측을 보존하는 역사 실행계획이다. 최종 완료 여부와 현재 잔여 작업은 [2026-12-16 최종 완료원장](./2258_EARNINGS_FINAL_VERIFICATION_20261216.md)을 단일 기준으로 한다. 과거 날짜의 83%·QFR stale·모바일 잘림·1440px 미검증 기록은 당시 상태이며 현재 상태가 아니다.
>
---

# #2258 기업실적 — 실행 계획 보관본

> **보관본 · 현재 상태: 완료 100% · 필수 잔여 제품 작업 0건**  
> 기준일: 2026-12-16 KST  
> **현재 정본 완료원장:** [2258_EARNINGS_FINAL_VERIFICATION_20261216.md](2258_EARNINGS_FINAL_VERIFICATION_20261216.md)  
> **제품 이슈:** [#2258](https://github.com/ansqhd5774-Choi/zgmini/issues/2258)
>
> ## 문서 적용 규칙
>
> 이 파일은 2026-12-11부터 2026-12-16까지 작성된 실행 계획·중간 진행률·시점별 미완료 관측을 보존하는 **역사적 계획 보관본**이다. 아래에 남아 있는 과거의 75%, 83% 등의 진행률, 미완료 지시, “다음 필수 작업”은 각 기록이 생성된 시점의 상태이며 현재 실행 지시가 아니다. 현재 완료 판정, 최신 이슈·PR 상태, QFR·UI·운영 검증 증거 및 잔여 작업 유무는 위 최종 완료원장을 단일 기준으로 사용한다.
>
> 역사적 기록은 감사 목적으로 보존하기 위해 삭제·재작성하지 않았다. 현재 잔여 작업은 0건이며 이 보관본의 오래된 지시문을 재실행하지 않는다.
>
> ---
>
상태: **완료 · 100%** (2026-12-16 KST · [#2258](https://github.com/ansqhd5774-Choi/zgmini/issues/2258) 종결)  
최종 완료 원장 및 남은 작업: [2258_EARNINGS_FINAL_VERIFICATION_20261216.md](2258_EARNINGS_FINAL_VERIFICATION_20261216.md)  
작업 이슈: https://github.com/ansqhd5774-Choi/zgmini/issues/2258

## 최신 잔여 작업지시문 — 실행 연결부터 실제 화면까지

이 절은 아래 과거 계획의 재개발 항목보다 우선한다. 등록 시점 Main `2b65ad82bbbca82aea490c7844f91ab747e3c186`, 전용 브랜치 `fix/earnings-score-history-20261211` HEAD `d7c660c23d4f9ee8247a0ff38c76eb47188bfdb6` 기준이다. 이후 실제 구현 전 필요한 변경분만 최신 상태로 확인한다. 이번 갱신은 지시문 반영이며 구현·운영 실행·진행률 상향이 아니다.

### 1. 목표와 유효한 완료점

미국 기업실적 E1-R5의 현재 점수·실제 저장 이력·별도 NOT PIT 참고 이력·1주/1개월/3개월/6개월/1년 비교를 기존 정규 실행과 공개 상세/요약 화면까지 연결한다. 단순 제안 생성이나 CI 통과로 종결하지 않는다.

재사용할 완료 증거:
- #2275 Main 병합 `2c56446ff442f05af2e29486bcb7bd70b8281d5d`: Writer read-only reference consumer, actual-first/충돌 제외, NOT PIT 차트 표시와 실패 격리 구현. 당시 exact HEAD `b535e3d8252737f42c16c880af749c3b406df240`, Node 회귀 6,962개·CodeQL·Secret Scan PASS 기록. 이 구현을 다시 만들지 않는다.
- 기존 13요소 현재 점수 parity, 입력 재사용·cache identity·refresh/executor 시험과 연간 연구 결과는 검증한 범위에서 재사용한다. 연구 READY 334/PARTIAL 31은 운영 반영 완료가 아니다.
- #7072의 실제 반환: READ_SCOPE / ENOENT / `pc-writer/earnings-reference-2258`, diagnosticComplete=true, executionStarted=false, operationalWrites=0. 해당 관측 시점 cache 경로 부재는 확정이며 미생성 근본 원인은 아직 미확정이다. 동일 연구 요청을 반복하지 않는다.
- #7051은 PROPOSAL_ONLY이며 테스트 파일 1개만 대상으로 했다. 성공했어도 운영 호출 연결을 구현할 수 없는 명세였다. 원래 Host 실패 하위 원인은 소실되어 미확정이다. #7073/#7076/#7077/#7079의 Host 진단 전달 수정·운영 설치 완료를 재개발하지 않는다.

### 2. 다음 필수 작업 — 기존 정규 호출 연결 구현

확인·수정 범위를 다음 실제 연결부로 한정한다.
- `scripts/pc-writer/local-cycle.mjs`
- `scripts/pc-writer/earnings-r5-reference-cycle-2258.mjs`
- `scripts/pc-writer/earnings-r5-reference-executor-2258.mjs`
- `scripts/pc-writer/earnings-r5-reference-refresh-2258.mjs`
- 필요한 경우 기존 `earnings-r5-official-refresh-cycle-r1.mjs` 및 해당 결과 기반 시험

기존 Main/전용 브랜치에 있는 cycle·executor·cache·identity를 재사용해 실제 정규 호출자를 연결한다. 직접 호출이 안 보인다는 이유만으로 간접 호출도 없다고 단정하지 말고 해당 연결만 확인한다. 과거 원자료 전수조사·전체 연간 재계산·계산기 재개발을 반복하지 않는다.

정규 실행 계약:
- 기존 Core 30분 Task와 현재 점수 수집·계산·게시를 유지한다. 새 Task/Workflow/예약/Controller/Runner를 만들지 않는다.
- reference cache hit에서는 기존 검증된 fast identity를 사용하고 불필요한 전체 SEC 문서 재해시·연간 재계산을 반복하지 않는다. 변경 감지와 cache 갱신 시 필요한 실제 원본 검증은 유지한다.
- miss/입력 변경 시 기존 명시적 admission과 bounded executor를 사용한다. 무조건 Core 안에서 대형 연간 재계산을 동기 실행하지 않는다.
- 실행 source pin, 실행 소유권, 중복 방지, timeout/abort/자식 종료·cleanup·결과 회수를 기존 Native 수명 계약에 맞춰 연결한다. 임의 detached 실행으로 Core 종료 후 권한을 주장하거나 연구 읽기 전용 경로로 cache 쓰기/child 실행을 우회하지 않는다.
- 실패·미생성·잠금·입력 변경은 reference 상태와 원인에 기록하고 기존 현재 점수·Writer·수집·게시를 전체 차단하지 않는다. 불명확한 종료는 STATE_UNKNOWN으로 표시하고 새 실행을 겹쳐 만들지 않는다.
- 임의 고정 메모리 임계값이나 전역 사전검사를 새 Gate로 만들지 않는다. 기존 실제 resource/lease 계약을 유지하고 필요한 대표 실행에서 자원과 진행 증거를 측정한다.

작업은 실제 production 호출자와 결과 기반 회귀시험을 함께 포함한다. 테스트 파일만 허용한 Cline 제안 요청으로 이 작업 전체를 맡기지 않는다. 기존 검증된 직접 개발 경로로 코드·시험·PR까지 진행하며 Cline 제안 경로를 사용할 경우 그 작은 범위에만 사용한다. 공통 Cline 개선 #7080 완료를 이 업무의 선행조건으로 만들지 않는다.

### 3. 브랜치·CI·최소 운영 반영

전용 브랜치를 재사용하되 현재 Main과 diverged(관측 73 ahead/24 behind) 상태다. 전체 브랜치를 Main에 병합하거나 reset/rebase/강제 push/자동 stash하지 않는다. 기존 사용자 변경을 보존한다. 필요하면 최신 Main 기반 `codex/` 전달 브랜치에 이번 잔여 연결 변경과 필수 의존성만 선별하고 원래 브랜치와의 연결·정확한 commit을 기록한다.

- 기존 cache hit/miss·입력 변경·실패 격리 시험을 재사용하고 실제 연결/중복 진입/종료/abort/재개에 영향을 받는 시험만 추가·재검증한다. 문자열 존재 assertion만으로 정규 호출 성공을 주장하지 않는다.
- exact HEAD의 관련 회귀와 기존 CI를 확인한다. 동일 source의 유효 시험을 새로 수행한 것처럼 보고하지 않는다.
- 기존 독립 A preimage → 최소 파일/전이 import closure·실행 manifest → 기존 독립 B Native 적용 경로를 사용한다. 운영 실제 source와 Main 차이를 확인하고 무관한 Main 파일 전체를 덮어쓰지 않는다.
- 원본 설치·실패 영수증은 보존하고 새 승인·등록·사용자 수동 실행 절차를 추가하지 않는다. 실제 도구 권한이나 효과 범위를 우회하지 않는다. 정상 A/B 작업은 기존 승인 정책대로 진행한다.
- 설치 등록, 실제 실행, cache 저장, Writer 읽기·게시를 별도 증거로 확인한다. 등록 성공만으로 실행 성공을 선언하지 않는다.

### 4. 실제 cache·Writer·SQLite/D1 확인

기존 자연 실행 1회와 실제 checkpoint/진행 카운트를 추적한다. cache miss로 장시간 계산 중이라도 정상적으로 전진하면 RUNNING이다. 관찰 timeout을 실제 실패로 바꾸거나 처음부터 재계산하지 않는다. 기존 resume/checkpoint가 있으면 사용한다.

반환할 최소 증거:
- 실제 설치 source/manifest, 실행 ID·시작/종료 또는 현재 진행·lease 상태
- cache 생성 경로의 존재·상태·identity·평가 기간·READY/PARTIAL 수·갱신 사유
- reference hit/miss와 실제 Writer의 cache 읽기 상태·display point 수·현재 점수 불변 여부
- SQLite 실제 평가일·저장일·source fingerprint 및 D1 게시/공개 응답의 대응
- 실패 시 stage/cause/code, 원본 requestId와 재개 가능한 마지막 완료점

#7028의 source 문자열만으로 실제 설치본을 확정하지 않는다. 당시 reference status null / displayPoints=0 / cacheRead=NOT_ATTEMPTED는 cache 손상 증거가 아니며 새 실제 실행 결과로 대조한다.

2026-11-05 중복 점수는 평가일·저장 시각·실행 계보를 대조한다. 정당한 우선순위를 입증하지 못하면 충돌 날짜는 기존 actual-first/충돌 제외 규칙으로 보존하고 데이터 삭제·임의 선택을 하지 않는다. 실제 사용자 목표를 막지 않는 미해결 계보 연구를 전체 종결의 새 Gate로 확대하지 않는다.

### 5. API·상세/요약·PC/모바일 검증

기존 배포·게시 경로를 사용한 뒤 공개 API와 `https://zgmini.kr/economic-indicators/earnings/` 및 실제 요약 소비 화면을 확인한다. 현재 역할·공식 화면 검증 지침을 따르고 무관한 UI를 바꾸지 않는다.

- 현재 점수·평가일·데이터 기준일을 구분하고 SQLite/D1/API/화면의 동일 자료를 대조한다.
- 실제 저장 이력을 우선하며 NOT PIT 참고 시리즈는 별도 유형과 표시를 유지한다. 과거 자료를 PIT로 재라벨하지 않는다.
- 1주·1개월·3개월·6개월·1년 비교는 실제 기준점과 기준 날짜 선택 규칙을 확인한다. 데이터가 없는 경우 0·보간·반복값으로 채우지 않는다. 근거 있는 PARTIAL은 결함과 구분한다.
- 1년 차트의 실제 날짜 범위·유효 점수·결측 구간·최신 점수 연결을 확인한다. HTTP 200이나 차트 축만으로 성공을 선언하지 않는다.
- PC·모바일에서 상세와 요약의 날짜·값·표시 일치, NOT PIT 설명과 기존 접근성 계약을 확인한다. 자동화 제약은 실제 기능 실패와 분리하고 이미 유효한 사용자 화면 증거를 취소하지 않는다.

### 6. 도구 조회 장애와 본 작업 분리

ChatGPT 예약 자동화 get의 호출 전 `404: Action not found`가 재발하면 동일 호출을 반복하지 않는다. 현재 제공되는 공식 peek 등 동일 대상 읽기 전용 조회를 사용한다. 없으면 해당 대화의 조회만 AUTOMATION_BLOCKED로 한정하고 독립적인 코드·시험·PR·설치 준비 작업은 계속한다.

공통 지침 #7081은 Main 반영 완료다. 정상 peek 조회 증거가 기존 get 서버 라우팅 복구나 감시 대상 Cline 성공을 뜻하지 않는다. 예약 삭제·재생성·설정 변경·업무 재실행으로 해결하지 않는다. 제공 측 문제는 공통 #7057에서 추적하며 #2258의 새 개발 선행조건으로 만들지 않는다.

### 7. 종결 기준과 다음 실행

종결은 다음 실제 결과를 확보했을 때만 한다.
- 정규 reference 호출 연결·실패 격리와 exact HEAD 검증 완료
- 최소 Native 적용 및 실제 cache 생성/재사용·Writer 읽기·기존 현재 점수/게시 유지 확인
- 실제 저장 자료와 API·상세/요약·PC/모바일 결과 대조
- 미해결 PARTIAL·충돌·관측 제약을 사실대로 분리하고 사용자 목표를 막는 오류는 처리
- 관련 PR·원장에 source·시험·설치·실행·게시·화면 증거와 마지막 완료점 기록

미래 신규 SEC filing을 기다리는 장기 감시나 추가 성능 연구를 새 종결 조건으로 만들지 않는다. 미관측 미래 동작은 범위를 명시해 DEFERRED로 기록한다. 실제 기능을 막는 실패와 보호 상태 위험은 제외하지 않는다.

기존 83%는 과거 원장의 진행률이며 이번 문서 등록으로 올리지 않는다. 근거 없는 새 백분율도 만들지 않는다. 최종 보고는 실제 수행한 구현·CI·운영·화면 결과와 남은 문제·직접 링크만 짧게 작성한다.

**즉시 다음 실행:** 현재 Main/전용 브랜치의 위 호출자·cycle·executor 차이만 확인하고, 정규 호출 연결과 결과 기반 시험을 구현한다. 실패한 #7051/#7070/#7072 또는 성공한 연구를 재실행하거나 테스트 파일 한 개 제안 생성으로 작업 범위를 축소하지 않는다.


---

# 과거 계획과 증거 — 원문 보존

# #2258 기업실적 종합점수 차트 — 물가·소비 비교 및 실행 계획
기준 Main 7ab98ee43086f01a7b60725cf5ea1fafe8e3b20a, 기존 작업 branch de1498ef5b3b6d320049c1a4f6726e6bc2b895ad. 기존 원장 75/100은 잠정 구현 진척이며 운영 완료 아님. #2237과 분리.
## 확인된 코드 차이
- lib/market-score/inflation30-inputs-v2.mjs:104–136, lib/market-score/consumption-r65-backcast.mjs:15–40: 일별 평가, 별도 backcast. 기업실적 scripts/pc-writer/earnings-r5-production-cycle-r1.mjs:39–40,44–48 및 lib/market-score/earnings-e1-r5-trend.mjs:30–77: CFO 분기 grid, READY만 기본8개, reconstructed→prior trend→current 병합 최대400, label/value만 보존. prior trend에는 재계산도 포함될 수 있음.
- production-cycle:96–104: fingerprint 동일 NOOP 후보 유지. run-local.mjs:125–154: 소비/경기 일별 종합 이력 연결, 기업실적 factor trend 연결. 다른 경로의 일별 이력 여부 추가 확인.
- lib/economic-earnings-stored-display-r4.mjs:69–98: domain.trend 검증, 1년 제한, 충돌 거부. lib/economic-ready-calendar-display-r1.mjs:49–60: 검증된 sparse rows만 달력 투영. 기존 trend를 실제 관측으로 단정 금지.
- app/economic-indicators/economic-detail-panel.tsx:277: 물가/소비 gapGuides 및 showIsolatedPoints 활성, 기업실적 미적용. 기업실적/소비 달력축, 물가 범주축. 공통 renderer 0–100, monotone, connectNulls=false. 날짜가 없는 구간과 명시 null 구분.
- app/dashboard-ui.tsx:264–274,351–359: 소비/경기 calendar mini 분기, 물가 inflationChartDisplay, 기업실적 기존 trend. 재계산 표시 분기도 기업실적 없음.
- app/api/market-score/route.ts: GET 저장 결과만 반환, producer 호출 금지.
## 기존 증거 재사용
#2258 기존 원장: 현재 E1-R5 13요소 parity, reference 4/4 READY, 1Y +2.4 / 3M +3.7 연구 결과, R3 SEC corpus 5997 경로 검증, 28/28 cache/lock 시험 PASS. 연구 305801ms, corpus 82197ms. 현재 R1 정규화 유지, R3 연구 reference CURRENT_UNIVERSE NOT PIT. 최신 branch BLS 재사용 검증 스크립트 존재, 이번 조회에서 실제 실행 결과 미확인.
## 잔여 25점 실행 순서 (기존 75점 잠정 유지)
1. 75→79: 최신 BLS reuse verifier 실행 증거 확보, 기존 parser와 날짜별 deep equality, 시간 측정. SEC issuer fiscal inputs/guidance/BEA/ULC/CFO 재사용 가능 범위 검증. 365일 무조건 계산 금지; 입력 변동일 평가+동일 상태 유지의 동등성 증명, 불가능 날짜 null. CFO 관측일과 발표일 분리. 현재 R1 score/components/raw/historyCounts exact parity.
2. 79→84: 기존 earnings-e1-r5-reference-history, reference-cache/store/corpus 모듈 재사용하여 writer 생산 후보와 연결. cache identity에 실제 calculator closure/입력 fingerprint/평가일 포함. 변경시 refresh, 실패시 검증된 기존 현재 점수 유지, stale reference를 최신으로 재라벨 금지. lock 기능 확대 금지. 정상 NOOP/refresh/실패 시간 및 실제 writer cadence 측정.
3. 84→88: SQLite 실제 E1-R5 저장 이력 lineage 검증, 11/05 충돌 명시 처리(임의 선택 금지), reference 별도 필드 및 실제 우선 병합. 기존 publish/serialization/Native manifest closure 검증. 현재 점수와 타 domain 변경 금지.
4. 88→93: 상세 verified adapter 및 ready calendar, dashboard mini, 기간 비교 1W/1M/3M/6M/1Y를 동일 검증 이력 기준으로 연결. 실제-only 비교와 NOT PIT 표시 분리, gap/isolated/retention 옵션은 실제 결측 의미에 맞게 검증 후 적용. 공통 renderer 및 다른 지표 무단 변경 금지. 단위/회귀/CI 및 PC·모바일 렌더링 시험.
5. 93→98: 승인된 기존 자연 writer 경로로 운영 반영, SQLite/D1/API normalized body hash 및 현재 점수/13요소 parity, 날짜별 실제 우선/결측/기간 비교 확인. 실제 운영 상세·요약 PC/모바일 DOM/SVG 및 스크린샷 확보. 임의 SVG 금지. 미래 신규 입력 자동 갱신은 실제 관측 전 NOT_VERIFIED로 별도 기록.
6. 98→100: PR CI 및 운영 증거, 변경 파일/보호 상태/잔여 제한 원장 기록, 관련 완료 이슈만 종료. 사용자 요구 미충족 또는 운영 미검증이면 종료 금지.
## 역할 및 보호
Cline은 단일 모듈의 제한된 구현/테스트 초안만, PowerShell은 pinned SHA/blob 검증 및 독립 실제 PC 시험. docs/CLINE_OPERATOR_PROMPT_GUIDELINES_R1.md 준수. 기존 산식/가중치/정규화/수집기/DB schema/Controller/Task/Runner/Workflow 및 다른 담당자 보호. 신규 수동 반복 수집 금지. 현재 문서만 반영, 운영 코드 변경/배포 없음.


---

## 2026-12-12 #2237 표준 작업 양식 적용 — 현재 진행 원장

### 목표 및 작업 경계
이 문서는 #2258의 전용 실행 원장이다. 물가 #1832·소비 #2223·경기 #2237의 검증된 업무 순서를 재사용하되, E1-R5 13요소·SEC 500개 기업·CFO 분기 관측·Native parser/계산기·고비용 reference 연산은 기업실적 고유 계약으로 취급한다. 공통 #2028, 주식 #1883 및 다른 기능 담당자의 범위는 수정하지 않는다.

### 실제 확인된 현재 상태
- 사용자 최신 화면(2026-12-12): 74.3점, 1주 +0.2, 1개월 -1.8, 3개월 미표시, 6개월 +3.5, 1년 미표시. 차트 표시 시작 구간과 실제 API/저장 평가일은 종단 재검증 대상이다.
- 현재 E1-R5 계산 점수: 74.33184713375796, 13/13 READY, candidate evaluation 2026-12-10. 2026-12-11 08:53:01.081Z last NOOP fingerprint match 기록.
- SQLite 조사: snapshot 70, READY 56, unique evaluation dates 35, trend 43. 2026-11-05 점수 충돌 2건은 아직 원인 및 우선순위 미확정.
- SEC corpus: 5,997개 경로 reference 검증 기록. Source 존재 검증과 filing 재무 사실의 완전성은 같은 증거가 아니다.
- 연간 NOT PIT 연구: 365개 평가일, 334 READY / 31 PARTIAL. 별도 이전 연구의 일부 날짜 결과와 혼합하지 않는다.
- 최적화 검증은 BLS·SEC fiscal·guidance·Native parser 및 cache 단계별 시험으로 한정한다. 약 75.2배는 real reference cache hit/miss 단일 실험 결과이며 전체 Writer 주기 성능 향상으로 확대 해석하지 않는다.

### 마지막 유효 실행/검증 증거
- Current score / full scorer Native parity hash: `090f1ad6eebb4fc54d37e947485529e4d676ebdb26dc2d2acf026d7b8ea46115`.
- Full-year research: calculation 921060 ms, reported peak RSS 1424.242 MiB, READY 334 / PARTIAL 31. Corrected evidence verification 16/16; resource-supervision gate was not proven.
- Real cache: 5,997 documents, 12/12 admitted (11 READY, Jan 1 PARTIAL retained), miss 256638.9134 ms / hit 3412.8641 ms; candidate unchanged, production writes/provider calls/D1 writes 0.
- Native Core latest observed cycle: COMPLETE; collection 07:22:44Z, Writer 07:29:57Z, observed post-collection span 13m43s. This does not itself establish reference cycle integration or future recurrence.
- Last verified candidate branch commit from issue record: `b4766676d63aa97ce7a4cbb23203cb0cd7efdd72`; protected checkout `6355ba96a47dde5b220c128297d902a9e4b908a1` remained clean during read-only tests.

### 다음 필수 작업
1. Existing approved Native/Core execution lane에서 reference cycle의 launch, pinned process lifetime, bounded child execution, abort/timeout, cleanup, result capture를 분리 검증한다. R23 hook을 추정 복제하거나 승인 절차를 우회하지 않는다.
2. Writer의 기존 계산 후/최종 검증 전 지점에 reference 결과를 읽기 전용으로 연결한다. cache key는 실제 full calculator closure, input fingerprint, evaluation date를 포함하고 identity 불일치/실패/부분 결과는 current score를 변경하지 않는다.
3. 실제 SQLite history lineage 및 11/05 중복 publication을 추적한다. 임의 선택/삭제 없이 동일 평가일·저장 시각·source lineage를 구분한다.
4. detail/dashboard display에 actual saved history first + separately typed NOT PIT reference를 연결한다. 다섯 기간 비교는 각 endpoint가 실제 검증 가능한 경우에만 표시하며 결측을 0 또는 유지값으로 채우지 않는다.
5. Existing natural Core execution 이후 SQLite/D1/API/UI/PC·모바일 실측을 수행하고 exact HEAD CI 및 이슈/PR 원장을 정리한다.

### 완료 판정
현재 #2258은 83/100이며 운영 통합과 종단 검증 전이다. Native 등록/실행, Writer 계산, SQLite 저장, D1 게시, API 제공, 사용자 화면은 단계별 증거로 분리한다. 실제 정상 동작을 확인하기 전에는 100% 또는 완료로 보고하지 않는다. 미래 신규 SEC filing 이후 자동 갱신은 실제 새 입력 발생 및 자연 실행 증거가 확보되기 전까지 NOT_VERIFIED로 남긴다.


## 2026-12-15 — Native reference admission correction

The source-level Native parent contained a Reference caller, but that did not prove the registered Task executed it. The registered Task uses the protected bootstrap copy at data/pc-writer/core-release-entry.mjs; that historical copy imports the selected-release Launcher and returns after Core completion without invoking the newer source-level Reference hook. The old caller additionally ran only for child exit code 0, and the supervisor admitted only a fully successful publication receipt. The claim that a live caller had already been verified is withdrawn; the admission correction below remains valid but was insufficient on its own. A collection-complete Core cycle with a same-cycle Writer receipt marked `VERIFIED_WITH_GAPS` therefore skipped the independent reference lane even when the E1-R5 candidate itself could still be verified.

The correction is deliberately narrow:

- The Native parent may attempt the reference supervisor after an observed child exit of 0 or 1. It preserves the original Core child exit code and never upgrades Writer or publication status.
- The supervisor still requires the exact Native release/run/manifest, same-cycle source-bound completion lineage, completed collection, released Core lock, identical registered Task XML and IgnoreNew policy, sufficient remaining Task budget, the existing memory threshold, and the shared heavy-resource lease.
- A partial-publication receipt is eligible only when collection exit is 0, collection status is COMPLETE, publication exit is 1, and the same-cycle Writer receipt is PUBLISH with status VERIFIED or VERIFIED_WITH_GAPS.
- The reference cycle still independently verifies the E1-R5 production candidate and its inputs before computing or updating the dedicated local reference cache. An invalid/missing candidate remains deferred; the sidecar performs no Provider, D1, SQLite, production-output, or public-publication writes.
- Core exit and the baseline Writer result remain unchanged. `allBusinessDataVerified=false` remains false for partial Writer receipts.

Regression coverage now includes successful Core admission, partial-publication admission with a same-cycle `VERIFIED_WITH_GAPS` Writer, rejection of incomplete collection/unverified Writer/mismatched Native release, and the Native parent's observed-exit trigger. Installation and live cache execution remain separate approval-gated steps.

## 2026-12-15 — registered bootstrap to selected Launcher connection

The installed protected entry has no `runEarningsReferenceAfterNativeCore2258` call. It already imports `core-release-launcher.mjs` from the pinned, verified release. The selected release contained the admission fix but no Reference receipt was present. This is an execution-path gap, not evidence that another global diagnostic or Controller installation is a prerequisite.

The selected Launcher now records the original Core outcome first, then schedules the existing Reference Supervisor in the same authenticated Native parent. A process-lifetime hold is released when that existing async work settles; no Task, daemon, standalone command or manual Core rerun is added. Parent PID/creation time, run ID, release source, protected manifest digest, closure/config identity and Task digest are joined before delegation. The existing Supervisor retains cycle/input validation, Core-lock release, deadline, memory and shared heavy-resource lease checks. Exit 1 and VERIFIED_WITH_GAPS remain failures/partial evidence; they are never converted into successful publication. A newer bootstrap sees `referenceScheduled` and does not invoke the same follow-up twice.

Runtime overlay: modify `core-release-launcher.mjs` and `core-release-native.mjs`; add `core-reference-completion-2258.mjs`. Do not directly edit the protected bootstrap or its original install manifest. Use the existing A scope and Native ACTIVATE path. The dedicated local Reference receipt is `data/pc-writer/local-earnings-reference-2258-last-run.json`; a cache result, Writer publication and the public chart remain distinct verification stages.

## 2026-12-15 17:25 KST — successful cadence is not a collection failure

Native 519a758a reached the actual Reference Supervisor from the historical bootstrap and produced the first same-run Reference receipt. Admission deferred because the collection receipt was SKIPPED rather than COMPLETE. The exact same-cycle collection report says `sourceStatus=SKIPPED_SUCCESS_CADENCE`; employment groups were already stored/NOOP with zero provider requests, and the Core publication policy was `NORMAL_STORED_INPUTS` without degradation. A read-only check also verified the E1-R5 production candidate and the 365-date reference input identity.

The Core completion lineage now preserves the collector sourceStatus. Reference admission accepts SKIPPED only when this same-cycle field is exactly SKIPPED_SUCCESS_CADENCE, collection exit is zero, the existing publication policy explicitly allows NORMAL_STORED_INPUTS without degradation, and all existing Native/run/Writer bindings hold. Unknown skip reasons, quota/degraded policy, failed collection, and mismatched cycle remain deferred. Existing independent E1-R5 candidate/corpus validation still runs before cache use or calculation. This preserves SKIPPED, exit 1 and partial business status rather than relabeling them as successful collection/publication.

## 2026-12-15 — inspection to Writer identity contract

The actual inspectors validated a temporary canonical cache identity but returned the raw input without sourceFingerprint. The Writer adapter and saved-result observer consume that fingerprint. Earlier display fixtures supplied it directly and did not cover the real producer shape. Both inspectors now return the existing earningsReferenceCacheIdentity result through one shared formatter. A real temporary cache store/read/display integration test starts with raw input without a fingerprint and verifies READY consumption and unchanged current score. The fingerprint algorithm, calculator identity module list, stored cache format, dates and production inputs are unchanged; an already running calculation and its resulting cache remain reusable.

## 2026-12-15 — current Reference readiness: E1-R5 input isolation

This supersedes the earlier COMPLETE-only and successful-cadence-only collection gates above. Actual later runs also deferred on an unrelated PARTIAL collection despite valid saved E1-R5 inputs; adding more provider-status exceptions would repeat the same bottleneck.

The Supervisor authenticates terminal Core execution, exact run/source/manifest and same-cycle collection/Writer linkage. It rejects unknown/running collection outcomes, unobserved child exit codes, contradictory completion status, unverified/failed Writer receipts, revoked publication authority, changed Task, Core lock, insufficient time/memory and occupied heavy lease. Known terminal collection outcomes, including PARTIAL or a failed fetch with an observed exit, are not E1-R5 readiness verdicts. The existing Reference cycle independently verifies the actual E1-R5 candidate, all current input fingerprints, corpus and cache identity before calculation; invalid Reference inputs never acquire the calculation lease or execute. Original collection/publication failures and allBusinessDataVerified=false remain unchanged. No failed source or market publication is relabeled healthy.

Regression coverage includes the terminal collection-state matrix, preserved partial/failure fields, unknown-execution refusal and a real cycle/refresh integration where invalid E1-R5 input prevents both resource acquisition and calculation.

### Reference 원본 반복 읽기 축소
2026-12-15 실제 실행은 389개 평가 날짜를 12개씩 처리하며 약 2,019,219,111바이트의 동일 원본을 33회 읽는 구조였다. 기존 계산기의 허용 범위 안에서 묶음을 24개로 조정하여 같은 날짜·산식·검증으로 17묶음을 사용한다. 총 반복 읽기 바이트는 구조상 약 66.6GB에서 34.3GB로 감소하지만 실제 완료시간과 peak RSS는 다음 운영 결과로 확인한다. 입력 identity, 캐시 key, 메모리 admission, Heavy lease, Task deadline 및 무결성 검증은 변경하지 않는다.

### 유료 Breadth 비율 검산의 수치 오차 정책
실제 2026-12-14 저장 원본에서 SQL과 JS 거래대금 비율 차이는 약 1.0065826e-10이었다. 기존 1e-10 차단은 이를 실제 집계 불일치로 취급하여 게시를 중단했다. 정규화된 [0,1] 거래대금 비율만 절대 오차 1e-8까지 허용한다. 100점 변환과 볼록 가중·EMA에서 보수적인 점수 영향 상한은 0.000001점이다. 종목 수 기반 비율 검산 1e-12, 98% coverage, PIT·출처·해시·CAS·과거 게시 이력 보존은 유지한다. 이 정책은 산식·가중치·방법론·계산 값을 변경하지 않는다. 실제 저장 원본 500개 pair의 읽기 전용 재현은 260점 이력과 유효한 record 생성에 성공했다. 경계 안팎 양방향 오차 및 실제 count 불일치 차단을 회귀시험한다.

## 2026-12-16 — 최종 완료, 남은 작업 및 완료 원장 요약

- **핵심 구현 및 운영 설치 완료**: [PR #2321](https://github.com/ansqhd5774-Choi/zgmini/pull/2321)(`ce1a060fcc519a94dab27cb0f0c3815a5f501bf8`)으로 Reference 2258 파서를 운영 `earnings-e1-r5-guidance-r2.mjs`와 일치시킨 뒤 [PC-Control #7609](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7609)를 통해 `0c1884f9940027eff6f5f318716bacecfa8b13d5` Native Core로 정식 등록(`SUCCEEDED / WRITER_NATIVE_CORE_REGISTERED`).
- **실제 캐시 생성 및 정기 Writer·API 반영**: `E:\ZGmini\data\pc-writer\local-earnings-reference-2258-last-run.json`(`2026-12-15T14:45:51.669Z` / `23:45:51 KST`, `status: READY`, `code: REFERENCE_CACHE_READY`, `referencePoints: 365`, `source: 0c1884f9...`) 및 `earnings-reference-cache-r1.json`(`142,782 bytes`, `365`개 포인트: `334 READY` / `31 PARTIAL`) 생성 후 정기 Writer(`local-writer-last-run.json`, `23:59:44 KST`)가 소비해 `https://zgmini.kr/api/market-score`에 `366`개 포인트(`VERIFIED_ACTUAL` `60`개 + `OBSERVATION_PERIOD_REFERENCE_NOT_PIT` `306`개, 유효 `335`개 / 결측 `31`개)로 공개됨.
- **대시보드 누락 보완 ([PR #2322](https://github.com/ansqhd5774-Choi/zgmini/pull/2322))**: `app/dashboard-ui.tsx`에 빠져 있던 `earningsCalendar`를 `readyEconomicCalendarDisplayWindow`로 연결(`f9bc5245b2cbeb535c4c20456b1ce454e4db0e4b`, 전체 CI 통과 후 `main` 병합).
- **실제 화면 검증 완료**: 상세(`/economic-indicators/earnings/`), 요약(`/economic-indicators/`), 대시보드(`/`)에서 현재 점수(`74.3` / `74`, `양호`), 5개 기간 비교(`1주 0.0`, `1개월 -1.7`, `3개월 +2.3`, `6개월 +2.2`, `1년 +5.1`), 1월 31일 결측 공백 보존(0·보간·반복값 없음), `NOT PIT` 고지 확인 후 [#2258](https://github.com/ansqhd5774-Choi/zgmini/issues/2258) 종결(`2026-12-15T15:08:43Z`).
- **남은 작업 / 분리 항목**:
  - `#2258` 핵심 범위 남은 작업 **0건(완료)**.
  - `QFR_D1_SOURCE_STALE`은 현재 시장 게시 및 `#2258`과 분리된 별도 원천 신선도 항목으로 유지.
  - 모바일(`390x844`) 상세 하단 공통 `.cnn-panel-note` 한 줄 고지 양끝 일부 잘림(`(NOT P`), 내장 브라우저 패널 폭(`559px`) 제약 및 구형 대기 PR([#2284](https://github.com/ansqhd5774-Choi/zgmini/pull/2284), [#2293](https://github.com/ansqhd5774-Choi/zgmini/pull/2293)) 상태는 [2258_EARNINGS_FINAL_VERIFICATION_20261216.md](2258_EARNINGS_FINAL_VERIFICATION_20261216.md)에 상세 원장으로 기록.
