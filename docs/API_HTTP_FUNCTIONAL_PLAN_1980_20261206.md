# #1980 API/HTTP functional inventory — execution plan and verified paths

## 2026-12-08 판정 정정 — 공식 셧다운 자료 미제공은 수집 정상

공식 2025년 10월 CPS/CPI 미제공은 정상 수집된 응답의 원천 상태다. 연결·응답 처리·저장이 검증된 이 사례는 NORMAL이며 소비 산출의 PARTIAL과 구분한다. 아래 과거 FRED API PARTIAL/13-of-14 판정은 오분류로 철회한다. 셧다운 사유와 증거를 내부 기록으로 재사용하고 새로운 경고 문구를 추가하지 않는다. 자료·산식·점수는 수정하지 않는다. 실제 실패와 확인되지 않은 결측을 무조건 정상으로 바꾸지는 않는다. [공통 정본](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/main/docs/operations/functional-provider-health-1980.md).

## 2026-12-07 implementation update (supersedes conflicting historical gates below)

Issue #1980 section 11 is the current policy. Missing required evidence remains UNKNOWN; a verified active inventory permits showing partial/unknown counts and does not require every source to become NORMAL first. Existing Native ACTIVATE does not require stopping a running Core. Do not introduce a universal data-vintage or Owner approval gate.

The live producer is `scripts/pc-writer/functional-provider-runtime.mjs`, called by the existing `storeLocalApiConnectionHealth` snapshot cycle. It reuses the reviewed role roster, exact active Task action fingerprints, existing source-specific input validators, persisted output/readback receipts and collection events. Transport success alone never proves intended data. Task metadata attests scope, not provider health. Unexpected task actions/hosts invalidate only functional inventory publication; transport and other jobs continue.

Private input `functional-provider-evidence-v1` stays PC input-only. Aggregate-only output `functional-connection-health-v1` uses the existing output table, publisher and D1 readback. The public API validates this independent row using its own observation time. This prevents unchanged Legacy Korea publication from erasing Native aggregates. The UI validates aggregates and falls back to the existing transport contract if unavailable. No new database schema, scheduler or provider fetch is introduced by the observer.

NYFed's immediately next-month 404/410 is optional; current-month failures and 403/429/5xx remain failures. The real unpublished response is a 302 to the same official origin's exact `/errors/404`; use `redirect:manual`, classify only that exact target as a missing page and never follow arbitrary redirects. Policy version 2 rechecks earlier failed policy-1 receipts once under the existing lease, preserving the global collection clock and other sources. SF Fed's stored XLSX recovery is already verified and reused.

Control #6292 disabled only the obsolete GMH ETF Task. The executor recorded PASS, but its original public receipt is STATE_UNKNOWN because terminal JSON used a literal newline escape. Preserve that receipt and attach a separate current read-only observation. Control #6293 fixes future terminal encoding and durable result retention without replaying #6292. Do not remove the GMH host: the independent configured-theme hourly collector still uses it and is blocked by its own earlier HTTP_404 state. Paid MarketParquet is preserved; daily prices are not silently substituted for hourly input.

**Later Owner direction, 2026-12-07:** no GMH paid entitlement exists; remove unused registration. The remaining `ai-software` registration had no public publication connection and was blocked since November 7. It was removed from active `theme-config/definitions` into a private, hash-verified retirement archive; historical prices/results were preserved. The shared Configured-Themes Task also serves other stored-data work and was not disabled. Current lifecycle observation reads the real registration set, verifies the private retirement receipt/archive and absence of a live publication registration, then excludes GMH as OWNER_POLICY, not UNRECOVERABLE and not NORMAL. Re-registration automatically restores it to the active denominator. Missing/tampered retirement evidence cannot hide an active source. The earlier paragraph describes the state before this Owner decision. Unknown-only aggregate evidence uses the neutral unknown display, not an invented provider-failure warning.

The initial 7-file scope failed preparation in #6299 because Main's calendar module also imports the pure `lib/collection-resource-assessment.mjs`. Preserve that failure; do not replay it. Before a new scope, use the existing `writer-b/import-availability.mjs` checker against candidate AFTER files plus the real selected Native root. The corrected `approvals/writer-preimage/functional-provider-runtime-v2-1980-20261207.json` includes 8 files and all 25 literal relative references were available. A #6301 and B #6303 registered release `9c5184c10c5e7c6f600b6de8d5e5cbc0aa334e4c`; its 8 hashes, unchanged Core Task bytes and unchanged config outside the intended selector were directly checked. Reuse that installation rather than reinstalling all files. Subsequent NYFed policy-2 correction is a one-file Native ACTIVATE. The web-only public SQL correction requires Cloudflare deployment, not another PC producer install.

The public Worker wraps D1 in `readOnlyDatabase`, which accepts SELECT and rejects WITH. The one-query public reader must start with SELECT; do not weaken the guard. Regression must exercise the actual PC SQLite producer through this existing wrapper, not only an unwrapped DB fixture. Actual selected release, journal finalization, next Task run, SQLite output, D1 readback, public API and desktop/mobile rendering remain distinct evidence stages. Source/CI success alone does not finish #1980.

Actual browser acceptance is `node tests/functional-provider-production-ui-readonly.mjs` with existing Playwright/browser tools. It reads real Production responses, checks desktop hover and mobile first-touch open/second-touch close, validates the displayed counts/time against that viewport's actual response and saves bounded public screenshots/JSON. No mock, fixed NORMAL total or new Workflow is used. If executed from a temporary browser package directory, copy the exact Git Blob bytes and verify the recorded script SHA256. Real mobile testing exposed synthetic mouse-enter followed by click closing the popup immediately; use mouse-only pointer hover and retain touch click, outside dismissal and keyboard controls. This UI-only fix requires web deployment, not another Native install.

At 2026-12-07T01:56:27.467Z, candidate read-only execution on real PC SQLite attested 37 method pairs (35 unique hosts), API 6 NORMAL/1 FAILED/0 PARTIAL/8 UNKNOWN and HTTP 16 NORMAL/0 FAILED/1 PARTIAL/5 UNKNOWN. This is candidate evidence, not installed/public counts. The old representative assessments below must not be presented as current functional health.

Date: 2026-12-06 KST  
Work branch: `fix/1980-functional-provider-counts-20261206`  
Pull request: [#2039](https://github.com/ansqhd5774-Choi/zgmini/pull/2039)  
Parent issue: [#1980](https://github.com/ansqhd5774-Choi/zgmini/issues/1980)

## 1. Final objective

Establish the complete active operating inventory of API and HTTP/file sources, then determine whether each source delivers its required website function. A source is NORMAL only when current evidence connects its required role to the intended data, successful parsing/storage, calculation where applicable, and the persisted/public output. HTTP 2xx alone, a calendar READY flag, host co-occurrence in a collection run, an old stored file, or a prior successful cycle is insufficient by itself.

The final report must independently state for API and HTTP:
- all sources found and the completeness attestation for the inventory;
- active operating total;
- irrecoverable removals (only after verified retirement evidence);
- owner-policy exclusions and replacements, separately from irrecoverable removals;
- NORMAL, PARTIAL, FAILED, UNKNOWN counts;
- final website display normal/total and the observation time.

API and HTTP are method classes. A mixed host can appear once in each class, but must be deduplicated in any cross-method union. A candidate is not active; a user-policy exclusion is not an irrecoverable deletion.

## 2. Reuse these verified paths; do not repeat completed work

| Path / evidence | What was actually proved | Reuse rule / boundary |
|---|---|---|
| PC collection-event inventory, [#6074](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6074) | 8,799 collection rows and 4,657 endpoint rows were parsed; no truncation/parse errors; 31 observed hosts and 101 fingerprints in the 14-day evidence window | Reuse the protected receipt as historical observation evidence. It is not the complete active roster and does not include every parent-process/independent collector. |
| Exact route/fingerprint join, [#6077](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6077) | 31 hosts / 101 fingerprints; exact method/path candidate match 20/101; TreasuryDirect XML and API path distinction confirmed | Reuse exact matches only. Do not treat a host-family match or fingerprint count as an independent provider count. Keep the remaining paths unresolved until source code and role evidence match. |
| Paid MarketParquet source and integrity, [#6078](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6078) | Stock/ETF raw and projection receipts with hashes verified for the recorded latest data; paid theme and breadth are the approved route | Preserve paid MarketParquet. Do not retire or downgrade it while removing the obsolete GMH residue. |
| Functional evidence bundle, [#6080](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6080) | 11/11 requested evidence files read; 34 evidenced hosts after adding three independent collectors; representative results recorded | Reuse per-source receipts and their stated limits. Do not promote job-level co-occurrence to exact source-to-output lineage. |
| Breadth constituent provenance, [#6084](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6084) | Exact GitHub fingerprint matched; a 503-member universe and 501-member SUCCESS run at 99.60% were verified | Reuse only for the breadth-universe role and its recorded run/date, not every use of raw.githubusercontent.com. |
| Scheduled-task inventory, [#6085](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6085) | 16 scheduled tasks, 8 enabled and 8 disabled; active legacy GetMarketHistory task identified | Use as the baseline task list, then reconcile parent-process launches and independent collectors. It is not the complete provider inventory. |
| Strict evidence reconciliation, [#6104](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6104) | Candidate scope 15 API-used / 22 HTTP-used (two mixed); strict linked proof remained API 1 NORMAL / 1 FAILED / 13 UNKNOWN and HTTP 9 NORMAL / 2 FAILED / 11 UNKNOWN | Reuse the strict classifications as a conservative evidence baseline, not as final denominator or public counts. |
| GMH retirement boundary, [#6105](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6105) | Dedicated narrow one-shot TaskScheduler retirement route required; existing MarketParquet retirement helper explicitly protects a different task | Never retarget or weaken the protected helper. GMH remains an active failed runtime item until exact task disable and readback proof; then classify it REPLACED, never UNRECOVERABLE. No source/archive/database deletion is authorized. |
| Web UI baseline, [PR #2037](https://github.com/ansqhd5774-Choi/zgmini/pull/2037) | Merged production browser readback CI: Node, CodeQL, browser UI, Secret Scan all SUCCESS; the last recorded Production result at 17:20 KST showed API 13/14 and HTTP 28/31 button labels with public API HTTP 200 on PC/mobile | Reuse as historical UI baseline only. It is not a current live reading; popup contents were not verified in that baseline. |
| Existing PC verdict and web projection, [#1961](https://github.com/ansqhd5774-Choi/zgmini/issues/1961), [#1983](https://github.com/ansqhd5774-Choi/zgmini/pull/1983) | Existing `communicationVersion=1` PC state and `PC_COMMUNICATION_STATE_V1` projection path implemented; existing snapshot writer reads back what it wrote | Do not recalculate transport status in the functional inventory. Keep the existing PC warning path separate from the role/output functional score. Do not reinstall the PC warning module. |
| Core registration, [#6091](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6091) | `WRITER_NATIVE_CORE_REGISTERED` only | This is not an end-to-end Writer B installation proof: result says `runtimeVerified=false`, `protectedStateUnchanged=UNVERIFIED`, and `workflowEnabled=UNVERIFIED`. Require the complete Writer B receipt and post-install readback before claiming installation. |

## 3. Execution phases and acceptance gates

### Phase A — close the active inventory (no provider calls)

1. Reuse #6074/#6077/#6085/#6104 protected results and exact source-code mappings.
2. Enumerate every active scheduled task and independent collector. Include parent-process work that bypasses the child collection wrapper (the paid MarketParquet path is a known example).
3. Match each active source by method + host + exact path/fingerprint where available, and by owning collector/role. Keep source families, file downloads, API calls, MCP calls, and local-only inputs distinct.
4. Mark each registry row ACTIVE, CANDIDATE, RETIRED/REPLACED, RETIRED/OWNER_POLICY, or RETIRED/UNRECOVERABLE. Require explicit source-owner and runtime proof for retirements.
5. Produce separate API, HTTP, mixed-host, and unique-host counts. Add an inventory completeness attestation listing the reconciled registries and any uncovered execution boundary.

**Gate A:** no unclassified active task or independent collector; every discovered route is either mapped, explicitly optional/non-provider, or listed as unresolved. Do not set `inventoryComplete=true` while any known execution boundary is unexamined.

### Phase B — link functional roles to evidence

1. Define each source's required roles from the real consumer code, not from observed host traffic.
2. For every role, join a current receipt to the expected input artifact, parser/validation result, durable storage identity/hash, calculation result, and output key/readback where applicable.
3. Preserve publication date, observation time, source vintage, valid-through policy and output generation separately. Do not use file modification time as a substitute for source date.
4. Separate required and optional roles. A successful optional role cannot mask a failed required role; a failed optional role cannot mark an unrelated required output as failed.
5. Keep PARTIAL distinct internally from transport FAILED. An absent/stale/unlinked receipt is UNKNOWN, not FAILED or NORMAL.

**Gate B:** every required role for every active source has a current evidence chain or a specific unresolved reason. Reuse old receipts when their data vintage and validity are still current; otherwise wait for the normal scheduled cycle or use an existing read-only receipt path, never force a provider refresh just to improve counts.

### Phase C — correct defects and retire only proven obsolete dependencies

1. Reconcile each FAILED/PARTIAL item against current source code, raw evidence and consumer output.
2. Repair only the owning parser, adapter, mapping or storage edge. Keep communication failures separate from parsing, calculation, quota, storage and publication failures.
3. For GMH, complete [#6105](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6105) exact-target preflight, backup, one-shot disable and unchanged-definition readback. Verify paid MarketParquet output continuity before and after. Do not delete archives, SQLite/D1 history, source files or unrelated tasks.
4. Record recoverable, replaced, owner-policy excluded and irrecoverable outcomes separately; an item can only be counted as irrecoverably removed after exact verified retirement and proof that it cannot be recovered/used.

**Gate C:** each failure has an owner, root cause, action, and post-fix evidence; no protected task/provider was changed; no unverified deletion is counted.

### Phase D — validate the aggregator and its caller

1. Feed the reconciled registry and role receipts into `summarizeFunctionalProviders`; never hand-maintain denominators in the production caller.
2. Extend tests for registry completeness, parent-process collectors, method overlap, duplicate host/role, source vintage expiry, valid publication freshness, required vs optional role, PARTIAL vs FAILED, conflicting receipts, missing receipts and retirement proof.
3. Add a deterministic read-only integration fixture from the real protected receipt shapes. Ensure private URLs, tokens, endpoint details and raw rows cannot enter the public response.
4. Verify the public count schema preserves existing API keys and `normal/failed/unknown/total` fields. Do not map PARTIAL into transport failure internally; keep the distinction in diagnostics and map only at the approved public boundary.
5. Keep PR #2039 Draft until A–D pass and the evidence adapter/caller is actually connected. A passing unit test or a static inventory constant is not a production implementation.

**Gate D:** all tests pass on the exact PR HEAD; complete active inventory is independently attested; all aggregates reconcile arithmetically; no unknown is silently changed to normal.

### Phase E — existing writer, deployment and end-to-end readback

1. Reuse the established Writer B preimage/effect/installation receipt contract. Start with exact current preimage and effect hashes; if BASE_HEAD_DRIFT occurs, make a new read-only preimage request and rebind the same intended effect. Do not retry an old failed claim or duplicate an installation request.
2. Wait for the approved Core idle/preflight window. A deferred/blocked install is not a failure of the functional code and must not be bypassed with a forced start or weaker lock.
3. After installation, verify terminal result JSON/TXT, actual installed source SHA, protected state unchanged and workflow enabled. Then verify the local functional snapshot and D1 write/readback identity.
4. Use the existing Git Integration/Production browser verification route. Read the public endpoint, inspect the existing button label and open the popup on desktop and mobile, and compare displayed API/HTTP normal/total and timestamp to the exact same stored aggregate.
5. If any stage is unavailable, retain the prior public value and report UNVERIFIED; do not publish guessed counts.

**Gate E:** exact local → D1 → public API → desktop UI → mobile UI values and timestamps match. Production change is complete only after this readback.

## 4. Safety and non-goals

- No new provider, provider call, schedule, collector, Controller, database schema, public endpoint, public host/path disclosure, or forced refresh just to complete inventory.
- No bulk source/task/archive/history deletion.
- No change to the approved paid MarketParquet route or the existing PC warning behavior.
- No synthetic successful history, fabricated recovery, or fixed denominator such as 14/31.
- Do not interpret Core collection COMPLETE, HTTP 200, Writer registration, CI PASS, or browser page HTTP 200 as proof that every provider role or public count is correct.
- Preserve the existing aggregate-only privacy boundary and UI design.

## 5. Final report contract

Report these independently for API and HTTP: discovered and attested complete inventory count; ACTIVE count; irrecoverable removal count; owner-policy exclusions; replacements; NORMAL; PARTIAL; FAILED; UNKNOWN; and Production UI NORMAL/TOTAL with timestamp. Also report mixed-provider intersection and unique-host union so totals cannot be accidentally added twice.

No final totals are valid until Gate A and Gate B are satisfied. Until then the known 15 API / 22 HTTP-used scope and 13/14 API / 28/31 historical UI reading remain explicitly provisional/historical, not current final values.


## 6. Phase A preliminary result — active scheduled-task reconciliation (2026-12-07 review)

Protected source receipt: [#6085 operating inventory](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6085), result `pc-process-inventory-47621601964-1-operating.json`, observed 2026-12-06 07:12:08 UTC (16:12:08 KST). `PROCESS_INVENTORY_COLLECTED`, taskStatus=OK, serviceStatus=OK, operationalWrites=0, providerCalls=0, d1Writes=0, automaticRetries=0. The snapshot recorded 415 total processes, 72 selected processes and 16 scheduled tasks. Process list was truncated; importantly `commandLinesCaptured=false`. Therefore task names and states are confirmed for that observation, but their actual registered actions/arguments are NOT confirmed by this artifact. This is a historical 2026-12-06 snapshot, not a fresh 2026-12-07 runtime read.

### 6-A. All 16 tasks in the recovered snapshot

| Task | Recorded state | Reconciliation result |
|---|---|---|
| ZGMINI-Migrate-Resume-20261015 | Disabled | Not active; retain as disabled record |
| ZGMINI-Migrate-To-E-20261015 | Disabled | Not active; retain as disabled record |
| ZGMINI-PC-Breadth-R10V9-Publication | Ready | Active task; registered action not recovered |
| ZGMINI-PC-Breadth-R10V9-Shadow | Ready | Active task; registered action not recovered |
| ZGMINI-PC-CNN-Minute | Ready | Active task; repository W06 minute candidate is explicitly `SOURCE_CANDIDATE_NOT_APPROVED`; cannot assume it is this task's installed action |
| ZGMINI-PC-Configured-Themes | Ready | Active task; exact installed action and overlap with Local-Core configured-theme lane not recovered |
| ZGMINI-PC-GetMarketHistory-ETF | Ready | Active legacy GMH task; last recorded R181 STOP/HTTP400, rawStored=0, publicWrites=0 in #6099; exact disable remains pending under #6105 |
| ZGMINI-PC-Local-Core | Running | Source path mapped statically to existing `install-local.mjs` launcher → `local-cycle.mjs --publish`; actual installed task XML/action was not captured in #6085 |
| ZGMINI-PC-Local-Korea | Ready | Source path mapped statically to existing `install-local.mjs` launcher → `local-cycle.mjs --publish --korea`; actual installed task XML/action was not captured in #6085 |
| ZGMINI-PC-MarketParquet-ETF | Disabled | Do not infer MarketParquet is inactive: Local-Core calls the approved paid collector directly |
| ZGMINI-PC-Theme-Biotech | Disabled | Retain disabled record; do not count as active |
| ZGMINI-PC-Theme-Data-Center-Power | Disabled | Retain disabled record; do not count as active |
| ZGMINI-PC-Theme-Nine-R47-Private | Disabled | Retain disabled record; do not count as active |
| ZGMINI-PC-Theme-Nine-R54-Public | Disabled | Retain disabled record; do not count as active |
| ZGMINI-PC-US-Breadth-R1 | Ready | Active task; no exact installed action or current consumer/output role is yet matched |
| ZGMINI-PC-Writer | Disabled | Retain disabled; do not reactivate as a recovery shortcut |

Snapshot arithmetic: 8 Ready/Running and 8 Disabled. These are task states only, not API/HTTP source counts.

### 6-B. Source-code paths established without changing runtime

The repository's `scripts/pc-writer/install-local.mjs` constructs the two Local task launchers: Core invokes `local-cycle.mjs --publish` every five minutes; Korea invokes the same entrypoint with `--publish --korea` on its existing separate schedule. The recovered task names agree with those source-defined names. The actual task XML/action was not included in the process-inventory receipt, so this is source-defined mapping, not installed-action attestation.

For Core, `local-cycle.mjs` invokes or dispatches several source families from the parent process before and around the child `collect-local.mjs`:
- paid MarketParquet daily current collection, paid theme cycle, and paid breadth cycle;
- the existing local collection child and release-calendar collection;
- Supply R10 auxiliary collection and its shadow benchmark refresh;
- further existing local publication/research hooks governed by their own enabled/quota gates.

This proves a critical coverage gap in the old collection-event wrapper: not all Core-origin provider calls are necessarily observed by the child `collect-local.mjs` fetch wrapper. In particular, parent-process MarketParquet acquisition must be sourced from its own existing receipts and source code, not inferred from the 14-day child wrapper host roster.

`ZGMINI-PC-MarketParquet-ETF` is Disabled as a Task Scheduler task, while paid MarketParquet is still called by Local-Core. Do not mistake the disabled standalone task for the paid data source being disabled.

### 6-C. Active-task gaps that remain open

1. Obtain an approved read-only task XML/action readback for the active R10V9 Publication, R10V9 Shadow, CNN-Minute, Configured-Themes and US-Breadth-R1 tasks, or an existing protected receipt that records exact action, arguments, launcher and entry-file SHA. The current #6085 JSON cannot supply this because command lines were not captured.
2. For each recovered action, trace launcher → script entry → provider call sites → role/consumer → durable artifact/output. Do not map by task title alone.
3. Compare the standalone R10V9/US-Breadth-R1 tasks with current Local-Core R2 paid breadth path to identify active overlap, shadow-only purpose, or obsolete residue. Do not disable any task on inference.
4. Compare Configured-Themes task action with the current Local-Core registered theme cycle. Distinguish a genuinely independent schedule from a duplicate/legacy task.
5. Compare CNN-Minute task action with the repository candidate builder. Since the builder explicitly labels itself not approved, do not treat it as installed-action proof.
6. Refresh the task-state snapshot only through an already approved read-only inventory operation when the next required PC evidence step is available. Do not manufacture a new operation name or use an install/disable route for a read.

**Phase A status:** partial. Recorded task inventory is complete for its 16-row snapshot (8 Ready/Running, 8 Disabled), but the execution boundary is not closed because command lines/actions were omitted and independent/parent collectors still need exact role matching. `inventoryComplete=false` remains mandatory. No source removal, provider request, schedule change, task mutation, DB write, D1 write or production update was performed by this reconciliation.


### 6-D. Read-only task probes submitted; admission correction

The first two probe submissions (#6195/#6196) were malformed because their requestId values included a non-UUID prefix. Both failed at the request validator with `REQUEST_SCOPE_INVALID` before the operating-PC read-only collector ran. This was a request-format error, not a Task Scheduler or source failure. No operating task was read or changed by those failed attempts.

Corrected requests now use the canonical UUID requestId format and existing allowlisted probe names:
- [#6201 CNN minute cadence read-only](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6201), requestId `8b7e2d91-6c34-4e8d-9a1f-202612070001`, run `47665347863`; acknowledged RECEIVED. Operating process snapshot was still in progress at the last poll; no result has been recovered.
- [#6202 GMH/MarketParquet fixed source fingerprint read-only](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6202), requestId `a4c15f80-2e76-4b3f-8d92-202612070002`, run `47665351106`; acknowledged RECEIVED. Operating process snapshot was still in progress at the last poll; no result has been recovered.

The W06 probe is already an explicit allowlisted `w06-cnn-task-cadence-readonly` probe. Its output is fixed-shape and redacted: it can report intervals, enabled/state, action kind, CNN literal presence and recent/next run evidence, but does not expose XML, action arguments, paths, principal or environment. A 60-second trigger/literal is not proof of natural execution or successful output.

The existing `marketparquet-task-source-readonly` probe is fixed to the existing MarketParquet Task fingerprint contract. It does NOT directly fingerprint GMH (the source reader exports a fixed MarketParquet task constant). Do not claim it proves GMH action identity or treat it as sufficient for #6105; a dedicated exact-GMH fingerprint probe is still required. It is useful only to confirm the protected MarketParquet Task remains distinct and must not be retargeted.

### 6-E. Exact action inventory gap and dedicated probe request

[PC-control #6200](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6200) tracks a narrowly scoped fixed-allowlist read-only fingerprint for all eight active tasks. It must return only hashes, safe action kind, approved-root class, extension/basename, launcher SHA and file SHA; never raw command lines, XML, arguments, full paths or account data. It must perform no task launch/change, provider request or DB/D1 operation.

Until #6200 supplies exact action/launcher fingerprints, the five unverified active task actions remain UNKNOWN. The corrected #6201/#6202 requests are probe-admission evidence only until their terminal JSON/TXT and readback are recovered.


### 6-F. Correction — weekend freshness is not a collection fault

The prior wording that called out `recentTenMinutesCount=0` as a CNN freshness concern was too strong. The cadence probe ran at 2026-12-06 15:12 UTC = 2026-12-07 00:12 KST, while the U.S. market was closed (Sunday, 2026-12-06 local market date). The last stored CNN observation at 2026-12-05 08:57 UTC is a Saturday observation. No new market observation during the weekend is not, by itself, late data or an incident.

Reclassify:
- 526/526 retained HTTP checks are VERIFIED, status 200, with no 429, 5xx or fetch failures in that stored sample.
- `recentTenMinutesCount=0` and no Saturday-to-Sunday fresh market point: **EXPECTED / MARKET CLOSED**, excluded from provider/API failure counts and excluded from stale-feed alerts during the closed market window.
- Do not expect a new market sentiment point on a closed day unless the source's published update policy explicitly promises weekend refresh.
- Resume freshness SLA evaluation at the next valid market/source update window, not during the weekend.
- `lastTaskResult=1` is a separate scheduler outcome requiring its own run/receipt semantics. Do not equate it with a failed HTTP request, and do not count it as a provider fault without the actual CNN run receipt and source response evidence.
- The one-minute Task trigger and its recent scheduler timestamp prove task scheduling metadata, not that every tick must produce a new market observation.

The current source path (`local-cycle.mjs --cnn-minute` → `collect-local.mjs --cnn-minute` → `run-local.mjs --cnn-minute --publish`) still needs the next valid market-window run receipt to demonstrate an end-to-end fresh observation and publication. This is a positive validation checkpoint, not a weekend incident.

This correction supersedes any inference in 6-D or the initial 2026-12-07 progress note that recentTenMinutesCount=0 is itself evidence of a current CNN collection defect.


## 7. Corrected runtime classification and count safety (2026-12-07 review)

### 7-A. Actual CNN Task observation — separate market freshness from task execution

Read-only operating evidence: [#6201](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6201), run `47665347863`, observed at `2026-12-06T15:12:03.330Z` (Sunday U.S. market date / 2026-12-07 00:12 KST).
- CNN-Minute: enabled=true, Ready, 60-second repetition, lastRunUtc `2026-12-06T15:12:01Z`, lastTaskResult=1, actionKind=SCRIPT_HOST, cnnMinuteLiteral=false, infoAvailable=true.
- CNN HTTP-check history: 526/526 VERIFIED with HTTP 200, 0 HTTP 429, 0 HTTP 5xx, 0 fetch failures; most recent persisted check `2026-12-05T08:57:15.400Z`. This is historical HTTP-check evidence, not the result of the final 12/6 task execution.
- Task Scheduler operational event channel 322 is disabled; ignored-launch count is null (unknown), not zero. The result does not expose the exact installed action arguments or launcher path.
- The actual market data observation window was closed on Sunday. No new market score point over the weekend is EXPECTED and must not be counted as a provider outage, missed market publication, or stale-feed incident. Preserve the last valid value.

**Separate unresolved fact:** `lastTaskResult=1` is a non-zero Task Scheduler result for the most recent task execution. It is not itself proof of an HTTP/API failure, but it is also not a successful task completion. The actual child receipt and exact installed action are missing. Thus record:
- market freshness during closed market: EXPECTED / NOT AN INCIDENT;
- historical HTTP sample: 526/526 VERIFIED/200 for the recorded sample;
- most recent task execution outcome: NONZERO / ROOT CAUSE UNKNOWN;
- current provider transport state after the last recorded check: UNKNOWN until an exact run receipt is obtained.

The CNN source path in current code is `local-cycle.mjs --cnn-minute --publish` → `collect-local.mjs --cnn-minute` → `refreshPublicFeeds` / `observeCnnCollector` → `run-local.mjs --cnn-minute --publish` → local saved archive/current publication → D1 CAS/readback. The minute collector attempts the existing CNN graph source when due; it records the actual HTTP outcome separately from whether the source has published a new observation. An unchanged weekend source observation may leave the prior verified point in place. This is not an HTTP failure. A source regression or collection gap is a separate application-level outcome; a valid stored output can still be published.

In the current code, the final child may still exit 1 when its final cycle/publication receipt is not exactly VERIFIED. The code offers multiple possible causes (collection outcome unknown/not verified, publication outcome unknown/not verified, archive backlog/conflict, etc.). Without the child receipt, no one cause may be declared. The Task action is only known as SCRIPT_HOST and the fixed event log is disabled.

Read-only source checks are now submitted:
- [#6206 CNN sidecar Git predicates](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6206), run `47667985457`;
- [#6207 CNN sidecar static guard](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6207), run `47667990084`.
At the time of this update, both operating snapshots are still in progress; no result has been claimed. These are source/guard checks, not task reruns or provider calls.

A source-level publication classification issue was also found: `publishCnnCurrent` can return `REMOTE_NEWER_PRESERVED` after validating and preserving a newer D1 row, while `publishCnnMinute` only accepts exact `VERIFIED` statuses and maps the preserved-newer outcome to `PARTIAL`; `run-local.mjs` then sets exit code 1 for any non-VERIFIED publication receipt. This is a reproducible source-level mismatch, **not yet proven to be the cause of the observed 12/6 Task result**. It is tracked separately in [#2060](https://github.com/ansqhd5774-Choi/zgmini/issues/2060), with tests/readback required before any operational deployment.

### 7-B. #2039 aggregation correction — never call PARTIAL FAILED

The existing candidate model used to merge `PARTIAL` into public `failed` because the current public schema has no partial field. This is ambiguous and could make a partial input appear to users as a transport outage.

Corrected in the #2039 work branch:
- `PARTIAL` stays separate from `FAILED` in internal API and HTTP counts.
- When any active source is PARTIAL, the current public `normal/failed/unknown/total` schema cannot represent the state unambiguously; `publicCounts=null` and `publicCountsSuppressedReason=PARTIAL_NOT_REPRESENTABLE_IN_CURRENT_PUBLIC_SCHEMA`.
- No partial source is silently counted as a transport failure or unknown.
- Once the public schema/UI explicitly supports PARTIAL, a separate field can be added with backward-compatible rendering. Until then do not publish misleading counts.

Regression test now asserts that a PARTIAL HTTP source leaves FAILED at 0 and suppresses the public count rather than appearing as FAILED. Exact-HEAD CI remains the acceptance gate.

### 7-C. Counting and fault rules from now on

1. Market closure/holiday: no new market point is expected; retain last valid point and suspend source-data freshness failure until the next scheduled market/source publication window.
2. HTTP health-check history: count only the observed attempts and their actual HTTP outcome. Never treat historical HTTP 200 as proof of a later run.
3. Task last result: scheduler/process outcome only; 0, non-zero, or running sentinel must be interpreted separately from provider transport and data publication.
4. Provider transport: only exact HTTP/network/timeout/quota evidence for the mapped host/path.
5. Functional output: require exact run receipt through parse/store/calculation/D1/public API as applicable.
6. Unknown: absent receipt, disabled event logging, unlinked host/role, or expired evidence stays UNKNOWN; never zero-fill or classify as failed without proof.
7. Cross-method totals: count mixed providers once in each API/HTTP view and once in unique-host union.

No Task, schedule, provider, SQLite, D1, source archive or production UI was changed by this review. No provider calls or data backfills were made.


### 6-G. Fixed active Task action fingerprint implementation — CI gate pending

Dedicated PC-control implementation is now in [PR #6263](https://github.com/ansqhd5774-Choi/zgmini-pc-control/pull/6263), branch `feat/6200-fixed-task-action-fingerprints-20261207`, latest observed HEAD `301bd20b785643c342ab6d554397564758111864` (Draft / open / unmerged). It extends the existing operating read-only request with one exact probe value, `active-task-action-fingerprints-readonly`, and a built-in eight-task allowlist. The caller cannot choose a task, path, command or file.

The result projection includes only task name/state/enabled, trigger/repetition summary, last/next run and LastTaskResult, safe action kind, Task XML/action tuple SHA-256, and an approved-root class / extension / basename / file SHA fingerprint. It suppresses file hashes for OUTSIDE/unreadable cases. Task/file contents, XML, command line, raw arguments, full path, working directory, principal, credentials and environment are not serialized. Files have a 1MiB cap, ancestor reparse-point checks, and double-read length/time/hash consistency. Missing or ambiguous source paths remain non-PASS.

Tests cover fixed eight names, caller injection rejection, secret/raw-field non-disclosure, outside-root source handling, partial multi-action result, and zero side effects. Workflow path filters include the helper and test. **The first Windows CI run on pre-correction commit `222fe197...` failed two tests** (outside-root SHA projection and invalid test SystemRoot fixture). Both have been corrected in later branch commits, and the PowerShell query was rewritten as a raw fixed script to remove double-escaping/quoting risk. The latest PR HEAD is `301bd20b785643c342ab6d554397564758111864`; no CI runs for that latest SHA were returned at the time of this plan update.

Therefore:
- source implementation exists, but is NOT accepted/operational yet;
- do not submit the PC operating probe until exact-HEAD Windows tests, privacy/negative tests and all required source CI pass;
- after CI passes, use one new, unique read-only operating request and require terminal PASS + exact JSON/TXT pair readback + zero operational/provider/SQLite/D1/task writes;
- even a complete action fingerprint is inventory evidence only. It is not proof that the provider completed its role or produced current website output.

## 8. Revised execution priority (2026-12-07; supersedes conflicting earlier gates)
- Run A/B in parallel. Reuse 35-host candidate inventory (15 API, 22 HTTP, 2 mixed) and #6074/#6077/#6078/#6080/#6084/#6104 receipts. Accept existing role-specific functional output proof where sufficient; investigate only unresolved roles. No universal intermediate-artifact requirement.
- #6263 merged; #6269 recovered eight task action fingerprints with PARTIAL launcher coverage. #6276 is separate and must not block unrelated provider verification. Do not repeat successful probes. Task metadata is not provider health.
- Market closure, holidays and scheduled release gaps are expected. Use source-specific due windows. Separate transport, functional output and scheduler outcomes.
- Repair only proven defects; distinguish replacement, policy exclusion and irrecoverable deletion. Protect paid MarketParquet.
- Report NORMAL/TOTAL even with PARTIAL or UNKNOWN once denominator is attested. Preserve separate statuses and legacy public transport semantics. Do not suppress the entire internal count because of one partial source.
- Reuse Writer B and approved browser verification; no unnecessary reinstall, new probe or forced collection.
- Next deliverable: provider-by-provider evidence table (source, method, intended output, last verified observation, status, missing evidence only), then reconcile active denominator, repair proven failures and wire actual aggregation. Provisional counts must be labeled.

## 9. Existing receipt reconciliation (historical observations 2026-12-06, not live public counts)
Reused private receipts #6077, #6080, #6084, #6099, #6104. No provider calls. Role-specific stored output is sufficient for provisional functional evidence, not proof of public deployment.

| Method | Host | Provisional state | Evidence / remaining gap |
|---|---|---|---|
| API | api.census.gov | NORMAL | #6077 exact growth routes 200, growth job COMPLETE, matching checkedAt, growth score READY |
| API | data.financialresearch.gov | NORMAL | #6077 exact credit route 200, same check timestamp, 66 stored rows and credit READY |
| API | markets.newyorkfed.org | NORMAL | #6077 exact rates route 200, same check timestamp, 67 stored rows and rates READY |
| API | production.dataviz.cnn.io | NORMAL | #6077 exact route 200, matching successful fear-greed feed stored; weekend not failure |
| API | data-dbg.krx.co.kr | NORMAL | #6077 exact Korea routes 200 and matching successful Korea stored receipt |
| API | api.stlouisfed.org | PARTIAL | macro success, 67 stored rows; consumption PARTIAL, inflation role attribution outstanding |
| API | apps.bea.gov | PARTIAL | exact core-PCE feed success, consumption PARTIAL |
| HTTP | data.bis.org | NORMAL | #6077 exact bisDsr/bisTc 200, matching COMPLETE jobs and 66 rows each |
| HTTP | fred.stlouisfed.org | NORMAL | #6084 PCEC96 238 and DPCERA3M086SBEA 814 rows; consumption input stored; downstream domain failure separate |
| HTTP | www.treasurydirect.gov | NORMAL | #6077 exact file route and treasury calendar READY |
| HTTP | www.eia.gov | NORMAL | #6077 EPM calendar READY; #6080 EIA stocks and four petroleum series STORED |
| HTTP | www.federalreserve.gov | PARTIAL | #6077 three calendar roles READY, macro job success but host-specific macro attribution outstanding |
| HTTP | www.newyorkfed.org | PARTIAL | #6080 GSCPI STORED; #6077 calendar SOURCE_FAILED; retain failed role explicitly |

Provisional reconciliation against #6104: API 15 = 6 NORMAL, 2 PARTIAL, 1 FAILED, 6 UNKNOWN; HTTP 22 = 13 NORMAL, 2 PARTIAL, 1 FAILED, 6 UNKNOWN. These are historical functional-evidence classifications, not current public counts or confirmed active denominator. No irrecoverable deletion confirmed. Remaining API unknown: BLS, EarningsAPI, OFR already resolved (exclude), SEC, ECOS, Wikipedia, Treasury API; actual six are BLS, EarningsAPI, SEC, ECOS, Wikipedia, Treasury API. Remaining HTTP unknown: MarketParquet raw, Census CDN, DOL, World Bank, SEC, S&P Global. NYFed calendar failure and SF Fed format failure remain actionable; GMH retirement candidate remains active until verified disable. Do not classify partial as transport failure.

## 10. Remaining twelve representative workflow assessments
Reused inventory document at 7b17da72efc09e0c6ca90a3cb8b26ccc88e7ae00 and #6077/#6078/#6084 receipts. Representative evidence is not all-role or live public verification.
| Method | Host | Assessment | Evidence |
|---|---|---|---|
| API | api.bls.gov | NORMAL | growth/employment READY, BLS linked workflow; job-level |
| API | api.earningsapi.com | NORMAL | exact 15 successful requests, earnings-display HTML stored |
| API | data.sec.gov | NORMAL | earnings COMPLETE and READY, optional frame 404 not whole provider failure; job-level |
| API | ecos.bok.or.kr | NORMAL | Korea successful collection and koreaFearGreed LOCAL_READY; job-level |
| API | en.wikipedia.org | NORMAL | exact earnings universe route and earnings COMPLETE/READY; job-level |
| API | www.treasurydirect.gov | NORMAL | exact API route and treasury calendar READY; joint workflow |
| HTTP | marketparquet.com | NORMAL | #6078 verified stock/ETF raw 6423/4102 rows latest Dec 4; representative raw workflow |
| HTTP | cdn.www.census.gov | NORMAL | exact historical CSV route and growth COMPLETE/READY; job-level |
| HTTP | oui.doleta.gov | NORMAL | employment READY, prior successful collection; job-level |
| HTTP | thedocs.worldbank.org | NORMAL | supply COMPLETE and commodities READY; job-level |
| HTTP | www.sec.gov | NORMAL | fundFlows COMPLETE, 66 rows and READY; job-level |
| HTTP | press.spglobal.com | PARTIAL | PIT READY Dec 4, prospective FAILED with zero calls; downstream not transport |

Combined with section 9: API 12 NORMAL / 2 PARTIAL / 1 FAILED / 0 UNKNOWN (15); HTTP 18 NORMAL / 3 PARTIAL / 1 FAILED / 0 UNKNOWN (22). All 37 candidate method-host pairs have representative assessments; not complete active inventory, not all-role proof, not current UI. Section 9 classifications retained, including FRED CSV NORMAL for stored input and Fed HTTP PARTIAL for unverified macro role. Do not conflate representative job-level evidence with exact source lineage. Next: reconcile active scope and repair/retire proven failures, then adapter and public verification. No provider calls or operating writes.

## 11. 2026-12-07 재개: 미확인 11개 실제 판정과 수정

API 8/14·HTTP 17/22는 집계 전달 구현의 결과이며 정상 종결 기준이 아니다. #1980을 재개했다. 정상 작업은 출처별 저장 검증에 연결하고, 미사용 여부가 확인되지 않은 공급자는 경고를 없애려고 삭제하지 않는다.

| 대상 | 실제 판정 및 조치 |
|---|---|
| BLS API | R6 고용 5개 그룹은 기존 발표 일정과 동일 RELEASE 성공 원장으로 검증한다. 물가 PPI는 전체 일정 2,474개를 1,000개 제한 때문에 무시하던 결함을 수정한다. 출처·발표일·쿼터·checkpoint 검사는 유지한다. |
| EarningsAPI | 기존 R30 검증기로 NY 날짜별 원본·14일 범위·실제 건수 일치를 확인한다. 비공개 목적을 유지한다. |
| FRED API | 소비 원본 저장은 성공했지만 2026년 10월 계산에 필요한 2025년 10월 CPS/CPI 공식 결측 때문에 PARTIAL이다. 통신 실패나 정상으로 바꾸지 않는다. |
| BEA API | 소비 수집이 PARTIAL이어도 해시와 22개 이상 BEA 입력 계열이 정상인지를 별도 검증한다. |
| KRX·BOK API | History DB 일자·실제 행 수·daily series·동일 일자 READY 계산 결과를 대조한다. 미국 Core job 시각을 대신 사용하지 않는다. |
| MarketParquet HTTP | 최신 미국 거래일 stock/ETF 원본 SHA·projection SHA·6,423/4,102개 행과 기존 소비 영수증을 재사용한다. 유료 연결은 유지한다. |
| Census CDN | 기존 CSV 차트 3개 계열과 저장된 공식 forward 발표 월·record hash를 대조한다. 과거 CSV를 매일 재다운로드하지 않는다. |
| DOL HTTP | 공식 2026-12-03 PDF의 `Thursday ,` 공백 때문에 발표일 검사가 실패했다. PR #2072에서 쉼표 앞 공백만 정규화했다. 다른 날짜·요일·연도는 계속 거부한다. |
| GitHub HTTP | 최신 거래일 503개 구성 목록과 동일 거래일 SUCCESS·99.6% coverage 원장을 대조한다. |
| S&P HTTP | 최신 PIT 결과의 원본 발표 출처·event digest·현재 member hash·전체 역산 결과를 재검증한다. 별도 prospective benchmark 결측은 S&P 통신 실패로 판정하지 않는다. |

미사용 GMH 등록은 기존 실제 삭제·보관 결과를 재사용한다. 나머지 11개는 실제 소비 경로가 있어 삭제하지 않는다. 과거 원자료·계보는 보존한다.

공식 결측 근거: [BLS CPS 2025 shutdown 영향](https://www.bls.gov/cps/methods/2025-federal-government-shutdown-impact-cps.htm), [BLS CPI 2025 shutdown FAQ](https://www.bls.gov/cpi/additional-resources/2025-federal-government-shutdown-impact-cpi-faq.htm). 해당 월을 0·보간·전월 값으로 채우거나 산식을 바꾸지 않는다.

검증: 관련 회귀 48/48 PASS. Native 실제 파일을 fallback으로 한 6파일 overlay의 named import 및 읽기 전용 출처 검증 성공. 기존 Native에 없는 BLS 정상화 함수와 BFS 발표 증명 함수를 각각 기존 Main 모듈로 함께 제공한다. 운영 설치·새 수집·최종 D1/API 판정은 아직 미완료이며 소스 시험을 운영 완료로 보고하지 않는다. 설치 완료 뒤 본 절에 실제 요청과 결과를 추가한다.
