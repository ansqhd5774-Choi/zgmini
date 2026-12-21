# ZGmini Cline Rules — R3 (2026-12-09)

- Respond in Korean. Scope follows the user: code-only tasks end at PR; end-to-end recovery includes authorized merge, operating requests, publication and live validation.
- Editable repo: E:\ZGmini\VScode\zgmini. Node: E:\ZGmini\runtime\node.exe. GitHub CLI: C:\Program Files\GitHub CLI\gh.exe.
- Never modify operating pc-control, core-releases or data\pc-writer paths. Read-only DB/API checks and operating requests may use existing authenticated official routes within the delegated scope; never directly edit protected operating files, DB or locks.
- Read AGENTS.md and one relevant playbook from E:\ZGmini\VScode\tools\playbooks\INDEX.md. Do not run every helper or recursively scan all files for each task.
- Prompt author must provide observed facts, exact files/functions, prior working code/diff, allowed/rejected behavior and relevant tests. Resolve conflicting requirements before delegation.
- Check git status and branch first; preserve user changes. New work starts from current main on codex/. Existing PR corrections stay on the same branch/PR. No reset/clean/stash/rebase/force push.
- Source/test edits: Cline replace_in_file or write_to_file, UTF-8. Never PowerShell Set-Content/Out-File/> for edits.
- PS 5.1: no &&, ||, Unix shell commands or Python snippets. Use existing Node/gh/PowerShell tools. Check $LASTEXITCODE after every native command; a final successful command does not prove earlier success.
- Prefer supplied exact paths, then bounded rg when available or scoped Get-ChildItem. Pass gh JSON/body via a UTF-8 file, not inline guessed JSON.
- Bug fixes need outcome-based regression tests: valid case succeeds, invalid case rejects. String assertions and passing old tests alone are insufficient. Do not weaken assertions or duplicate production logic in tests.
- Preserve existing source/publication checks across every new branch/fallback/merge. READY or saved history alone does not prove eligibility. Separate current-model comparisons from historical preservation.
- Do not fabricate values, results or evidence. Reuse valid unchanged Production/test evidence and label it reused; do not rerun solely to manufacture THIS-task proof.
- Task scope: verify required bindings when relevant, never an exact global count of 7. Unrelated Task additions are not global failures. Cline does not create or change operating Tasks.
- Block only the affected effect; distinguish AUTOMATION_BLOCKED from RUNTIME_FAILED and continue independent work. Do not replay consumed requests or repeat unchanged failed commands.
- Stage explicit task files only, never git add . or -A. Commit/PR descriptions use actual diff in Korean. Default to Draft PR. For end-to-end delegation, inspect the full diff and exact-HEAD required CI, then merge and use existing official operating routes; no unconditional auto-merge or protection bypass.
- The assigned end-to-end worker completes authorized follow-up without redundant Owner approval or mandatory reviewer handoff. Separate code/test, merge, install, execution/publication and live results; DRY_RUN is not installation, MERGED is not deployment, HTTP 200 is not goal completion.
- Record actual request/receipt, selected release and target files, execution/publication readback, and relevant live API fields/time or screen evidence. Reuse valid evidence. If the live goal is unmet, never report overall completion; correct prior false completion and continue only missing stages.
- Full standard: docs/CLINE_OPERATOR_PROMPT_GUIDELINES_R1.md. Canonical global copy: docs/CLINE_GLOBAL_RULES.md. If the active branch has older guidance, use the reviewed main revision without changing that branch's task scope.
- No secrets, direct runtime SEC fetches or unrelated changes. No new workflow/runner/approval gate for this delegation process.

## 운영 PC 조회 및 정규 설치 프로세스 (필수)
- 이 PC가 실제 운영 PC다. `E:\ZGmini\data\pc-writer\config.json`, `E:\ZGmini\projects\core-releases\<coreRelease.source>`, 로그, 예약 작업(`Get-ScheduledTask`)의 **읽기 전용 조회(해시 비교·로그 확인)**는 직접 실행한다. ("접근 불가"로 사용자에게 떠넘기지 않는다.)
- 운영 파일 **직접 수정은 금지**하되, 운영 반영(설치·재배포)이 필요할 때는 `C:\Program Files\GitHub CLI\gh.exe`를 통해 **`ansqhd5774-Choi/zgmini-pc-control` 저장소의 공식 자동화 경로**를 사용한다:
  - Native Core Writer 설치: `zgmini-pc-control`의 `docs/operations/immutable-core-release.md` 절차에 따라 릴리스 등록 PR → 사전 검증(`pc-job`) → 설치 요청(`pc-job`)으로 PC Controller가 자동 설치·검증하게 한다.
  - PC 읽기 전용 진단/검증: `zgmini-pc-control`에 `pc-job` 이슈로 요청하고 댓글/결과를 직접 회수한다.
  - 격리 패치 검증 및 개발 브랜치 커밋·푸시 (`zgmini-pc-control` `pc-job`, Controller `a9351f28` 반영 완료):
    - 테스트 검증 전용: `cline-development-isolated-verify` (임시 worktree 적용·테스트만, 커밋/푸시 없음)
    - 테스트 통과 후 개발 브랜치 반영: `cline-development-isolated-publish` (`node --test` `PASS` 시에만 `codex/*`·`fix/*`·`feat/*` 브랜치에 커밋·푸시; `main`/`master`/`--force`/임의 `merge`·`rebase` 금지, 필수 추가 필드 `commitMessage` 단일 행 4~200자)
- 특정 커밋(예: `main` 최신 SHA)을 Native Core로 설치하면 그 커밋 시점의 **전체 `main` 스냅샷**이 반영된다. 단일 커밋의 diff 파일 목록만 보고 이전 PR 파일이 빠졌다고 오판하지 않는다.
- **`#8074` 공통 최신 정보 창구 우선 조회 및 수정 금지**: 중복 조회 전에 `zgmini-pc-control#8074`를 먼저 참조하고, 누락/`UNKNOWN`이 보이더라도 `tools/shared-ops-*` 또는 `.github/workflows/shared-ops-8074.yml`을 임의로 수정·우회·복제하지 않는다.
- **PowerShell 5.1 네이티브 명령**: `git`/`gh`/`node` 실행 시 `$ErrorActionPreference = 'Continue'`를 사용하고 `$LASTEXITCODE -ne 0`으로만 실패를 판정한다(`'Stop'` 사용 시 정상 stderr 진행 메시지가 `NativeCommandError`로 오인됨).
- **신규 Native Core 설치 직후 검증 원칙**: 정기 수집 주기를 짧게(예: 5분) 줄이지 않는다. 설치로 `coreRelease.source`가 바뀌면 운영 PC watcher(`shared-ops-pc-watcher.mjs`)가 `ZGMINI-PC-Local-Core`가 `Ready(Idle)`일 때만 1회 자동 시작한다(이미 `Running`이면 그 회차 완료를 기다리며 중복 설치·강제 재실행 금지). 작업자는 다음 장기 예약 대기 대신 해당 신규 SHA 회차 완료와 실제 API/화면을 직접 검증한다.
