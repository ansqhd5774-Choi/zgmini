# #1980 API/HTTP functional inventory — execution plan and verified paths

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
