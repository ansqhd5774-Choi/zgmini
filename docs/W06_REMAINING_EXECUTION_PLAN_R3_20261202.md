# W06 잔여 실행계획 R3 — 2026-12-02 KST

담당: 6/7 미국 CNN 공포·탐욕지수. 전용 브랜치: `codex/w06-cnn-1min-intraday-20261124`.
기능 Main 기준: d08933c466732867ebd81ac1929969366beb9133. 제어 Main 조사 기준: 6109519e4a968e395326473acab0ea9f367eea3a. 계획 작성 전 브랜치 HEAD: 2ac058bf7fa46eb471c7df399f34401430b59ea4.
R3는 R1/R2의 미완료 실행 순서를 대체하되 기존 승인·실측 이력·보호 범위를 보존한다.

## 목표 및 현재 상태
신규 자연 CNN observedAt/정밀 score의 PC SQLite → D1 → 공개 current/1D/1W → PC1440/모바일390 무새로고침 전파. 60초는 best-effort이며 원본 미발표나 동일 점수를 장애로 만들지 않는다. 운영 종단 0/1.
기존 기능 증거 8/10: 수집 예약·HTTP·SQLite·Sidecar V3·D1·API·차트·자동 GET. 최신 정밀 결과 회수 및 신규 원본 UI 전파는 미완료.
- [#5183](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5183): 2337 HTTP 2xx, 2336 VERIFIED, 중앙값 61초.
- [#4270](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/4270#issuecomment-7228413877): 실제 V3 설치 및 SQLite/D1/API 139 관측·1 확인 일치. 완료된 승인 재사용 금지(이미 소비된 requestId 재실행 금지).
- [Run 46033183704](https://github.com/ansqhd5774-Choi/zgmini/actions/runs/46033183704): PC/mobile 실제 70초 자동 GET PASS, 신규 원본 값 변화 미관측.
- [#5194](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5194): requestId pc-4ce21863-b929-4f56-90b5-a928ab695d21, actualExecutionSha d3cdc35afaf0d741b51ff29e7890b2a2372372a6. Run 46690949428 seat4 및 46690951536 seat1 모두 STATE_UNKNOWN/PUBLIC_RESULT_CODE_REDACTED/SUMMARY_ONLY. 두 결과 존재는 실제 operation 중복 실행 증거가 아니다. 원래 Claim/receipt를 reconcile하며 재제출하지 않는다.

## 검증된 경로와 적용 범위
| 경로 | 증거/판정 |
|---|---|
| 기존 인증 GitHub API, immutable Tree/Blob | 실제 읽기·브랜치 문서 커밋 성공, tree truncated=false. #5193 객체 조회 개선은 source 병합 증거 |
| 일반 운영 PC A | #5183 실제 성공. #5194 접수/보고 성공이나 정밀 결과 미확인 |
| 독립 A | #5150 INDEPENDENT_WATCHDOG PASS, RESULT_REDACTED; CNN 정밀 결과까지 확보된 경로는 아님 |
| 기존 승인 B 및 사후검사 | #5147/#5148 PASS; #5148 SUMMARY_ONLY. 새 설치 필요할 때만 |
| CNN 정밀 대조 | #4270 과거 실제 성공, 현재 회수 제한 별도 |
| 기존 Production Playwright | Run 46033183704 성공; 신규 원본 동시 관측 별도 |

공통 정본: [운영 절차](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/main/docs/operations/controller-operation-runbook.md), [자동화 표준](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/main/docs/PC_AUTOMATION_STANDARD.md), [개발 차단 해소](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/main/docs/operations/development-unblock-standard.md), [무료 대체 경로](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/main/docs/FREE_TOOL_FALLBACK_RUNBOOK.md).

## R3 실행 순서
| 단계 | 작업 | 비중 | 현재 |
|---|---|---:|---|
| R3-01 | 완료 증거·최신 지침 통합 | 20% | 완료 |
| R3-02 | 결과 전달 제한 및 두 결과 원인 분석, 기존 회수 경로 검증 | 20% | 진행 (10%p) |
| R3-03 | 실제 결함만 최소 수정·관련 CI·필요시 정상 등록 경로 반영 | 20% | 미착수 |
| R3-04 | 최신 동일 observedAt/score SQLite/D1/API 정합성 | 20% | 미완료 |
| R3-05 | 실제 PC1440/390 신규 원본 무새로고침 반영 | 15% | 미완료 |
| R3-06 | 기존 원장 및 원본 업무 이슈 기록·종결 | 5% | 미완료 |

R3 관리 진행률 30%, 경로 확보 추정 80%, 기존 기능 증거 8/10, 실제 신규 종단 0/1. 비중은 관리 추정이며 새 Gate가 아니다.

### 즉시 실행 R3-02
1. 설치 실행 SHA와 최신 Main의 결과 projection 관련 코드 차이를 좁혀 확인. PUBLIC_RESULT_CODE_REDACTED/RESULT_REDACTED/SUMMARY_ONLY 생성 조건, 실제 status 결정 조건, Claim/receipt 및 두 Run의 실행 경계를 분리한다.
2. 기존 automation-status --request-id 및 원본 영수증 회수 계약을 실제 접근 가능한 승인 환경에서 확인한다. controller/cnn-public-d1-api-readback-readonly.mjs, controller/report-upload-atomic.mjs, controller/report-upload-verified.mjs, tools/automation-status.mjs, .github/workflows/pc-job.yml에서 시작하되 실제 생성 위치를 찾아 좁힌다. 파일 존재만으로 원인 확정 금지.
3. 기존 승인된 회수로 해결하면 코드 수정 생략. 공개 가능한 고정 결과코드/시각/점수/일치 여부만 필요한 범위에서 검토한다. 원본 PC 비공개 자료·경로·인증정보·임의 payload 공개 금지. 보호 정책 전체 해제 금지. 공통 전달 결함은 공통 담당과 중복 수정하지 않는다.
4. 필요한 경우에만 영향 파일/테스트 수정 및 기존 CI. 실제 설치가 필요할 때만 기존 manifest·CAS·Claim·백업/복구 및 정상 등록 Receiver를 활용. 단순 소스 작업에 운영 설치를 강제하지 않는다.

### 완료 기준
최신 동일 원본의 정밀 시각·점수·SQLite/D1/API 일치 및 자연 발생 시 실제 UI 자동 반영 증거. 점수가 동일하면 시각/이력 변화와 값 변화 미관측을 구분한다. 원본 미발표는 SOURCE_UNCHANGED, 회수 제한은 해당 단계만 미확인. 기존 요청 재실행·새 수집기/Runner/Workflow/예약·격리 PC·유료 도구·전체 CI 강제·장기 브랜치 전체 동기화·무단 공급처 호출/DB/D1 쓰기/직배포 금지. 기존 정상 경로와 다른 담당 브랜치 보존.
