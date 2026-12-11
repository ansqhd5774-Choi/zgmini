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
