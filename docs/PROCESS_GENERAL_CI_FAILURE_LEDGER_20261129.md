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
- 총괄은 독립 `COMMENT` 리뷰 `6099797110`을 제출했다. 별도 Queue Board manual-dispatch Run `46182654093`의 Job `141095478135` 로그에서 Runner `zgmini-handoff-ci-spare-01`, Machine `DESKTOP-N62L0NG`, Runner group `Default`를 확인했다. 해당 실행의 물리 머신은 증명됐지만 그룹 전체 구성 및 동일 isolated label을 가진 다른 Runner가 없다는 배타성은 증명되지 않았다. PR 전용 isolated adapter label run도 아직 없어 Draft 유지.

### PR #4655 — 58개 Workflow 공개 전환 인벤토리

- Exact HEAD: `d2d69e710fac3ee2148fb4416462bcd5adbe861d`
- 이전 Source Run `46180877818`: immutable baseline commit 객체가 shallow checkout에 없어 실패.
- 수정 후 checkout `fetch-depth: 0` 및 `git show <matrix.base_sha>:<path>` 기준 검증.
- Source Run `46181224136`: SUCCESS (6/6); C996 `46181224208`: SUCCESS; Secret Scan `46181224141`: SUCCESS.
- 총괄은 독립 `COMMENT` 리뷰 `6099797227`을 제출했다. 병합 승인이 아니다.
- Matrix와 현재 main 재조회에서 Private-only Source CI는 **7개**다. 이 중 Automation Status는 PR #4665, CNN Sidecar는 PR #4663에서 hosted lane 분리 작업이 진행 중이므로 migration PR이 아직 없는 실제 잔여 후보는 **5개**(D05, Core092, W04, W05, W06)다. 두 PR은 아직 Draft/미병합이므로 main의 기존 7개 Private-only 파일/guard는 여전히 유지된다.


### PR #4672 — Controller D05 Public Hosted Source CI

- Branch: `codex/public-source-d05-hosted-20261129`
- Initial HEAD `e969868260dd818c18638b9172802e7f34042763`: Source Run `46182881178` FAIL, C996 `46182881147` SUCCESS, Secret Scan `46182881096` SUCCESS.
- Source run syntax check PASS; 47 tests: 46 PASS / 1 FAIL. The only failure was the static workflow-boundary test assuming LF while Windows checkout materialized CRLF (`permissions:\n  contents: read` assertion). The functional D05, SQLite, D1/API injected-read tests all passed.
- Fix commit `59c26be...` first attempted a newline-normalizer but escaped the regex incorrectly, so Source Run `46182997819` remained 46/47 with the same single static assertion failure. This second failure is preserved, not overwritten.
- Follow-up fix commit `2683caaad4bc5adbdb142bb54ecade053ff1b29d` uses `replaceAll(String.fromCharCode(13), '')`; exact-head Source Run `46183067748`: SUCCESS, 47/47 PASS; C996 `46183067788`: SUCCESS; Secret Scan `46183067758`: SUCCESS.
- PR #4672 was subsequently closed unmerged as a duplicate after the owner consolidated the D05 tests and missing helper paths into PR #4659 (owner comment #7244906084). Its two failed static-test runs and final 47/47 PASS remain preserved as historical evidence; it is not the canonical migration PR. No host, credential, database or production operation was run.

### PR #4659 — consolidated D05 + Core092 existing-workflow migration

- Exact HEAD: `4533f7f263087dfc95a5da7f1c8352e7bb37f949`.
- Existing `controller-d05-source-readonly-tests.yml` and `core092-writer-b-source-ci.yml` jobs now use GitHub-hosted `windows-latest` rather than the isolated self-hosted Runner; same-repository and Owner PR admission remain. Exact HEAD checkout, `contents: read`, `persist-credentials: false` are retained.
- D05 + W05 five-key Controller source job Run `46183617051`: SUCCESS; D05 tests 32/32 and W05 five-key tests 13/13.
- Core092 source job Run `46183617066`: SUCCESS, 57/57.
- Workflow migration boundary test Run `46183617063`: SUCCESS, 2/2.
- C996/Public Workflow Audit Run `46183617165`: SUCCESS.
- Public Secret Scan/Gitleaks Run `46183617068`: SUCCESS.
- Independent process COMMENT review `6099861589` submitted; no approval. PR remains Draft/open/unmerged.
- Owner closed #4672 as superseded duplicate and the redundant parallel Core092 PR #4679 was also closed unmerged. Their earlier CI results are retained as historical evidence, but the canonical D05/Core092 migration is #4659.

### PR #4677 — W06 Task Create B Public Hosted Source CI

- Exact HEAD: `cc665964b11ba59fce7462333f79f2444aee98df`.
- Hosted Source Run `46183229365`: SUCCESS; Syntax check SUCCESS; 39 tests / 39 PASS / 0 FAIL.
- C996 Run `46183229239`: SUCCESS; Secret Scan Run `46183229385`: SUCCESS.
- Existing Private-only `w06-task-create-b-source-ci.yml` remains unchanged. No Task Scheduler, PC, Writer, Core, config, ACL, secret, Actions variable, Environment, or schedule effect was performed.
- PR remains Draft/unmerged pending independent review.

### PR #4678 — W05 Publication Public Hosted Source CI

- Exact HEAD: `39199681e46823c7b14df98c9d47706b0039bfc2`.
- Hosted Source Run `46183379230`: SUCCESS; syntax check SUCCESS; 52 tests / 52 PASS / 0 FAIL.
- C996 Run `46183379227`: SUCCESS; Secret Scan Run `46183379188`: SUCCESS.
- The W05 R304 report test injected `fakeFetch` for its deterministic in-memory transport; no actual GitHub upload or publication effect occurred.
- Existing Private-only `w05-publication-source-ci.yml` and B publication gate remain unchanged. PR is Draft/unmerged pending independent review.

### PR #4679 — Core092 Writer B Public Hosted Source CI

- Exact HEAD: `b36ba9d966b19073a6d55b0be66fbfcf23495fef`.
- Hosted Source Run `46183537150`: SUCCESS; syntax check SUCCESS; 59 tests / 59 PASS / 0 FAIL.
- C996 Run `46183537040`: SUCCESS; Secret Scan Run `46183537056`: SUCCESS.
- Tests use synthetic lineage fixtures and injected Writer I/O. No actual Core Task pause/drain, claim, backup, source/config switch or host installation was performed.
- PR #4679 was subsequently closed unmerged as a duplicate after the owner consolidated the Core092 source lane into PR #4659. Its separate 59/59 hosted proof remains historical evidence; the canonical D05/Core092 migration is #4659.

### PR #4680 — W04 R6 DOL Public Hosted Source CI

- Exact HEAD: `0a38fd4deb2b28d584c518ecd17d341c9b6c7805`.
- C996 Run `46183638723`: SUCCESS; Secret Scan Run `46183638774`: SUCCESS.
- Hosted Source Run `46183638771`: SUCCESS; syntax check SUCCESS; 195 tests / 195 PASS / 0 FAIL. C996 `46183638723`: SUCCESS; Secret Scan `46183638774`: SUCCESS. The fixture-backed SQLite/private-ledger tests completed on GitHub-hosted Windows.
- Existing Private-only `w04-r6-dol-manual-source-tests.yml` remains unchanged. PR is Draft/unmerged.

## 4. 진행 중 상태 — #4135 successor 소비 완료 / 다음 효과 별도 승인 대기

- 현재 활성 Scope prefix `1e103373...`, Policy prefix `d06eeef8...`, Proof prefix `ce488eba...`.
- 이전 successor request `310c8035-7cbb-4158-afde-f759a95c852b` 및 Publisher effectKey `897b1d234def5a06a57fc36fe1c07f66e1cafa97bd5097defdb2e8608a8e0c65`는 소비됨. Receiver Run `46165285983`은 preflight drift로 실패 종료. Writer claim/backup/4파일/Core transaction은 시작되지 않은 것으로 원장에 기록됨.
- 상세 소스 대조 후 앞선 결함 가설을 정정했다. `ACTIVATED_4135_PREIMAGE`의 `270193a4...`는 현재 활성 Scope `1e103...`의 predecessor이므로 역사적 증명 체인에서 고정값으로 유지하는 것이 맞다.
- `prepare4135ActivatedSuccessor` / `finalize4135ActivatedSuccessor`는 이 predecessor에서 이미 설치된 현재 successor 세대를 생성·검증하는 계약이다. 이를 현재 Scope로 덮어쓰면 기존 proof/receipt 체인을 손상할 수 있으므로 수정하지 않았다.
- `review4135ConsumedActiveGeneration`은 현재 활성 scope/proof/receipt, Publisher dispatch, 실패 Receiver 결과를 읽기 전용으로 재조정하고 `canPrepareNextRequest=false`, `canInstall=false`, `canDispatch=false`, `canReexecute=false`로 추가 실행을 차단한다.
- 정정 댓글 `7244798422`에 기록했다. 실제 상태는 **세대 전이 소스 결함 미확인 / 기존 단회 effect 소비 / 다음 B 효과 별도 명시 승인 및 Owner host CAS·ACL·backup·claim proof 대기**다.
- 기존 request/effect 재실행·재발행, Receiver rerun, 새 B dispatch, PC/Runner 파일·ACL·Task·Config 변경은 하지 않았다.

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

**현재 판정:** Automation Status, CNN Sidecar, D05, W06, W05, Core092, W04는 각각 PR #4665/#4663/#4672/#4677/#4678/#4679/#4680로 hosted source lane 전환이 진행 중이다. D05 47/47, W06 39/39, W05 52/52, Core092 59/59 exact-head Source PASS. W04 Source Run은 업데이트 시점 기준 진행 중. main의 7개 Private-only workflow 및 원래 private gates는 여전히 그대로다. 미착수 migration PR 후보는 현재 0개다. 모든 PR은 Draft/미병합이며 실제 migration 완료로 간주하지 않는다.

관련 세부 근거와 안전 경계는 PC 제어 저장소 Issue [#4654](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/4654#issuecomment-7244767841)에 기록했다. 기존 private-only workflow의 `private == true` gate는 변경하지 않았으며, 실제 운영 PC/격리 Runner/Secret/ACL/Task/Publication/Writer 효과는 0건이다.


## 7. Public Hosted Source migration batch — final exact-head result

현재 main의 7개 `PRIVATE_ONLY_SOURCE_CI` 원본 workflow 각각에 별도 Public GitHub-hosted Source lane PR을 구성하고 exact-head Source/C996/Secret CI를 확인했다.

| Original workflow | Canonical migration PR | Exact-head Source result | C996 | Secret Scan |
|---|---:|---:|---|---|
| Automation Status | #4665 | 54/54 + audit 11/11 PASS | PASS | PASS |
| CNN Sidecar B | #4663 | 100/100 PASS | PASS | PASS |
| Controller D05 | #4659 | D05 32/32 + W05 five-key 13/13 PASS | PASS | PASS |
| Core092 Writer B | #4659 | 57/57 PASS | PASS | PASS |
| W06 Task Create B | #4677 | 39/39 PASS | PASS | PASS |
| W05 Publication | #4678 | 52/52 PASS | PASS | PASS |
| W04 R6 DOL | #4680 | 195/195 PASS | PASS | PASS |

**Result:** Hosted Source/C996/Secret exact-head validation is 7/7 original workflow areas. There are **six canonical migration PRs** because #4659 consolidates D05 and Core092. PR #4672 (D05) and #4679 (Core092) were closed unmerged as superseded duplicates. The six canonical PRs remain Draft/open/unmerged (no migration is yet merged into main); the original Private-only source gates therefore remain unchanged on main.

### Outstanding gates
1. Six canonical migration PRs (#4663, #4665, #4659, #4677, #4678, #4680) still need independent review and an explicit merge decision. PR #4655 is the separate documentation inventory PR and also remains Draft.
2. PR #4663's isolated physical adapter lane remains undispatched. Existing Queue Board run `46182654093` confirms Runner `zgmini-handoff-ci-spare-01` on machine `DESKTOP-N62L0NG`, but its runner group is `Default`. Full runner-group membership / label exclusivity is not proven.
3. All hosted tests are source/fixture validation only; they do not establish PC installation, Task/Writer/Controller execution, publication or schedule success.
4. #4135 remains governed by consumed-request/effect protection and the separate B-approval requirement described in section 4.


## 8. 2026-11-29 latest-main refresh and final exact-head validation

### Main baseline update
- Latest main: ea2356a93b9a06e74806658361f8a45094ab60b7.
- Commit shifts four Handoff cron schedules by one minute while preserving 15-minute cadence and synchronizes runtime constants/regression tests.
- This commit touches Handoff schedule workflows/constants/tests only; the migration PR changed-file sets do not overlap.
- PR #4659 and #4655 were refreshed with merge commits preserving the PR changes and including latest main. Other canonical migration branches were also fast-forwarded via two-parent merge commits with latest main as first parent. No PR was merged and no main ref was modified.
- Latest main commit and exact per-PR HEADs below were re-read from GitHub after refresh. All seven PRs remain Draft/open/unmerged and report mergeable=true (no GitHub merge conflict).

### Current exact-head matrix

| PR | Current exact HEAD | Source / test runs | C996 | Secret Scan | Current result |
|---:|---|---|---|---|---|
| #4659 D05 + Core092 | 4d85110a5768ea77586ac330d0760f8dff999295 | D05 32/32 + W05 five-key 13/13 46184282226; Core092 57/57 46184282073; boundary 2/2 46184282083 | 46184282108 PASS | 46184282082 PASS | All PASS |
| #4663 CNN Sidecar | 65cfda874b400ba24f12ee82f3267757b5688781 | 100/100 46184345557 | 46184345586 PASS | 46184345624 PASS | All PASS |
| #4665 Automation Status | 05be7522920da54d6269745383fdd17963d7f640 | Automation 54/54 46184354488; Controller audit 11/11 46184354439; Controller Maintenance 46184354529 PASS | 46184354502 PASS | 46184354472 PASS | All PASS |
| #4677 W06 Task B | b055c0864e1b2c44fa955886a44fb7a096094b50 | 39/39 46184365777 | 46184365778 PASS | 46184365771 PASS | All PASS |
| #4678 W05 Publication | 449c5c349e7614ef9d0ab078b0ffafdcd7cace34 | 52/52 46184387155 | 46184387198 PASS | 46184387162 PASS | All PASS |
| #4680 W04 R6 DOL | ba88c38f92c1e20f553845f7196fe1b0e5f46329 | 195/195 46184399469 | 46184399486 PASS | 46184399449 PASS | All PASS |
| #4655 inventory | 286db635ee6e304b3dc4e915c050565f002a63c0 | matrix integrity 6/6 46184295741 | 46184295693 PASS | 46184295644 PASS | All PASS |

### Current review and merge state
- Independent COMMENT reviews now cover the current heads of #4659, #4663, #4655, #4665, #4677, #4678, and #4680. Review IDs: #4659 6099882499; #4663 6099883139; #4655 6099882597; #4665 6099883248; #4677 6099883333; #4678 6099883423; #4680 6099884069.
- Five canonical migration PRs (#4659, #4665, #4677, #4678, #4680) and inventory PR #4655 are Ready for review. #4663 remains Draft until the physical Runner group security evidence is obtained. All reviews are COMMENTED, not APPROVED; no merge was performed.
- PR #4672 and #4679 remain closed unmerged as superseded duplicates; canonical consolidated migration remains #4659.
- #4663 Runner group proof remains unresolved. Existing Queue Board run shows zgmini-handoff-ci-spare-01 / DESKTOP-N62L0NG, but group Default; current GitHub connector rejects the runner-group admin endpoints, so full group membership cannot be independently read here. No physical adapter dispatch was performed.
- Main ruleset readback: active ruleset #28112009 (ZGMINI-main-safety) applies to default branch and enforces deletion/non-fast-forward protection with no bypass actors. The separate branch-protection API returned 403 to this integration, so any required approving-review/check policy outside that visible ruleset remains unverified.
- #4135 remains unchanged: consumed request/effect cannot be reused; next B effect requires separate explicit approval plus current Owner-host/CAS/ACL/backup/claim evidence.

**Batch conclusion:** all seven original Private-only Source CI areas have exact-head Hosted Source/C996/Secret PASS on refreshed branches, and the six canonical PRs are mergeable with latest main. This is review/CI readiness only; the actual main migration and operational runtime validation remain pending.
