# ZGMINI 프로세스 총괄 — 작업 시작점

## 현재 소속

- 저장소: ansqhd5774-Choi/zgmini (메인)
- 전용 브랜치: codex/controller-ops-lessons-20261105

저장소·담당 정본 및 총괄 권한/실행 기준에 따라 프로젝트 전체 조정을 담당한다. PC 실행 구현은 보조 저장소 담당 브랜치와 원본 Issue를 기준으로 연결한다.

## 2026-11-29 최신 총괄 진행 상태

- 기준 main: ea2356a93b9a06e74806658361f8a45094ab60b7. Handoff cron 4개를 1분 이동하고 runtime schedule 상수 및 회귀검사를 동기화한 커밋이다.
- 총괄 CI 실패 원장: docs/PROCESS_GENERAL_CI_FAILURE_LEDGER_20261129.md. 최근 main merge PR 표본과 별도 Source CI migration exact-head run을 구분한다.
- 현재 main의 Private-only Source CI 대상 7개는 6개 canonical Hosted migration PR로 대응한다. 원본 Private-only 운영 경로는 아직 main에서 변경되지 않았다.

### Canonical migration PR / exact-head 검증

| 대상 | PR / 최신 HEAD | Source/Test | C996 | Secret |
|---|---|---|---|---|
| Controller D05 + Core092 | #4659 / 4d85110a5768ea77586ac330d0760f8dff999295 | D05 32/32 + W05 five-key 13/13; Core092 57/57; boundary 2/2 PASS | PASS | PASS |
| CNN Sidecar B | #4663 / 65cfda874b400ba24f12ee82f3267757b5688781 | 100/100 PASS | PASS | PASS |
| Automation Status | #4665 / 05be7522920da54d6269745383fdd17963d7f640 | 54/54 + Controller audit 11/11 + Controller Maintenance PASS | PASS | PASS |
| W06 Task Create B | #4677 / b055c0864e1b2c44fa955886a44fb7a096094b50 | 39/39 PASS | PASS | PASS |
| W05 Publication | #4678 / 449c5c349e7614ef9d0ab078b0ffafdcd7cace34 | 52/52 PASS | PASS | PASS |
| W04 R6 DOL | #4680 / ba88c38f92c1e20f553845f7196fe1b0e5f46329 | 195/195 PASS | PASS | PASS |

- Separate workflow inventory PR #4655 latest HEAD 286db635ee6e304b3dc4e915c050565f002a63c0: Matrix integrity 6/6, C996 PASS, Secret Scan PASS. It intentionally preserves the immutable 58-workflow baseline at commit 8b00421d8da093138b4a67b86afe8819a450d2a9.
- All seven current PR heads were refreshed to include latest main. PR #4659/#4655 were one commit behind; their branch updates preserve PR changes and latest main. Every current PR reports mergeable=true.
- Current independent COMMENT reviews cover #4659, #4663, #4655, #4665, #4677, #4678, #4680. Five canonical PRs (#4659/#4665/#4677/#4678/#4680) and inventory PR #4655 are Ready for review; #4663 remains Draft pending Runner group evidence. All remain open/unmerged; COMMENTED is not APPROVED and no PR was merged.
- Duplicate PRs #4672 and #4679 remain closed unmerged as superseded; D05/Core092 consolidated canonical migration is #4659.

### Remaining P0 / operational gates

1. #4663 Runner group membership/label exclusivity remains unproven. Queue Board Run 46182654093 logs Runner zgmini-handoff-ci-spare-01 and machine DESKTOP-N62L0NG, but group Default. The GitHub connector rejected the runner-group admin endpoints; no complete membership list was obtained. Do not dispatch the physical adapter lane until the actual group configuration and allowed hosts are independently verified.
2. Five canonical migration PRs (#4659, #4665, #4677, #4678, #4680) and inventory PR #4655 are Ready for review; #4663 remains Draft pending Runner proof. Exact-head source tests/security scans pass. Next step is Owner/independent approval and normal merge decision; do not merge automatically.
3. Hosted tests are Source/fixture validation only. They do not prove PC installation, Task/Writer/Controller execution, publication, Schedule delivery or operational success. After a future merge, validate Main paths and natural Schedule events separately.
4. #4135: prior request 310c8035... and Publisher effect are consumed; Receiver preflight failed. The 270193a4... predecessor is the correct historical parent of active Scope 1e103... and remains unchanged. No new B effect until explicit separate B approval plus current Owner-host CAS/ACL/backup/claim proof.
5. Active Main ruleset #28112009 (ZGMINI-main-safety) applies to the default branch and protects deletion/non-fast-forward, with no bypass actors. The separate branch-protection API returned 403 through this connector, so additional required approvals/checks remain unverified.
6. Maintain the CI failure ledger with exact HEAD, workflow ID, run ID, conclusion and attempt. Never replace original failure records with rerun success.

### Safety boundary

No operational PC or isolated PC files, ACLs, Task Scheduler, Writer/Core installation, credentials, Secrets, Actions variables, Environments or Schedule settings were changed by this review. No consumed request or Publisher effect was replayed.

## 기존 기록

이전 총괄 및 기능별 원장은 역사 증거로 보존한다. 과거 진행률·설치 상태를 현재값으로 재사용하지 않는다. 새 통합 상태와 총괄 지시는 이 브랜치에서 관리한다.
