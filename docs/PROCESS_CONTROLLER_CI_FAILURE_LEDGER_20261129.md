# 프로세스 총괄 — Controller CI 실패 보존 및 운영 기준 (2026-11-29)

- 저장소: `ansqhd5774-Choi/zgmini`
- 작업 브랜치: `codex/controller-ops-lessons-20261105`
- 기준 HEAD: `b473f1e2596b251e1f06f4be2200ab05d27a2ce2`
- 관련 실행 저장소: `ansqhd5774-Choi/zgmini-pc-control`
- 범위: CI 실패 기록 보존, 원인별 분리, 공용 Controller 적용 대기열 운영, #4356 성공 증거 보호
- 본 기록은 소스/CI 및 운영 기준을 정리하며 PC 설치·승인·Actions 변수·lease·정책을 변경하지 않는다.

## 1. 과거 CI 실패 기록 — 원본 유지

| Issue | Run / Attempt | 실패 HEAD | 확인된 결과 | 분류 / 처리 |
|---|---:|---|---|---|
| [#4494](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/4494) | 46157020265 / 1 | `59d8602913524067b07d86c1d6c7850adb4a32eb` | 410 tests: 409 pass / 1 fail. Seat 5 fixture의 댓글 body가 실제 개행 대신 literal `\\n`을 포함해 marker 첫 줄 검증에서 누락. confirmedFailures actual 1 / expected 2. | 테스트 fixture 인코딩 오류. 다른 Run과 합치지 않는다. |
| [#4495](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/4495) | 46157079845 / 1 | `8c55e65f5f8646bc3d065362deddde9cf196ffd1` | 410 tests: 408 pass / 2 fail. 두 테스트에서 `MAX_HANDOFF_INVENTORY_ISSUES is not defined`. | producer가 `pc-result-to-incident.mjs`의 exported constant를 import하지 않은 source integration 결함. |
| [#4496](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/4496) | 46157123383 / 1 | `617944f782f48932f1bbea05a321886531c35b69` | 410 tests: 408 pass / 2 fail. #4495와 동일 ReferenceError. Producer blob SHA도 동일: `292dc139dc708ea039629404edf716a8fc6b8237`. | #4495와 근본 source 결함은 같지만 별도 Run/HEAD/Issue다. 기록과 상태를 개별 보존한다. |

세 Issue는 2026-11-29 직접 조회 시 모두 OPEN이었다. 기존 Issue body, run ID, attempt, HEAD 및 관측 메타데이터를 덮어쓰거나 삭제하지 않는다. 동일 Workflow/Job/Step은 동일 원인의 증거가 아니다. 다만 #4495/#4496은 producer 원본 blob 동일성과 정확한 ReferenceError가 확인돼 근본 source 결함을 공통으로 분류한다. 이 공통 분류가 개별 사건 통합·종결·재실행을 허용하지는 않는다.

## 2. 후속 PR #4493 — 최종 결과로 이전 중간 상태를 갱신

[PR #4493](https://github.com/ansqhd5774-Choi/zgmini-pc-control/pull/4493)는 2026-11-29 직접 조회 시 CLOSED/MERGED 상태다.

- 최종 PR HEAD: `a24fa3cde288da403d87a02a71300c5322af1f7b`
- Merge commit: `a76dd054d5a8acaee5646d912d162f80e880e6af`
- Source Tests [Run 46157761561](https://github.com/ansqhd5774-Choi/zgmini-pc-control/actions/runs/46157761561): 408 tests / 404 pass / 4 skipped / 0 fail, job SUCCESS.
- C996 Readonly Source Checks [Run 46157761504](https://github.com/ansqhd5774-Choi/zgmini-pc-control/actions/runs/46157761504): SUCCESS.
- Secret Scan [Run 46157761513](https://github.com/ansqhd5774-Choi/zgmini-pc-control/actions/runs/46157761513): SUCCESS.

초기 Seat 5 fixture 진단과 중간 cache invalidation assertion 실패는 당시 HEAD의 이력으로 유지한다. 담당자가 후속 커밋에서 수정했고, 최종 병합 HEAD의 CI 3종 성공이 현재 PR 결과다. 이 성공은 #4494~#4496의 원본 실패 Issue를 삭제·종결하거나 운영 설치 성공으로 소급 변경하지 않는다.

## 3. #4356 운영 성공 — 불변 기준선

[#4356](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/4356)은 CLOSED/COMPLETED이고, 동일 유지보수 요청의 결과 댓글에서 아래를 확인했다.

- Request ID: `pc-update-565fd980-82c6-420b-9a2b-a2a76c39356e`
- Target Controller SHA: `15c109dcc2e64a9d2d443f50efc7fe4ce06ff807`
- Actual Controller SHA: `15c109dcc2e64a9d2d443f50efc7fe4ce06ff807`
- Result: `SUCCEEDED / APPROVED_UPDATE_AND_DIAGNOSTIC_VERIFIED`
- [#4357](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/4357) 자동 A 사후검사: CLOSED/COMPLETED, PASS.
- 결과 JSON/TXT 원격 재조회 VERIFIED. 보호 상태 불변, workflow 활성, Controller-install lease 없음은 완료 시점의 관측으로 기록한다.

#4356의 성공 상태·실제 설치 SHA·기존 결과 영수증을 보존한다. 재설치·재요청·중복 사후검사를 수행하지 않는다. 완료 시점 lease 관측을 현재 lease 상태로 간주하지 않는다.

## 4. 공용 Controller 적용 대기열 #68 — 별도 관리

공용 적용의 단일 조정 원장은 [zgmini-pc-control Issue #68](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/68)이다. CI source 검증과 실제 Controller 적용은 별도 트랙으로 유지한다.

다음 공용 적용은 기존의 정확한 승인 범위와 승인 manifest, 실제 설치 Controller SHA 및 파일별 preimage, 적용 직전의 현재 `controller-install` lease/owner 상태, 백업·rollback 및 보호 검증을 각각 대조한 뒤에만 진행한다.

- CI PASS나 PR merge만으로 B 효과 승인 또는 설치 권한을 추론하지 않는다.
- #4356의 `15c109dcc2e64a9d2d443f50efc7fe4ce06ff807`는 완료된 설치 기준선이다. 이후 후보가 생기면 기존 승인·실제 설치 SHA와의 누적 diff를 별도로 검증한다.
- 이 기록에서 신규 Controller 적용, 승인 manifest 생성/변경, Actions 변수 조정, PC 정책/파일 변경, lease 취득·해제는 수행하지 않았다.
- 적용 실행 직전에 기존 원장과 실제 호스트의 lease 및 preimage를 새로 조회한다. 과거의 lease 해제 관측을 현재 사실로 재사용하지 않는다.

## 5. 신규 CI 실패 발생 시 처리

1. 새 Run/Attempt마다 기존 #4494~#4496과 독립된 사건으로 식별하고 고유 Issue에 원본 Run URL, Workflow, Job ID, Step, HEAD 및 실제 실패 로그를 연결한다.
2. 원인 확정 전에는 실행 위치·동일 Step·유사 오류문만으로 중복/재발 판정을 하지 않는다.
3. 로그와 정확 HEAD의 source/test를 대조해 fixture·테스트 논리·source integration·환경 실패를 구분한다. 보안 검증이나 운영 marker 검사를 완화하지 않는다.
4. 실패 Issue의 원본 body·Run·Attempt·HEAD를 보존한다. 무조건 재실행하거나 자동 종결하지 않는다. 담당 수정 이후에는 수정 HEAD의 전용 CI 결과를 별도로 기록한다.
5. 같은 근본 원인이 증명되더라도 각각의 실패 사건은 독립 식별자로 보존하고, 공통 원인 연결만 추가한다.

## 6. 이번 작업 결과

- #4494~#4496 원본 실패 이력: 보존.
- #4493 최종 병합·CI 결과: 확인.
- #4356/#4357 실제 운영 성공·SHA: 확인 및 보호.
- 공용 적용 기준: #68에 연결해 승인·실제 설치 SHA·현재 lease를 독립 검증하도록 정리.
- PC 운영 변경 및 신규 승인: 0건.
- 다음 실행: 신규 CI 실패가 생기면 위 5절대로 별도 원인 조사. 공용 Controller 변경 필요 시 #68의 정확 승인·설치 SHA·실행 직전 lease 검증을 먼저 수행.

## 7. 신규 실패 #4512 및 PR #4503 후속 CI — 2026-11-29 KST

| 구분 | Run / Attempt | Job / Step | HEAD | 결과 |
|---|---:|---|---|---|
| [Issue #4512](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/4512) | 46158555154 / 1 | Job 141020492305, `public-source-only`, Step 6 | `f86850949389e6742c23b9c62c9ced5b22d07c74` | `ci-approval-request-preview.test.mjs` 235 tests: 231 pass / 4 fail. |
| [PR #4503](https://github.com/ansqhd5774-Choi/zgmini-pc-control/pull/4503) Source CI | 46158222581 / 1 | Job 141019470166, `public-source-only`, Step 6 | `627b18b712546cdb610aea53b0046f6dd7f5203e` | 동일 테스트 235 tests: 231 pass / 4 fail. PR은 OPEN, 미병합. |

### 공통 근본 원인 — 고정된 리뷰 Workflow blob과 현재 Workflow bytes 불일치

- 두 실패 HEAD 모두 `.github/workflows/controller-maintenance-source-tests.yml`의 Git blob SHA가 `dded2b5dfd9099a4372b0b14e41549076db3e892`로 확인됐다.
- `ci-approval/public-completed-run-observe.mjs`의 `SOURCE_WORKFLOW_BLOB` 고정값은 `a8f49337200d2e7ce902ab3ecf23d42c811fabe2`이다.
- `exactReviewedWorkflowBlob()`는 파일 경로·encoding뿐 아니라 파일 blob SHA와 실제 바이트의 Git blob digest가 이 고정값과 정확히 일치해야 true를 반환한다. Public Native A preview는 이 검증을 source workflow, receiver workflow, adapter의 사전 pin 검사와 함께 통과해야 한다.
- 해당 PR HEAD의 테스트 fixture는 현재 checkout의 Workflow bytes를 읽어 blob SHA를 계산하므로, 현재 Workflow SHA `dded2b5…`가 고정 리뷰 SHA `a8f493…`와 달라 preview가 `EVIDENCE_MISSING / PUBLIC_NATIVE_A_REVIEWED_BYTES_REQUIRED`로 중단된다.
- 실제 실패 4건은 테스트 #135의 `PUBLIC_NATIVE_A_POLICY_PREVIEW_ONLY` 기대값과 #146~#148의 `REJECTED` 기대값 대신 모두 `EVIDENCE_MISSING`을 반환한 것이다.
- 따라서 이 사건은 #4494의 fixture newline 또는 #4495/#4496의 handoff constant import 결함과 무관한 별도 source-evidence pin 불일치다. #4512와 PR #4503의 Run·Attempt·HEAD는 각각 따로 보존한다.

### 담당자 수정 및 검증 조건

1. `exactReviewedWorkflowBlob`의 fail-closed 검증을 낮추거나 제거하지 않는다.
2. Workflow 변경이 의도된 경우, exact Workflow bytes를 독립 리뷰한 뒤 SOURCE_WORKFLOW_BLOB와 검증 fixture를 같은 변경에서 함께 갱신하고, 해당 리뷰 pin의 재현 테스트를 추가한다.
3. Workflow 변경이 의도되지 않았다면 검토된 기존 Workflow bytes를 복원하고 새 동작은 별도 승인된 경로로 분리한다.
4. 두 경로 중 하나를 선택한 담당자 수정 HEAD에서 PR 전용 전체 Source Tests, C996 Readonly Source Checks, Secret Scan을 각각 재검증한다.
5. PR #4503은 Source CI FAIL 상태이므로 병합하지 않는다. #4512는 독립 Issue로 유지하며 자동 재실행·자동 종결하지 않는다.

현재 #4512와 PR #4503의 실패 원인은 같은 불일치로 설명되지만, Run과 HEAD가 다르므로 실패 사건을 하나로 합치지 않는다. PR #4503의 C996 Run 46158222579 및 Secret Scan Run 46158222628은 SUCCESS이나, 전체 Source CI 실패를 대체하지 않는다.

## 8. 최신 원장 대조 및 다음 행동

- #4494, #4495, #4496은 재조회 시 각각 OPEN이다. #4493은 CLOSED/MERGED이며 최종 Source Tests 408 tests / 404 pass / 4 skipped / 0 fail, C996 및 Secret Scan SUCCESS. 담당자의 최종 수정은 확인했지만, 원본 실패 이슈 3건은 별도 상태로 유지한다.
- #4512는 OPEN이며 위 독립 실패 기록을 유지한다. 담당자 수정과 새 HEAD CI 결과가 회수되면 해당 Issue에 정확한 해결 커밋·검증 Run을 연결하되 원본 Run/HEAD는 보존한다.
- PR #4503은 OPEN이며 최신 확인 HEAD `627b18b712546cdb610aea53b0046f6dd7f5203e`; Source Tests FAIL / C996 SUCCESS / Secret Scan SUCCESS. 다음 행동은 담당자의 고정 Workflow pin 불일치 수정과 전체 CI 재검증이다.
- #68의 최신 조정 댓글은 #7241269102이며, 이번에 확인한 #4356 기준선과 공용 적용 경계를 유지한다. 신규 Controller 적용 후보 또는 새 운영 변경 증거는 이번 조사에서 확인하지 않았다.
- #4356 불변 기준선: target=actual `15c109dcc2e64a9d2d443f50efc7fe4ce06ff807`, `SUCCEEDED / APPROVED_UPDATE_AND_DIAGNOSTIC_VERIFIED`; #4357 자동 A PASS. 재요청·재설치 금지.
- 이 갱신은 원인 분석·원장 기록에 한정한다. 새 운영 승인, PC 파일·정책 변경, Actions 변수 변경, lease 취득·해제 및 Controller 설치는 수행하지 않았다.

