# 프로세스 총괄 CI 실패 원장 — 2026-11-29

**범위:** `zgmini` 최신 main의 최근 병합 PR exact-head CI 표본과, 공개 저장소 전환 과정에서 확인한 `zgmini-pc-control`의 총괄 검토 PR.
**주의:** 아래 main 수치는 전체 Actions 실행 전수 집계가 아니다. GitHub 연결에서 회수한 최근 PR-triggered workflow run 표본이며, 수집 범위 밖 실행·schedule·workflow_dispatch 결과를 포함한다고 주장하지 않는다.

## 1. 기준점

- Main HEAD: `a08d0ea15b864a0abece81f61fc5e571ff7a70bc` (PR #1763 merge)
- 기준 시각: 2026-11-29 KST
- 최근 5개 병합 PR의 exact PR head run에서 확인된 실패: **0**
- 이 결과는 최근 5개 PR의 기록 범위에만 해당하며, 저장소 전체 CI가 모두 정상이라는 뜻은 아니다.

## 2. Main 최근 PR exact-head CI 표본

| PR | Exact head | 확인된 Workflow Run | 결과 |
|---|---|---|---|
| #1763 | `6cdf1bf8aaef92fbe34fc27282d5c3b502202f49` | Source Secret Scan `46153779656`; CodeQL `46153779650`; Node.js CI `46153779664` | 3/3 SUCCESS |
| #1762 | `f636d68d6fb6606550b25fc221d5688db3733ba6` | Source Secret Scan `46152768040`; Node.js CI `46152768049`; W06 Viewport `46152768110`; CodeQL `46152768074`; Community Chat Browser UI `46152768078` | 5/5 SUCCESS |
| #1761 | `c4d14b4b076257e89410f637bd1e0800c1640d05` | Source Secret Scan `46150897855`; Community Chat Browser UI `46150897836`; CodeQL `46150897851`; Node.js CI `46150897873` | 4/4 SUCCESS |
| #1760 | `7829669b1b79e4701c73d6fe51267f2c84a69878` | Candidate Build `46150120328`; Source Secret Scan `46150120303`; CodeQL `46150120281`; Node.js CI `46150120363`; W06 Viewport `46150120364`; Community Chat Browser UI `46150120284` | 6/6 SUCCESS |
| #1759 | `1a2553561edc1e8386d2974013d28a13fed01300` | Source Secret Scan `46146338090`; Node.js CI `46146338081`; CodeQL `46146338083` | 3/3 SUCCESS |

### 관찰된 변경

- #1763은 `ci-failure-issue-intake.yml`에서 동일 저장소 head repository, 지원된 source event(`pull_request`, `push`, `workflow_dispatch`), completed 상태를 runner 할당 경계에서 확인하도록 보강했다. 외부 fork 및 비대상/진행 중 이벤트는 writer runner 할당 전에 배제한다.
- 취소·조건부 SKIPPED는 실패로 합산하지 않는다. 실패·timeout과 의도된 비실행 결과는 별도 분류한다.

## 3. Public 전환 관련 PC 제어 저장소 검토 이력

### PR #4663 — CNN Sidecar Source CI 분리

- Exact HEAD: `f92c0544cb196d10ac9226532de5919bd59eee32`
- 이전 HEAD `f9737f04de4c5b6c796952819378b4bc85fe6d54`: Public Source Run `46181291588` FAIL (정규식 literal parse error, 99 tests 중 98 PASS/1 FAIL). Secret Scan `46181291597`도 실패 상태였지만 Gitleaks metadata scan은 PASS였고 changed-source Oxlint 단계가 generic failure를 반환했다. 상세 lint rule은 로그에 노출되지 않아 확정하지 않는다.
- 수정 HEAD의 Public Source Run `46181543572`: SUCCESS (PR 기록 100/100); Secret Scan `46181543595`: SUCCESS; C996/Public Workflow Audit `46181543727`: SUCCESS.
- 총괄은 독립 `COMMENT` 리뷰 `6099797110`을 제출했다. 병합 승인이 아니다. 실제 self-hosted Runner group 구성원 및 물리 호스트 증명, labelled isolated adapter run은 여전히 확인되지 않아 Draft 유지.

### PR #4655 — 58개 Workflow 공개 전환 인벤토리

- Exact HEAD: `d2d69e710fac3ee2148fb4416462bcd5adbe861d`
- 이전 Source Run `46180877818`: immutable baseline commit 객체가 shallow checkout에 없어 실패.
- 수정 후 checkout `fetch-depth: 0` 및 `git show <matrix.base_sha>:<path>` 기준 검증.
- Source Run `46181224136`: SUCCESS (6/6); C996 `46181224208`: SUCCESS; Secret Scan `46181224141`: SUCCESS.
- 총괄은 독립 `COMMENT` 리뷰 `6099797227`을 제출했다. 병합 승인이 아니다.
- Matrix와 현재 main 재조회에서 Private-only Source CI는 **7개**다. 기존 업무 보고의 “남은 5개”와 차이가 있으므로 5개를 분모로 사용하기 전에 제외·이관됐다고 보는 2개를 식별해야 한다. 현재 main의 7개 파일은 모두 private-only 조건 및 self-hosted runner를 유지하고 hosted lane은 확인되지 않았다.

## 4. 진행 중 결함 — #4135 successor 세대 전이

- 현재 활성 Scope prefix `1e103373...`, Policy prefix `d06eeef8...`, Proof prefix `ce488eba...`.
- 이전 successor request `310c8035-7cbb-4158-afde-f759a95c852b` 및 Publisher effectKey `897b1d234def5a06a57fc36fe1c07f66e1cafa97bd5097defdb2e8608a8e0c65`는 소비됨. Receiver Run `46165285983`은 preflight drift로 실패 종료. Writer claim/backup/4파일/Core transaction은 시작되지 않은 것으로 원장에 기록됨.
- `ACTIVATED_4135_PREIMAGE`의 `270193a4...`는 현재 활성 세대의 predecessor 인증에 사용되는 역사 기준이다. 이를 현재 Scope로 단순 덮어쓰면 기존 세대 체인 검증을 훼손한다.
- 반면 현 `prepare4135ActivatedSuccessor` / `finalize4135ActivatedSuccessor`가 다음 successor 생성에도 동일한 270193 기준을 사용하면 현재 활성 Scope `1e103...`에서 다음 세대로의 전이 입력을 받지 못한다.
- 해결 방향: historical predecessor verifier를 보존하고, 현재 활성 세대 descriptor 및 versioned next-generation builder/finalizer를 분리한다. 현재 활성 Scope/Proof/Receipt와 독립 host CAS·ACL·backup·claim proof로만 새 package를 구성한다.
- 이 추적은 #4135 댓글 `7244739351`에 기록됨.
- 기존 request/effect 재실행·재발행, Receiver rerun, 새 B dispatch, PC/Runner 파일·ACL·Task·Config 변경은 금지 상태 그대로다. 다음 설치 효과는 별도 명시 승인 및 정규 host readback 이후다.

## 5. 후속 집계 규칙

1. 새 main 병합 또는 CI 실패 발생 시 exact commit/PR head, Workflow ID, Run ID, attempt, conclusion을 연결한다.
2. 동일 실패의 rerun은 별도 시도 번호로 기록하고 원본 실패 이력을 삭제·대체하지 않는다.
3. 실패는 source/test/permission/secret-scan/lint/runner/admission/timeout/cancel로 원인 분류한다. 증거가 없는 원인은 추정으로 표시한다.
4. 이 표본을 저장소 전체 실행 집계로 확대하지 않는다. 전체 집계가 필요하면 workflow-run 전수 페이지/기간/trigger를 정한 별도 추출 결과를 연결한다.
5. 운영 PC 적용, self-hosted Runner 실증, 실제 B 실행은 GitHub-hosted CI PASS와 별도 상태로 관리한다.

## 6. Private-only Source CI 테스트 의존성 1차 감사

현재 main의 7개 Private-only Source CI workflow를 확인하고 실행 명령 및 주요 test fixture 패턴을 조사했다.

| Workflow | 관측된 테스트 의존성 | 분리 판정 |
|---|---|---|
| `automation-status-readonly-source-tests.yml` | Runner 상태·watchdog 테스트, synthetic result, OS 임시 디렉터리 | hosted source 후보. 중첩 import suite까지 외부 API/Runner 접근 여부 확인 필요 |
| `cnn-sidecar-b-source-ci.yml` | Sidecar contract + 물리 Windows adapter | Public hosted source / isolated physical adapter 분리안은 PR #4663에 있음. Runner group 실제 구성 미검증 |
| `controller-d05-source-readonly-tests.yml` | 임시 디렉터리, SQLite fixture, 주입식 D1/API readback mock | hosted Windows 후보. Node 22 `node:sqlite` 호환과 import 전수 검증 필요 |
| `core092-writer-b-source-ci.yml` | Writer approval/manifest/installer contracts 및 완료 lineage fixture | source-only 분리 가능성 높음. 승인 fixture 공개 적합성과 injected IO 범위 확인 필요 |
| `w04-r6-dol-manual-source-tests.yml` | parser/operation/report와 PIT private-evidence test 혼합 | 그대로 이관 금지. synthetic sanitized contract만 분리하고 private evidence retention 묶음은 격리 유지 |
| `w05-publication-source-ci.yml` | publication contract/preflight/executor/report, BEA/QFR source-pin mock | hosted 후보. publisher credential/PC directory 접근이 없는지 각 test별 추가 확인 필요 |
| `w06-task-create-b-source-ci.yml` | Task XML/manifest/preflight/recovery/finalize, injected IO 및 temp files | hosted Windows 후보. imported adapter가 실제 Task Scheduler를 실행하지 않는지 검증 필요 |

**현재 판정:** 3개(Automation Status, D05, W06)는 hosted source 후보성이 높고, 2개(Core092, W05)는 의존성 확인 후 분리가 가능하며, W04는 테스트 묶음 분리가 선행되어야 한다. 이는 코드 구조상 1차 판정이지, GitHub-hosted exact-head 실행 PASS나 Public migration 완료가 아니다.

관련 세부 근거와 안전 경계는 PC 제어 저장소 Issue [#4654](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/4654#issuecomment-7244767841)에 기록했다. 기존 private-only workflow의 `private == true` gate는 변경하지 않았으며, 실제 운영 PC/격리 Runner/Secret/ACL/Task/Publication/Writer 효과는 0건이다.
