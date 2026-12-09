# ZGmini Cline Rules — R2 (2026-12-09)

- Respond in Korean. Scope: Cline code/test/PR work, not the reviewer's authorized operating work.
- Editable repo: E:\ZGmini\VScode\zgmini. Node: E:\ZGmini\runtime\node.exe. GitHub CLI: C:\Program Files\GitHub CLI\gh.exe.
- Never modify operating pc-control, core-releases or data\pc-writer paths. Deterministic DB/API reads and operating requests belong to the reviewer using existing tools, not broad Cline exploration.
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
- Stage explicit task files only, never git add . or -A. Commit/PR descriptions use actual diff in Korean. Create/keep Draft PR and check current-HEAD CI; no Cline auto-merge, installation or deployment.
- Reviewer checks diff/current CI and completes already-authorized operating validation without redundant Owner approval. Report code/test/PR separately from merge/install/deploy/live results.
- Full standard: docs/CLINE_OPERATOR_PROMPT_GUIDELINES_R1.md. Canonical global copy: docs/CLINE_GLOBAL_RULES.md. If the active branch has older guidance, use the reviewed main revision without changing that branch's task scope.
- No secrets, direct runtime SEC fetches or unrelated changes. No new workflow/runner/approval gate for this delegation process.
