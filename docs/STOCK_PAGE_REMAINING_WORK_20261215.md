# #1883 남은 작업 — 2026-12-15 KST

> 관리 이슈 [#1883](https://github.com/ansqhd5774-Choi/zgmini/issues/1883) · 계획 정본 [STOCK_PAGE_SPEC.md](STOCK_PAGE_SPEC.md) · 증거 원장 [STOCK_PAGE_COMMON_DEPENDENCY_AUDIT.md](STOCK_PAGE_COMMON_DEPENDENCY_AUDIT.md) · Controller/Core 조사 [#7367](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7367).

## 현재 완료로 확인된 항목
- Controller B [#7534](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7534): SUCCEEDED, Target=Actual `2be76cef5a08720a6cc38e674a5ecdc0df8ed97f`, protected state unchanged, workflow enabled, upload VERIFIED.
- 사후검사 [#7535](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7535): PASS / CORE_READONLY_DIAGNOSIS, providerCalls/operationalWrites/d1Writes=0, SQLite unopened, protected hash unchanged.
- Watchdog lifecycle read-only 투영 #7532 및 exact request Validator 회귀 #7525: Main 병합 및 CI 완료. 단 실제 Watchdog 네 필드는 아직 새 standard Worker에서 회수하지 않았다.
- 최신 Core 선택/활성/완료 Source 일치: `9a6552ce38157fdbf55ef7b893b33f05df23e9ec`; 최신 완료 Cycle `215ea831-04de-4221-b64c-535aa2cd209f`. 이전 cycle ID는 사용하지 않는다.

## 미완료 / 우선순위

| 우선순위 | 작업 | 상태 | 완료 조건 |
|---|---|---|---|
| P0 | Watchdog 실행세대 읽기 전용 관측 | NOT STARTED | 새 standard Worker A가 `watchdogLeaseCreatedAt`, `watchdogStatusAt`, `watchdogLeasePidMatchesStatus`, `watchdogLeaseOwnerAlive`를 반환; 민감값 없음 |
| P1 | 9-key `REQUEST_FIELDS` 런타임 원인 확정 | BLOCKED | 7-key/9-key의 입력 객체가 Issue body→Watchdog→Engine 경계에서 어떻게 달라지는지 증거; ESM cache는 입증 전 가설 |
| P2 | 12개 Core binding Boolean 회수 | BLOCKED | P1 해소 후 새로운 고유 A 요청; Cycle `215ea831-04de-4221-b64c-535aa2cd209f` + source `9a6552...` 정확히 사용; 12/12 반환 |
| P3 | Writer/Publication gap 해소 | OPEN | Writer VERIFIED_WITH_GAPS 원인·publicationExit=1 원인·processExitAt 누락·allBusinessDataVerified=false 해결, same-cycle lineage와 업무 데이터 검증 |
| P4 | D246 SEC 정규 갱신 마감 | OPEN | 기존 승인 주기에서 18시 이후 실제 SEC refresh/UNCHANGED receipt와 raw/backup/provenance, Writer/D1 결과의 계보 확인; 강제 호출 금지 |
| P5 | D245 기술 분석 공개 범위 | DEFERRED_RIGHTS_SCOPE | 사용자가 허용한 범위와 비복원성/권리 증거 확보 전 비공개 유지; 다른 메뉴 차단 금지 |
| P6 | 미국 상장 주식 공통화 A1–A10 | IN PROGRESS | 기존 공통 identity/collector/extractor/reader/UI 경로 전수 점검, IONQ 실제 파일럿 및 대표 기업 격리 검증. 5,000개 실수집/게시를 선행하지 않음 |

## 다음 실행 순서
1. **새 standard Worker 진단** — #7534에서 설치한 audit 투영을 읽고 Watchdog lease/status 시각과 PID 일치·생존 Boolean을 반환한다. #7535 core-status 결과를 이 증거로 대체하지 않는다.
2. **실행세대 비교** — 위 시각을 #7518/#7521/#7534의 B 설치 영수증과 대조한다. 정보 부족 시 UNKNOWN으로 남긴다. 무단 restart/cache-busting 금지.
3. **Validator 입력 경계 추적** — #7528/#7488의 기존 실패 결과와 #7529 대조 결과 및 #7525 회귀시험을 함께 사용한다. 같은 Request ID 재실행, Validator 완화, cycle/source guard 삭제 금지.
4. **새 상세 A** — P1이 해결되면 최신 source/cycle pair로 고유 request를 한 번 생성해 12개 Boolean 회수. 이전 #7488/#7528/#7529 요청 재사용 금지.
5. **Publication 진단** — Writer gap 및 publicationExit=1을 별도 분석. 12 Boolean PASS만으로 Publication 완료 선언 금지.
6. **주식 페이지 잔여** — D246은 기존 4/6 유지, D245 6/7 보류 유지. SEC 정규 갱신은 기존 예약 경계만 관찰하고, D245 비공개 기술지표는 권리 범위 확정 전 공개하지 않는다.

## 진행률 산정 원칙
- D244: 8/8 완료 — 공통 재무 이력 통합 범위에 한정.
- D245: 6/7 완료 — 기술적 분석 공개 연결은 권리 범위로 보류.
- D246: 4/6 완료 — SEC 공시/재무 자동 갱신 범위; 실제 ordinary refresh 증거 및 최종 인계 잔여.
- D247: Controller/Watchdog 진단 단계. 설치·postcheck은 완료, fresh lifecycle readback 및 Validator/12 Boolean/Publication은 미완료.
- 서로 다른 분모를 합쳐 #1883 전체 퍼센트를 계산하지 않는다. 이전의 포괄 82% 값은 정규화된 분모가 없는 값이므로 진행원장 공식 지표로 사용하지 않는다.

## 변경 금지 / 보호 조건
- Provider 신규 호출, 유료 공급자, 새 예약/주기, D1/SQLite/Writer 운영 쓰기, 배포는 각각 별도 승인 없이 실행하지 않는다.
- 기존 실패 #7426/#7432/#7434/#7488/#7528/#7529의 Request ID를 재사용하지 않는다.
- Watchdog/Controller 재시작이나 ESM cache-busting은 원인 입증 및 승인된 운영 경로 없이 실행하지 않는다.
- IONQ legacy URL/schema/key/ledger와 기존 공개 데이터는 보존한다. 수동 연구·전사 자료는 자동 확보 실적 또는 운영 입력으로 승격하지 않는다.
