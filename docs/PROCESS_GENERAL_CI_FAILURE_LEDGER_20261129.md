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


## 8. Latest-main refresh and final exact-head validation — 2026-11-29

### Latest PC-control main and code changes
- Latest main at verification: `ded846c129c1a5284f9cf8cb86f5180187b0f94d`.
- Main ancestry: Wide Scout schedule reporting was first changed at `09874652f85e50fdb9e6cfe8dbd830bdd00392a7`; `ded846c...` adds a single 96-request ceiling across both broad daily Actions-run pages and overflow refinements.
- `WIDE_POLICY.maxRunInventoryApiCalls=96`; all calls in `recentRuns()` increment `runInventoryApiCalls`; result/JSON reports actual run-inventory call count, cap, and completeness. When the cap is reached, inventory remains explicitly incomplete; it does not claim full 7-day coverage.
- Wide Scout also uses the fixed four Handoff workflow list to count schedule runs from the recent-run inventory: Queue Board, Wide Scout, Deep Diagnostics, Proactive Diagnostics. It no longer substitutes a repository-wide schedule total for these workflow-specific counts.
- `github-api-metrics.mjs` is active in the Wide Scout runner. The shared `request()` wrapper accounts every HTTP GET/POST attempt and its route, method, HTTP-status class, pagination count, total/max duration; `finally` emits the privacy-safe `ZGMINI_GITHUB_API_METRICS` JSON summary without retaining URLs, query values, tokens or bodies.
- The 96 limit applies to Actions run-inventory requests only. The process-level metrics count all GitHub REST calls made through the runner request wrapper, including issues, pulls, workflow metadata, shard reads/comments and writes.
- **No post-change Wide Scout runtime run has been observed yet.** Thus the actual total API calls, run-inventory calls, execution duration, and complete/incomplete 7-day data result are not measured. The historical 71-call reference remains a comparison baseline only; do not claim a reduction percentage until a post-change runtime log is collected with the same scope.

### Latest natural Schedule evidence
Latest Actions query returned 150 Schedule runs. The most recent events per Handoff workflow at readback were:
- Queue Board: Run `46144120594`, `SKIPPED`, 2026-11-28 12:19:57Z.
- Wide Scout: Run `46144665698`, `SKIPPED`, 2026-11-28 12:26:27Z.
- Deep Diagnostics: Run `46176376373`, `SUCCESS`, 2026-11-28 18:32:04Z.
- Proactive Diagnostics: Run `46176280710`, `SUCCESS`, 2026-11-28 18:31:00Z.

No later `event=schedule` run appeared in the latest 100-result Schedule query after the cron minute shifts and Wide Scout inventory/API-cap changes. Issue-comment, workflow_run or manual workflow_dispatch events are not Schedule evidence. The actual periodic resumption of Queue Board and Wide Scout remains **unproven**; Deep/Proactive have prior successful Schedule evidence but no new post-change Schedule run was read back. Do not change cron again based solely on the lack of a new event; first correlate the next expected UTC schedule windows with GitHub event logs and exact Main workflow SHA.

### Current canonical migration PR exact-head results

| PR | Current exact HEAD | Source / test runs | C996 | Secret Scan | Current result |
|---:|---|---|---|---|---|
| #4659 D05 + Core092 | `70f0b28314c2e817f822d499056e0c8623fff54e` | D05 32/32 + W05 five-key 13/13 `46185275655`; Core092 57/57 `46185275660`; boundary `46185275704` | `46185275685` PASS | `46185275696` PASS | All PASS |
| #4663 CNN Sidecar | `e4ba09b75e3447d46fd3a80cc0589c962a20fd0f` | 100/100 `46185307155` | `46185307139` PASS | `46185307144` PASS | All PASS |
| #4665 Automation Status | `af8a2d35e233a34ec85ddd0a42f8d6441dd395b3` | Automation 54/54 `46185324736`; Controller audit 11/11 `46185324774`; Controller Maintenance `46185324819` | `46185324841` PASS | `46185324748` PASS | All PASS |
| #4677 W06 Task B | `b6e628fdc992c8e367c5814f6a53e252502ccae8` | 39/39 `46185339633` | `46185339642` PASS | `46185339677` PASS | All PASS |
| #4678 W05 Publication | `1fdd80ec63b54e8badf8cde147adcf188b26c167` | 52/52 `46185352130` | `46185352137` PASS | `46185352171` PASS | All PASS |
| #4680 W04 R6 DOL | `25e88e05f90004dcb36bc9699d850dd80a579c3c` | 195/195 `46185368974` | `46185369005` PASS | `46185368991` PASS | All PASS |
| #4655 inventory | `9ec895f3288dd021af8d37fcc1b5568e6b1c949b` | matrix integrity 6/6 `46185291402` | `46185291403` PASS | `46185291437` PASS | All PASS |

All seven original Private-only Source CI areas have successful Hosted Source/C996/Secret exact-head checks. These are source/fixture validation runs, not proof of PC install, scheduled delivery or operational Writer/Core/Task/Publication execution.

### Current review and merge state
- Latest independent COMMENT reviews match the current heads: #4659 `6099924093`; #4655 `6099924199`; #4663 `6099924338`; #4665 `6099924436`; #4677 `6099924542`; #4678 `6099924679`; #4680 `6099924778`.
- Ready for review: #4659, #4655, #4665, #4677, #4678, #4680. Draft: #4663 only, because Runner group membership/label exclusivity is still not proven.
- All seven PRs remain open/unmerged and GitHub reports `mergeable=true`. No PR has been merged. COMMENT reviews are not APPROVED reviews and do not grant merge or operational authorization.
- #4672 and #4679 remain closed unmerged as superseded duplicates; canonical D05/Core092 migration is #4659.
- #4663 runner evidence remains limited to Queue Board Run `46182654093`: Runner `zgmini-handoff-ci-spare-01`, machine `DESKTOP-N62L0NG`, group `Default`. Full group membership cannot be read through the current connector; no physical adapter dispatch was performed.
- Active default-branch ruleset #28112009 (ZGMINI-main-safety) enforces deletion/non-fast-forward protection and has no bypass actors. Branch-protection endpoint read returned 403, so other required-review/check settings remain unverified.
- #4135 unchanged: request `310c8035...` and Publisher effect consumed; Receiver preflight failed; `270193a4...` remains the correct historical predecessor of active Scope `1e103...`. Next B effect requires separate explicit approval and current Owner-host CAS/ACL/backup/claim proof.

**Batch conclusion:** all seven original source-CI areas have tested Public-hosted Source lanes. Six canonical migration PRs are ready/mergeable except the CNN Sidecar security PR, which remains Draft for Runner-group evidence. No migration has been merged into main; original Private-only operational gates remain unchanged. Schedule rearm and post-change API runtime measurement remain unproven.


### Final Schedule readback and review IDs
At the final recheck, the Actions Schedule endpoint still returned 150 historical Schedule runs and no newer event than those listed above. The newest observed runs remain Queue Board `46144120594` SKIPPED, Wide Scout `46144665698` SKIPPED, Deep `46176376373` SUCCESS, and Proactive `46176280710` SUCCESS. The four cron changes have not yet been verified by a later natural Schedule event.

Current-head independent COMMENT review IDs: #4659 `6099924093`; #4655 `6099924199`; #4663 `6099924338`; #4665 `6099924436`; #4677 `6099924542`; #4678 `6099924679`; #4680 `6099924778`.


## 9. 2026-11-29 latest-main re-audit and operational blockers

### Latest control Main
- `ansqhd5774-Choi/zgmini-pc-control` Main: `8c7382833fa1f46d46fac4512c1cd6e2a16a2e4a`.
- PR #4728 and #4732 merged read-only approval observer/source-evidence port changes. They do not enforce repository Ruleset approvals and do not change operational Writer/Controller install state.
- Main has the nine Public Hosted Source CI lanes recorded in #4654. The previous six migration PR snapshots are not a reason to overwrite current Main; preserve newer Main changes and review only current deltas.

### Public B Publisher gate — newly diagnosed failure #4733
- Run `46252862847`, Main HEAD `8c7382833fa1f46d46fac4512c1cd6e2a16a2e4a`, Job `141314823598`, step 5 `Record Controller B request receipt`.
- Original output: `EVIDENCE_MISSING / CI_PUBLICATION_PUBLIC_GATE_UNVERIFIED`, `results=[]`.
- The approved Owner handoff `approvals/maintenance-handoffs/e588d2f42e49d5cad734ce6137ada510387810d4.json` pins Publisher workflow blob `096ed86c8ce75bc5a3a71d638ea57606d6b1d820`.
- Current Main workflow `.github/workflows/ci-approval-controller-b.yml` has blob `de8959f3bca02f50da5d1459290d21410bac1f5d`.
- The candidate publisher checkout `d8b8090d80fc09f4462ae5d5c17d5244d7159cc3` is an ancestor of Main (compare to `8c738283...`: 389 ahead / 0 behind, merge-base exactly candidate SHA). Thus ancestry check is not the failing guard.
- The current Main workflow blob no longer matches the Owner-approved/installed Publisher workflow pin. Exact workflow identity validation fails; its outer catch reports the generic `CI_PUBLICATION_PUBLIC_GATE_UNVERIFIED`. Classified as stale installed-policy workflow identity mismatch, fail-closed as designed.
- Failure evidence was appended to control Issue #4733 (comment `7254688364`). Corrective path: Owner/C maintenance approval and exact installed-policy/receipt reconciliation; never relax blob equality or rewrite the approved hash. No B dispatch or PC operation was executed in this investigation.

### Wide Scout observed runtime evidence (not final Schedule verification)
- A genuine natural Wide Scout Schedule run was observed opportunistically: Run `46245182355`, event `schedule`, HEAD `ffae49c3709a1ae9f8ad927f82f454200c9d3c4c`, 2026-11-29 08:59:35Z.
- Job log summary: `runs=1600`; `runInventoryApiCalls=28` / hard cap `96`; `completeness.runs=false`; observed Handoff schedule count 9 (Queue 2, Wide 2, Deep 2, Proactive 3); inventoryComplete=false; operationalWrites=0; aiCalls=0.
- Full REST metrics: 43 requests / 43 completed / 0 transport failures; 42 GET + 1 POST; HTTP 2xx=43; elapsed `54,344 ms`; maximum request `2,359 ms`.
- Historical best-measured R3 sample recorded in PR #4717 was 18 Actions-run list requests / 26 total HTTP requests, compared with original 71 / 86. The current 28 / 43 run does not reproduce that best sample. Because the exact run volume/query scope and data-window saturation differ, do not claim a new like-for-like reduction percentage. The 1,600-run cap still makes the current seven-day inventory incomplete.
- This is an incidental runtime metric readback, not the consolidated final natural-Schedule verification. That final verification remains deferred until source/security/data-quality/CI/approval work is complete.

### Deep Inventory — PR #4717 refreshed
- Current branch: `codex/wide-scout-deep-inventory-hosted-r6-20261129`.
- Latest HEAD `b20fef65ee493f39fadbca2bfb9d32326411ea59`, with current Main `8c738283...` as first parent.
- Compare current Main → PR HEAD: 9 ahead / 0 behind; exact PR delta contains only four new Deep Inventory files:
  - `.github/workflows/agent-handoff-wide-scout-deep-inventory.yml`
  - `.github/workflows/wide-scout-deep-inventory-source-tests.yml`
  - `agent-handoff/wide-scout-deep-inventory.mjs`
  - `tests/agent-handoff-wide-scout-deep-inventory.test.mjs`
- Dedicated Hosted Source Run `46253966936`: SUCCESS; focused Intake regression Run `46253966926`: SUCCESS.
- PR remains Draft; no independent APPROVED review and no live seven-day inventory was run. Fractional-second REST created-range behavior still lacks live boundary evidence; synthetic CI is not proof of complete seven-day data. Earlier #4666/#4692/#4714 are superseded/closed; #4717 is the maintained successor.

### #4135 state reconfirmation
- Older request `d1e33802-9e86-4b4b-ae20-6cfdb0c2c2b8` result Run `45901622751`: `WRITER_B_PREFLIGHT_STOP / WRITER_B_CORE_ACTIVE_WINDOW_DEFERRED`; idle window 360,000 ms, 167 samples, 0 ready, 167 active, max ready streak 0. Artifact directs `READ_ONLY_RECONCILE_NO_REEXECUTE`.
- Distinct successor request `310c8035-7cbb-4158-afde-f759a95c852b` and Publisher effect remain consumed; Receiver `46165285983` failed preflight at Candidate Drift. Do not replay either request/effect.
- The attempted claim of a confirmed source-generation defect was corrected in #4135 comment `7244798422`: current evidence says source defect unconfirmed; prior generation verifier must remain immutable. A new B effect requires fresh explicit approval and current Owner-host CAS/ACL/backup/claim evidence. No new request, claim, dispatch, installation or PC write was created.

### Governance and physical Runner boundary
- Active Main ruleset `28112009` still has deletion/non-fast-forward only and no bypass; PR-required, approving-review and required-check rules remain unconfigured in its readable JSON. #4728/#4732 do not solve this.
- #4663 physical adapter stays separate. Runner output `Default` is not proof of custom-group isolation or cross-repository exposure; actual runner host/repository registration scope is not independently read back. No physical adapter dispatch occurred.
- The hourly Schedule·API observation automation was paused to preserve the stated task order. Final natural Schedule verification remains an additional follow-up after all source/security/data/CI/approval work is complete.

**Current conclusion:** Public Hosted Source lane integration is on Main; Wide Scout request metrics are now measured once but seven-day completeness remains false. The most recent Controller B failure is attributable to a stale Publisher workflow blob pin and fails closed. Deep Inventory is refreshed and green on synthetic Source CI but remains Draft without independent approval/live execution. #4135 remains read-only reconcile only; no B replay.
