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
