# ZGMINI 프로세스 총괄 — 작업 시작점

## 소속 / 정본

- 저장소: ansqhd5774-Choi/zgmini
- 전용 브랜치: codex/controller-ops-lessons-20261105
- 상세 실패 원장: docs/PROCESS_GENERAL_CI_FAILURE_LEDGER_20261129.md
- 기능별 원본 Issue / PR 및 Main Run 증거를 정본으로 사용한다. 과거 요약은 최신 GitHub 원본보다 우선하지 않는다.

## 2026-11-29 현재 기준

- PC-control Main: 8c7382833fa1f46d46fac4512c1cd6e2a16a2e4a.
- Public Hosted Source CI lane 9개는 Main에 통합된 것으로 최신 #4654 총괄 원장에 기록돼 있다. Source-only 성공은 운영 PC 설치/실행 성공을 뜻하지 않는다.
- PR #4728 및 #4732는 read-only approval observer/source-evidence port 변경이다. 독립 승인 Ruleset enforcement는 아니다.
- Main ruleset #28112009는 readable JSON 기준 deletion + non-fast-forward만 active, bypass empty. Require PR / 1 approval / stale approval dismissal / required status check는 아직 확인·적용되지 않았다. Classic branch protection detail API는 403이므로 숨은 설정을 단정하지 않는다. 실제 eligible non-author OWNER/COLLABORATOR/MEMBER 승인자를 확보해야 한다.

## P0 — Controller B Submission fail-closed 원인

- Run #46252862847 / Job #141314823598 / HEAD 8c738283...: step 5에서 EVIDENCE_MISSING / CI_PUBLICATION_PUBLIC_GATE_UNVERIFIED, results empty.
- Pinned checkout d8b8090d80fc09f4462ae5d5c17d5244d7159cc3는 현재 Main의 조상(389 ahead / 0 behind, merge-base 일치)으로 ancestry check는 충족.
- Owner-approved policy approvals/maintenance-handoffs/e588d2f42e49d5cad734ce6137ada510387810d4.json는 Publisher workflow blob 096ed86c8ce75bc5a3a71d638ea57606d6b1d820를 pin.
- Current Main .github/workflows/ci-approval-controller-b.yml blob은 de8959f3bca02f50da5d1459290d21410bac1f5d.
- Exact workflow identity mismatch가 root cause이며 fail-closed는 정상 보안 동작이다. Issue #4733에 evidence comment 7254688364 기록.
- 조치 금지: workflow hash check 삭제/완화, 승인 hash 임의 덮어쓰기, failed push rerun, 신규 B effect 발행. 유일한 정규 경로는 Owner/C maintenance approval와 실제 설치 policy/receipt를 새 workflow bytes에 맞춰 재조정한 뒤 양쪽 host/Actions readback하는 것이다. 여기에는 승인된 운영 유지보수 경로와 실제 증거가 필요하다.

## P1 — Wide Scout / Deep Inventory

- Main에 96회 Actions run-inventory 전역 호출 상한과 privacy-safe 전체 REST metrics wrapper가 존재한다. 96은 Actions run inventory 전용 상한이며 전체 REST 요청 상한이 아니다.
- 자연 Wide Scout Run #46245182355 (HEAD ffae49c3709a1ae9f8ad927f82f454200c9d3c4c, 2026-11-29 08:59:35Z) 원본 로그:
  - runs=1600, runInventoryApiCalls=28/96, completeness.runs=false.
  - 전체 REST requests 43/43 completed, 42 GET + 1 POST, HTTP 2xx 43, transport failure 0.
  - elapsed 54,344ms, max request 2,359ms.
  - Handoff schedule observedRuns 9 (Queue 2, Wide 2, Deep 2, Proactive 3), but inventoryComplete=false.
  - operationalWrites=0, aiCalls=0.
- 기존 좋은 표본 18 Actions-run / 26 total requests와 수치가 다르다. 동일 query/data volume이 증명되지 않아 새로운 감소율을 계산하지 않는다. 1,600-run cap의 7일 데이터 불완전성은 여전하다.
- Deep Inventory maintained PR #4717:
  - Branch codex/wide-scout-deep-inventory-hosted-r6-20261129
  - HEAD b20fef65ee493f39fadbca2bfb9d32326411ea59; Main 8c738283... first parent.
  - Main compare ahead 9 / behind 0; exact changed set is only four new Deep Inventory files (workflow, source-test workflow, module, tests).
  - Run #46253966936 dedicated Hosted Source PASS; Run #46253966926 focused intake regression PASS.
  - PR remains Draft; no independent APPROVED review; no live seven-day inventory run.
  - Need live GitHub REST boundary validation of fractional-second created-range semantics before claiming fully complete retrieval. Synthetic CI is not live completeness proof.
- #4666/#4692/#4714 are superseded/closed; #4717 is maintained. Do not revive older drafts.

## P1 — Public migration PRs and adapter boundary

- Earlier six migration drafts (#4659/#4663/#4665/#4677/#4678/#4680) had exact-head source CI passes on older Main, but newer Main later changed shared Handoff/CI/Controller code. Their prior green CI/COMMENT is historical, not current merge approval. Keep merge-safety hold until branches are reconciled against latest Main and exact-head CI rerun.
- #4663: Default Runner group output alone does not prove exposure or prove isolated custom group. zgmini-handoff-ci-isolated is a runner label, not evidence of a Runner group. Actual registered host/repository scope is not independently read back; no physical adapter dispatch.
- Do not use the six old PRs as merge-ready just because historical mergeable=true or old checks green.

## P1 — #4135 Writer B

- Historical request d1e33802-9e86-4b4b-ae20-6cfdb0c2c2b8 result Run 45901622751: WRITER_B_PREFLIGHT_STOP / WRITER_B_CORE_ACTIVE_WINDOW_DEFERRED; 360,000ms, 167 samples, ready 0, active 167, max ready streak 0; retry READ_ONLY_RECONCILE_NO_REEXECUTE.
- Distinct successor request 310c8035-7cbb-4158-afde-f759a95c852b and effectKey 897b1d23... remain consumed; Receiver 46165285983 failed preflight at Candidate Drift.
- Earlier successor source-defect claim was corrected in Issue #4135 comment 7244798422: source defect unconfirmed; preserve historical verifier and predecessor chain.
- No request/effect reuse, no new B request/claim/dispatch. Future effect requires separate explicit one-time approval and current Owner-host CAS/ACL/backup/claim evidence.

## P2 — Natural Schedule (final follow-up only)

- Four natural Schedule runs were opportunistically seen on Main SHA ffae49c...:
  - Queue Board #46244795403 SUCCESS
  - Proactive #46244974010 SUCCESS
  - Wide Scout #46245182355 SUCCESS
  - Deep Diagnostics #46245360493 SUCCESS
- These are preliminary observed runs, not the final consolidated Schedule acceptance because they precede latest Main 8c738...
- Hourly automation ZGMINI Schedule·API 감시 (ID 6b0b38b880088191a3f631485920a4a4) is paused until source, security, CI, review and data completeness work is complete.
- Do not run manual dispatch or schedule verification now. After all remaining work is complete, perform one consolidated natural Schedule verification across all four workflows and read exact Run IDs/SHA/jobs plus Wide Scout metrics.

## Safety boundary

No PC/isolated-PC files, ACL, Task Scheduler, Writer/Core install, secrets, Actions variables, Environment, Runner registration, Cron or publication settings were changed in this continuation. No consumed request/effect was replayed; no B dispatch occurred.

## Next work order

1. Obtain Owner/C maintenance evidence to reconcile the Publisher workflow blob pin and installed proof/receipt; preserve fail-closed checks.
2. Establish a genuine independent reviewer and complete #4653 Ruleset administrator work.
3. Continue #4717 REST boundary analysis and independent review; only then consider its manual live 7-day inventory.
4. Reconcile old migration PR deltas to latest Main; retire unsafe/stale snapshots rather than merge.
5. Confirm actual Runner registration scope before physical adapter work.
6. Reconcile #4135 only from read-only host proof; any B effect requires separate approval.
7. Once all preceding work is complete, perform final consolidated natural Schedule verification.

## 통합 프로젝트 진행률 관리 — 2026-12-03 KST

- [통합 프로젝트 진행 원장](docs/PROJECT_PORTFOLIO_PROGRESS_LEDGER.md): 최초 분장 및 기능별 완료/미확인/진행 증거의 통합 조회 시작점. 기존 기능 원장과 실제 결과가 정본이며 신규 실행 Gate가 아니다.
- 완료 범위 재실행 금지. W02 종료 기록과 W05 운영 최종 증거만 추가 확인하고 W06 현행 원담당 계획을 유지한다.
