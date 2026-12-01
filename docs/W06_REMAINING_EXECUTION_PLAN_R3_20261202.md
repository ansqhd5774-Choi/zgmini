# W06 잔여 실행계획 R3 — 2026-12-02 KST

담당: 6/7 미국 CNN 공포·탐욕지수. 전용 브랜치: `codex/w06-cnn-1min-intraday-20261124`.
기능 Main 기준: b5a6dd12f8a16f52353458cbad2aebe1b8f3876f. 제어 Main 조사 기준: ec4576b5168c5e43a2966f53c8eb0e4c894a0a73. 계획 작성 전 브랜치 HEAD: 2ac058bf7fa46eb471c7df399f34401430b59ea4.
R3는 R1/R2의 미완료 실행 순서를 대체하되 기존 승인·실측 이력·보호 범위를 보존한다.

## 목표 및 현재 상태
신규 자연 CNN observedAt/정밀 score의 PC SQLite → D1 → 공개 current/1D/1W → PC1440/모바일390 무새로고침 전파. 60초는 best-effort이며 원본 미발표나 동일 점수를 장애로 만들지 않는다. 공개 current/1D 및 UI 신규 값 전파 2/2 PASS; 같은 관측의 전체 내부 종단 0/1.
- [#5183](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5183): 2337 HTTP 2xx, 2336 VERIFIED, 중앙값 61초.
- [#4270](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/4270#issuecomment-7228413877): 과거 실제 V3 설치 및 SQLite/D1/API 139 관측·1 확인 일치. 소비된 requestId 재실행 금지.
- [#1789](https://github.com/ansqhd5774-Choi/zgmini/pull/1789) Main 병합 f2aea2ca669d40853b19c5df271d2cb8510cd1fa; [Run 46698826619](https://github.com/ansqhd5774-Choi/zgmini/actions/runs/46698826619) PC1440/390 current/1D observedAt 2026-12-01T17:05:20Z→17:08:57Z, score 35.2→35.0571428571429, 화면 35.2→35.1, GET 1→2, 무새로고침, 4/4 CI PASS. 내부 SQLite/D1 및 신규 1W 동시 대조는 미확보.
- [#5194](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5194): 기존 requestId pc-4ce21863-b929-4f56-90b5-a928ab695d21, 실제 SHA d3cdc35afaf0d741b51ff29e7890b2a2372372a6. 두 Run STATE_UNKNOWN/PUBLIC_RESULT_CODE_REDACTED/SUMMARY_ONLY; 실제 중복 실행 미확정. [#5200](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5200) OPEN, 댓글 0.
- [#1790](https://github.com/ansqhd5774-Choi/zgmini/pull/1790) 설치 개선 HEAD 2760f0e5112a86bd257ddd3d7b6abd2579f9a60d, 기존 Run의 apt 49+274초 병목. [Run 46701338865](https://github.com/ansqhd5774-Choi/zgmini/actions/runs/46701338865) PASS, 전체 CI 5/5 PASS, Main 병합 b5a6dd12f8a16f52353458cbad2aebe1b8f3876f. 설치 362→13초, 실제 UI 검증 유지.

## 검증된 경로와 적용 범위
| 경로 | 증거/판정 |
|---|---|
| 기존 인증 GitHub API, immutable Tree/Blob, 신규 Main 기반 작업 브랜치 | 실제 조회·PR·병합 성공 #1789; 장기 브랜치 전체 병합 불필요 |
| 일반 운영 PC A | #5183 실제 성공; #5194 상세 결과 회수 미확인 |
| 독립 A | #5150 INDEPENDENT_WATCHDOG PASS, RESULT_REDACTED; 정밀 결과 회수 별도 |
| 기존 승인 B 및 사후검사 | #5147/#5148 PASS; 실제 필요할 때만 |
| CNN 정밀 대조 | #4270 과거 실제 PASS; 최신 controller/cnn-public-d1-api-readback-readonly.mjs 기존 등록 기능 사용, #5200 회수 경로 미확보 |
| 기존 Production Playwright | Run 46698826619 실제 신규 공개값 전파 PASS; #1790 설치 최적화 PASS·병합 완료 |

공통 정본: [운영 절차](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/main/docs/operations/controller-operation-runbook.md), [자동화 표준](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/main/docs/PC_AUTOMATION_STANDARD.md), [개발 차단 해소](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/main/docs/operations/development-unblock-standard.md), [무료 대체 경로](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/main/docs/FREE_TOOL_FALLBACK_RUNBOOK.md).

## R3 실행 순서
| 단계 | 작업 | 비중 | 현재 |
|---|---|---:|---|
| R3-01 | 완료 증거·최신 지침 통합 | 20% | 완료 |
| R3-02 | 기존 결과 회수·실행 경계 확인 | 20% | 10%p, #5200 미완료 |
| R3-03 | 필요한 최소 수정·CI·병합 | 20% | #1789 및 #1790 CI·병합 완료; 공통 #5200 별도 |
| R3-04 | 최신 동일 observedAt/score SQLite/D1/current/1D/1W 대조 | 20% | 미완료 |
| R3-05 | 실제 PC1440/390 신규 원본 무새로고침 반영 | 15% | 완료 |
| R3-06 | 기존 원장 및 원본 업무 이슈 기록·종결 | 5% | 계획 갱신, 종결 미완료 |

관리 진행률은 단계 가중치 기준으로 별도 산정하며 이전 채팅의 90% 추정은 전체 내부 종단 완료율이 아니다. 확인 완료된 단계 35%p(R3-01·05), R3-02 부분 10%p, R3-03 W06 코드·CI 완료 및 공통 회수 별도. 내부 종단 완료를 수치로 대체하지 않는다. 공개 UI 2/2 PASS, 전체 내부 종단 0/1.

### 남은 실행 순서
1. 완료: #1790 exact HEAD CI 5/5 PASS 및 Main 병합. 기존 Production·community 검사 유지. 재실행 불필요.
2. #5200의 기존 #5194 원본 ledger/RESULT 회수 및 실행/재사용 판정 확인. 기존 요청 재제출 금지. 최신 제어 Main 704cfab4286de22c1253480e45b257edc1d30b78의 config/operations.json 및 controller/operations.mjs:366-367에서 A급 cnn-public-d1-api-readback-readonly(90초/light) 등록·실행 연결 확인. 최신 상세 결과 전달은 미검증.
3. #5200의 회수와 신규 읽기 검증은 독립 진행한다. PC_AUTOMATION_STANDARD.md:246-247(제어 Main ec4576b5168c5e43a2966f53c8eb0e4c894a0a73)에 따라 종료된 읽기 요청의 상세 결과 부재는 신규 승인 범위의 읽기를 전역 차단하지 않는다. 기존 #5194 ID 재사용 금지. 현재 등록·설치·admission과 정상 실행 경로를 확인한 별도 고유 A 요청만 한 번 수행하며, 공개 결과의 실제 범위를 그대로 판정한다. 기존 inspector는 SQLite/D1 건수·마지막 시각 및 동일 시각 최신 점수, D1↔1D/1W 당일 배열을 대조한다. SQLite 전체 배열 및 공개 current GET은 포함하지 않는다. 공개 current/1D/화면은 #1789의 정확한 관측 시각·점수와 대조한다. 공개 projection에 상세 값이 없으면 해당 항목 미확인, #5200 회수와 병행. 신규 공급처 호출·운영 쓰기 없음.
4. 기존 원장에 실제 증거와 미검증 항목만 기록, 원본 업무 이슈 완료 기준 충족 시 종결. 별도 문서·Workflow·Runner·승인 Gate 추가 없음.

### 즉시 실행 R3-02
1. 설치 실행 SHA와 최신 Main의 결과 projection 관련 코드 차이를 좁혀 확인. PUBLIC_RESULT_CODE_REDACTED/RESULT_REDACTED/SUMMARY_ONLY 생성 조건, 실제 status 결정 조건, Claim/receipt 및 두 Run의 실행 경계를 분리한다.
2. 기존 automation-status --request-id 및 원본 영수증 회수 계약을 실제 접근 가능한 승인 환경에서 확인한다. controller/cnn-public-d1-api-readback-readonly.mjs, controller/report-upload-atomic.mjs, controller/report-upload-verified.mjs, tools/automation-status.mjs, .github/workflows/pc-job.yml에서 시작하되 실제 생성 위치를 찾아 좁힌다. 파일 존재만으로 원인 확정 금지.
3. 기존 승인된 회수로 해결하면 코드 수정 생략. 공개 가능한 고정 결과코드/시각/점수/일치 여부만 필요한 범위에서 검토한다. 원본 PC 비공개 자료·경로·인증정보·임의 payload 공개 금지. 보호 정책 전체 해제 금지. 공통 전달 결함은 공통 담당과 중복 수정하지 않는다.
4. 필요한 경우에만 영향 파일/테스트 수정 및 기존 CI. 실제 설치가 필요할 때만 기존 manifest·CAS·Claim·백업/복구 및 정상 등록 Receiver를 활용. 단순 소스 작업에 운영 설치를 강제하지 않는다.

### R3-04 신규 승인 A급 읽기 실측 (2026-12-02)
- [신규 #5218](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5218): requestId `pc-d50635b6-be3f-4de9-a9f0-89fd5a8de63a`, source `zgmini/main@b5a6dd12f8a16f52353458cbad2aebe1b8f3876f`, 등록 `cnn-public-d1-api-readback-readonly`. Issue 생성 후 pc-job 라벨을 1회 추가한 기존 Public A 정상 접수. 기존 #5194 requestId 재실행 0.
- [Run 46704621268](https://github.com/ansqhd5774-Choi/zgmini-pc-control/actions/runs/46704621268): 설치된 Controller 검증·기능 실행 단계 PASS, 결과 게시 `REPORT_UPLOADED`, seat6, actualExecutionSha `d3cdc35afaf0d741b51ff29e7890b2a2372372a6`.
- [결과 #5218](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5218#issuecomment-7319513048): `STATE_UNKNOWN/PUBLIC_RESULT_CODE_REDACTED/SUMMARY_ONLY`. 원격에 SQLite/D1/API 비교 필드 없음; 최신 전체 종단 **미검증**, 기능 PASS로 간주하지 않는다. 이슈 #5200에 새 증거 댓글 반영.
- [공식 지침](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/main/docs/PC_AUTOMATION_STANDARD.md): 종료된 기존 읽기 요청의 상세 결과 부재는 다른 읽기 요청의 전역 차단 조건이 아니다. 단, 새 읽기도 결과 회수 장애가 재현되어 무의미한 추가 실행 금지. 우선 PC 로컬 `ledger/<requestId>.json` 및 `jobs/<workspaceId>/RESULT.json`의 정확 원본 신원·phase·code·firstFail·reuse 판정 회수. Public 원문/내부 경로·민감정보 공개 금지. #5200 공통 담당과 중복 변경 금지.

### R3-04 결과 회수 분기 분석 (2026-12-02 후속)
- [#5218 결과](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5218#issuecomment-7319513048) 및 [Run 46704621268](https://github.com/ansqhd5774-Choi/zgmini-pc-control/actions/runs/46704621268): public-approved-a 전체 SUCCESS, 업로드 REPORT_UPLOADED/resultFiles=2/artifactBytes=0. 실제 결과는 STATE_UNKNOWN; 재조회 시에도 성공으로 대체하지 않는다.
- 제어 Main 839dd23b94a3ad937fc578037ddca73a873a3f31 `controller/engine.mjs`: A급 Worker 결과가 PASS여도 보호 PRE/POST 미확인 시 READONLY_RESULT_PROTECTION_UNVERIFIED로 STATE_UNKNOWN 변환 가능, POSTCHECK 특정 실패도 STATE_UNKNOWN, Worker 종료 미확정도 STATE_UNKNOWN. Worker 원본 UNKNOWN 가능성도 남음. **가능한 분기이며 원인 확정 아님**. Installed `d3cdc35a` 정확 코드/보호 태스크 계약과 PC 원본 조회 필요.
- [#5200 신규 조사 댓글](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5200#issuecomment-7319554305): `ledger/pc-d50635b6-be3f-4de9-a9f0-89fd5a8de63a.json` 및 `jobs/run-46704621268-1-seat-6/RESULT.json`의 status/code/lastPass/firstFail/workerOutcome/protectionObservation/reused/reuseCode를 **Owner 인증 PC 로컬 읽기**에서 식별. #5194 원본 2건도 같이 비교. 공개 유출 없이 비민감 분류만 필요한 범위에서 공유. #5194/#5218 재실행 금지. 등록 A 읽기의 반복은 진단 증거 확보 전에 불필요.
- 다음 W06 작업은 공통 담당 원본 회수 후 PASS 또는 UNKNOWN 내부 이유 분리→동일 관측 시간/점수 기준 SQLite·D1·API 결과 재평가. #1789 UI 증거·#1790 CI 병합 완료 증거 유지.

### R3-04 설치-소스 병목 차이 확인 (2026-12-02)
- #5218 실제 설치 SHA `d3cdc35afaf0d741b51ff29e7890b2a2372372a6`의 `controller/engine.mjs:44-47,70-75,128-146`: 모든 A 읽기에 보호 상태 PRE/POST 관측을 시도하며 실패 시 Worker PASS를 `READONLY_RESULT_PROTECTION_UNVERIFIED`로 변경 가능. **이 분기가 #5218의 실제 원인인지는 미확정**.
- 제어 Main `839dd23b94a3ad937fc578037ddca73a873a3f31`에서는 `controller/common.mjs:260-285`의 `COMMON_PROTECTED_TASKS`에 해당 CNN A operation이 없어 보호 태스크 `[]`, `controller/engine.mjs:52-55,97,183`는 불필요한 PRE/POST 관측을 생략. `tests/engine.test.mjs:403+`에 독립 A 읽기 무관 Scheduler 격리 테스트 존재. 즉 소스 개선이 이미 있으나 **운영 설치는 구형**이므로 최신 소스 자체를 다시 구현하지 않는다.
- [#5200 정확 진단 및 경로](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5200#issuecomment-7319610422): 기존 #5194/#5218 PC 로컬 ledger/RESULT로 실제 실패 단계 먼저 확정. 무관 보호 관측이 실제 원인이면 기존 인증 B 선택적 설치·Manifest/CAS/백업·사후검사 후 exact 설치 SHA 읽기. 필요 시 신규 A 읽기 고유 ID 한 번; 설치 및 원본 대조 없이 UNKNOWN을 PASS로 표기하지 않는다. 관련 공통 수정/설치는 #5200 담당, W06는 결과 검증 및 종결 담당.
 
### R3-04 실제 B 적용 선행 상태·불변 Tree 증거 (2026-12-02)
- [#5200 검증 댓글](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5200#issuecomment-7319697090): 설치 `d3cdc35afaf0d741b51ff29e7890b2a2372372a6`, 조사 제어 Main `230ef8628a9bac8948c799f17de7c68ba4b7b32b`. 둘의 Git tree 조회 완료(`truncated=false`). `common.mjs` blob `ff9339622cc0f451b7ccf7a95c262ee31e5f87b5` → `731922f4be4a5058d47d6d596686a20d165c2724`, `engine.mjs` `721c933160be850d047c88cb93bb00bf757e9a1d` → `31aa11b0a16c3621f3c9277b4f5e635cb4dbd11d`. 실제 적용 필요 후보 2파일이나 선택 설치 범위 확정 전.
- Main의 `operations.mjs` / `entry.mjs` / `config/operations.json` / `cnn-public-d1-api-readback-readonly.mjs` 등도 서로 다른 blob. 전체 Main 복사 대신 기존 `controller-update-plan.mjs` 및 `maintenance-contract.mjs`의 import closure/delta를 정확 설치 대상에 수행. 운영 소스 변경이 다른 기능을 깨지 않도록 해당 필요한 기존 검사 사용.
- 해당 제어 Main 대상 신규 승인 `approvals/controller-updates/230ef8628a9bac8948c799f17de7c68ba4b7b32b.json`, `approvals/controller-selective-targets/230ef8628a9bac8948c799f17de7c68ba4b7b32b.json`은 현재 Main tree에 없음. 과거 설치 `d3cdc35a`의 두 파일은 존재하나 Manifest의 `installedSha=0323d475...`, `allowFiles=2`인 과거 승인이라 신규 업데이트에 재사용 금지.
- 공식 실제 성공 B 경로: [#5147](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5147#issuecomment-7302414458) `APPROVED_UPDATE_AND_DIAGNOSTIC_VERIFIED` 및 [#5148](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5148) 사후검사 PASS. 기존 `docs/operations/controller-operation-runbook.md` 6단계·정확 manifest 및 선택 핀·CAS/Claim/백업/복구·Maintenance Receiver/Watchdog 재사용. 대상 승인/실제 설치 preimage 확보 전 B 효과 요청 미실행.
- 다음 순서: #5194/#5218 원본 PC ledger/RESULT의 실제 `code,firstFail,workerOutcome,protectionObservation` 확인 → 보호 관측이 원인인 경우에만 설치본 대비 최소 delta·closure 및 정확 SHA/Manifest 준비 → 기존 승인 B 단회 적용·후검증 → CNN A/readback 및 공개 API 증거와 같은 시각 비교. 공통 담당의 설치 작업과 W06 소스 변경 중복 금지.

### R3-04 실제 원본 회수 준비 — 소스 전용 #5224 (2026-12-02)
- [Draft PR #5224](https://github.com/ansqhd5774-Choi/zgmini-pc-control/pull/5224): `tools/w06-local-a-receipt-readonly.mjs`와 전용 테스트를 기존 제어 Main 기반 별도 브랜치에서 구현. 고정 원본 #5194의 2개 Run, #5218의 1개 Run, 두 request ledger만 **운영 PC 로컬에서 읽는 진단 준비 코드**. 신규 Workflow/Runner/Controller operation/DB·D1·Provider 효과 없음. 로컬 출력에 request/job 신원·status/code/firstFail/Worker 상태/보호 관측·reused만 표시; 비밀 원문·SQL 공개하지 않음.
- [#5200 인계](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5200#issuecomment-7319895484): 원본 복구는 공통 담당과 중복 적용하지 않는다. Draft는 승인/실PC 실행/실제 원본 회수 완료가 아니다. 현장 승인된 PC의 기존 checkout 및 정확한 실행 소스를 확인한 뒤에만 로컬 실행할 수 있고, 필요 시 기존 동등한 인증 원본 회수 경로를 우선 재사용한다. 기존 A 요청 재실행 금지.
- 확인할 장애 분류: (1) A 보호 사후관측 미확인과 Worker PASS 분리, (2) 승인 D1 checkout/source 검증 실패, (3) 1D/1W 데이터 불일치, (4) Worker 종료·lease 문제, (5) 중복 실행 재사용. 내부 원본 증거 전까지 실제 원인 미확정.
- 현장 조회가 가능해지면 내부 분류 판정→최소 변경 여부 결론→필요할 때만 기존 B 인증 선택 설치→실제 A 재검증. Draft 소스만으로 운영 결과 판정을 변경하지 않는다.

### R3-04 #5224 원본 읽기 로컬 테스트 검증 (2026-12-02)
- [PR #5224 검증 증거](https://github.com/ansqhd5774-Choi/zgmini-pc-control/pull/5224#issuecomment-7319983269): 고정 PR HEAD `3eeede2b4b01d5136df94f11492bbf5ec3f9bd86` 의 소스/테스트 원본을 Git Blob SHA까지 정확 일치시킨 Node 22.16.0 Linux fixture 재현. `node --test tests/w06-local-a-receipt-readonly.test.mjs` **5/5 PASS**, 두 `node --check` PASS.
- 기존 CI [46707408680](https://github.com/ansqhd5774-Choi/zgmini-pc-control/actions/runs/46707408680) / [46707408713](https://github.com/ansqhd5774-Choi/zgmini-pc-control/actions/runs/46707408713) SUCCESS는 신규 5개 테스트 직접 실행 증거와 구분. [#5200 인계](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5200#issuecomment-7319984346).
- **남은 운영 증거:** Windows Owner 인증 PC에서 기존 2개 요청 ledger/3개 RESULT의 실제 readback, 상태/오류코드·Worker 결과 분류. 그 전까지 #5194/#5218 재실행·새 A 요청·무승인 B 설치·원본 공개 금지. 소스 fixture 테스트 PASS는 실PC/SQLite/D1/API 완료 판정이 아니다.

### R3-04 기존 A 원본 회수 도구 Main 반영 (2026-12-02)
- [PR #5224](https://github.com/ansqhd5774-Choi/zgmini-pc-control/pull/5224) MERGED, 제어 Main/merge SHA `0d152694faa958106f393d398ef339060e73db07` 확인. 소스/검증 2파일만 신규. 기존 PR CI 2/2 SUCCESS와 Linux Node22 고정 원본 fixture 5/5 PASS를 분리해 기록.
- 기존 원본 회수용 새 등록 PC operation을 만들지 않음. 기존 owner 인증 Windows PC의 현행 checkout에 Main 소스가 실제 확보됐을 때에만 `node tools/w06-local-a-receipt-readonly.mjs --root E:/ZGmini/automation/pc-control`로 저장된 #5194/#5218 ledger/RESULT를 로컬에서 읽음. 실제 Windows 실PC 실행은 아직 미검증; 소스 Main 병합은 운영 설치·원본 readback이 아님.
- [#5200 인계](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5200#issuecomment-7320034033): Owner 인증 조회에서 status/code/firstFail/workerOutcome/protectionObservation/reused를 확인하고 **실제 분기**에 해당하는 경우에만 B 선택 설치·D1 source 복구·데이터 정합성 수정. 공개 Issue에 원본 비밀 데이터 게시 금지, 기존 requestId 중복 제출 금지.

### R3-02→04 실제 운영 경로 확정 및 남은 작업 실행 명세 (2026-12-02 최신 확인)
**공식 계약**: 제어 Main `docs/PC_AUTOMATION_STANDARD.md` §3/§4(재실행 방지·PC 직접 접근 부재), `docs/FREE_TOOL_FALLBACK_RUNBOOK.md`의 A/B/결과회수 대체 경로, `docs/operations/controller-operation-runbook.md`와 `docs/operations/independent-controller-abc.md`. 기존 6 Runner/단일 운영 PC/독립 Watchdog·Maintenance Receiver만 재사용. 새 Runner·Workflow·중계기·유료 도구·권한 우회·자동 재시도 금지.

**확보된 실제 운영 증거와 한계**
| 기능/경로 | 실측 증거 | 이번 단계 판정 |
|---|---|---|
| Public Owner `pc-job`→기존 Actions→고정 Controller→운영 Runner | [#5218](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5218), [Run 46704621268](https://github.com/ansqhd5774-Choi/zgmini-pc-control/actions/runs/46704621268): 설치 검증·호출·resultFiles=2 업로드 SUCCESS | **운영 실행 연결 검증**. 기능 결과 `STATE_UNKNOWN`; 세부 원인 비공개 |
| 독립 A: `pc-independent-job` + `pc-independent`, 설치 등록 operation만 | 기존 [#5150](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5150), 공식 독립 계약상 `INDEPENDENT_WATCHDOG` | 독립 실행의 과거 유효 경로. **임의 로컬 파일 조회 operation은 등록되지 않음**. #5194/#5218 재실행/일반 A 변형 금지 |
| B: 승인 Manifest→기존 `pc-controller-update`/`pc-maintenance`(+독립 라벨)→Maintenance Receiver→Watchdog→영수증·postcheck | [#5147](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5147) `SUCCEEDED/APPROVED_UPDATE_AND_DIAGNOSTIC_VERIFIED`, [#5148](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5148) `core-status PASS` | 실제 설치 경로 검증. **이번 신규 설치 Manifest/현재 preimage 미확보**이므로 설치하지 않음 |
| 로컬 기존 원장/RESULT 비재실행 읽기 | [PR #5224](https://github.com/ansqhd5774-Choi/zgmini-pc-control/pull/5224) 병합 `0d152694faa958106f393d398ef339060e73db07`, `tools/w06-local-a-receipt-readonly.mjs` Git blob `e216628367d8da8a994f446704d4783ad1f19ea3`, 기존 Linux Node fixture 5/5 PASS | **코드·형식 검증 완료, 운영 PC 원본 실행/회수 미확보**. 일반 채팅에서 운영 `E:` 접근 없음. 이 단계만 `AUTOMATION_BLOCKED` |

**실제 다음 실행 명세 — 순서와 STOP**
1. **P0 원본 회수 (현 단계 `AUTOMATION_BLOCKED`)**: 기존 인증된 단일 운영 PC의 기존 소스 checkout/사용자 TEMP에서 정확한 PR #5224 병합 바이트·실제 설치 root를 확인. 원본 파일에 접근하는 Windows 운영자 환경에서만 고정 명령 `E:\ZGmini\runtime\node.exe tools/w06-local-a-receipt-readonly.mjs --root E:/ZGmini/automation/pc-control` 실행. 실행 cwd는 도구를 포함하는 실제 검증 checkout. 로컬 ZIP v2의 `RUN_READONLY.cmd`도 같은 **수동 운영자** 대안으로만 인정; ZIP/코드 생성은 PC 실행의 증거가 아님. #5194의 requestId `pc-4ce21863-b929-4f56-90b5-a928ab695d21`, Run `46690949428:1:4` 및 `46690951536:1:1`; #5218 `pc-d50635b6-be3f-4de9-a9f0-89fd5a8de63a`, Run `46704621268:1:6`의 기존 ledger/RESULT만 읽는다. 원본·비밀·전체 JSON을 Public에 게시 금지. 상태/내부 분류만 안전 계약 안에서 #5200에 기록. 원본 누락·신원 불일치·권한 없음이면 STOP / 분류만 남긴다. 동일 ID 재제출·무제한 새 A 발행 금지.
2. **P0 원인 분리**: 외부 status와 `workerOutcome`을 구분한다. `READONLY_RESULT_PROTECTION_UNVERIFIED` + Worker PASS이면 무관한 Core/Korea Task 관측 문제; `CNN_CURRENT_*`/`CNN_LOCAL_DAY_INCOMPLETE`/`CNN_APPROVED_D1_READ_UNVERIFIED`이면 실제 Source/SQLite/D1 문제; `CNN_D1_LOCAL_NOT_MATCHED`/`CNN_PUBLIC_API_NOT_MATCHED`는 데이터 비교 불일치; `WORKER_TERMINATION_UNVERIFIED`은 Worker/lease 복구 경로. ledger `reused`와 두 Run의 신원을 함께 확인. 원인 증거가 없으면 다른 유형 수정을 추진하지 않음.
3. **P1 최소 수정/설치 (조건부)**: 보호 관측이 실제 원인이면 이미 Main에 있는 `commonProtectionTasks`와 분리형 Engine을 재구현하지 말고 `tools/controller-update-plan.mjs`→`maintenance-contract.mjs`의 실제 installed SHA/target/import closure·allowFiles 비교→새 정확 `approvals/controller-updates/<targetSha>.json` 및 `controller-selective-targets/<targetSha>.json` 검증→기존 `maintenance-request.mjs prepare/submit/reconcile`→기존 Receiver/Watchdog가 CAS·Claim·백업·복귀와 설치 postcheck 수행. 과거 d3cdc35a Manifest 재사용 불가. D1/SQLite 문제가 실제 원인이면 Controller 갱신 대신 승인 소스·저장값 차이를 해당 소유 경로에서 수정. 사전조건 누락/lease 불명/CAS 불일치 시 설치 STOP.
4. **P1 종단 검증 및 종료**: 실제 수정 후 **필요한 경우에만** 신규 고유 A 읽기 1회(기존 등록 operation과 정확 admission)와 원본 결과 회수. 같은 `observedAt/score`의 SQLite↔D1↔공개 current/1D/1W 및 기존 PC1440/mobile390 무새로고침 증거 결합. 기능 PASS·업로드 성공·UI PASS 각각 구분. 동일 관측의 전체 정밀 일치 자료가 없으면 `R3-04=UNVERIFIED`, 종결 보류.
5. **기록 소유권**: 공통 Controller 원본 회수·설치는 [#5200](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5200), W06 정확한 데이터/화면 종단은 이 브랜치. 기존 완료 #1789/#1790/#4270 검증 재실행 불필요. 소스 조사·ZIP 반복 제작·중복 PR/Issue·새 워크플로를 다음 작업으로 추가하지 않는다.

**완료 상태 분리**: 운영 경로 *기존 실증 확인* / 원본 readback *현재 채팅에서 접근 불가* / 새로운 B 설치 *미시작* / W06 내부 E2E *0/1*. 이 절은 실제 PC 연결이나 운영 실행 완료를 주장하지 않는다.

### R3-02 원본 복구 경로 계약 교차검증 — 설치 바이트 대 등록 operation (2026-12-02)
- **정확 저장 계약 직접 검증**: 실제 실행 Controller source `d3cdc35afaf0d741b51ff29e7890b2a2372372a6`의 `controller/engine.mjs:37-50,159,199-201`에서 `workspaceId=run-<runId>-<attempt>-seat-<seat>`, `jobs/<workspaceId>/RESULT.json`, `ledger/<requestId>.json` 형식을 확인. ledger는 `{payloadSha,report}`; 완료 결과는 `report.jobId/requestId/status/code/workerOutcome`. 원본 없는 상태에서 결과를 추정하지 않는다.
- **실제 승인 운영 레지스트리 점검**: 제어 Main `config/operations.json`의 등록 operation 71개를 검토. `cnn-public-d1-api-readback-readonly`와 `fear-greed-archive-status`는 있지만 기존 #5194/#5218의 특정 request ledger/RESULT를 회수하는 범용 operation은 **등록되지 않음**. #5224 로컬 읽기 스크립트는 기존 `pc-job`/독립 A의 등록 operation이 아니므로, 해당 Issue를 새로 제출하거나 request JSON의 operation으로 지정하면 안 됨. `tools/automation-status.mjs`는 maintenance 용도이며 일반 A Ledger 대체 아님.
- **허용된 실효 경로 구분**: (A) Owner 인증된 단일 Windows PC에서 기존 checkout 또는 이미 확보한 offline 도구로 `tools/w06-local-a-receipt-readonly.mjs`를 **명령 실행·로컬 보존** → 원본 오류 분류만 담당자가 검토. (B) 기존 요청 원본 파일 자체가 없거나 Owner PC 접근이 없으면 `AUTOMATION_BLOCKED` 또는 `ORIGINAL_RECEIPT_MISSING`, 작업 경계/관련 시점만 기록. (C) 새 등록 operation·임의 명령을 Controller/Runner로 우회하지 않는다. 외부 GitHub 성공 및 코드 fixture PASS는 로컬 회수 완료가 아니다.
- **현장 단회 조회 검증 포인트**: 실제 설치 루트 존재·Owner PC 런타임·진단 소스 고정 SHA·원본 신원(두 request IDs/세 job IDs)·정확한 code/workerOutcome를 차례로 확인. `MISSING`/identity mismatch 시 결과를 보정하지 말고 STOP. 공개 이슈에는 내부 원문 대신 허용된 분류와 회수 가능 여부만 기록.
- **후속 변경 조건**: 보호 사후 검사 변환이면 이미 Main에 존재하는 operation별 보호 의존성 분리의 선택적 B 설치를 공식 승인 Manifest·CAS/backup/postcheck로 계획. CNN 결과 자체가 Unknown이면 소스·로컬/day·D1·1D/1W를 해당 오류코드에 맞춰 조사. 이 단계에서 **추가 동일 readback 요청·신규 Workflow/Runner/무료우회 서비스·새 복구 도구 작성은 실행 계획에서 제외**.

### 독립 Controller 상용화 이후 공통 지침 우선순위 정정 — 2026-12-02
- 실제 독립 Controller의 A·B·C 등록 운영 경로는 [제어 운영 정본](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/main/docs/operations/independent-controller-abc.md), [실PC 수용 기록](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/68#issuecomment-7302630765)에 따라 이미 존재한다. [공통 지침 정정 PR #5236](https://github.com/ansqhd5774-Choi/zgmini-pc-control/pull/5236)에서 **독립 Controller/Watchdog·Maintenance Receiver를 PC 자동화 1차 운영 경로**, 일반 `pc-job`을 등록 허용 범위의 기존 보완 경로로 정리. **PR #5236은 제어 Main `90d9eaa46083fdfd3c1e1a94ba1c47df12af2516`에 MERGED**, CI 3/3 PASS 및 Main SHA 재조회 일치. 기존 독립 Controller 상용 운영을 우선하는 공통 표준에 반영 완료. 운영 PC 원본 readback 자체는 아직 미확정.
- 이전 계획의 '사용자 CMD/ZIP 실행'은 운영 차단을 해결하는 필수 선행조건에서 **제외한다**. 실제 사용자 Windows 대화형 인증이 법적·기술적으로 필요한 C급 또는 사용자가 별도 요청한 수동 작업만 명시적 예외. W06는 사용자의 로컬 실행 없이 기존 등록 operation/원장·독립 Watchdog/Receiver 지원 범위를 우선 판단한다.
- #5200 원본 조회 도구 #5224는 **등록된 원격 operation이 아닌 로컬 소스 도구**다. 기존 독립 Controller가 A·B·C 활성이라는 사실만으로 임의 로컬 명령 실행 권한을 창출하지 않는다. 현재 허용된 기존 원격 조회 operation이 정확한 원본 결과 회수를 제공하지 않는다면 그 단계만 `AUTOMATION_BLOCKED`로 표시하고, 기존 운영 실행 계약 내 기능 확장 여부를 별도 최소 코드 작업으로 조사한다. 신규 Runner/Workflow·유료 플러그인·임의 명령·Owner PC 수동 사용 강요 금지.
- 기존 #5194/#5218 원본을 재실행하지 않는다. 실제 원본이 확인될 때까지 보호 관측 미확인과 CNN Source/D1/API 불일치를 가설로 분리해 유지한다.

### 완료 기준
최신 동일 원본의 정밀 시각·점수·SQLite/D1/API 일치 및 자연 발생 시 실제 UI 자동 반영 증거. 점수가 동일하면 시각/이력 변화와 값 변화 미관측을 구분한다. 원본 미발표는 SOURCE_UNCHANGED, 회수 제한은 해당 단계만 미확인. 기존 요청 재실행·새 수집기/Runner/Workflow/예약·격리 PC·유료 도구·전체 CI 강제·장기 브랜치 전체 동기화·무단 공급처 호출/DB/D1 쓰기/직배포 금지. 기존 정상 경로와 다른 담당 브랜치 보존.

## R3-03 구현 인계 계약 — 2026-12-02
- 실제 공개 제한 생성 위치: 설치 d3cdc35a `controller/common.mjs:131-152`, `upload.mjs`의 실제 GitHub visibility 검증 후 projection 호출. 최신 Main a564bbeb의 동일 함수도 status 보존/고정 REDACTED. 따라서 STATE_UNKNOWN은 projection 이전 판정이며 결과 제한 해소만으로 PASS가 되지 않는다.
- 최신 CNN inspector에는 이미 `classifyCnnD1ReadFailure()`와 유한 `CNN_D1_PHASES`/`CNN_D1_SAFE_ERRORS`가 구현되어 있다. 설치 d3cdc35a에는 이 세부 진단이 없으므로 실제 설치 차이를 검토하되 무조건 갱신하지 않는다. 이 기존 분류를 재사용하고 새 오류 분류기를 중복 작성하지 않는다.
- #5194 기존 실행의 recovery는 원래 두 workspace 및 request ledger의 신원/결과 보존을 확인하는 Owner 인증 로컬 읽기부터 시작. 일반 `automation-status --request-id`는 maintenance ledger 전용. #3650/#540 recovery는 특정 요청 및 Private 고정이며 Public에 재사용 불가. 원본 보고가 남아 있는지 확인 전 재실행 금지.
- 공통 담당 구현 후보: 원본 재실행 없는 제한된 결과 회수, 공개 projection은 임의 문자열/원문/경로/해시 목록/인증정보 미노출. 고정 허용 코드와 명시 boolean 실행/재사용 여부만 검토. 신규 점수·시각은 이미 공개 API에서 확인 가능한 값만 별도 대조하여 반환 여부 결정. 승인된 공개 범위 밖 자료를 공개하지 않는다. 독립/일반 공통 효과 수정은 공통 담당이 수행.
- 관련 회귀 검증: 기존 Public 일반 결과 불변, 미등록 코드/임의 필드/잘못된 형식 제거, UNKNOWN 유지, 기존 요청 재실행 0, 두 Run의 실제 실행/재사용 구분, 원본 보존. 공통 소스 수정 또는 운영 설치는 아직 없음. R3-02 소스 조사 완료, 공통 회수 미완료; 내부 E2E 0/1.

### R3-03 공통 개선 업무 등록
- [제어 #5200](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5200) 신규 등록: #5194 원본 회수, 두 Run의 실제 실행/재사용 분리, 기존 진단 classifier 재사용, 필요시 최소 공개 projection 개선 및 기존 회귀시험. 공개 보호 및 단회 실행 유지.
- W06 담당은 #5200 실제 결과를 활용하되 소스 개발과 운영 검증을 불필요하게 서로 차단하지 않는다. 공통 담당의 동일 변경과 중복 구현 금지. Issue 등록 자체는 구현·CI·설치 완료가 아니다. 실제 내부 종단 0/1.

### R3-02 후속 구현 인계 — 기존 원장 조회 선례 및 승인 면제 정본
- 제어 Main `controller/operations.mjs`의 `inspectControllerOperatingAuditReadonly()` 및 등록 `controller-operating-audit-readonly`가 고정된 과거 2개 요청 ledger의 신원·상태를 재실행 없이 읽고 boolean으로 축약하는 기존 구현 선례임을 확인. 단, W06 요청은 그 고정 대상에 포함되지 않아 기존 operation 호출로 회수할 수 없다.
- `tools/w06-local-a-receipt-readonly.mjs`는 로컬 전용이며 정규식 토큰 검사는 공개 허용 목록과 동일하지 않다. `controller/common.mjs`의 publicPcReportProjection은 모든 상세 code를 고정 REDACTED로 바꾼다. 따라서 reader 등록만으로는 원격 상세 결과가 전달되지 않는다. #5200 공통 담당은 고정 사례 신원 검증과 비민감 유한 분류/boolean을 기존 인증 전달 계약 내에서 설계하고, 공개 범위 확대는 조건부 효과로 별도 구분한다. 원문/임의 문자열/비밀 노출 금지.
- 최신 [Owner 승인 정책](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/main/docs/operations/owner-approval-policy.md)에 따라 일반 코드/PR/A/B는 추가 Owner 승인·승인 PR 대기 없이 담당자가 기술 명세를 준비한다. 정확한 source, preimage, CAS, Claim, 백업/복구 및 인증은 유지한다. 과거 R3의 신규 승인 대기 표현은 이 정본으로 대체한다. 권한 확대/공개 확대/핵심 보호 변경 등 조건부 효과는 일반 B로 우회하지 않는다.
- W06는 공통 담당에게 위 구체적 기존 구현 선례와 전달 경계 인계 후 실제 receipt를 받아 R3-04를 수행한다. 신규 실행, 설치 및 종단 검증은 이번 조사에서 미실행. 기존 65% 관리 진행률 유지.

### R3-03→04 고정 원본 조회 기능 Main 통합 — #5240 (2026-12-02)
- 제어 Main [PR #5240](https://github.com/ansqhd5774-Choi/zgmini-pc-control/pull/5240) **MERGED** `655a458e05998a00ab9dbc137a0c2eecb7d404ad` (재조회 확인). 구현 브랜치 `codex/w06-fixed-receipt-readonly-20261202` HEAD `2580c575f540a571a159da592aa100d0c7fbbb49`. 기존 2 request ledger 및 3 RESULT만 고정 조회하는 self-contained Controller parser, `operations.mjs` 연결, `config/operations.json` A/light/60초 등록, 5개 고정 fixture 테스트.
- 정확 PR HEAD의 기존 CI 5/5 SUCCESS: Runs `46713513999,46713513934,46713513923,46713513918,46713513963`. 초기 `CONTROLLER_IMPORT_MISSING`은 컨트롤러 외부 tools import가 설치 closure를 위반한 것으로 확인했고 내부 parser로 수정 후 기존 focused regression PASS. 이전 실패를 가리지 않고 원본 CI 이력을 유지.
- **완료 경계**: 소스 Main 등록 및 GitHub CI 완료. 기존 운영 PC 설치 source/Manifest·선택 B 적용·A 원본 회수·CNN 내부 SQLite↔D1↔API는 **미완료**. Main 등록을 독립 Watchdog의 live 설치로 간주하지 않는다. 공개 projection은 기존 상세 코드 REDACTED이며 공개 원격 진단 분류 전달은 아직 지원하지 않는다.
- #5200 공통 담당의 다음: 최신 설치 실제 SHA 및 preimage/target import closure, 정확 allowFiles를 검증한 후 기존 인증 B/CAS/백업·복구·사후검사 경로로 필요한 최소 설치; 신규 고유 A를 등록 operation에만 단회 접수하여 과거 2 ledger/3 RESULT를 원본 재실행 없이 읽기. 공개 분류가 요구되면 기존 보호정책의 조건부 효과를 명시해 별도로 검증한다. W06 담당은 확인 가능한 비민감 결과를 받아 동일 observedAt/score 종단 판정.
- 이전 #5194/#5218 요청 재제출 0. 사용자 CMD 강제 0. 기능 운영 원본 조회 증거 0건. R3 관리 진행률 65% 유지(아직 R3-04 미완료).

### R3-04 운영 설치 최소 후보 실제 Git blob 대조 — 2026-12-02
- 제어 Main `655a458e05998a00ab9dbc137a0c2eecb7d404ad`와 **과거에 실제 설치가 확인된** `d3cdc35afaf0d741b51ff29e7890b2a2372372a6`의 개별 Git blob을 직접 조회해 비교했다. `d3cdc35a`는 현재 PC live installed SHA가 아니라 과거 기준이다.
- `controller/common.mjs`: `ff933962` → `731922f4`; `controller/engine.mjs`: `721c9331` → `31aa11b0`; `controller/operations.mjs`: `eb1beed0` → `3193f330`; `controller/entry.mjs`: `6f9b4125` → `edcbbd51`; `config/operations.json`: `f159ec10` → `585477f6`; `controller/cnn-public-d1-api-readback-readonly.mjs`: `b5d9d0d` → `4f6429ab`. 신규 `controller/w06-fixed-receipt-readonly.mjs`는 과거 기준에 없음 → Main blob `b78f8b28`.
- 위 7개는 **변경 확인 후보**, 설치 allowFiles 7개 확정이나 전체 transitive import closure 통과가 아니다. 설치 preimage/현재 Source 및 정확한 import/delta 검증 전에 전체 Main overlay·B 요청을 작성하지 않는다. 과거 d3cdc35a manifest 및 selective pin은 현재 Main 목표에 부합하지 않고 재사용할 수 없다.
- [제어 운영 정본](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/main/docs/operations/controller-operation-runbook.md): 실제 PC 설치 SHA 확인 → `tools/controller-update-plan.mjs`의 exact source delta → `maintenance-contract.mjs` import closure/allowFiles → 새 Manifest/선택 핀 → 단회 인증 B Maintenance Receiver/독립 Watchdog → postcheck → 고유 A로 고정 원장 비재실행 조회. 기존 인증/기술 검증은 Owner 추가 승인 Gate가 아니다.
- 신규 A operation의 공개 이슈 report는 `controller/common.mjs`의 `publicPcReportProjection()`에서 상세 `code`가 REDACTED라 PASS/UNKNOWN 등 public status만 확인 가능하다. 새 원본 열람이 되더라도 내부 분류를 Public 원문으로 게시하지 않는다. 별도 공개 범위 확대 효과는 조건부 정책 검토 대상이며 현재 구현·설치에 포함되지 않았다.
- **현재 상태**: GitHub source 차이 확인 완료 / live installed SHA 및 Manifest 미확보 / 신규 B 설치 미실행 / #5194·#5218 원본 회수 미실행 / CNN E2E 미검증. 관리 진행률 65% 유지.

### R3-04 추가 실PC 영수증 및 import closure 검사 — 2026-12-02
- 신규 실PC 관측 증거: [#5216 기존 독립 CAS 읽기 영수증](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5216#issuecomment-7319466792)의 `currentHost.status=READ`, `controllerSourceSha=d3cdc35afaf0d741b51ff29e7890b2a2372372a6`, `controllerFilesVerified=false`; controller 설치 lease `ABSENT`; `maintenance.verified=false`; Supervisor `UNVERIFIED`. **Controller SHA 문자열이 실PC 영수증에서 관측됐으나 설치 전체 바이트 검증은 실패/미확인이다. 최신 현재 설치 SHА 또는 활성화 증명이 아니므로 이 상태에서 설치 CAS preimage로 확정하지 않는다.**
- 목표 `controller/operations.mjs`는 `w06-fixed-receipt-readonly.mjs` 외 수십 개의 controller 모듈을 정적 import한다. 과거 `d3cdc35a` 대비 7개 Git blob 차이만으로 target의 transitive import closure 및 실제 delta를 대체하지 못한다. `validateControllerImportClosure()`을 실제 installed snapshot+immutable target tree의 완전한 파일 인벤토리로 검증해야 한다. 이전 #5240의 CI `CONTROLLER_IMPORT_MISSING`은 상대경로가 controller 밖을 참조해 발생한 실사례다.
- 현재 2개의 별도 증거 부족: (1) 현시점 설치 host.json `controllerSourceSha`와 바이트의 교차 확인, (2) 그 source에 대응하는 전체 모듈 closure·allowFiles·해시·선택 Manifest. 예전 `#5216` 읽기 영수증의 `controllerFilesVerified=false`를 PASS로 간주하지 않는다.
- 정확한 다음 실행 경로는 이미 등록된 Owner 인증 read/operational receipt 기능에서 live identity를 얻고, immutable source-only inventory/closure·dry-run 비교로 Manifest를 구성한 뒤 기존 B handoff를 재사용하는 것이다. 현행 등록 operation이 이를 반환하지 않는다면 담당 공통 #5200의 해당 읽기 기능/설치 프리플라이트를 소스·테스트로 구현해야 하며 임의 원격 명령이나 새 Runner는 허용하지 않는다.
- **완료 증거:** #5216 PC 영수증 사실 확인 및 추가 install hazard 식별, 문서/이슈 반영. 라이브 PC 접근·B 설치·A 원본 조회·CNN 실측은 이번 작업에서 미실행. 전체 관리 진행률 65% 유지.


### R3-04 운영 경로 검증·실행 인계 확정 — 2026-12-02 (현재 채팅 조회)

**증거 범위:** GitHub `zgmini-pc-control/main`의 `docs/operations/independent-controller-abc.md`, `docs/PC_AUTOMATION_STANDARD.md`, `config/operations.json`, `controller/w06-fixed-receipt-readonly.mjs`, 공통 이슈 #5200 및 W06 본 계획을 재조회했다. 이 항목은 실제 원격 운영 요청을 실행하거나 Windows PC의 원본을 직접 읽은 기록이 아니다.

**확인된 실행 계약 (소스·정책 검증):**
1. 독립 Controller/Watchdog가 등록 A·B·C의 **기본** 실행 경로. 정책상 등록 요청은 `pc-independent-job` 제목과 `ZGMINI_PC_JOB_V1` 형식, `pc-independent` 라벨을 사용한다. 운영 PC 6 Runner와 공유하는 실제 자원·Claim/lease를 보존한다. 일반 `pc-job`은 기존 보완 경로이며 원본 조회 재요청을 우회하기 위한 반복 시도에 쓰지 않는다.
2. `config/operations.json`에 `w06-fixed-receipt-readonly`가 **A / light / 60초**로 실제 등록되어 있다. `controller/w06-fixed-receipt-readonly.mjs`는 고정된 #5194 2개 job 및 #5218 1개 job, ledger 2개만 읽고 `ledgerVerified`, `identityVerified`, `outerClass`, `workerPass`, `reused`를 유한 진단 결과로 만든다. `providerCalls=0`, `d1Writes=0`, `operationalWrites=0`, `sqliteOpened=false`로 선언. 등록·구현은 **Main 소스의 사실**이며 실PC 현재 설치·실행 성공의 증거는 아니다.
3. 기존 설치 SHA `d3cdc35a...`의 과거 영수증에는 `controllerFilesVerified=false`가 있으므로 현재 설치 preimage라고 가정 불가. 새 원본 조회 operation을 독립 A로 접수하기 **전에** 운영 PC의 실제 installed source/host identity와 파일 무결성, Main target의 전체 import closure, 새 target Manifest/selective pins/allowFiles 및 CAS 비교가 필요하다. 선택 설치가 필요한 경우에만 기존 인증 B/Maintenance Receiver/Watchdog 경로로 단회 설치하고 postcheck 수령; 기존 Manifest 재사용·Main 전체 덮어쓰기 금지.
4. 설치·등록이 실제로 확인된 뒤 신규 **고유** A 요청으로 `w06-fixed-receipt-readonly`를 **한 번만** 실행하고 요청/결과 identity 및 분류를 회수한다. 기존 #5194/#5218 requestId는 조회 대상일 뿐 다시 제출하지 않는다. Worker PASS와 외부 STATE_UNKNOWN, 원본 재사용은 별개로 판정하며 상세 비공개 원문·경로·임의 문자열을 Public 이슈에 게시하지 않는다. 공개 projection이 상세 코드를 가릴 수 있으므로 status/업로드 성공만으로 회수 성공 또는 기능 PASS 판정 금지.
5. 공통 원본 조회·설치 구현/운영 소유자는 제어 #5200. W06 담당은 공통 담당에게 실제 `sourceSha / installedSha / postcheck / receipt / result class`를 인계받아 동일 `observedAt`·정밀 `score`의 SQLite↔D1↔current/1D/1W↔PC1440/mobile390을 대조하고 R3-04를 완료한다. 기존 #1789·#1790 UI/CI 성공은 재사용한다.

**검증 가능한 STOP 조건:** 실제 설치 identity나 import closure 불명·CAS mismatch·lease/Claim 불명·등록 operation 부재 시 설치/실행 STOP. 원본 ledger/RESULT 없음·신원 불일치·REDACTED/STATE_UNKNOWN이면 그 단계만 `UNVERIFIED`; 새로운 승인 범위의 공급처 호출/DB 쓰기·원본 재실행·일반 수동 CMD 강요·신규 Runner/Workflow로 우회 금지.

**우선순위 및 완료 기준:**
- P0 공통 #5200: live installed identity와 정확한 closure/Manifest 확인 → 필요한 최소 B 및 postcheck → 독립 A 고정 영수증 조회 → 비민감 분류/실행·재사용 증거 회수. 이 과정은 공통 담당 소유; W06가 중복 변경하지 않음.
- P1 W06: 회수 결과에 따라 보호 관측 분기 vs CNN 실제 소스·D1 비교 분기 분리. 실제 문제가 확인된 구간에만 소유 경로에서 최소 수정.
- P1 W06: 새 원본 동일 시각·점수의 실제 SQLite/D1/API/1D/1W 검증 및 PC/모바일 기존 자동 반영 증거 결합 → 원장·#4082 보고. 동일 내부 종단 증거 없으면 **0/1, 미완료** 유지.

**현재 진척 판정:** 관리 진행률 기존 **65% 유지**(운영 실행·데이터 실측을 문서 작업으로 가산하지 않음). 독립 Controller 경로 및 고정 operation의 Main 소스/등록은 확인; 운영 PC의 현재 installed SHA/Manifest·실제 A 결과 회수는 **미확보**. 위 부족한 실행 결과가 회수되기 전까지 `R3-04=UNVERIFIED`. 

### R3-04 등록 operation 재확인 및 #5200 실행 인계 — 2026-12-02 후속
- `zgmini-pc-control/main` 실제 `config/operations.json` 재조회로 `w06-fixed-receipt-readonly` **A/light/60초** 등록 확인; `controller/w06-fixed-receipt-readonly.mjs`의 고정 #5194(2 job)·#5218(1 job) readback, identity/class/workerPass/reused 반환과 Provider/SQLite/D1 무효과를 소스 대조. 기존 #5200 본문 중 "등록된 operation 없음"은 **최신 Main 소스 기준 낡은 서술**이므로 [정정·실행 인계 댓글](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5200#issuecomment-7321055121) 기록 완료.
- 새로운 실측 진전은 **아님**. `SOURCE_REGISTERED`와 `OPERATING_INSTALL_UNVERIFIED`를 분리한다. 운영 PC 실 설치 SHA·전체 무결성/closure/manifest 불명, 독립 B·A 미실행, 원본 회수 및 CNN E2E 0/1.
- 다음 실질 변경 소유자는 공통 #5200 담당: 기존 독립 Controller 등록 기능으로 live installed identity·preimage 회수→정확 import closure/선택 Manifest 검증→필요한 최소 B 설치·postcheck→신규 고유 A 1회로 기존 고정 RESULT 읽기. W06 담당은 그 결과를 기다리기만 하는 대신 공개 API/검증된 기존 UI 증거와 기존 관측시각·점수의 비교 준비를 유지하고, 내부 데이터 증거 수신 후 R3-04 판정한다. Main 소스 등록 자체만으로 무승인 원격 명령·A 실행을 시도하지 않는다.
- 기존 완료 #1789/#1790와 65% 관리 진행률 유지. 작업계획·이슈 인계 완료가 R3-04 운영 검증 PASS를 의미하지 않는다.

### R3-04 W06 독립 검증 결과 — 공개 조회 경계와 원본 이슈 갱신 (2026-12-02)
- 본 브랜치 `app/api/fear-greed/observations/route.ts` 및 `tests/r4-cnn-public-observed-route-36.test.mjs` 재검토: 공개 API는 저장형 D1 SELECT-only 읽기, 1D 마지막 실원본 24시간, 1W 원본 기간 조회, 독립 verified check/중복 및 휴일 회귀 구현 확인. 이는 **소스·테스트 존재 확인**이지 이번 차례 신규 CI 실행/운영 실측 PASS가 아니다.
- 공개 GET `/api/fear-greed/observations?period=1D`, `1W`, `/api/fear-greed` 외부 조회 시 웹 도구 접근 불가 및 별도 실행 환경 DNS 실패. **HTTP 결과를 얻지 못했으므로 공개 API 장애/값 불일치를 단정하지 않는다.** 기존 #1789 Production 신규 current/1D 화면 변화 실증을 그대로 재사용; 이번 도구 한계로 정상 경로를 차단하거나 유료 브라우저로 우회하지 않음.
- [원본 W06 이슈 #1521 갱신 댓글](https://github.com/ansqhd5774-Choi/zgmini/issues/1521#issuecomment-7321114333): 11/24 과거 Sidecar BLOCKED를 최신 장애 확정으로 재사용하지 않고, 변경된 실증/미검증 범위 및 #5200 공통 설치 경계 정리. 새로운 Writer/Controller 변경이나 원 요청 재실행 없음.
- 다음 W06 실행은 **공통 #5200의 실제 고정 RESULT 회수 증거 이후** 그 같은 자연 CNN `observedAt` 및 정밀 `score`를 SQLite·D1 공개 current/1D/1W에서 대조하는 것. 저장형 공개 API 직접 조회가 공식 사용 가능한 환경에서 회복되면 같은 시각·점수/응답 source만 기록. 단순 GET 실패·UI fixture·동일 score를 임의 새 원본 증거로 대체하지 않음.
- 관리 진척 **65% 유지**, 최신 내부 종단 **0/1**, 독립 Controller 신규 실제 설치/실행 미검증. 새로운 운영 또는 서비스 장애의 확인된 원인 코드 없음.

### R3-04 조회 API 날짜 입력 결함 수정 — 2026-12-02
- 실제 소스 수정: [6575bd4](https://github.com/ansqhd5774-Choi/zgmini/commit/6575bd40083c4e24c0d123c9f317c661cb2d7bf7)에서 사용자 입력 날짜 `2026-02-31`을 `Date.parse()`가 정상화해서 잘못 수용하던 결함을 차단. 달력상 유효 날짜와 입력 ISO가 일치할 때만 DB 읽기를 허용; 오류 응답은 기존 `400 INVALID_DATE_RANGE` 유지. 저장 데이터/원본 CNN 관측/검증 날짜는 변경하지 않음.
- 회귀 추가: [39ea80d](https://github.com/ansqhd5774-Choi/zgmini/commit/39ea80d631ee16a805ff2ab08fb8462df74e704e)에서 잘못된 2월/4월 날짜 거부·윤년 2028-02-29 통과 및 SELECT-only D1 응답 확인 테스트 추가. 해당 날짜 predicate의 Node22 독립 입력 검사 7/7 PASS, 두 파일의 브랜치 GitHub readback 일치. 실제 통합 Node/TS 회귀·exact HEAD CI는 현재 **미확인**(커밋 관련 PR 이벤트 run 없음).
- [#1521 이슈 기록](https://github.com/ansqhd5774-Choi/zgmini/issues/1521#issuecomment-7321202519) 갱신. 다음은 변경 영향의 기존 무료 route fixture/CI 검증 및 필요 시 최소 Main 통합. 기존 #1789/#1790 운영 실측 보존; 공통 #5200 운영 Controller 담당 작업과 중복하지 않음. 운영 readback/내부 신규 E2E는 여전히 0/1; 관리 진행률 65% 유지.

### R3-03 날짜검증 최소 Main 통합 — PR #1792 (2026-12-02)
- 장기 W06 브랜치의 main diverged 상태에서 전체 병합하지 않고, 현행 Main 기반 `codex/w06-calendar-date-guard-20261202`에 저장형 API 날짜 검증과 관련 테스트 **2파일만** 이관. Main과 비교 ahead 2/behind 0, [PR #1792](https://github.com/ansqhd5774-Choi/zgmini/pull/1792) OPEN, exact HEAD `30cf4da7e5e2f1b7e4b2b3e0e3a140da8edd7014`.
- `validCalendarDay`는 `Date.parse`의 불가능한 ISO 날짜 rollover를 400 INVALID_DATE_RANGE로 차단하고 DB 접근 전에 실패. 신규 2개 테스트: 2026-02-29/30/31·04-31 invalid, 2028-02-29 leap-day 정상. 로컬 Node22 predicate 7/7 PASS, 실제 통합 route test는 exact HEAD Node.js CI 검증 대상으로 분리.
- GitHub PR-triggered [Source Secret Scan 46716869462](https://github.com/ansqhd5774-Choi/zgmini/actions/runs/46716869462) SUCCESS; [Node.js CI 46716869175](https://github.com/ansqhd5774-Choi/zgmini/actions/runs/46716869175)와 [CodeQL 46716869534](https://github.com/ansqhd5774-Choi/zgmini/actions/runs/46716869534)는 초기 조회 시 진행 중. CI 완료와 최신 Main 비교 전 **미병합**. [원본 #1521 기록](https://github.com/ansqhd5774-Choi/zgmini/issues/1521#issuecomment-7321245089).
- 합격 시 이 PR만 Main 병합, 정확 merge SHA 및 필요시 Production 반영을 별도 검증. 본 날짜 입력 수정은 기존 CNN UI/PC 실측 및 #5200 원본 회수 장애와 별개. W06 관리 진행률 65%, 최신 SQLite↔D1↔API 전체 내부 E2E 0/1 유지.

### R3-03 날짜 검증 최소 Main 통합 결과 — 2026-12-02
- [PR #1792](https://github.com/ansqhd5774-Choi/zgmini/pull/1792) **MERGED**. 정확 Head `30cf4da7e5e2f1b7e4b2b3e0e3a140da8edd7014`, squash Main merge `c02fc3abe8920b6f3908416f20eec2a69d785d8c`. 병합 직전 Main 비교 ahead2/behind0, route/test **2파일만** 변경 확인.
- 정확 Head CI **3/3 SUCCESS**: [Node.js CI 46716869175](https://github.com/ansqhd5774-Choi/zgmini/actions/runs/46716869175), [CodeQL 46716869534](https://github.com/ansqhd5774-Choi/zgmini/actions/runs/46716869534), [Source Secret Scan 46716869462](https://github.com/ansqhd5774-Choi/zgmini/actions/runs/46716869462). Main에서 실제 두 변경 파일의 blob SHA `512c27ff1665e26d164ed7bec553b408ac21cb8d`, `3f10cb0fe13a16bb387c3591191805da442db318` 재조회 일치.
- 이번 수정의 완료 범위는 **소스·회귀·Main 병합**. Cloudflare Production 활성 Version·운영 D1/API 실제 사용자 날짜 오류 응답은 별도 미검증, W06 자연 observedAt·score 동일 SQLite→D1→current/1D/1W 종단 0/1. 기존 Production #1789·#1790 검증을 부정하거나 재실행하지 않는다.
- 다음 W06는 공통 #5200 원본 상태 회수 증거 이후 동일 CNN 관측 시각·점수 데이터 정합성 실측 및 원장 기록. 별도 날짜 오류 수정 소스 PR 재생성 금지. 관리 진행률 기존 65% 유지(운영 종단 진전이 아님).

### R3-03→04 PR #1792 배포 읽기 실운영 접수 — 2026-12-02
- 날짜 입력 검증 [PR #1792](https://github.com/ansqhd5774-Choi/zgmini/pull/1792)의 Main 병합 `c02fc3abe8920b6f3908416f20eec2a69d785d8c`은 실제 코드 병합 완료. 병합 커밋의 combined status와 PR-triggered workflow 조회만으로 **Cloudflare Production 활성 버전이 이 커밋을 포함하는지 증명할 수 없음**. 공개 `zgmini.kr` API는 이 도구에서 직접 접근 불가(서비스 장애 판정 아님).
- 기존 공식 독립 A 계약을 이용하여 [운영 요청 #5254](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5254) 단회 등록: 제목 `pc-independent-job`, 라벨 `pc-independent`, 고유 `requestId=pc-34dfef32-f16f-45ea-8519-4eb6a34cedf9`, 이미 등록된 `w05-cloudflare-deployment-readonly`, 요청 source `zgmini/main@33f1a33e08532a05230b7bdf14068fb240ec3f2a`. 원본 W06 #5194/#5218 requestId 재사용 0.
- 작업 효과는 Cloudflare 활성 Worker Deployment 버전/도메인 바인딩 읽기 전용(기존 운영 성공 #3329 재사용 선례). **이 Operation은 GitHub commit과 Worker version의 직접 대응 검증기가 아니므로**, 결과가 PASS여도 특정 #1792 소스의 활성 여부는 기존 빌드 기록과 버전 동일성 추가 대조까지 미확인. 작업 접수 시점 #5254 결과 댓글 0; Watchdog 실제 접수·실행·영수증은 `UNVERIFIED`, 중복 제출 금지.
- 다음 판정: 기존 #5254 receipt 결과 `INDEPENDENT_WATCHDOG` 신원 및 activeVersion+domainVerified 확인 → PR #1792의 공식 GitHub Workers Builds source-to-version 기록 존재 여부 대조. 불명확하면 `DEPLOYMENT_SOURCE_UNVERIFIED`, 실제 Production 반영 성공으로 보고하지 않는다. 공통 #5200의 원본 고정 Reader 설치/조회와 별도; W06 E2E 여전히 0/1, 관리 진행률 65% 유지.

### R3-03→04 독립 A #5254 실제 Watchdog 영수증 — 2026-12-02
- [#5254 실제 영수증](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5254#issuecomment-7321370086): `Independent Controller A — PASS`, `executionRoute=INDEPENDENT_WATCHDOG`, `code=RESULT_REDACTED`. 따라서 **독립 Controller 등록 A 실행 경로는 이번에도 실제 연결 PASS**로 분리 판정. 등록만 된 상태에서 종료하지 않음.
- 요청 효과 `w05-cloudflare-deployment-readonly`의 공개 projection에는 Cloudflare `activeVersions`/domain/source SHA 세부가 나타나지 않아 특정 #1792 병합 소스 `c02fc3abe8920b6f3908416f20eec2a69d785d8c`가 활성 배포됐다는 증거는 **아님**. 또한 이 Reader 자체는 Cloudflare version→GitHub commit attestation을 제공하지 않는다. 따라서 `PRODUCTION_SOURCE_UNVERIFIED` 유지. 동일 #5254 재제출 금지.
- 기존 #5200 설치/원본 회수는 별도 공통 경계. Main 날짜 검증 코드·CI·병합 완료, 독립 A operation 실제 실행 PASS, 특정 Production source 연결 미입증, SQLite↔D1↔API 신규 CNN 원본 동일시각 정밀 E2E 0/1을 구분 유지. 전체 W06 관리 진행률 65% 유지.

### R3-04 원인 확정 범위와 공식 실운영 증명 경로 — 2026-12-02

**원인 1: Controller Main→운영 설치 신원 연결 누락 (확정된 관측 병목, 원래 CNN 실패 원인은 미확정)**
- 소스 `controller/w06-fixed-receipt-readonly.mjs` 및 `config/operations.json`의 A/60초 등록은 Main에 있음([제어 #5240](https://github.com/ansqhd5774-Choi/zgmini-pc-control/pull/5240)). 그러나 실제 PC 과거 관측 [#5216](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5216#issuecomment-7319466792)은 `controllerFilesVerified=false`, `maintenance.verified=false`; 등록되어 있다는 것과 라이브 설치/호출 가능은 다름. 이 불명 상태에서 옛 `d3cdc35a`를 현재 CAS preimage로 사용하는 것은 잘못.
- `controller/common.mjs::publicPcReportProjection()`이 코드 `PUBLIC_RESULT_CODE_REDACTED`와 `SUMMARY_ONLY`를 고정함. `controller/w06-fixed-receipt-readonly.mjs` 내부에 `outerClass/workerPass/reused`가 존재해도 Public Issues에서는 노출되지 않는다. #5194/#5218의 외부 STATE_UNKNOWN은 CNN source/D1 오류인지 보호/Worker 종료/재사용인지 **추론 불가**.
- **실행 절차 (공통 #5200 소유)**: (a) 기존 Owner 인증 독립 A/설치 영수증으로 현시점 host source SHA 및 정확한 설치 바이트·lease/maintenance 상태 확인. (b) `tools/controller-update-plan.mjs` exact diff, `maintenance-contract.mjs` import closure/allowFiles 및 새 Manifest/selective pin을 실제 preimage와 검증. (c) 필요할 경우 기존 `pc-controller-update` + `pc-maintenance` + `pc-independent`를 기존 Maintenance Receiver로 **단회 B 설치**; CAS/Claim/backup/rollback/postcheck 필수. (d) 실제 설치/등록 확인 뒤 신규 고유 `pc-independent-job` A (`w06-fixed-receipt-readonly`) 1회만 수행해 기존 2 ledger/3 RESULT를 재실행 없이 읽고 비민감 분류 판정. 공개 운반에서 원문/code가 가려지면 공통 담당의 인증된 내부 result 전달 또는 **고정 allowlist·유한 판정값**의 정책상 허용된 최소 전달 효과를 별도 검증. 전역 redaction 해제 금지. 동일 기존 요청 재제출 금지.
- 위 단계는 정상 독립 Controller 전체 재구축·새 Runner/Workflow·사용자 CMD 실행을 요구하지 않음. 설치 원본 신원/closure 미확보 시 기술적 `STOP`이고 신규 승인 요청 Gate가 아님([Owner 승인 정본](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/main/docs/operations/owner-approval-policy.md)).

**원인 2: Cloudflare 활성 배포→정확 Git SHA 증명의 연결 부재 (코드상 확정)**
- 기존 독립 [#5254](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5254#issuecomment-7321370086)는 `INDEPENDENT_WATCHDOG PASS`로 이미 실행 경로 **실증 완료**, 그러나 공개 응답 `RESULT_REDACTED`. 실행 기능 `controller/w05-cloudflare-deployment-readonly.mjs::queryCloudflareActive()`는 active deployment/version ID/트래픽/도메인을 조회하나 `sourceShaVerified=false` 기본값만 유지하고 **Build commit_hash 조회 없음**. #5254 재접수로 같은 기능을 반복해도 PR #1792의 소스 활성화를 검증할 수 없다.
- **Cloudflare 공식 정본 확인 (2026-11-30 갱신)**: [Workers Builds API — Find the commit for a deployed version](https://developers.cloudflare.com/workers/ci-cd/builds/api-reference/#find-the-commit-for-a-deployed-version)에서는 ① 배포 `GET /accounts/{account_id}/workers/scripts/{script_name}/deployments`의 실제 traffic `versions[].version_id/percentage`를 확인한 후, ② `GET /accounts/{account_id}/builds/builds?version_ids={ids}`로 **같은 활성 버전 ID를 Build UUID와 `build_trigger_metadata.commit_hash`에 연결**하도록 안내한다. [Cloudflare API 직접 사양](https://developers.cloudflare.com/api/resources/workers_builds/methods/get_builds_by_version/)은 Read-Only `Workers Metadata` 또는 `Workers CI Read` 등 허용 읽기 권한 및 최대 20개 version IDs를 명시.
- **검증 경로 (W06 소유/공통 운영 계약 준수)**: 인증된 기존 무료 Owner PC의 Cloudflare 읽기 자격으로 기존 독립 A를 통해 현재 활성 `version_id/percentage`와 Builds-by-version의 `commit_hash`를 read-only로 같은 관측에 묶음 → 각 활성 트래픽 version이 [#1792 Main merge `c02fc3abe8920b6f3908416f20eec2a69d785d8c`](https://github.com/ansqhd5774-Choi/zgmini/commit/c02fc3abe8920b6f3908416f20eec2a69d785d8c) 또는 실제 배포 Main descendant인지 Git ancestry로 판정. 빌드 성공 최신값만 비교하거나 activeVersion 없이 commit 일치 주장 금지. 멀티버전·rollback·해당 version에 Builds 기록 없음(직접 Wrangler/보존기간 경과)은 개별 percentage별 `COMMIT_UNKNOWN`으로 유지. **인증된 현재 등록 operation은 Build lookup을 제공하지 않으므로**, 임의 작업 이름/명령을 요청하지 말고 기존 Controller/Cloudflare read-only 모듈의 최소 확장 및 연관 source fixture 회귀를 공식 Controller 작업 소유권과 조정해 실행. 기존 인증과 비밀 미공개·읽기 전용 유지. 새 유료 서비스/Runner 없음.
- 버전과 커밋이 일치해도 아직 D1/SQLite 신규 종단 증명이 아니다. 활성 배포 확인 후 `from=2026-02-31&to=2026-02-31`의 **HTTP 400 INVALID_DATE_RANGE**와 정상 `2028-02-29` 구간 등 기존 #1792 테스트 계약을 실제 운영 API GET으로 검증; 일반 DNS 실패는 사이트 장애로 격상하지 않는다.

**W06 최종 판정과 현재 상태**
- 이전 실증 #1789 current/1D PC1440/mobile390 무새로고침 PASS, #1790 소스 Main 통합 PASS, #1792 최신 날짜검증 Main+CI 3/3 PASS는 재사용.
- 새로운 동일 CNN 원본 `observedAt` + 소수점 정밀 `score`의 SQLite→D1→공개 current/1D/1W → UI 실증은 여전히 **0/1**. 오류 판정은 #5200 내부 원본 회수 후 보호 관측/재사용 vs source/day/D1 mismatch로 분기. 결과 없는 상태에서 Controller 전체 갱신이나 CNN 수집 소스 수정 금지.
- **실행 가능 확인:** `#5254 Independent A=PASS`, 기존 등록 Controller A/B 정책 및 #5147/#5148 B 설치 실증, Cloudflare Builds-by-version 공식 GET API 계약. **아직 실행/검증되지 않음:** 최신 Controller B 설치·고정 receipt A·Build version→commit 조회·#1792 Production exact GET·전체 CNN E2E. 관리 진행률 **65% 유지**(계획·소스 조사는 운영 완료 비율로 가산하지 않음).

### R3-04 Cloudflare 활성 Version→Git 소스 연결 실제 구현 — PR #1794
- 이전 #5254 독립 A PASS는 실제 `INDEPENDENT_WATCHDOG` 실행 사실이나 GitHub commit 증명 미지원. Cloudflare 공식 Builds-by-version 경로 `GET /accounts/{account}/builds/builds?version_ids={activeIds}`를 검증한 결과, 소스-only [PR #1794](https://github.com/ansqhd5774-Choi/zgmini/pull/1794)로 최소한의 재사용 가능 구현 작성. 브랜치 `codex/w06-active-build-source-readonly-20261202`, HEAD `5377653308aab411ebc6610fd5c4965202a79736`, Main 대비 ahead2/behind0, 신규 두 파일만. 독립 Controller/공통 #5200의 소유 파일은 수정하지 않음.
- `lib/cloudflare-active-build-source-readonly-r1.mjs`: 고정 `zgmini-migration-candidate-r5`, 활성 Deployment traffic version ID/percentage 검증→고정 read-only Builds-by-version GET→`build_trigger_metadata.commit_hash`·`github/zgmini/main`·성공 빌드의 정확 목표 SHA 일치 시만 PASS. Rollback/부분 트래픽, missing Build, Git descendant, 잘못된 권한/shape는 `UNVERIFIED`. Cloudflare OAuth 로딩/보존/출력 금지, Provider/SQLite/D1/운영 쓰기 0. 실제 fetch는 인증된 환경에서만.
- `tests/cloudflare-active-build-source-readonly-r1.test.mjs`: 실제 외부 호출 없이 fixture 8개로 정확 경로/혼합 트래픽/rollback/결측 Build/오류/권한/정보비노출 검증. PR CI: Node.js [46718615704](https://github.com/ansqhd5774-Choi/zgmini/actions/runs/46718615704), CodeQL [46718615642](https://github.com/ansqhd5774-Choi/zgmini/actions/runs/46718615642), Secret Scan [46718615603](https://github.com/ansqhd5774-Choi/zgmini/actions/runs/46718615603) 접수. 마지막 확인 QUEUED이므로 **통합 검증 PASS/병합/실PC 실행 모두 미확인**.
- 검증 후 경로: CI exact HEAD 성공 → 두 파일 범위 재확인 → 최소 Main 병합 → 기존 공통 Controller 담당과 source/reader 통합 계약 조정 → 실제 installed SHA/Manifest/closure/CAS 검증 및 기존 독립 B/A 경로로 read-only 조회 → Build commit과 [#1792 Main SHA](https://github.com/ansqhd5774-Choi/zgmini/commit/c02fc3abe8920b6f3908416f20eec2a69d785d8c) 또는 실제 증명된 Main descendant 일치 여부 판정 → 날짜 오류 Production GET / CNN 데이터 최종 E2E 확인. **Main source helper만으로 활성 Production PASS 주장 금지**.
- [#1521 인계 댓글](https://github.com/ansqhd5774-Choi/zgmini/issues/1521#issuecomment-7321528864). #5200 고정 역사 RESULT 원본 회수는 다른 독립 경계. 관리 진행률 65%, 신규 동일 CNN observedAt+score 종단 0/1.

### R3-04 활성 Cloudflare 버전↔Git 소스 검증 Main 통합 — PR #1794
- [PR #1794](https://github.com/ansqhd5774-Choi/zgmini/pull/1794) **MERGED**: exact HEAD `5377653308aab411ebc6610fd5c4965202a79736`, Main squash merge `70c2d7629f7228206cbc209f1c9d4a9f5892f9e0`. 직전 비교 ahead2/behind0, 정확한 두 신규 파일만 (`lib/cloudflare-active-build-source-readonly-r1.mjs`, `tests/cloudflare-active-build-source-readonly-r1.test.mjs`) 변경. Main 재조회 blobs `9e9e144714c53d5ac0f68b2065622d1e0cffd3d5`, `0241cd0ac9621863497e89f31e381a60a0e2a03b` 확인.
- 정확 HEAD CI **3/3 SUCCESS**: [Node.js CI 46718615704](https://github.com/ansqhd5774-Choi/zgmini/actions/runs/46718615704), [CodeQL 46718615642](https://github.com/ansqhd5774-Choi/zgmini/actions/runs/46718615642), [Source Secret Scan 46718615603](https://github.com/ansqhd5774-Choi/zgmini/actions/runs/46718615603). 새 로컬 fixture 8개는 해당 Node CI 회귀 범위에 포함.
- 결과 범위는 **소스+회귀+Main** 완료. 기존 독립 Controller 설치·등록 operation에는 아직 연결되지 않았으므로 현재 `inspectCloudflareActiveSource()`를 실제 Owner PC에서 실행했다거나 Cloudflare active version→Git SHA를 회수했다는 뜻이 아니다.
- 다음 실제 경로는 공통 Controller 담당과 합의된 기존 인증 독립 A entry에 정확 소스 SHA가 고정된 조회기를 최소 통합(기존 `w05-cloudflare-deployment-readonly`의 배포 읽기 기능 재사용, 신규 Runner/Workflow 없음)하고, **운영 PC live installed identity→import closure/Manifest/CAS→필요 최소 B postcheck→신규 고유 A 결과 회수** 순서. W06 본체 소스-only 모듈을 PC에서 무인 import할 수 있다고 추정 금지. 인증/비공개 결과·비밀보호 계약 유지.
- Build `commit_hash`와 active `version_id`의 일치 또는 실제 Git ancestry가 확인되기 전까지 `PRODUCTION_SOURCE_UNVERIFIED`. #5200의 기존 고정 CNN receipt 원본 회수는 별도 공통 업무. 전체 신규 SQLite→D1→current/1D/1W E2E 0/1, 관리 진척 65% 유지.

### R3-04 Cloudflare 검증 원자성·도메인 경계 보강 — PR #1795 (2026-12-02)
- #1794 Main 버전의 추가 검증 결함 2건을 신규 코드에서 직접 확인: (1) 활성 배포 GET→Builds GET 사이 롤백/새 버전 활성화 시 최초 목록 기준으로 현재 Production PASS를 잘못 선언할 수 있음; (2) `zgmini.kr` hostname의 Worker binding 확인 없이 버전-커밋만으로 Production 검증을 마칠 수 있음.
- [PR #1795](https://github.com/ansqhd5774-Choi/zgmini/pull/1795) **MERGED**, exact HEAD `f8d9ba6b1c705518af84490f3f936ef4fc0c29f4`, squash Main SHA `7a82b41dd1734f5591d05ff1c662f0e8ef76b8aa`. Main 비교 ahead2/behind0, 오직 `lib/cloudflare-active-build-source-readonly-r1.mjs`·`tests/cloudflare-active-build-source-readonly-r1.test.mjs` 2파일 수정. 최종 Main 재조회 blob `74be6ee7c8c23d351cb42ee6c575c4b9e2c3afd6`·`ed5971695e8f5a7466f33cab360b0a4d447a2304`.
- 정확 HEAD CI **3/3 SUCCESS**: [Node.js CI #46719653598](https://github.com/ansqhd5774-Choi/zgmini/actions/runs/46719653598), [CodeQL #46719653369](https://github.com/ansqhd5774-Choi/zgmini/actions/runs/46719653369), [Source Secret Scan #46719653342](https://github.com/ansqhd5774-Choi/zgmini/actions/runs/46719653342).
- 구현: Builds-by-version 후 동일 활성 Deployment ID+version/percentage를 두 번째 GET으로 확인; 변경되면 `ACTIVE_DEPLOYMENT_CHANGED_DURING_READ`, 실패 닫기. 네 번째 고정 Cloudflare GET `/workers/domains`으로 `hostname=zgmini.kr/service=zgmini-migration-candidate-r5/enabled=true` 확인; 불일치/비활성은 `ACTIVE_DOMAIN_BINDING_UNVERIFIED`. 고정 **4개 GET**으로 명세 변경, no-write 인증·비밀 비노출 유지. 추가 mock 회귀로 안정 조회/롤백 중 변동/오도메인/비활성 처리 확인.
- **소스와 실PC 운영 별도:** 이 PR은 본체 Main source-only이며 실제 공통 독립 Controller 설치, Cloudflare 실제 build/version readback, #1792 Production 배포 확인 증거가 아니다. #5200 담당의 실제 live source SHA·closure/Manifest/CAS→필요한 B 설치/postcheck→새 고유 A 실행·내부 결과 회수 경로를 유지. #5254 과거 A 재발행·#5194/#5218 원 요청 재제출 금지.
- W06 새 자연 원본 `observedAt` 및 정밀 `score` SQLite↔D1↔current/1D/1W 종단 **0/1**, 관리 진척 **65% 유지**. 본 코드 보강은 운영 종단 진척에 가산하지 않는다.

### R3-04 운영 화면 관측·오래된 브랜치 회귀 위험 제거 (2026-12-02)
- 기존 연결 사용자 브라우저 `zgmini.kr/` 읽기 전용 DOM 확인: 2026-12-02 CNN FEAR & GREED INDEX 표기 **34.9** 및 `1일` 선택 버튼/시각 축 표시. 이는 홈 화면 hydration **표시 사실**일 뿐 `/api/fear-greed` JSON의 정확 `observedAt`·`score`, 1D/1W 저장점, D1/SQLite 동일성 증거는 아니다.
- 같은 DOM의 “선택 기간에는 선으로 연결할 실제 확정 관측일이 2개 이상 필요합니다.” 안내는 소스 `app/market-breadth-paid-r2-panel.tsx`의 **미국 등락 비율 이력** 텍스트임을 확인. CNN 차트 결함으로 잘못 분류하지 않는다.
- 공개 GET `zgmini.kr/api/fear-greed/observations?period=1D/1W`는 별도 웹 도구에서 직접 접근 불가(HTTP 장애 단정 불가). 연결 브라우저 도구는 기존 탭 읽기 전용이라 API 탐색·네트워크 응답/시각 교차검증을 제공하지 않음. 추가 공개 브라우저 실행 도구는 `insufficient_credits`로 거부돼 유료 크레딧 구매·실행을 진행하지 않음.
- **실제 source drift 수정:** 오래된 W06 작업 브랜치의 `lib/cnn-intraday-buckets-r1.mjs` SHA `c0659d0...`는 최신 Main SHA `6a3ad95...`와 달라 `windowMinutes:1440` 및 `connectedLinePoints` 미지원. UI `cnn-panel.tsx`는 해당 신규 API를 사용하므로 W06 브랜치를 그대로 미래 통합하면 24시간 관측이 NY 당일로 제한되는 소스 회귀 위험. 최신 Main에 이미 해당 기능과 검증이 있으므로 신규 Main PR·동일 코드 중복 개발하지 않고 W06 브랜치에 **정확한 Main 소스·시험 blob만 동기화**.
- [소스 브랜치 동기화 커밋](https://github.com/ansqhd5774-Choi/zgmini/commit/625c9f729d87cfb0b5bb5af2883b8e20c93335e8), [회귀시험 동기화 커밋](https://github.com/ansqhd5774-Choi/zgmini/commit/a2892776049da68e4cefe8c4997842c1c945a639). GitHub 브랜치 readback에서 현재 Main과 파일 blob SHA **두 건 모두 정확 일치**. W06 장기 브랜치 전체 병합 금지; 연계 파일의 변경은 이 두 경로로만 제한. 이 동기화 자체의 새로운 별도 CI 성공 주장은 하지 않으며 기존 Main 검사와 구분.
- 공통 Controller #5200의 실PC 설치/원본 회수는 아직 신규 완료 영수증 없음. PC 실제 내부 원본 조회와 정확 공개 API 대조가 없어 W06 동일 CNN observedAt·정밀 score SQLite↔D1↔current/1D/1W 종단 **0/1**, 관리 진행률 **65% 유지**.

### R3-05 W06 전용 실제 CI 경로 복구·회귀 실행 — 2026-12-02
- **기존 운영 차단 원인 확인:** W06 장기 브랜치 `.github/workflows/node.js.yml`의 `pull_request.branches: [main]` 제한 때문에 W06 전용 Branch를 base로 하는 PR은 CI가 자동 실행되지 않았다. 추가 Runner·새 Workflow·사용자 CMD가 아니라 **기존 Node.js CI 실행 범위만** `[main, codex/w06-cnn-1min-intraday-20261124]`로 확장. [수정 커밋](https://github.com/ansqhd5774-Choi/zgmini/commit/c3075ab1a5dda478fa285dbd07ad083e07f44824).
- 전용 실제 [테스트 PR #1796](https://github.com/ansqhd5774-Choi/zgmini/pull/1796), base `codex/w06-cnn-1min-intraday-20261124`, 변경 **신규 테스트 1파일만**. 검사: CNN 1D 기본 1분봉, 경계跨 미국 동부 날짜의 최근 24시간 실제 observedAt, 기존 score 소수점 원본 불변·표시 반올림 분리, checkedAt 모의 관측 혼입 금지, 미래 observedAt 배제. GitHub Branch event synchronize로 동일 기존 Node.js CI 실제 재실행.
- [정확 PR HEAD Node.js CI run #46722394273](https://github.com/ansqhd5774-Choi/zgmini/actions/runs/46722394273) **completed / SUCCESS**; 작업 단계의 `npm ci`, Build, Type Check, public↔PC Architecture, synthetic stored-data contract, **Regression tests**, actionlint, 후속 진단 모두 실패 없이 완료. PR HEAD `c426433aff8a7751eb100b4773a88c3e3f1fae71`. 새 Runner·Cloudflare 배포·외부 Provider·SQLite/D1 쓰기 없음.
- 검증 뒤 [PR #1796](https://github.com/ansqhd5774-Choi/zgmini/pull/1796) **MERGED into W06 branch** (Main 아님), squash SHA `64d5a9c069e88037dbcfbf441a9fd129da7f5611`. 병합 전 W06 base 대비 변경 경로는 `tests/w06-exact-head-intraday-regression-20261202.test.mjs` **한 파일**뿐. 이후 W06 base 재조회: 신규 test blob `4046b6674858a0d8617eb6f6dda3267759586dc9`, Node workflow blob `dc30ca1b5875e9608ecefeb8a29343051bbfbbfa`, 패널 `e0cc2228ad860fe322cd4f0802b316d18f777c4b` 존재 확인.
- **진전 범위 제한:** 기존 W06 소스·빌드/회귀의 실제 CI 경로 정상화 확인. #5200 Controller 실PC 새로운 installed SHA/원본 fixed ledger·RESULT 회수는 별도 담당, 실제 Production active version→Git source 및 동일 자연 CNN observedAt+정밀 score SQLite↔D1↔public current/1D/1W 종단 **0/1** 유지. 전체 운영 관리 진행률 **65%**; 본 테스트 PASS를 운영 E2E PASS로 오인하지 않음.

### R3-06 신규 내부 E2E 실측 판정기 Main 통합 — 2026-12-02
- #5200 최신 댓글 재조회: `w06-fixed-receipt-readonly` 원본 조회 기능의 **Main 등록**은 확인되나 실PC 현재 installedSha/Manifest closure/postcheck, 기존 2 ledger/3 RESULT 회수 영수증 신규 확인되지 않음. 기존 #5254 A PASS는 이전 Cloudflare 기능 확인이며 CNN 원본 데이터 실측이 아니다. 과거 requestId 재실행 및 공통 Controller 설치 대행 금지.
- 공개 `https://zgmini.kr/api/fear-greed/observations?period=1D/1W`와 current는 이번 웹 직접 접근에서도 inaccessible(서비스 장애/404 증거 아님). 사용자 실제 브라우저의 이전 34.9 표시는 저장된 값의 내부 SQLite·D1 정밀 대조 증거가 아니다.
- **실제 코드 구현:** [PR #1797](https://github.com/ansqhd5774-Choi/zgmini/pull/1797) **MERGED** Main `262e81278bba48d3e2166c3ef73f5b4e7b438312`, source `lib/w06-readback-evidence-reconcile-r1.mjs` (blob `3a34996e9fe4f7cad0b7b939bfe67521761991ad`) + 테스트 `tests/w06-readback-evidence-reconcile-r1.test.mjs` (blob `1d5454643920df8da2098bf9830bc6276268246b`). Main compare ahead2/behind0, 정확 두 파일만. 원본 `observedAt` UTC ISO·소수점 `score`·날짜별 `CNN_OBSERVED_ARCHIVE_R1` SQLite/D1 1:1 동일성·1D 최신 시각 이전 24시간·1W 저장 범위·current 최신 원본 검사. 동일 34.9로 반올림되는 서로 다른 정밀 점수도 실패. 검증 실패 코드는 원인별 fail-closed, checkedAt은 원본 촛대로 허용하지 않음.
- **정확 PR HEAD** `614b6f50bd6cc504bb3606b8dd41162d9540b98a`에서 GitHub CI **3/3 SUCCESS**: [Node.js #46723626337](https://github.com/ansqhd5774-Choi/zgmini/actions/runs/46723626337), [CodeQL #46723626426](https://github.com/ansqhd5774-Choi/zgmini/actions/runs/46723626426), [Source Secret Scan #46723626412](https://github.com/ansqhd5774-Choi/zgmini/actions/runs/46723626412); 8종 fixture 사용. 이 함수는 HTTP/DB/Provider/Controller 실행 없는 순수 함수이며 `readbackAcquisitionVerified:false`를 반환해 source-only 모의 검증을 실제 영수증으로 둔갑시키지 않음.
- **실제 운영 순서:** 공통 #5200 담당 인증 read-only A/필요 최소 B로 현재 PC의 정합성 확보→동일 관측 시간대 SQLite 원본 archive·D1 stored archive와 current·public 1D/1W를 **동일 원본 시간 기준** 조회→원본의 암호학적 출처/획득 영수증을 따로 확인→`reconcileW06ObservedReadbacks()`에 대조 결과 전달→PASS인 경우에만 실측 자료와 브라우저 PC1440·mobile390 결과로 E2E 수용. 외부 readback 없이 fixture PASS를 자연 수집 1/1로 승격 금지.
- 진척: **W06 관리 65%, 실제 신규 동일 자연 CNN observedAt/score 종단 0/1**. 이번 개선은 운영 진행률 가산 대상이 아님.

### R3-07 W06 원본 증거 판정기 출처 혼입 차단 — PR #1798 (2026-12-02)
- #5200 공통 Controller 이슈 재조회 시 신규 실PC installed SHA·바이트·CAS/postcheck 완료 및 기존 #5194/#5218 2 ledger/3 RESULT 고정 회수 영수증이 **아직 확인되지 않음**. 해당 Controller 운영 설치/원본 A 실행을 W06에서 중복 대행하지 않음.
- [PR #1798](https://github.com/ansqhd5774-Choi/zgmini/pull/1798) **MERGED** Main `d165839b06cc626498e606da1ae746e051f8b812`; exact PR HEAD `b2fdb0d3e250aec4d2b993863e66be1d1defe16b`. Main ahead 2 / behind 0, `lib/w06-readback-evidence-reconcile-r1.mjs` 및 `tests/w06-readback-evidence-reconcile-r1.test.mjs` **기존 두 파일만 변경**. Main readback SHA 각각 `243d578a05acd2e0c9a76c962266ae6908930251`, `b907b965b987dc0d96177ea63226580009a348b6` 확인.
- #1797 순수 원본 대조기에서 **증거 분류 공백 두 건** 제거: (1) SQLite 또는 D1의 동일 `snapshot_key` 날짜행이 중복되어도 byTime Map이 동일 내용을 묵시적으로 합쳐 PASS 가능하던 경로를 `ARCHIVE_DUPLICATE_DAY`로 fail closed. (2) 공개 CNN source observation에 `checkedAt/sourceObservedAt/sourceStoredAt` 메타데이터가 섞였는데 원본 `observedAt+score`만 같으면 PASS되던 경로를 `PUBLIC_POINTS_INVALID`로 차단. PC verified-check 기록은 API의 별도 `checkedPoints` 계약으로 취급. 동일 바이트 중복·동일 시간/점수 PC 메타데이터도 재현하는 회귀시험 2종 추가, 과거 구체 코드 한 건의 더 엄격한 오류 분류를 갱신.
- **정확 HEAD CI 3/3 SUCCESS:** [Node.js #46724522911](https://github.com/ansqhd5774-Choi/zgmini/actions/runs/46724522911), [CodeQL #46724523505](https://github.com/ansqhd5774-Choi/zgmini/actions/runs/46724523505), [Source Secret Scan #46724522975](https://github.com/ansqhd5774-Choi/zgmini/actions/runs/46724522975). DB/Provider/Controller 실행 경로 변경 0, 소스 검증기 pure 함수.
- **운영 판정 분리:** `SUPPLIED_READBACKS_EXACT`만으로 실PC/Cloudflare/D1 실제 획득·freshness의 출처 보증이 아니며 `readbackAcquisitionVerified:false` 유지. 공통 #5200 담당의 설치 신원/고정 RESULT 회수 이후 같은 관측 시각의 인증된 실제 SQLite·D1·current·1D·1W readback을 공급받아 이 함수로 정밀 비교하고 390/1440 실화면을 검증해야만 W06 신규 자연 종단 1/1. 현재 **E2E 0/1, 관리진척 65% 유지**.

### R3-08 SQLite→D1 archive 기존 발행자 메타데이터 검증 병목 해소 — 2026-12-02
- [공통 Controller #5200](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5200) 재조회: 현재 설치본 live SHA/파일 byte 검증 및 고정 #5194/#5218 RESULT 회수 신규 영수증 **아직 없음**. Source 등록/기존 #5254 독립 A PASS는 현행 실PC W06 원본 수행 결과가 아니므로 관리 진행률 임의 상향 금지.
- **실제 코드상 병목 원인:** `scripts/pc-writer/cnn-observed-archive-publication-r1.mjs::publishCnnObservedArchive()`가 D1의 `snapshot_key,stored_at` 메타데이터만 조회하고 `remoteStoredAt>=localStoredAt`이면 날짜행을 pending에서 삭제, 실제 `body` 값의 원본 observedAt/정밀 score가 달라도 최종 `VERIFIED`를 반환할 수 있었다. 이는 **소스에서 입증된 허위 정상 판정 가능성**이고 실PC에서 이미 발생했다는 관측은 없음. #1797/#1798 readback 대조기 작성만으로 발행자 내부의 이 누락을 교정하지 못했다.
- **검증된 해결:** [PR #1799](https://github.com/ansqhd5774-Choi/zgmini/pull/1799) **Main squash MERGED `8765250eaa88a293b5d0249963b7bd720cf1e6d5`**, exact PR HEAD `8abd285a6a2901ac5cc5a80ae5b9f0395122d266`. 정확 두 변경 파일 `scripts/pc-writer/cnn-observed-archive-publication-r1.mjs`, `tests/cnn-observed-archive-r1.test.mjs`, Main 비교 ahead4/behind0. 기존 1회 D1 bulk query에 `body`만 추가하여 날짜별 N회 API 호출 병목 발생을 방지. 동시간 D1/로컬 본문 불일치 → `CNN_ARCHIVE_SKIPPED_BODY_MISMATCH`로 중단(재발행/덮어쓰기 금지), D1 저장 시각이 더 최신 → `CNN_ARCHIVE_REMOTE_NEWER_RECONCILE_REQUIRED`로 중단(소스 aware reconcile 후 재개), 기존 pending upsert/CAS/readback 경로 유지. 로컬 날짜 행 형식도 skip 전 검증. 동일 stored_at·상이 소수점 score, remote newer, 3일 한 번 bulk GET 회귀 포함.
- **정확 PR HEAD CI 3/3 SUCCESS:** [Node.js #46725660849](https://github.com/ansqhd5774-Choi/zgmini/actions/runs/46725660849), [CodeQL #46725660964](https://github.com/ansqhd5774-Choi/zgmini/actions/runs/46725660964), [Secret Scan #46725660858](https://github.com/ansqhd5774-Choi/zgmini/actions/runs/46725660858). Main 소스 blob `e436154bed2844c97b375b88c3ca44d944dfd98f`, 테스트 blob `c73cde70bcc28628e569b950c7e2e97c994440f3` readback 재확인. 기존 Controller/Provider/Cloudflare 실데이터 변경 없음.
- **실제 운영 경로 및 STOP:** Main 소스 변경→공통 #5200 담당이 실제 PC의 source installedSha/bundle/Manifest/CAS 확인→기존 인증 독립 Maintenance Receiver를 통해 *필요한 경우* 변경된 Writer 파일만 안전하게 적용(이 본체 파일이 자동 설치된다고 가정 금지)→현재 로컬 아카이브 DB와 D1 `snapshot_key+stored_at+body` 읽기 전용 원본 증거를 같은 기준에서 확인→`CNN_ARCHIVE_SKIPPED_BODY_MISMATCH`면 source chronology/정밀 score와 local & remote preimage 비교, 임의 D1 덮어쓰기/재실행 금지→remote newer면 일단 현행 D1 보존·인증된 원장으로 최신 원본 비교 후 최소 reconcile→실제 `current/1D/1W` public GET 결과를 `reconcileW06ObservedReadbacks()`에 공급→390/1440 브라우저 실제 실증. 기존 #5200 reader 설치는 공통 담당만 진행하고 W06가 대체 설치하지 않음.
- **잔여 기술적 조건:** 현 시점 실PC 신규 Controller 고정 원본 조회와 현재 D1 active version 및 원본 종단 모두 미확인. Public #5254의 RESULT_REDACTED에서 workerPass를 추정하지 않음. 신규 자연 CNN observedAt/score SQLite→D1→current/1D/1W 운영 E2E **0/1**, W06 관리 **65% 유지**.

### R3-09 CNN D1 아카이브 동시 갱신 preimage CAS 개선 — 2026-12-02
- [공통 Controller #5200](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5200) 재조회 현재 실PC 신규 installed bytes/Manifest/CAS 완료·#5194/#5218 2 ledger/3 RESULT 신규 회수 증거 없음. 공통 담당의 실PC 운영 작업을 재실행/대행하지 않으며 기존 #5254 A PASS를 W06 원본 데이터 검증으로 간주하지 않는다.
- **코드상 동시성 원인:** 이전 [#1799](https://github.com/ansqhd5774-Choi/zgmini/pull/1799)는 D1 `body+stored_at` bulk readback과 이미 저장된 날짜의 정확 일치 검증을 추가했지만, 더 오래된 원격 날짜행을 갱신하는 UPSERT의 `WHERE excluded.stored_at>current.stored_at`에는 **사전 조회된 정확한 원격 저장 시각·본문**이 포함되지 않았다. Bulk 조회 후 경쟁 Writer가 날짜행을 교체하더라도 본 로컬 stored_at이 더 크면 다른 관측 원본을 덮어쓸 수 있는 CAS/TOCTOU 코드 공백. 실PC에서 실제 발생했다는 근거는 미확보.
- **수정 및 회귀:** [PR #1800](https://github.com/ansqhd5774-Choi/zgmini/pull/1800) Main **MERGED** `c1a8c077cd506db44389e835fae4962f9a8e78a3`, exact HEAD `4c35503df779f033e13c988e5131554e21c982a3`. 기존 `scripts/pc-writer/cnn-observed-archive-publication-r1.mjs`, `tests/cnn-observed-archive-r1.test.mjs` **두 파일만** 변경, Main compare ahead2/behind0. 이미 확보한 D1 bulk snapshot을 CAS preimage로 사용; UPSERT `AND public_feed_snapshots_v1.stored_at=? AND public_feed_snapshots_v1.body=?` 추가. 동시 Writer가 소수점 원본을 바꾼 경우 갱신 차단·본래 remote 보존·기존 readback mismatch 중단, preimage 유지 시 정상 1회 갱신. 추가 외부 요청/Runner/Workflow/Provider 호출 없음. 본체 Writer 소스 변경이 실PC에 자동 설치됐다는 주장 금지.
- **정확 HEAD CI 3/3 SUCCESS:** [Node.js #46726716175](https://github.com/ansqhd5774-Choi/zgmini/actions/runs/46726716175), [CodeQL #46726716377](https://github.com/ansqhd5774-Choi/zgmini/actions/runs/46726716377), [Source Secret Scan #46726716224](https://github.com/ansqhd5774-Choi/zgmini/actions/runs/46726716224). Main blob 재조회 `0a24317e95ecb0baad2f551ac2a7b8daee3da699`, 테스트 `a9f03c98687dca351fdcabacbe536c1575fe320e` 일치.
- **이후 실제 작업 순서:** #5200 공통 담당의 live installedSha·bytes/Manifest/closure/CAS·필요한 B 사후검사/고정 원본 A 확인 → 실제 Core SQLite 날짜별 원본 및 Cloudflare D1 `snapshot_key+stored_at+body`를 독립 인증 A/등록 read-only 경로로 회수 → [#1797/#1798](https://github.com/ansqhd5774-Choi/zgmini/pull/1798) 정밀 대조기로 `observedAt`·소수점 `score` 동일성 판정 → `current/1D/1W` 공개 API 정확 response 및 1440/390 화면 검증 → 최종 새 CNN 1분 관측 E2E 영수증. 비밀/원시 공급자 데이터 공개·자동 재실행/DB 덮어쓰기 금지. 현재 관리 **65%**, 실제 자연 W06 종단 **0/1** 유지.

### R3-10 D1 조회 응답 누락의 허위 빈 아카이브 방지 — PR #1801 (2026-12-02)
- **확인된 코드상 오류:** `publishCnnObservedArchive()`의 D1 bulk query는 `(await remote.query(...)).results ?? []`를 사용하여 API가 형식 오류로 `results`를 반환하지 않아도 원격 아카이브가 실제 비어 있다고 간주할 수 있었음. 같은 `snapshot_key`가 중복 반환되면 `new Map(...)`이 중복을 조용히 합쳐 CAS preimage의 원본 증거를 잃는 문제. 이는 재현 가능한 소스상 위험이며 실제 D1이 비었다거나 운영 DB에서 사고가 발생했다는 증거는 아님.
- **해결:** [PR #1801](https://github.com/ansqhd5774-Choi/zgmini/pull/1801) **MERGED** Main `95da6adca385e8953b849f0b9a9f460dd6ee9167`; exact HEAD `37fad021e927aeb381a729f9c66938be31d3dfc6`. 원래 발행자 `scripts/pc-writer/cnn-observed-archive-publication-r1.mjs`와 회귀 `tests/cnn-observed-archive-r1.test.mjs` **2파일만** 수정, compare ahead2/behind0. D1 `results`가 배열이 아니면 `CNN_ARCHIVE_REMOTE_BULK_READ_INVALID`로 **쓰기 전에 중단**. remote key/body/안전한 저장 정수 검사 및 날짜 키 중복 차단, 명시적 `results:[]`만 빈 아카이브로 허용. 기존 D1 bulk 1회, CAS 및 사후 readback 계약 유지. 누락·null·잘못된 응답·중복/메타데이터 오류 및 정상 빈 아카이브 발행의 fixture 회귀 확인.
- **정확 PR HEAD CI 3/3 SUCCESS:** [Node.js #46727944197](https://github.com/ansqhd5774-Choi/zgmini/actions/runs/46727944197), [CodeQL #46727944318](https://github.com/ansqhd5774-Choi/zgmini/actions/runs/46727944318), [Secret Scan #46727944257](https://github.com/ansqhd5774-Choi/zgmini/actions/runs/46727944257). Main 실제 blob 재조회 source `5e4156615c8c6f228aafa1e7106d61c1d0f16190`, test `e1287f4e8e66c95fa4d4465ff6750585302f6d64`.
- **운영 경계:** 공통 #5200 실PC source install/Manifest/CAS/postcheck 및 역사 fixed ledger·RESULT 신규 회수 증거가 아직 없음. 공통 담당 B·A를 W06에서 대신 재실행하지 않는다. 실PC 설치 시 본체의 정확한 Writer source가 전달되는지 **별도** 확인 필요. 동일 source `observedAt`·정밀 `score` SQLite→D1→public current/1D/1W 실제 readback+390/1440 화면 증거 확보 이후 자연 E2E 판정. 현재 **W06 관리 65%, 실제 신규 E2E 0/1 유지**.
