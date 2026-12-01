# W06 잔여 실행계획 R3 — 2026-12-02 08:44 KST 개정

담당: 6/7 미국 CNN 공포·탐욕지수 / `codex/w06-cnn-1min-intraday-20261124`.

이 문서는 현재 실행해야 할 작업만 규정한다. 이전 R3의 조사·설계·CI·운영 이력은 [개정 직전 전체 기록](https://github.com/ansqhd5774-Choi/zgmini/blob/928f4bb2df0def7499aaccc7605ffd1002be4892/docs/W06_REMAINING_EXECUTION_PLAN_R3_20261202.md)과 [기존 진행 원장](W06_CNN_1MIN_INTRADAY_PROGRESS_LEDGER_20261124.md)에 보존한다. 역사적 대기·미설치·복구 조건을 현행 선행조건으로 재사용하지 않는다.

## 목표와 현재 완료점

신규 자연 CNN 원본의 동일한 observedAt 및 반올림 전 score를 SQLite → D1 → 공개 current/1D/1W → PC1440/모바일390에서 연결 검증한다. 60초는 best-effort 요청 주기이며, 공급자의 원본 미변경이나 개별 간격 편차를 자체 장애로 보지 않는다.

- **실제 수집 정상 관측 완료:** [#5348](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5348#issuecomment-7329645355), [Run 46771891493](https://github.com/ansqhd5774-Choi/zgmini-pc-control/actions/runs/46771891493), 2026-12-02 08:40:48 KST. Task enabled/60초/lastResult=0, SQLite HTTP 2760건 중 VERIFIED 2755건(99.82%), 중앙값 61초, 최신 200/VERIFIED. JSON/TXT 원본 blob e2e4eccd0ee8edefb9a167e113ff6ef0561816bc / 7b8c76b4906c7db0d695e6bcf75a0c17a49c98b9. 기존 90초 초과 68건 및 다음 tick CACHED 예측은 참고 이력이지 현행 기능 장애 확정이 아니다.
- **Observer 복구 완료:** #5342/#5343/#5346 병합, [신규 실제 Run 46771929955](https://github.com/ansqhd5774-Choi/zgmini-pc-control/actions/runs/46771929955) SUCCESS / SOURCE_JOBS_ALL_SKIPPED, writes/retries=0. 재검증·재수정 불필요.
- **기존 UI 검증 완료:** [#1789 / Run 46698826619](https://github.com/ansqhd5774-Choi/zgmini/actions/runs/46698826619) PC1440/mobile390 신규 공개값 무새로고침 반영 2/2 PASS. #1790 브라우저 설치 최적화 완료. 동일 최종 원본과 연결되지 않은 1W/UI 항목만 추가 확인한다.
- **W06 소스 검증 완료:** 정밀 대조기 #1797/#1798, 발행 보호 #1799–#1807 Main 병합 및 CI PASS. 소스와 PC 설치 상태는 구분한다. 실제 불일치가 발견되기 전 추가 가정 기반 PR을 작성하지 않는다.
- **공통 복구 경계:** #5259 installed-state recovery 완료, 과거 #5262 UNKNOWN 보존. #5323 UNKNOWN 및 #5194/#5218 원본 미확정은 [#5248](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5248)/[#5200](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5200) 공통 담당의 기존 실행 범위. 동일 요청 재실행·중복 설치 금지. 신규 자연 원본 검증을 과거 영수증 회수 완료에 무조건 종속시키지 않는다.

## 남은 실제 작업 — 3단계만

| 단계 | 남은 비중 | 실행 및 완료 조건 |
|---|---:|---|
| 1. 인증된 원본 읽기 확보 | 10%p | 기존 등록 `fear-greed-archive-status` / `cnn-public-d1-api-readback-readonly` 또는 동일 목적의 이미 검증된 공식 읽기 경로에서 현재 실제 설치·admission·원본 결과 회수 능력을 확인한다. 현재 실패한 독립 경로는 #5248 담당의 실제 적용/복구 결과가 있을 때 재개한다. 기존 #5323/#5194/#5218 결과가 목적을 충족하면 재사용, 그렇지 않으면 정상 경로에서 다른 신규 관측을 고유 ID로 단회 조회한다. 필요한 읽기만 수행하며 공개 redacted 결과를 PASS로 간주하지 않는다. |
| 2. 동일 자연 원본 종단 검증 | 20%p | 실제 SQLite와 D1의 동일 observedAt·정밀 score, 공개 current/1D/1W의 대응 원본을 인증된 readback으로 확보하고 기존 `reconcileW06ObservedReadbacks()`로 비교한다. 기존 reader가 제공하지 않는 필드만 보완하며, 실제 취득 증거를 보존한다. 기존 UI 2/2를 활용하고 동일 신규 원본에 연결되지 않은 화면/1W만 검증한다. 불일치가 실제 확인될 때에만 해당 실패 조건을 최소 수정·관련 CI·필요한 기존 B 적용 후 재검증한다. |
| 3. 최종 판정 및 종료 기록 | 5%p | 동일 원본 E2E 1/1과 실제 영수증을 기존 원장 및 #1521에 기록한다. #1521의 기존 Closed 이력은 보존하며 신규 목표를 달성하기 전 운영 완료로 확대하지 않는다. 미확정 공통 사건은 해당 원담당 원장에만 남긴다. |

**즉시 다음 작업:** 단계 1의 실제 정밀 원본 결과 확보. #5348 수집 상태 진단·Observer 실증은 다시 실행하지 않는다. 일반 process-inventory 경로는 수집 상태를 확인하는 데 성공했지만 정밀 D1/API 원본 reader를 대체하지 않는다.

## 제외·보류한 불필요한 작업

- 완료된 수집 진단, Observer/소스 CI, UI 최적화, #5259 복구 반복.
- 60초 완전 무누락 강제, 과거 68건 전수 원인 추적, 이벤트 채널 활성화, 캐시/Task 변경: 실제 신규 수집·게시 실패 또는 별도 사용자 요구가 있을 때만 재검토.
- W06 담당의 공통 Watchdog/Controller 재개발·별도 설치·다른 담당자 업무 대행. 공통 결함이 정밀 검증을 실제 차단하면 해당 원본 이슈에 증거 반환; 이미 인수한 공통 효과는 중복하지 않는다.
- 신규 기능·공급처·Runner·불필요한 Workflow/PR, 가정 기반 발행 코드 보완, 확인되지 않은 운영 DB/D1 덮어쓰기, 전역 승인 Gate 및 단순 상태 재조회 반복.

공식 [운영 절차](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/main/docs/operations/controller-operation-runbook.md), [승인 정책](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/main/docs/operations/owner-approval-policy.md), [무료 대체 경로](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/main/docs/FREE_TOOL_FALLBACK_RUNBOOK.md)의 인증·CAS·Claim·백업·복구 및 데이터 보호를 유지한다.

## 진행률

기존 R3 관리 가중치 유지: 완료 65% / 잔여 35%p(10+20+5). 실제 신규 동일 자연 원본 E2E 0/1. 완료된 보조 작업 재집계나 계획 축소만으로 진행률을 상향하지 않는다.
