# ZGMINI 프로세스 총괄 — 작업 시작점

## 현재 소속

- 저장소: ansqhd5774-Choi/zgmini (메인)
- 전용 브랜치: codex/controller-ops-lessons-20261105

저장소·담당 정본 및 총괄 권한/실행 기준에 따라 프로젝트 전체 조정을 담당한다. PC 실행 구현은 보조 저장소 담당 브랜치와 원본 Issue를 기준으로 연결한다.

## 2026-11-29 최신 총괄 진행 상태

- PC 제어 저장소 최신 main: ded846c129c1a5284f9cf8cb86f5180187b0f94d.
- Wide Scout의 실행 이력 조회에 전 구간 공통 API 상한 96회를 추가했다. runInventoryApiCalls와 상한을 결과에 표시하고, 모든 GitHub REST 요청은 비식별 metrics wrapper를 통해 Route/Method/HTTP status/페이지/총·최대 지연시간을 기록해 마지막에 JSON summary로 출력한다.
- Wide Scout가 집계하는 Schedule은 Queue Board/Wide Scout/Deep/Proactive 네 Workflow만이다. 7일 Run inventory가 incomplete면 결과에도 incomplete를 표시한다.
- 실제 최신 main runtime은 아직 새 Schedule 이벤트로 실행되지 않았다. API query의 최근 Schedule 목록은 Queue Board Run 46144120594 SKIPPED (11-28 12:19:57Z), Wide Scout 46144665698 SKIPPED (12:26:27Z), Deep 46176376373 SUCCESS (18:32:04Z), Proactive 46176280710 SUCCESS (18:31:00Z)까지다. 새 cron/API-accounting 변경 이후 natural schedule run은 미관측이다.
- 기존 71회 API 요청 reference에 대한 감소율, 새 Run의 실제 전체 API 호출 수, run-inventory API 호출 수, 7일 완전성, 총 소요시간은 아직 측정되지 않았다. 코드가 숫자를 기록하도록 개선됐으나 실제 최신-main run log가 없으므로 추정치로 채우지 않는다.

### Canonical migration PR / latest exact-head verification

| 대상 | PR / 최신 HEAD | Source/Test | C996 | Secret |
|---|---|---|---|---|
| Controller D05 + Core092 | #4659 / 70f0b28314c2e817f822d499056e0c8623fff54e | D05 32/32 + W05 five-key 13/13; Core092 57/57; boundary PASS | PASS | PASS |
| CNN Sidecar B | #4663 / e4ba09b75e3447d46fd3a80cc0589c962a20fd0f | 100/100 | PASS | PASS |
| Automation Status | #4665 / af8a2d35e233a34ec85ddd0a42f8d6441dd395b3 | 54/54 + Controller audit 11/11 + Controller Maintenance PASS | PASS | PASS |
| W06 Task Create B | #4677 / b6e628fdc992c8e367c5814f6a53e252502ccae8 | 39/39 | PASS | PASS |
| W05 Publication | #4678 / 1fdd80ec63b54e8badf8cde147adcf188b26c167 | 52/52 | PASS | PASS |
| W04 R6 DOL | #4680 / 25e88e05f90004dcb36bc9699d850dd80a579c3c | 195/195 | PASS | PASS |

- Separate inventory PR #4655 latest HEAD 9ec895f3288dd021af8d37fcc1b5568e6b1c949b: Matrix integrity 6/6, C996 PASS, Secret PASS. It preserves the immutable 58-workflow baseline 8b00421d8da093138b4a67b86afe8819a450d2a9.
- All seven migration branches include latest main through ded846c; latest exact-head Source/C996/Secret jobs have passed. All PRs remain open and mergeable.
- Ready for review: #4659, #4655, #4665, #4677, #4678, #4680. #4663 remains Draft due to physical Runner group membership/label exclusivity proof gap. Current heads received independent COMMENT reviews; COMMENT is not APPROVED and does not authorize merging.
- No PR has been merged. Original Private-only operational workflows/guards remain on main.
- Duplicate standalone PRs #4672 and #4679 remain closed unmerged as superseded; canonical D05/Core092 migration is #4659.

### Remaining P0 / operational gates

1. **#4663 Runner Group:** Queue Board Run 46182654093 logs Runner zgmini-handoff-ci-spare-01, machine DESKTOP-N62L0NG, group Default. Complete group membership and label exclusivity remain unverified; current GitHub connector does not expose the runner-group admin endpoints. Do not dispatch the physical adapter lane until allowed hosts/group composition are evidenced.
2. **Merge readiness:** #4659/#4665/#4677/#4678/#4680 and inventory #4655 are Ready for review; #4663 remains Draft. Exact-head CI passes but there are only COMMENT reviews. Obtain independent APPROVED review/Owner merge decision under repository policy; do not merge automatically.
3. **Wide Scout runtime:** Read the next natural Schedule run logs after the new Main commit. Inspect the ZGMINI_GITHUB_API_METRICS summary and runInventoryApiCalls output; compare exact total requests with the established 71-call baseline using the same query scope. Record 7-day completeness and elapsed time. Do not count manual dispatch/issue_comment/workflow_run as Schedule success.
4. **#4135:** request 310c8035... and Publisher effect are consumed; Receiver preflight failed. 270193a4... is the correct historical predecessor of active Scope 1e103... and remains unchanged. No new B effect until separate explicit B approval plus current Owner-host CAS/ACL/backup/claim proof.
5. **CI failure ledger:** maintain exact HEAD, workflow ID, run ID, conclusion and attempt. Keep original failures when retries pass.
6. Active Main ruleset #28112009 (ZGMINI-main-safety) protects default-branch deletion/non-fast-forward with no bypass actors. The separate branch-protection API returned 403, so additional required review/check settings remain unverified.

### Safety boundary

No operational PC or isolated PC files, ACL, Task Scheduler, Writer/Core installation, credentials, Secrets, Actions variables, Environments or Schedule settings were changed during this review. No consumed request or Publisher effect was replayed. No migration PR was merged.

## 기존 기록

이전 총괄 및 기능별 원장은 역사 증거로 보존한다. 과거 진행률·설치 상태를 현재값으로 재사용하지 않는다. 새 통합 상태와 총괄 지시는 이 브랜치에서 관리한다.
