# #2028 execution order — 2026-12-07

## Current immutable work baseline
- Repository: ansqhd5774-Choi/zgmini
- Branch: codex/controller-ops-chart-time-window-2028
- HEAD: 28d4405ba995189c4c4ac0d6eb855f194150c17c
- Base main: fd05de86d1dd86e5ab072e622702552dcc221028
- GitHub compare: 83 commits ahead / 0 behind.
- Issue: #2028 OPEN. PR #2029 DRAFT/OPEN. No merge or Production deployment.

The prior execution sheet's 9c2ec baseline, 67% estimate and "all four current checks pending" are obsolete. Do not reuse them as current evidence.

## 1. Reuse, do not rebuild
- Pure window contract: lib/chart-time-window-r1.mjs (day/instant parsing, calendarDay, buildWindow, prepareSeries, projectWindow, periodDelta).
- Shared display renderer: lib/calendar-score-display-window-r1.mjs.
- READY economic adapters: lib/economic-ready-calendar-display-r1.mjs plus 11 lib/economic-*-stored-display-r4.mjs modules.
- PARTIAL consumption: lib/consumption-accepted-display-window.mjs plus lib/economic-consumption-stored-display-r4.mjs; separate accepted headline and current-vintage curve.
- Breadth: lib/economic-breadth-calendar-display-r1.mjs (NY-session rules distinct).
- ETF: lib/etf-market-calendar-display-r1.mjs and lib/multi-market-calendar-display-r1.mjs.
- Korea Rev7: lib/korea-rev7-display-day-r4.mjs.
- Inflation R2 risk exception: app/inflation/inflation-r2-trend-display-r1.mjs plus worker/projection-builders/inflation.mjs and stored PIT tests.
- Existing renderer: app/market-fear-greed-chart.tsx / renderer. Numeric timeAxis is opt-in; existing categorical/session consumers cannot be switched globally.

## 2. What the Inflation reference actually proves
- The supplied /economic-indicators/inflation/ screen is economic Inflation (30-factor domain in compatibility row 01). Its headline uses verifiedEconomicInflationScore; inflationChartDisplay/backcast can supply chart-only current-vintage history. Backcast is explicitly CURRENT_VINTAGE_OBSERVATION_PERIOD_NOT_PIT and cannot become a headline or composite score.
- The separate /inflation/ screen is Inflation R2 risk (row 22). worker/projection-builders/inflation.mjs builds a 12-point calendar using prior complete month ends plus the actual asOfDate, recalculating from stored PIT data only (no live provider fallback). inflationR2VisibleTrend only remaps a future month-end label if it matches the READY current score exactly; otherwise it excludes the point. This is a special current-asOf evaluation contract, not generic flat carry.
- Consumption is also a distinct contract: a prior accepted 2026-09-01 headline can coexist with a current-vintage PARTIAL curve. Preserve the split. Never reweight the approved R5 weights to manufacture a current score.

## 3. Ordered work by proof boundary

### Stage A — finish route and producer lineage (no source/DB write)
1. Use docs/research/CHART_TIME_WINDOW_COMPATIBILITY_20261206.md as the 30-group canonical inventory.
2. For each PARTIAL/PENDING row, trace actual active page/component → exact URL and query → API reader/key → stored projection/read model → producer/writer → source observation date / available date / stored timestamp / evaluation asOf → current test.
3. Mark the row VERIFIED only if the exact data and display path are connected and its contract has a passing test. A discovered route or a synthetic fixture is not route-level VERIFIED.
4. Distinguish rows with a special correct asOf-evaluation model (Inflation R2), market sessions (CNN/ETF/breadth), current-vintage Backcast (economic Inflation), partial accepted display (consumption), quarterly fiscal/financial values, provisional latest values (stagflation/theme), and dated event/news observations (Iran).

### Stage B — define each stream's legitimate display boundary
1. Daily/weekly/monthly/quarterly/intraday/fiscal/event streams retain distinct units and date semantics. Do not coerce quarterly or event points into daily observations.
2. Use actual API/source availability and source-identity evidence. No release/closed session can be VERIFIED only when supported by existing source contract; otherwise UNKNOWN.
3. Source failure, expired stored response, explicit null, no current release, and no data are separate states. Unknown cannot be promoted to VERIFIED_HOLD.
4. Current-vintage and historical PIT points cannot be merged unless method/source/version matches for every displayed endpoint. Display metadata never overwrites source points.
5. Period comparison endpoints must use the same permitted vintage and actual boundary. If an endpoint is unavailable, show no comparison, not an estimated delta.

### Stage C — bounded implementation and tests
1. Integrate only the group whose route, source state, point/period semantics and consumer are verified. Reuse shared display adapters; no per-feature duplicate timer/route/collector.
2. Preserve existing normal Area line, gapGuides, lineSegments, extrema and actual-point tooltip/inspection. Retention geometry is additive; never use dummy data to bypass zero/one point guards.
3. Preserve CNN 1D 24-hour session, separate ETF market holidays/session calendars, Korea KST, theme provisional segment, stagflation confirmed/provisional split, fiscal periods and Iran publication timestamps.
4. Add fixture coverage for 0/null/missing, actual 0 score, no data/one point, old last observation, exact day/month/leap boundary, official gap, source failure, unknown status, mobile/desktop pointer date, period changes and immutable source arrays.
5. Run focused existing unit tests per row. Then reuse tests/dashboard-history-browser-r5.mjs and its existing CI Browser harness. Do not add workflow or global gate.

### Stage D — actual runtime proof and close
1. Distinguish fixture, repository source, PC Runtime, stored local/D1 readback, API result, deployment and Production UI evidence.
2. Actual PC/Production API/storage and PC/mobile screenshots must use the existing approved ZGMINI operational route, not Browser Use or ad hoc direct DB fetch.
3. Keep #2028 OPEN and #2029 Draft until all 30 row outcomes, relevant route tests, runtime/source readback, and actual user-visible result are proven.
4. No merge, deployment, D1/SQLite write, provider request, schedule change, TTL change or score calculation change as part of this plan alone.

## 4. Exact HEAD verification — 28d4405ba995189c4c4ac0d6eb855f194150c17c
- Node.js CI: PASS — run 47770387266.
- CodeQL: PASS — run 47770387327.
- Secret Scan: PASS — run 47770387361.
- Browser UI: COMPLETED WITH FAILURE — run 47770387340. Step 12 "Verify Production first-party JavaScript assets with read-only Chromium" failed. The job log endpoint returned BlobNotFound; exact cause and relation to #2028 remain unverified. Do not mark this workflow PASS or classify that failure as a chart regression.
- Steps 8–11 and 13–27 completed PASS, including CNN 1D/stale session, dashboard period/newer snapshot, BEA read-only UI, touch/hover fixture, inflation checks, BLS gaps, risk responsive checks, theme visible day, axe and Firefox/WebKit. These do not erase the step-12 failure.
- R1 synthetic window fixture: 46/46 PASS. Compatibility simulation: 18/18 PASS. They do not test all 30 actual routes, live source availability, Production data or actual user browsers.
- Earlier unverified chart-axis change 63e1c401 was exactly reverted by 28d4405. Do not repeat that change.

## 5. Immediate next actions
1. Finish exact producer lineage on groups 13–17 (composite, CNN, NASDAQ, DOW, Russell) and groups 19–20 (sector/theme) using existing source and test files.
2. Complete risk groups 21–29 with exact route, per-domain producer and existing regression mapping. Keep Inflation R2's current-asOf PIT evaluation separate from economic Inflation's 30-factor Backcast.
3. Resolve status for group 30 Iran using active published route and existing source timestamp semantics.
4. Update the row status in the canonical compatibility ledger only from new direct evidence; then implement one bounded group at a time.
5. Re-run only tests affected by each code change; refresh exact-head CI status after changes.



## 6. Execution register refresh — 2026-12-07

The 30 analytical-group inventory and the 12 bounded execution units are different denominators. Use the compatibility ledger section 9 for the 30-group statuses and this section for the execution queue. Neither count is a Production completion count.

### Exact source state at refresh
- Main: `cfec773df58ecda97bef2e8a316a17c9595e3e96`.
- Work branch HEAD before this documentation-only update: `9c083f1564d1d7c10de1d1e9391a596178f9b1a0`.
- PR #2029 remains OPEN / DRAFT and is diverged (96 ahead / 6 behind, 43 files at this observation). Do not merge it as a whole; scope separation is still required.
- Rate-only out-of-plan change was removed from the branch; no force push/reset and no main/Production change.

### 12 execution units

| # | Work unit | State | Next required action |
|---:|---|---|---|
| 1 | Market breadth date equality | SOURCE MERGED | Reuse PR #2061 Main merge; verify approved Git Integration deployment and actual API/PC/mobile endpoint. No duplicate code work |
| 2 | Asset bubble R10 | EVIDENCE LIMITED | Reuse #6287 local status evidence and #6323 deployment probe. Both only provide SUMMARY_ONLY; exact D1 readback for `detail:asset-bubble:v1` not supported by the discovered read-only operation. Keep source/version/stored_at unverified and continue other independent work |
| 3 | Economic credit R2 | SOURCE + CI PASS, Production pending | Keep the verified historical weekly point separate from current headline. Branch regressions and Node/CodeQL/Secret are PASS; common Browser workflow failed at API_ONLY vs MATCH and production readonly job skipped. Do not claim Production and do not merge broad #2029 |
| 4 | Economic consumption R5 | SOURCE + FIXTURE/CI PARTIAL | Reuse commits `cde45918c61f8c9fde4f556c17ebdaeec278a1bf` and `fc5e1cdbf96ce4d7445013d6726df1231b8ff00c`, and Node #47775897453. The local consumption Browser fixture passed in #47775897446, but that workflow separately failed the common Production-assets step. Main/Production still run the pre-change code. New read-only PC request #6324 is running to reconcile 9/9 stages, 4,591 stored rows, new post-12/04 collection events, accepted/pending and local current projection; no duplicate request, provider call, DB write or publication. Preserve official Oct-2025 null and overall score null |
| 5 | Recession | NOT STARTED | Trace active Sahm Gap source, release date, stored history and public reader |
| 6 | Credit risk | NOT STARTED | Map active CREDIT_RISK_DIAGNOSTIC_R1 factors to stored history and public mini charts |
| 7 | Supply shock | NOT STARTED | Compare R10 detail and diagnostics8 methods without forcing one model READY |
| 8 | Economic growth (24 mini series) | NOT STARTED | Verify active factor IDs, latest observation dates, history counts and rendered mini charts |
| 9 | Earnings (13 mini series) | NOT STARTED | Verify revised/current-vintage lineage and all active factor series |
| 10 | Liquidity (4 mini series) | NOT STARTED | Verify mixed-frequency input coverage and four active mini series |
| 11 | Fund flow | NOT STARTED | Compare SEC reporting period, release/available, local collection and publication dates |
| 12 | Earnings recession | NOT STARTED | Verify latest official fiscal period, stored evaluation and same-period comparisons; preserve fiscal bars |

### Current completion accounting
- Main source merged: 1/12 (unit 1 only; Production unverified).
- Branch source + CI progress: units 3 and 4 (neither Main-merged or Production-complete).
- Evidence-limited: unit 2.
- Not started: units 5–12.
- #2028 Production end-to-end completed units: **0/12**.
- Prior accepted economic Inflation V2 and Employment R54 work remain accepted. Their acceptance is not revoked and is not counted as new #2028 date-window work.
- Risk Inflation R2 group 22 remains a separate special VERIFIED contract in the 30-group inventory.

### Next actions
1. Reconcile the existing read-only PC request #6324 result; do not repeat while open.
2. On consumption, compare only the readback facts that differ from the known 2026-12-04 checkpoint. No new collection, reweight, fallback month, fake score, TTL adjustment or write.
3. Use the result to determine whether source freshness/current candidate is still the same. Then continue approved source→stored projection→API→chart proof using existing routes.
4. If a required exact D1 key readback has no registered operation, record that exact boundary as LIMITED and do not fabricate SQL/DB access. Continue independent units.
5. Continue in the approved 12-unit order; preserve the 30-group row-level scope and update both ledgers from exact evidence only.

## 7. Unit 5 recession — implementation candidate in CI (2026-12-07)

- Confirmed source lineage: /api/recession-detail is stored-projection GET-only; R13 producer calculates monthly current-vintage series from the saved source inputs, with Sahm Gap derived from monthly UNRATE. The display must not refresh source data on GET.
- Candidate code: recessionCalendarDisplayWindow() in lib/recession-stored-display-r4.mjs, wired from app/recession/recession-panel.tsx to the existing numeric time axis and retention geometry.
- Contract: require READY R13 and an actual same-asOf stored trend point that matches headline score. Preserve the real monthly points. Extend only the calendar domain to the KST display day with UNKNOWN/UNVERIFIED_RETAINED metadata; no verified release/holiday is inferred, and all five period comparisons remain the existing saved values (no tail-based delta).
- Targeted regression: tests/r4-recession-stored-display-42.test.mjs verifies latest genuine point/score unchanged, unknown dashed tail to displayDay, null comparisons, source array immutability and fail-closed for invalid/nonmatching data. Existing recession UI source tests were updated rather than removed; original extrema and stored comparison contracts remain asserted.
- Initial exact-head #47796185538 Lint revealed two touched-panel errors (no-explicit-any on release calendar and raw <a href="/>"). Fixed by an explicit ReleaseCalendarPayload type and Next.js Link; did not suppress lint rules.
- Latest exact source HEAD: 9c8dfe478a5e721a722dd8297ea76120b4ac40d4. Node #47796463898, CodeQL #47796463914, Browser #47796463959 and Secret #47796463894 are RUNNING. Production-readonly job is skipped in the existing Browser workflow.
- Unit 5 remains SOURCE_CANDIDATE / CI_RUNNING, not merged or Production-complete. Main and Production are unchanged; no provider calls, DB/D1 writes, Writer install, formula/weight change or schedule change.

## 8. Final exact-head execution register — 2026-12-07

This section supersedes earlier 12-unit statuses marked NOT STARTED / CI_RUNNING. The canonical 30-group compatibility row states remain in CHART_TIME_WINDOW_COMPATIBILITY_20261206.md; do not merge the two denominators.

### Exact tested HEAD and CI
- Tested source HEAD: fca23d26cce574db27fb490e8612b3414a77db6b.
- Main: cfec773df58ecda97bef2e8a316a17c9595e3e96.
- Node #47810936228: PASS, 6,478 / 6,478 pass / 0 fail / 7 skip / 3 todo.
- CodeQL #47810936243: PASS.
- Secret Scan #47810936287: FAIL, one redacted Gitleaks finding; path/line/commit not available, origin unknown. No suppression/allowlist or rule removal.
- Browser UI #47810936217: FAIL at shared production-assets-network-r1.mjs:128 API/HTTP status assertion. 30/32 steps succeeded; w06-production-readonly job was SKIPPED.
- At 390px and 1440px, shared API/HTTP aggregate was API 13/14 normal and HTTP 29/31 normal; popup status API_ONLY, test expected MATCH. Tested routes' first-party JS had 404=0, failed=0, pageErrors=0. This is the shared connection-status gate, not proof chart adapters failed.
- These checks are source CI, static security analysis and a mixed mocked/readonly UI workflow. They do not prove the 12 features' live D1/SQLite/API/UI end-to-end acceptance.

### 12 execution units — refreshed
| # | Unit | Latest evidence | State |
|---:|---|---|---|
| 1 | Market breadth | PR #2061 merged Main; actual deployment/API/mobile evidence missing | SOURCE_MERGED / PROD_PENDING |
| 2 | Asset bubble | #6287 and #6323 only SUMMARY_ONLY; exact detail:asset-bubble:v1 D1 readback unsupported | EVIDENCE_LIMITED |
| 3 | Economic credit R2 | Calendar adapter + regressions; exact-head Node/CodeQL PASS | SOURCE_CANDIDATE / PROD_PENDING |
| 4 | Consumption R5 | Accepted headline/current-vintage separation + fixture; Node PASS. PC request #6324 still OPEN/no reply | SOURCE_CANDIDATE / READBACK_PENDING |
| 5 | Recession R13 | Monthly stored trend retained; UNKNOWN dashed calendar tail; comparisons unchanged; Node PASS | SOURCE_CANDIDATE / PROD_PENDING |
| 6 | Credit risk R1 | Verified matched current score + actual history; UNKNOWN tail; seven genuine mini-series kept, aggregate bond/NFCI without raw histories remain empty; Node PASS | SOURCE_CANDIDATE / PROD_PENDING |
| 7 | Supply shock R10 | Approved R10 only; distinct from R9 diagnostics8; score/history + five mini-series source constraints retained; Node PASS | SOURCE_CANDIDATE / PROD_PENDING |
| 8 | Economic growth G16 24 | Existing Main 24/24 gate, weighted score and mini-history implementation reused; regression passes | EXISTING_SOURCE / PROD_READBACK_PENDING |
| 9 | Economic earnings E1-R5 | Existing stored factor/chart contract and common READY calendar route; regression passes | EXISTING_SOURCE / PROD_READBACK_PENDING |
| 10 | Liquidity D3 | Existing six-factor aggregate, four public source histories and mixed observation dates preserved; regression passes | EXISTING_SOURCE / PROD_READBACK_PENDING |
| 11 | Fund flow SEC R54 | Existing four-factor monthly report history and retrieval-vs-observation boundary preserved; regression passes | EXISTING_SOURCE / PROD_READBACK_PENDING |
| 12 | Earnings recession E1-R4/R5 | Separate risk-only fiscal/current assessment history preserved; no fiscal endpoint shifted to evaluation day; regression passes | SOURCE_CANDIDATE / PROD_PENDING |

### Verification details kept immutable
- No chart adapter created a numeric observation from the UNKNOWN tail. The real last observed point remains at its source date; period comparisons remain null unless existing approved endpoints support them.
- R13 Sahm Gap remains calculated inside the approved monthly unemployment/R13 model, not invented as an independent provider.
- CREDIT_RISK_DIAGNOSTIC_R1 keeps seven real stored mini histories and two source-backed missing states; no synthetic series.
- SUPPLY_SHOCK_R10 G/E/O/P/I and diagnostics8/R9 remain different methods; no cross-version promotion.
- GROWTH_R2 G16 requires all 24 approved feature IDs and existing W2 weights; no old D2 fallback.
- Fund flow keeps monthly SEC observations distinct from retrieval/publication timestamps; earnings recession preserves fiscal quarter-end gaps.
- Economic Inflation V2 and Employment R54 previous user acceptance is unchanged. Rates remain preserve-existing-contract only; out-of-plan rate change is reverted.

### Current branch and blocked evidence boundaries
- PR #2029 OPEN/DRAFT; branch compare at exact source HEAD: 159 ahead / 6 behind Main, 62 changed files. Do not merge this broad PR as a single unit.
- Current read-only consumption request #6324 (pc-20281207-consumption-r5-readback-01) remains OPEN/no result. Do not re-submit.
- Existing status/deployment probe for asset bubble cannot read the exact D1 key; no arbitrary SQL or direct DB fetch.
- Actual #2028 end-to-end Production completion: 0/12.
- No Main merge, Cloudflare deploy, provider call, Writer installation, D1/SQLite write, schedule/TTL/methodology/weight changes in this execution refresh.

### Next actions
1. Recover the already-open #6324 readonly result; compare it only against 2026-12-04 known checkpoint and do not repeat.
2. Investigate the shared API_ONLY vs MATCH connection gate under its own common owner; do not change chart-specific source to bypass it.
3. Use approved existing read-only Production routes to verify unit-specific stored projection, API and 390/1440 rendering.
4. Split the broad PR into bounded units before any Main merge; do not merge/rebase/force-push the whole PR.
5. Keep #2028 open until deployment and actual Production evidence exist for required rows; do not turn CI/local fixture passes into Production DONE.

## 9. Asset Bubble D1 readback boundary clarification — 2026-12-07

- Main contains scripts/pc-writer/read-publication-readback.mjs, a generic helper that queries PUBLIC_PROJECTION_KEYS in remote D1 and emits storedAt/sourceVersion/sourceStoredAt. It is not listed in pc-control config/operations.json and has no controller/operations.mjs dispatch. It performs remote network/credential access at module execution and is not callable as a bounded networkless pc-independent-research export.
- Existing registered asset-r10-publication-status is local Writer checkpoint only; it does not open SQLite or D1 and explicitly does not verify Production D1. Therefore unit 2 remains EVIDENCE_LIMITED. Do not treat the generic helper's existence as an approved runnable path.
- Other registered D1 operations are scoped (sector R3, Employment R6, market R54, W05 five-key, Inflation); none found for Asset Bubble or other chart units in this queue. No arbitrary network D1 script, Browser Use, SQL or credential forwarding.
- Relevant public API URLs could not be retrieved through the connected web reader. This is tool access unavailability, not evidence that the API returned an HTTP failure.

## 2026-12-08 — authoritative current execution refresh

Supersedes historical merge counts and next-action snapshots above; historical evidence remains unchanged.
- Main: `b72d2739445be67ff3059e3b20690e83cced62d9`; work branch pre-documentation HEAD: `af236b860c5fddcee64b4e4a5849c8c265c11892`. Broad PR #2029 remains draft; do not merge wholesale.

| Unit | PR | Source state | Merge SHA | Production |
|---|---|---|---|---|
| 1 | #2061 | MERGED | `c1bc19c69e95439bc5d25fea7683195251bc50c6` | PROD_PENDING |
| 5 | #2124 | MERGED | `9d868a9e6400b69954556cc5e2a1b71b58a76c36` | PROD_PENDING |
| 6 | #2126 | MERGED | `acf0d69c3b8dbacd1bfdd2a73affd543f803fa11` | PROD_PENDING |
| 7 | #2133 | MERGED | `7e5e84a377cd6db450563692f258e310ee57ba0f` | PROD_PENDING |
| 8–11 | #2134 | MERGED | `10ed8a5c9060ea9676d43987ae4c306008cc87a4` | PROD_PENDING |
| 4 | #2144 | MERGED | `b72d2739445be67ff3059e3b20690e83cced62d9` | PROD_PENDING |
| 2 Asset bubble | — | EVIDENCE_LIMITED | — | PROD_PENDING |
| 3 Economic credit R2 | — | MAIN_CODE_PRESENT / merge attribution pending | — | PROD_PENDING |
| 12 Earnings recession | — | MAIN_CODE_PRESENT / merge attribution pending | — | PROD_PENDING |

- Confirmed bounded source merges: **9/12 (75%)**; remaining attribution/evidence work **3/12 (25%)**. Production end-to-end **0/12**. These are not the 30-group compatibility counts (1 VERIFIED / 19 PARTIAL / 10 PENDING retained), nor the user's 20-content inventory.
- Consumption #2144 exact tested head 8cf60d619a2421096d1a6b9af875a14976a7705a: Node #47992532231 PASS, CodeQL #47992532248 PASS, Secret #47992532353 PASS; shared UI #47992532210 FAIL at #1980 API_ONLY vs MATCH. Normal squash merge succeeded. Detail and consumption-only dashboard PARTIAL/accepted adapter wired; READY consumption and actual runtime still require verification. No producer/DB/formula changes.
- #6324 readback remains without result at last check; do not duplicate. R13 #6334 local SQLite proof only. Asset bubble exact approved D1 readback remains limited. Existing economic inflation acceptance preserved.
- Next: identify credit and earnings recession Main merge/test provenance; verify asset bubble via approved route; verify consumption READY and actual deployment/API/chart; reconcile all remaining compatibility rows without duplicate implementation. No new Browser UI gate, unregistered SQL or broad merge.
- Issue evidence: https://github.com/ansqhd5774-Choi/zgmini/issues/2028#issuecomment-7506922630


## 2026-12-08 — merge attribution resolved (supersedes 9/12 snapshot)
- Unit 3 CREDIT_R2: PR #2138 merged `c0925d67a73f9178a94e63320c14f835eb77c0d7`; tested head `12372dc0c2278bba561a3f34c7cfb83ecc55c61f`; Node 47830022209, CodeQL 47830022317, Secret 47830022151 PASS; common UI 47830022379 FAIL.
- Unit 12 earnings recession: PR #2135 merged `6b60d99d2be89fb1b7dad76ced2cb0ab9a1448fc`; tested head `6c5f47a73401ce977b080725bdb62ee14b0fcf3c`; Node 47829352903, CodeQL 47829353014, Secret 47829353096 PASS; common UI 47829353050 FAIL.
- Both Main adapters already present; no duplicate implementation. Confirmed source merges **11/12 (91.7%)**, remaining unit 2 Asset Bubble **1/12**, Production **0/12**. 30-group classification unchanged. Next: asset bubble approved source/readback path and bounded code only if necessary, then actual production proof. No production acceptance inferred from CI.


## 2026-12-08 — Unit 2 asset bubble candidate
- PR #2148, HEAD ffe92286075ca97c159a498209d2e30c8efd713c, base b72d2739445be67ff3059e3b20690e83cced62d9. Active panel used categorical actual quarter ticks, not current calendar day. R10 verified completed-quarter score/history guard reused; shared calendar projection adds UNKNOWN/SOURCE_FAILED retention only. R9, six raw mini histories, saved comparisons, producer and DB unchanged. Three files; regression added, CI pending. Exact D1 readback remains limited. Source merged 11/12, candidate 12/12, Production 0/12. Next exact-head CI and bounded merge if eligible, then approved runtime proof.


## 2026-12-08 — Asset Bubble CI correction
- Initial Node 47994176391 lint failure: existing home anchor replaced with Next Link at 5f4e9b69. Node 47994473168 then failed TS2322 retention kind string vs MarketRetentionSegment union. CodeQL 47994473150 and Secret 47994473259 PASS. Corrected panel using existing recession chart typed retention contract and calendar inspection; regression assertion aligned. New head 7eaf714b8090bd615bd9c517e879abb250d0cb34; exact CI pending. No common renderer change or lint suppression. Main 11/12; Production 0/12.


## 2026-12-08 — all 12 bounded source units merged
- Asset Bubble unit 2 PR #2148 squash merged `cad5f9609279bd3a290b3c617f553f7fd5fad1db`; exact head `7eaf714b8090bd615bd9c517e879abb250d0cb34`: Node 47995103549 PASS, CodeQL 47995103541 PASS, Secret 47995103570 PASS. No bypass.
- Bounded source merges **12/12 (100%)**; remaining source merge 0/12. Actual Production acceptance **0/12**. 30-group compatibility inventory unchanged; broad #2029 must not merge wholesale. R10 only; R9 and raw mini history unchanged. Consumption READY, asset exact D1 and other runtime proofs outstanding.
- Next: establish deployed commit/version via approved existing deployment status path, recover existing #6324 readback, compare active stored/API/chart evidence per unit. No duplicate requests, new Browser UI gate, unregistered SQL, or speculative production claims.


## 2026-12-09 — Consumption Controller UUID defect and selective installation
- PC #6406 and #6434 reproduced CONSUMPTION_WRITER_CONFIG_UNAPPROVED at actual Controller `4e5bdb5256a0fb8191f4e25a53599ec28aca803f`; operator readback confirmed E:/ZGmini/data, protectedStateUnchanged=true and valid canonical config. Earlier assumption of identical validation expressions was incorrect: installed UUID regex omits one four-hex group (8-4-4-12 rather than 8-4-4-4-12). No further identical read retries.
- Fix and regression merged in pc-control PR #6438, `fd7e8957413c7634e0788f294002ec3d7635dfcb`, CI 4/4 per operator screenshot; merge independently verified. Installation not yet performed. Ordinary plan rejected non-descendant target; existing selective contract chosen, no safety bypass.
- Selective target `609f08eeacc4ed88f2cfb664ccf608d27b66e6a2`, branch `codex/2028-consumption-uuid-selective-20261209`, based on installed `4e5bdb5256a0fb8191f4e25a53599ec28aca803f`. Operator Git readback confirms exactly one changed file `controller/consumption-r5-d1-api-readback-readonly.mjs`; before SHA256 `d7f17eb59f0df087c7164883280605255ba099432bf51b951cf5422ab47e3afb`, after `9bfe233a43b07f1c30dadb61193fa70baec452e5bb449156df6aa8642238835c`, allowFiles fingerprint `5638c2d661462a14ec5b4f6d96d62fec37056387e603e5e4480e12068eab334b`. Actual installed preimage verified by operator; recheck at application. Exact candidate workflow query returned no runs; manifest and selective pin not yet created. Next: candidate validation evidence, two manifest files, official B request prepare/submit, installation receipt, fresh consumption D1/API read, then per-unit Production proof. Source merges 12/12; Production 0/12. IONQ Writer work separate.


## 2026-12-09 — selective install manifest pair prepared
- pc-control PR #6448 (head `47fa2d67b3448b6d03503eb5be6702ce7a4a937e`) contains exactly two metadata files: controller-updates and controller-selective-targets for `609f08eeacc4ed88f2cfb664ccf608d27b66e6a2`. Compare verified candidate one commit ahead of installed baseline, one runtime file. Relevant #6438 source test run 48098814065 SUCCESS; three local dependency blobs identical to merged source. Reuse scoped tested bytes; no independent candidate workflow claim. Commit-reference approval pin and empty customPaths require exact main-source hash; rollback baseline and core-status postcheck specified. PR open, install not submitted. Next: metadata PR checks/merge, fresh preimage and official B submission, receipt, consumption readback. No Writer/DB change.


## 2026-12-09 — Controller installation verified; fresh consumption read
- Manifest PR #6448 merged `6aefbc1dbbdb46f00e17ec0fd716532f5e719442`. Initial local submit blocked by obsolete UPDATE_B_APPROVAL_REQUIRED at local HEAD 40d0576b; official current checkout 86a4b57ca in isolated TEMP worktree resolved submission without changing existing checkout. #6449 request pc-update-2a74ccc6-78db-4255-ad27-0ac1049188e7 submitted/readback verified, then SUCCEEDED / APPROVED_UPDATE_AND_DIAGNOSTIC_VERIFIED; repository result JSON independently read: actual=target `609f08eeacc4ed88f2cfb664ccf608d27b66e6a2`, protectedStateUnchanged=true, workflowEnabled=true, no recovery. Result: https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/main/results/maintenance-pc-update-2a74ccc6-78db-4255-ad27-0ac1049188e7.json.
- New post-install A observation #6452 (pc-2028-consumption-uuid-fixed-readback-20261209-01), source main 37437a5386bd9c31ad3b895cc9707d115a236554; registered, runtime result pending. No replay of #6406/#6434. Next recover #6452 actual result; distinguish new errors and D1/API agreement from consumption READY and chart acceptance. Source merges 12/12; Production 0/12 until actual proof.


## 2026-12-09 — Consumption post-fix A PASS
- #6452 actual independent receipt https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6452#issuecomment-7525207218 independently read: INDEPENDENT_WATCHDOG, PASS, actualExecutionSha `609f08eeacc4ed88f2cfb664ccf608d27b66e6a2`, public code RESULT_REDACTED. Installed operation returns comparator result; inspected exact installed comparator has sole PASS path CONSUMPTION_D1_API_CURRENT_MATCHED, requiring valid D1 snapshot, HTTP 200 valid API, matching asOfDate/status/observationDate/missingFactors. Thus prior config gate failure resolved and scoped semantic comparison passed by code inference; actual private dates/status/hash not exposed. READY vs PARTIAL and chart acceptance remain unverified. No replay. Next recover safe local summary of original receipt if needed and compare deployed chart; continue other units independently. Source merges 12/12, Production chart proof 0/12.


## 2026-12-09 — Consumption operator UI evidence
- Operator screenshot supplied after #6452 PASS: US consumption stored score 37.3, caution, accepted date 2026-09-01; chart extends into December with distinct horizontal dotted retention after September actual endpoint; historical tooltip 2026-02-01 / 33.0; footer explicitly states latest composite score missing. Visible chart-period/retention behavior accepted for this screenshot, not an independent browser capture. Current READY/PARTIAL and numeric score/date private D1 readback not separately exposed; do not promote latest missing composite or infer exact current-day axis from monthly ticks. Unit 4 visible chart proof obtained, other 11 bounded units pending; full end-to-end acceptance remains 0/12 until remaining evidence reconciled. No producer change or replay. Next independently verify market breadth and other units using existing deployment/API evidence.


## 2026-12-09 — Market breadth operator UI evidence
- Unit 1 operator screenshot: stored US breadth score 44.3 neutral, data basis and stored history endpoint 2026-12-07; high 64.2 (04-17), low 27.6 (11-20), comparisons -12.3/+0.4/-0.2/+0.2, one-year unavailable shown as dash. Chart reaches December; no visible period truncation. Rightmost month labels overlap as `1212`; record as scoped cosmetic defect, not data failure. Exact current-day boundary and numeric D1 readback not independently established. Operator screenshot evidence, not automated capture. Visible chart period proof 2/12 (consumption, breadth), other 10 pending; full end-to-end 0/12. Existing #2061 source merge preserved. Next asset bubble chart evidence; investigate overlapping ticks within existing chart code, without changing unrelated charts or data.


## 2026-12-09 — Asset bubble operator UI failure
- Unit 2 screenshot: US asset bubble score/date absent, all five comparison values missing, empty chart says no calculable recent one-year history. Footer says actual quarterly scores only, no arbitrary interpolation. Empty-state rendering is visible but chart-period acceptance NOT achieved. Root cause unverified: distinguish stored R10 completed-quarter history, calculation eligibility, publication/API adapter and UI. Do not infer D1 absence from screenshot or fabricate values. Existing #2148 source merge preserved; exact approved D1 readback limitation remains. Visible chart period proof 2/12, asset bubble observed failure 1/12, remaining unobserved 9/12; full end-to-end 0/12. Next inspect existing R10 source/approved readback evidence and trace missing history condition; other units independent.


## 2026-12-09 — R10 bounded recovery plan and corrected operation scope
- Prior #1824 full result (43987196223-1-seat-2.json) proves historical FAILED_PREVIOUS_RELEASE_PRESERVED on Nov 17 only. #6287/#6285 shared request already completed; public summary redacted, no replay. Installed operations.mjs resolves publication status to controller/asset-r10-publication-readonly.mjs, source read to controller/asset-r10-source-readonly.mjs. Exact code inspection: publication status reads bounded local-writer-last-run.json/local-publication-ledger.json only; no SQLite or D1, no release payload read. Source-readonly checks TWO executable source byte hashes/identity only, NOT raw input availability. Correct previous plan accordingly. First recover existing #6287 local result or current checkpoint via fixed publication inspector; obtain calculation failure stage/reason from existing Writer report and release-builder output, then inspect only failed input using registered existing read path. If calculation ready, trace projection/release file and published detail/raw/history; if public payload ready, test existing display guard. No repeat deployment check, new controller, broad collection, formula change, arbitrary SQL or synthetic history. Preserve R9. Final proof local result/D1/API/UI; independent other units continue. Current visible period 2/12, failure 1, unobserved 9; full 0/12.


## 2026-12-09 — R10 current operational observation submitted
- #6453 request `pc-2028-asset-r10-current-publication-20261209-01` registered once via existing independent A `asset-r10-publication-status`, source main `acfbc30ea5fa7d7d8a50f6f7fe7e4cff085b50ea`. Duplicate request lookup returned zero. This is a fresh current-state observation after the operator empty chart screenshot, not replay of #6287. Runtime result not yet established.
- Current main run-local.mjs catches child calculation errors without preserving the cause; this is a proven source observability defect, not proven cause of current empty chart. Existing asset-r10-refresh-gate-r1 tests preserve prior release and scope to assetBubble. Prefer recovering actual failure condition from existing evidence before modifying; combine minimal cause repair and bounded error-code retention if needed. Native Writer ACTIVATE/RESTORE per #5900, no separate diagnostic installation by default, no new collection or schedule. Next recover original #6453 result and exact scoped Writer evidence. Other chart units independent.


## 2026-12-09 — R10 live calculation failure and previous-payload parse candidate
- #6453 PASS actual Controller 609f08eeacc4ed88f2cfb664ccf608d27b66e6a2; operator read original ledger.report.result: writer PUBLISH VERIFIED_WITH_GAPS, runAt 2026-12-08T17:57:00.370Z, source f28c1e71b4b93b8ace3cad2f761d400ba20c15a5, calculation FAILED_PREVIOUS_RELEASE_PRESERVED, projection PREVIOUS_RELEASE_PRESERVED, sidecar/raw/history null, failures empty. Current failure localized to calculation, exact cause not yet proven. GitHub source ref f28c1e71 returned 404; do not assume main equals active Native source.
- Operator read-only file inspection: breadth-research JSON valid, formulaApproved true, 518 rows; alpaca-pit-validation valid 518 rows; alpaca-collected-audit valid, STORAGE_CHECK_PASS, invalid=0/conflicts=0. Existing release-payload exists but PowerShell conversion failed. Main release builder reads existing payload via JSON.parse before saving new result, so malformed prior bytes are a concrete candidate. PowerShell conversion failure alone does not prove Node parse failure; next bounded Node UTF-8 parse/hash/shape check on exact file, active source comparison if necessary. Preserve file, no delete/overwrite or calculation replay. No operation changes. User-provided local evidence, not remote raw readback.


## 2026-12-09 — Authoritative remaining execution plan after reopening #2028
Supersedes earlier pending queues and the prior payload-corruption hypothesis, not valid completed evidence. User directed reopening; issue OPEN verified, comment 7527119776. Branch remains codex/controller-ops-chart-time-window-2028. Keep broad #2029 separate; do not merge it wholesale.

### Baseline and acceptance accounting
- 12/12 bounded source units merged; 2/12 operator-visible period checks (market breadth and consumption), 1/12 visible failure (asset bubble), 9/12 unobserved; 0/12 complete end-to-end evidence sets in this execution register. These are separate denominators, not an overall 20-content or 30-group completion rate. Preserve previously accepted economic Inflation V2 and Employment R54; do not repeat valid checks. Reconcile the existing 20-content scope and 30-group compatibility ledger at final scope review; do not silently drop rows.
- #6453 Controller PASS is read success, not calculation success. Actual Writer PUBLISH VERIFIED_WITH_GAPS, source f28c1e71b4b93b8ace3cad2f761d400ba20c15a5, calculation FAILED_PREVIOUS_RELEASE_PRESERVED. Existing payload Node parse PASS, 2306 bytes, modified 2026-11-12T07:17:34.832Z, SHA256 87e03c5c28e1d1e7d1babbed156c7c3e578b29b3bdee5192adc37407ade8806d; READY Q2, asOf 2026-11-12, score 22.57324252737245, three history points. Operator selected-field check: six factors READY, weighted sum matches, productionEligible and source identity true, approved current-vintage metadata present. PowerShell parse failure hypothesis rejected. Main builder excludes ALPACA_IEX before reading inputs; existing exclusion tests confirm intentional policy. Active Native source equivalence and actual D1/API state not established. Shared public retention 8 days; expiry is hypothesis, not live proof. Prior publication record matches saved score. No new supplier approval assumed.

### Ordered remaining work
| Unit | Existing merged PR | Current evidence | Remaining action |
|---|---|---|---|
| 2 Asset bubble | #2148 | Actual empty chart; prior local READY retained | Verify active Native source/policy using existing pin/manifest and bounded read; obtain public detail GET and supported D1 evidence; distinguish stale/pending/READY; determine permitted historical display restoration preserving original dates and rights; assess existing approved replacement data only; repair actual failed path, test and verify local/D1/API/UI. If replacement unavailable, isolate that calculation dependency and continue independent units. |
| 3 Economic credit | #2138 | Source merged | Compare weekly observation vs evaluation date, stored series, API and period endpoints; verify comparisons and mini charts. |
| 5 Recession | #2124 | Source merged | Verify actual monthly Sahm history, missing periods and current-day display boundary. |
| 6 Credit risk | #2126 | Source merged | Verify aggregate and seven genuine mini histories; do not fabricate absent bond/NFCI histories. |
| 7 Supply shock | #2133 | Source merged | Verify R10 detail and five mini histories; preserve separate R9 diagnostics. |
| 8 Economic growth | #2134 | Source merged | Verify 24 active mini series, observation dates, coverage and aggregate. |
| 9 Earnings | #2134 | Source merged | Verify 13 mini series and current-vintage lineage. |
| 10 Liquidity | #2134 | Source merged | Verify four public mini histories and mixed-frequency dates, preserve six-factor aggregate. |
| 11 Fund flow | #2134 | Source merged | Verify four SEC factors and reporting/release/retrieval boundaries. |
| 12 Earnings recession | #2135 | Source merged | Verify risk-only fiscal/current assessment histories, fiscal bars and same-period comparisons. |
| 1 Market breadth | #2061 | Visible period accepted | Fix scoped right-edge duplicated month ticks (1212); retain score/date evidence; verify changed rendering only. |
| 4 Consumption | #2144 | Visible period accepted; #6452 readback comparator PASS | Preserve accepted headline vs current-vintage PARTIAL split; reuse prior evidence; only close any genuinely missing required end-to-end evidence. |

### Execution and closure contract
1. First asset bubble active-source comparison and actual API evidence, not repeated #6453 diagnostic or payload validation. Separate independent tasks if blocked. Use existing approved GitHub/Controller read path; Native Core pin and manifest per #5900, not Legacy config.source as execution identity. No arbitrary shell/SQL bypass. For public API use direct GET; D1 only supported fixed official read path, otherwise mark precise limitation. No shared TTL change, excluded Alpaca reinstatement, invented values, source rights expansion or date refresh to disguise staleness.
2. For each remaining unit compare stored actual observations, published API, current-day display window, last valid point/retention geometry, actual-only tooltip, period comparisons and mini-series. Distinguish observation/release/retrieval/evaluation dates, official gap and missing. Reuse prior valid evidence. Only fix observed defects with bounded branch/PR, relevant existing CI, exact-head verification, approved Git Integration deployment; Native Writer B ACTIVATE/RESTORE only when operational Writer change actually required. No whole-repo deployment gate for read-only checks.
3. Maintain original issue and branch progress with actual evidence, independent blockers and next action. At final review reconcile all 20 contents and 30 compatibility groups with accepted evidence and 12 execution units. No closure while required functionality remains unverified or unresolved; nonblocking scope exclusions must be explicit and not treated as successes. No new Runner, schedule, broad collection, formula/weight/schema/TTL changes or unnecessary approval gates.


## 2026-12-09 — Active Native R10 source exclusion confirmed
- Operator read-only inspection of E:/ZGmini/projects/core-releases/f28c1e71b4b93b8ace3cad2f761d400ba20c15a5/scripts/pc-writer/build-asset-r10-release.mjs, linked to actual Writer source in #6453, found SHA256 66a3d806fbc7f7db01eadce4a65b7e17848050fe18e0d14d76a5b328106b4f49. Lines 14–17 explicitly exclude ALPACA_IEX and throw R10_ALPACA_SOURCE_EXCLUDED; line 65 calls assertR10BreadthSourceAllowed('ALPACA_IEX'). This confirms the active recorded version has the same deterministic calculation-entry block as main. Exact swallowed child stderr not recovered; no repeat calculation needed to demonstrate the condition. Downstream calculation not tested. Preserve source exclusion and prior local READY result. Next public GET /api/asset-bubble-detail to distinguish stale/pending/ready; independent economic credit work not blocked by lack of replacement source. No change to source, TTL, DB or schedule.


## 2026-12-09 — Asset bubble Production stale response confirmed
- Operator direct public GET https://zgmini.kr/api/asset-bubble-detail at 2026-12-08T18:45:28Z (2026-12-09 03:45:28 KST): HTTP 503, x-public-projection STORED, cache-control no-store, body {status:unavailable,reason:STORED_PROJECTION_STALE}. This establishes Production stale rejection, not missing row. Exact D1 stored_at and body still not directly read back; current main also rejects invalid/future stored_at under same reason, so do not claim exact stored_at or elapsed age as measured.
- Combined with #6453 actual calculation failure, active Native source exclusion and previous-release preservation, the leading supported mechanism is excluded Alpaca -> calculation blocked -> no refresh -> public stale rejection -> observed empty chart. Do not bypass excluded source, refresh timestamps without new evidence, extend common TTL, or republish historical data without confirming the scope of the exclusion policy and authorized historical-display contract.
- Next: recover original supplier exclusion decision and check existing authorized replacement or historical-display contract; inspect scoped asset detail route and existing stale-history patterns. If no authorized source/retention path, isolate the dependency and continue economic credit rather than repeating diagnosis or blocking all units. Preserve existing READY file and dates. No runtime writes or provider calls performed.
