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
