# Sector Rotation Index R2 — historical validation (2026-12-16)

## Status

Research only. No production formula, UI, API, or deployment change.

The purpose is to validate a successor to R1 against the owner-defined interpretation:
- A high index should indicate that sector rotation is likely to become active / is becoming active.
- A falling, low index should indicate that rotation is cooling or ending.
- The index is not a probability until an explicit future event is defined and calibrated out-of-sample.

## Sources and observed coverage

### Existing public R3 history
Live GET: `https://zgmini.kr/api/sector-fear-greed`
- HTTP status: 200
- Payload: `SECTOR-FEAR-GREED-R3-PUBLIC-V1`, `status=READY`
- Observation date: 2026-12-15
- 252 daily aligned observations: 2025-12-15 through 2026-12-15
- 11 GICS sectors, daily composite values 0–100.

This public feed exposes the final R3 score only. The R3 calculation internally has five axes — trend, breadth, demand, relative strength, volatility — but the historical public payload does not expose the separate daily axis histories. R3 is a percentile-normalized, weighted composite; it can smooth/aggregate short-term sector leadership changes.

### Independent market-price cross-check
Yahoo Finance chart API, adjusted closes and daily volume, for SPY and the 11 Select Sector SPDR ETFs:
`XLK, XLC, XLY, XLI, XLF, XLU, XLV, XLB, XLE, XLP, XLRE`.
- Each symbol returned 282 daily observations from 2025-11-03 through 2026-12-16.
- For comparison, sector relative return is each ETF adjusted return minus SPY adjusted return over the same window.
- Daily ETF volume is used only as a relative-volume activity proxy. It is not fund net inflow/outflow, creations/redemptions, or proven capital flow.

## User-designated episode

The inclusive calendar window 2026-10-02 through 2026-10-10 contained six trading observations because 2026-10-10 was Saturday:
2026-10-02, 10-05, 10-06, 10-07, 10-08, 10-09.

The comparison windows are:
- preceding: 2026-09-21 through 2026-10-01
- target: 2026-10-02 through 2026-10-09
- following: 2026-10-12 through 2026-10-23

These periods were specified before looking at candidate scores. No weights or thresholds were fitted to force the target window higher.

## Candidate R2 A — R3 composite relative-momentum model

Exploratory candidate:
1. Cross-sectional dispersion of each sector's 5-session score change after subtracting the cross-sector mean; convert to trailing 60-session empirical percentile.
2. Top-three relative-momentum leadership turnover, using 5-session sector score change versus the 11-sector mean.
3. Active breadth: share of sectors whose 5-session relative score change magnitude is at least 2 points.
4. Top-three participation breadth over the trailing 10 sessions.
5. Unique leader diversity over the trailing 10 sessions.

Candidate weights:
`0.35 * dispersionPercentile + 0.30 * top3Turnover + 0.20 * activeBreadth + 0.10 * top3Participation + 0.05 * leaderDiversity`.

All components are 0–100. This is an activity score, not a probability.

### Results across momentum lookbacks

A separate window-length test used 3, 5, 10, and 20 observations for relative-momentum rankings. Candidate daily series uses only past and current data; the forward test uses the following five sessions.

| Momentum window | Preceding average | Target average | Following average |
|---:|---:|---:|---:|
| 3 sessions | 51.1 | 46.5 | 57.7 |
| 5 sessions | 48.3 | 47.3 | 61.6 |
| 10 sessions | 51.2 | 34.9 | 59.6 |
| 20 sessions | 57.4 | 42.0 | 59.7 |

Five-session candidate daily values during the target:
- 2026-10-02: 54.8
- 2026-10-05: 49.8
- 2026-10-06: 44.4
- 2026-10-07: 36.3
- 2026-10-08: 46.9
- 2026-10-09: 51.5

The candidate does not classify the full target interval as stronger than the preceding period. The following interval is materially higher.

## Candidate R2 B — ETF relative-return and volume proxy

Exploratory formula:
1. 35% — trailing 60-session percentile of cross-sectional dispersion of 5-session adjusted ETF relative returns versus SPY.
2. 30% — 5-session average daily turnover of the top three sectors ranked by 5-session relative return versus SPY.
3. 15% — 5-session average share of sectors whose 5-session relative return magnitude is at least 0.5%.
4. 10% — 5-session average share of ETFs whose 5-day average volume / 20-day average volume is at least 1.20.
5. 10% — breadth of distinct top-three relative-return leaders across the preceding 10 sessions.

This uses price/volume proxies, not measured net fund flows. It was run as a research cross-check only and does not introduce a production provider.

### Results

| Window | Average candidate score |
|---|---:|
| 2026-09-21 to 2026-10-01 | 41.9 |
| 2026-10-02 to 2026-10-09 | 32.5 |
| 2026-10-12 to 2026-10-23 | 49.8 |

Target daily values:
| Date | R2 B |
|---|---:|
| 2026-10-02 | 36.3 |
| 2026-10-05 | 39.1 |
| 2026-10-06 | 38.1 |
| 2026-10-07 | 26.7 |
| 2026-10-08 | 24.8 |
| 2026-10-09 | 29.8 |

Five-session relative-return leadership:
- Leader: XLK on 10-02, 10-05, 10-06
- Leader: XLU on 10-07
- Leader: XLE on 10-08
- Leader: XLU on 10-09
- Top-three set turnover: 0% on 10-02, 10-05, 10-06, 10-07; 33.3% on 10-08; 0% on 10-09.

The ETF price/volume proxy also does not classify this window as a broad, high-intensity sector rotation event. The following 10-12 to 10-23 period scores higher.

## Forward-event test for Candidate R2 A

Define a provisional, observable event (not an investment outcome):
`next5Top3TurnoverEvent = true` when the mean daily replacement ratio of the next five sessions' score-based top-three sector sets is at least 33.3%.

Across 187 chronological samples:
- Event base rate: 17.1%.
- 3-session model: score / forward top-three turnover correlation 0.059; / forward rank movement 0.177.
- 5-session model: 0.030; / forward rank movement 0.041.
- 10-session model: 0.122; / forward rank movement 0.022.
- 20-session model: 0.107; / forward rank movement -0.142.

High-score event rates were only modestly higher and have unequal/sometimes small sample counts:
- 3-session, score >=60: 18.7% (n=91)
- 5-session, score >=60: 22.2% (n=81)
- 10-session, score >=60: 31.5% (n=54); score <30 sample n=4
- 20-session, score >=60: 32.0% (n=50); score <30 sample n=1

This is weak evidence, not a reliable predictive model. None of these rates should be displayed as a probability. The target 2026-10-02 to 2026-10-09 was not supported as a high forward-turnover interval by the available published scores.

## Finding

Neither the public R3 composite-only candidates nor the independent 5-session ETF price/volume proxy validate the hypothesis that 2026-10-02 through 2026-10-09 was a high-intensity, broad top-three sector rotation period.

This does not prove the user's visual reading is wrong. It means the current data representation/operational definition may differ from the phenomenon being described. In particular:
- R3 history publishes a weighted composite; the underlying five-axis histories are not in the public API.
- Daily trading volume is not net ETF flow.
- A high rotation index cannot be called a probability without a future event definition, adequate sample sizes, and walk-forward calibration.

## Required next research step

Before selecting R2 weights or modifying production:
1. Obtain the existing R3 raw per-sector axis histories (trend, breadth, demand, relative strength, volatility) from their already-approved source/artefact. Do not create a new PC Controller request, provider, API, DB, or workflow.
2. Confirm what the owner means by the 2026-10-02 to 2026-10-09 episode: absolute sector momentum shift, relative leadership turnover, ETF trading activity, or actual fund-flow rotation. Keep these concepts separate.
3. Test short-window (1/3/5/10 sessions) leadership and volume/demand features against the target and a full-year chronological holdout. Do not fit weights to a single selected episode.
4. Define a future 5-session rotation event and perform walk-forward calibration before labeling the score as likelihood/probability.
5. Preserve R1, the existing UI, API and overlay until R2 has passed these tests and is explicitly approved.

## Change control

- No production code, R1 calculation, page UI, public API, D1, PC writer or deployment changed.
- No new PR was created for an unvalidated formula.
- Research-only branch and this report document the observed result.

## Existing ZGMINI research history reviewed (do not repeat or misapply)

Library records show that prior R2.13 research already tested several adjacent feature families. These studies were about adding a sixth fear/greed axis, not the same target as this rotation index, so their scores are not directly transferable. They are still important evidence against reusing an unvalidated label or bypassing established validation gates.

### R2.13.35 directional validation
- Existing candidate direction was defined as a higher greed score having negative forward-return / deeper-drawdown association.
- Across 132 raw/smoothed sector time-series cells, only 19 were stronger-negative and 113 weaker-negative.
- This was diagnostic only; no candidate, weight, or production formula was selected.

### R2.13.37–R2.13.39 candidate/leadership checks
- R2.13.37 maxLottery orthogonalized against tailBalance: 5D/20D/60D partial-IC signs and three contiguous folds were not consistently negative; no selection.
- R2.13.38 speculativeLeadership and speculativeVolume were tested against the existing five raw axes. Neither satisfied all six horizon/metric cells or all period folds; no selection.
- R2.13.39 speculativeLeadership persistence showed return and drawdown directions mixed across horizons. It remained diagnostic only.

### R2.13.42–R2.13.55 internal-correlation work
- The only locally ready extra feature was internalCorrelationShock (20D average pairwise within-sector stock correlation minus 60D average, inverted percentile).
- R2.13.42: only candidate READY 252; 5D/20D/60D return IC had the opposite sign to the intended downside direction, while drawdown had the desired sign.
- R2.13.45 pre-discovery holdout: common pre-discovery dates = 0, so no independent historical holdout could be claimed.
- R2.13.52: HAC/Newey-West, exact 21-session block sign-flip, purged contiguous folds, and Holm correction yielded drawdownStrongCells=0/3, returnStrongCells=0/3, ROBUSTNESS_INCONCLUSIVE.
- R2.13.55 kept it only as downside-risk research, rejected it as a general sixth axis, and left production weight 0.
- These results are not a rotation-index validation; do not use them as proof either for or against the R2 hypotheses.

### Original R3 252-day artifact availability
- Historical runtime logs confirm a local-only file existed on the user's PC: local-sector-fear-greed-r21332-full-252-historical-validation.json, 1,020,554 bytes, 252 observations from 2025-10-09 to 2026-10-09, with all 11 sectors.
- The logs identify its location as the local PC writer directory, not as a Library attachment. A full Library search/list did not find the JSON artifact itself; only its runtime logs and related text reports were discoverable here.
- Consequently, the separate daily five-axis arrays and frozen 2026-10-09 score snapshot have not been directly recalculated in this chat. The live public 2026-12-15 API history and Yahoo ETF price/volume series were used for the numerical experiments above.
- Do not claim those current public histories are identical to the historical 2026-10-09 frozen artifact.

## Research decision

R2 remains unselected. No weights or thresholds are promoted, and no PR is opened for formula code. The existing R1 calculation, UI, API and overlay remain unchanged. The next analytically valid step is to compare the frozen local 2026-10-09 artifact against the live public history and inspect the daily five-axis component traces around 2026-10-02 through 2026-10-09. The source file itself is not currently available in the Library; its existence is evidenced only by the dated local runtime logs.

## Candidate R2-C — daily relative leadership entropy (best current-state candidate; not selected)

The 5D and 10D score-change variants above did not distinguish the target episode. A separate one-day relative-return analysis gives a more useful activity signal.

### Data
- Yahoo Finance Spark endpoint, synchronized daily adjusted close for SPY and 11 Select Sector SPDR ETFs.
- 250 common sessions from 2025-12-16 through 2026-12-16.
- Relative return = sector ETF 1D adjusted return minus SPY 1D adjusted return.
- Each session, rank the 11 sector ETFs by that relative return.
- This is a price-leadership proxy, not an ETF net-flow measure. The Spark response did not provide usable volume observations, so volume is excluded.

### Proposed activity components
- E10: Shannon entropy of the daily #1 relative-return sector over the last 10 sessions, normalized by ln(11), on a 0–100 scale.
- T10: mean daily top-three set replacement over the last 10 sessions: 100 * (1 - overlap(Top3_t, Top3_(t-1)) / 3).
- D10: mean daily normalized rank movement over the last 10 sessions: 100 * sum(abs(rank_i,t - rank_i,t-1)) / 110.
- P60: trailing 60-session empirical percentile of the current session's cross-sectional standard deviation of 1D sector-relative returns.

Exploratory score:
R2-C Activity = 0.40*E10 + 0.30*T10 + 0.20*D10 + 0.10*P60.

This is explicitly a current activity-state score, not a future event probability.

### User target episode comparison

| Window | Sessions | R2-C mean | E10 | T10 | D10 | P60 |
|---|---:|---:|---:|---:|---:|---:|
| 2026-09-21 to 2026-10-01 | 9 | 56.5 | 63.4 | 68.5 | 35.7 | 34.8 |
| 2026-10-02 to 2026-10-09 | 6 | 68.0 | 82.5 | 78.3 | 38.2 | 38.3 |
| 2026-10-12 to 2026-10-23 | 10 | 64.3 | 64.0 | 79.3 | 40.7 | 67.7 |

Target daily scores:
- 2026-10-02: 62.9
- 2026-10-05: 64.5
- 2026-10-06: 70.1
- 2026-10-07: 70.4
- 2026-10-08: 71.3
- 2026-10-09: 68.8

Interpretation: the 10-session leader entropy is the strongest differentiator for the target episode. Five consecutive sessions in the target window had five different daily relative-return leaders at the end of the rolling 5-session window; the target's 10-session entropy remained elevated. The preceding period also had a build-up (R2-C 66–79 by Oct 1), so this is not a clean onset detector; it detects an active multi-leader rotation state.

### Forward event sanity check (not calibration)
Provisional event: over the following five sessions, mean daily top-three replacement >=66.7% AND #1 sector entropy across the five days >=65.
- 184 chronological samples.
- Event base rate: 13.0%.
- R2-C score correlation with future mean top-three turnover: 0.135.
- Correlation with future five-session leader entropy: -0.012.
- In the score >=70 subset, n=9 and event rate was 0%.
This is not predictive evidence. The event definition and sample are exploratory, and a small one-year sample with overlapping windows is inadequate for probability calibration.

### Decision on R2-C
- Best current candidate for an activity-state score that makes the user's 2026-10-02 to 2026-10-09 interval visibly elevated.
- Not validated as a leading probability / future rotation likelihood indicator.
- Does not use direct money flows and must not be described as cash moving between ETFs.
- Before product approval, compare against the exact frozen R2.13.32 2026-10-09 history and conduct purged, walk-forward evaluation with a predeclared future event and multiple-time-window stability. Candidate weights are provisional; no production use.

## Lookback-window sensitivity — R2-C fragility

A predeclared sensitivity grid was run on the same synchronized 250-session source (2025-12-16 to 2026-12-16). The 10-session rolling activity window was kept fixed while the underlying relative-return ranking lookback varied.

| Relative-return rank lookback | Preceding 09-21~10-01 | Target 10-02~10-09 | Following 10-12~10-23 |
|---:|---:|---:|---:|
| 1 session | 56.8 | 68.1 | 64.3 |
| 2 sessions | 46.9 | 50.1 | 52.1 |
| 3 sessions | 38.5 | 42.3 | 46.1 |
| 5 sessions | 33.9 | 27.2 | 40.0 |
| 10 sessions | 22.4 | 16.8 | 34.0 |

Only the 1-session ranking lookback makes the entire target mean higher than both adjacent comparison windows. With a 5-session score rolling window, the 1-session lookback target mean is 60.7 (pre 56.4, post 59.4); with a 15-session rolling window it is 66.8 (pre 56.8, post 69.6). Thus the target is elevated versus the preceding window across 1D lookback, but not consistently versus the following window when the smoothing horizon changes.

This materially weakens a broad R2-C adoption case. The strongest signal is **very short-horizon daily leadership churn**; the 5D+ leadership ranks do not show the same episode. Do not generalize this into a robust medium-term sector-rotation measure.

### Revised decision
R2-C is now a narrowly defined **daily leadership-churn research candidate**, not a confirmed general sector-rotation index. It may be useful as one subcomponent or an explicitly short-horizon diagnostic, but it is not ready to replace R1 or to be shown as an official score. The 2026-10-09 frozen artifact parity test is still required before any product decision.


## Frozen-artifact parity runner prepared

A separate local-only read-only runner was added:
`scripts/pc-writer/sector-rotation-r2-frozen-validation-readonly.mjs`.

It reads only:
- `local-sector-fear-greed-r21332-full-252-historical-validation.json`
- `local-sector-fear-greed-r1-iex-price-history.json`

It checks 252-date alignment for all 11 sectors, uses only existing SPY/sector ETF closes, rebuilds R2-C lookback/rolling-window sensitivity, and reconstructs each date's five-axis R3 completed composite as `fiveRaw * 20/17`. It writes nothing to the PC Writer data store, DB, D1, production API, UI, or scheduler. The target fixed artifact ends on 2026-10-09, so the following-period comparison (10-12 to 10-23) is explicitly reported unavailable from this frozen artifact; no extrapolation is attempted.

A Windows CMD wrapper will pin the exact research commit and create a fresh detached worktree before running the diagnostic once. This is necessary because the original JSON is on the user's local PC and is not present in the Library or Git repository.


## Final runner compatibility and current research HEAD

The read-only runner was aligned with the existing IEX serializer's accepted close aliases (`close`/`c`) and permits a missing optional IEX methodologyVersion while rejecting a conflicting declared version. It still requires the exact stored IEX filename and all 12 aligned series.
- Runner commit: `5bcc3cbe72399125b817a08f8c1f28b958734922`
- Research report before this note: updated below on the current branch.
- The final CMD must pin the current report commit SHA, not the earlier 7366a5d commit.


## Independent Controller execution request — 2026-12-17 KST

The frozen local validation was dispatched through the already-installed independent Controller research lane (not a user CMD and not a new PC Job operation).
- Controller repository: `ansqhd5774-Choi/zgmini-pc-control`
- Request Issue: [#7852](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7852)
- Request ID: `pc-r2362-r2c-frozen-20261217-01`
- Exact source SHA: `19f7adcc5433058454cd7385ed457b4c26fde69c`
- Export: `validateSectorRotationR2FrozenSources`
- Read scope: only the exact frozen R21332 JSON and IEX price-history JSON under `pc-writer/`.
- No provider/network calls, writes, installs, PC source modifications, DB/D1 mutations or publication are requested.
- The Issue body is compact single-line `ZGMINI_INDEPENDENT_RESEARCH_V1` JSON and uses the pre-existing `pc-independent-research` contract.
- At dispatch, the request was created and open; the Controller result comment had not yet arrived. Do not resubmit the same requestId/body. Recover its original receipt/result first.

The research source SHA is pinned at dispatch; this later documentation commit does not change the request's executable source.


## #7852 failure analysis and corrective policy — 2026-12-17

The original Controller request #7852 was not a PC/controller outage. It returned `RESEARCH_FUNCTION_FAILED`. Root causes were separated into two request/validator defects:

1. **Argument-shape mismatch:** the exported function signature is `validateSectorRotationR2FrozenSources(fixedPath, iexPath)`, but #7852 passed one object containing `fixedPath` and `iexPath`. The research runner invokes the export using positional argument spreading, so the first parameter received the object and the second was undefined. Correct request form is two direct positional `$dataPath` arguments:
   `args:[{"$dataPath":"pc-writer/local-sector-fear-greed-r21332-full-252-historical-validation.json"},{"$dataPath":"pc-writer/local-sector-fear-greed-r1-iex-price-history.json"}]`.
   #7852 remains the original failed record and must not be replayed or edited into a second execution.

2. **One missing expected price session:** 2026-08-27 is present in the frozen 252-session R3 date series but absent from the complete intersection of all 12 IEX close series. The validator previously required every frozen date to be present and aborted with `R2362_PRICE_FIXED_DATE_GAP:1:2026-08-27`. This was overly strict for a read-only historical comparison, but silently bridging the gap would corrupt daily return semantics.

### Adopted missing-price policy (no imputation)
- Never interpolate, forward-fill, backfill, or convert a two-session return into a one-session return.
- Retain the frozen R3 trading calendar and create the calculation calendar from the union of all observed benchmark/sector price dates plus all frozen R3 dates. This preserves incomplete expected sessions even if only one of the 12 price series is missing.
- A relative-return ranking is `N/A` when the current date or the required lookback endpoint lacks any of the 12 prices.
- The first following one-day observation is also `N/A` if its immediately preceding frozen trading session was missing.
- Top-three turnover / rank movement are not calculated across invalid rows.
- A 5/10/15-session R2 window is `N/A` whenever its required daily ranks or intervening turnover/movement are incomplete. Scores resume only after a complete uninterrupted window is available.
- Multi-session total returns may use valid start/end prices across an intermediate missing session, but the gap remains explicitly represented in the calendar, and daily turnover is not fabricated across that gap.
- The output records the exact missing fixed dates, invalid-row counts, and the `NO_INTERPOLATION_OR_FORWARD_FILL` policy. The R3 fixed values themselves remain intact; only price-derived R2 observations/windows are marked N/A.

### Code corrections
- Preserve the two-position export signature.
- Added an import-safe module guard so unit tests can import exported pure functions without running the standalone local-file entrypoint.
- Exposed `buildRelativeRanks` and `buildR2` for focused regression tests.
- Relaxed the all-date intersection minimum from 252 to 100 observations; exact per-date coverage and no-gap calculation rules are enforced separately.
- Added regression tests for positional arity, missing-current-date, missing-lookback-date, invalid rolling windows and multi-session endpoint handling.

This policy preserves data provenance and avoids invented prices. It can reduce available R2 observation counts and must be reported rather than concealed.


## Corrected PC original-data run — completed 2026-12-17

The first request #7852 remains failed and was not replayed. After both defects were fixed, a new request with a new requestId and correct positional arguments completed successfully on the existing independent Controller.

- Controller request: [#7858](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7858)
- Request ID: `pc-r2362-r2c-frozen-20261217-02`
- Executable source SHA: `f588d18cd447be5d869faeeaca8741cc9a74103c`
- Correct argument shape: two direct positional `$dataPath` arguments (not one object containing named keys).
- Result: `PASS / RESEARCH_COMPLETED`, operational writes 0, publication allowed false.
- Private result: `ansqhd5774-Choi/zgmini-private-results/research/7858/919560da7c90c476412aff74d7f72ad97118a92f5eaadc65ca3460b512147ce2.json`
- Result SHA256: `919560da7c90c476412aff74d7f72ad97118a92f5eaadc65ca3460b512147ce2`
- All four checks passed: target 6 dates/30 finite component values; sensitivity grid 15 rows/30 finite key values; R3 target 6 dates/18 finite values; period summary 3 entries.

### Actual frozen data result

- Frozen R3 file: 252 trading dates, 2025-10-09 through 2026-10-09, all 11 sectors.
- Complete price intersection: 539 dates, 2024-08-15 through 2026-10-09.
- Exactly one missing fixed price date: `2026-08-27`.
- The missing date is reported, not imputed. The following one-day return is also invalid due its missing previous fixed session. R2 rolling windows resume only after the required complete price/rank/turnover window is available.
- Invalid ranked rows (includes initial lookback warm-up): 1D=3, 2D=4, 3D=5, 5D=7, 10D=12.

### Canonical R2-C activity candidate (1D relative return, 10-session rolling window)

| Period | Valid score observations | R2-C mean |
|---|---:|---:|
| 2026-09-21 to 2026-10-01 | 9 | 59.9781 |
| 2026-10-02 to 2026-10-09 | 6 | 68.2105 |
| 2026-10-12 to 2026-10-23 | 0 | Not covered by the frozen R3 snapshot |

Target daily:
| Date | R2-C |
|---|---:|
| 2026-10-02 | 63.3312 |
| 2026-10-05 | 65.0700 |
| 2026-10-06 | 71.2403 |
| 2026-10-07 | 71.0275 |
| 2026-10-08 | 70.2305 |
| 2026-10-09 | 68.3635 |

For the target period, component means were E10=82.5356, T10=78.3951, D10=38.4175, P60=39.9425. The preceding period mean was 59.9781 and the target mean was 68.2105. This confirms the target window scores higher on the frozen source than the preceding comparison window, subject to the one-source price-gap N/A policy. No following-window conclusion is possible from a snapshot that ends on 2026-10-09.

### Frozen R3 target comparison

The approved five-axis completed R3 composite (fiveRaw × 20/17) for 10/02–10/09 had target daily sector-score means:
- 10/02 31.0712
- 10/05 35.9149
- 10/06 39.9436
- 10/07 38.6774
- 10/08 43.8685
- 10/09 43.4489

The R3 composite top-three daily replacement was 0%, 0%, 0%, 33.3333%, 33.3333%, 33.3333% respectively. This separates high daily ETF relative-leadership entropy in R2-C from the more stable top-three ranks in the composite R3 score.

### Remaining validation gates
- Unit regression tests were added in PR #2374; Node.js CI and CodeQL were still running when this note was written. Source Secret Scan had passed.
- The following-window comparison (10/12–10/23) requires a later dated frozen source or another approved point-in-time snapshot; it must not be backfilled from a present-day history and treated as the 2026-10-09 freeze.
- R2-C is still an activity-state candidate, not a probability and not a production-selected formula. R1/UI/API remain unchanged.


## Full frozen-history current-state vs. forward-event diagnostics — completed #7862

The full 252-session frozen PC source was recalculated with an import-safe current-state vs. forward metric separation.
- Controller request: [#7862](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7862)
- Request ID: `pc-r2362-r2c-current-vs-forward-20261217-04`
- Source SHA: `ed1fa69f4c27fde51caeb166c35da12fafa7f4d0`
- Result: PASS, five response checks; operational writes=0; publication disallowed.
- Private result: `ansqhd5774-Choi/zgmini-private-results/research/7862/eeab806912f9ecacaecee10676ee8281d5378a7459615769a4daaf08607da365.json`.

### Current activity fit

Across 221 valid chronological samples after requiring a complete ten-session current window and five future sessions:
- R2-C vs. current ten-session Top3 turnover: Pearson r = 0.665.
- R2-C vs. current ten-session leader entropy: r = 0.719.
- R2-C vs. current ten-session rank movement: r = 0.504.

This supports describing R2-C as a **current rotation activity / leadership-churn measure**.

### Future five-session prediction

Provisional forward events:
- Moderate: next five-session mean Top3 replacement >=33.3333 and at least three distinct #1 leaders.
- High churn: next five-session mean Top3 replacement >=66.6667 and at least four distinct #1 leaders.

Observed results across 221 samples:
- Moderate event base rate: 97.74% (too common to discriminate).
- High-churn event base rate: 42.08%.
- R2-C score vs. future Top3 turnover: r = 0.026.
- R2-C score vs. future five-session leader entropy: r = -0.066.
- Score >=70: n=11; high-churn rate 27.27%, below the 42.08% base rate.
- Top quintile (score >=67.19): n=45; high-churn rate 35.56%.
- Bottom quintile (score <=56.01): n=45; high-churn rate 40.00%.
- Scores below 40: n=0.

Therefore R2-C does not provide a reliable signal that future rotation will begin. High current activity does not imply a higher next-five-session event rate. The current score distribution also does not support the original fixed 0–20/20–40/40–60/60–80/80–100 labels; empirical regime thresholds need separate normalization and validation.

### Final research classification

- **Supported (provisional):** R2-C is a descriptive current-activity index for daily relative sector leadership churn, and the frozen 2026-10-02 to 2026-10-09 interval scores above the preceding 2026-09-21 to 2026-10-01 interval.
- **Not supported:** R2-C as a probability or leading indicator of future sector rotation. Do not use “순환매 발생 확률” or imply that low score predicts the end of an imminent rotation.
- **Still unresolved:** frozen source ends on 2026-10-09, so no following-period parity check can be done from that source. A later, independently frozen point-in-time source is needed to test the post-event decline.
- **Product implications:** the correct next design is to separate (1) current rotation activity and (2) future rotation setup/likelihood into distinct outputs. The latter needs a different predeclared event and walk-forward evidence; do not force it into the current R2-C.
- No production score, bands, API, UI or R1 calculation selected or changed.


## Acceleration signal — 60-session walk-forward, five non-overlapping streams (#7865)

A further diagnostic tested whether the 3-session / 5-session change in R2-C could provide an early setup signal even though the R2-C level itself does not predict the next five sessions well.

Method:
- Historical thresholds use only the previous 60 consecutive valid observations.
- For evaluation, each of five streams samples every fifth session (offsets 0–4), so future five-session windows do not overlap within a stream.
- Event remains the predeclared high-churn event: next-five-session mean Top3 replacement >=66.6667 and at least four distinct leaders.
- The five streams interlace; they are not five independent datasets. Each signal group is small.

### 3-session R2-C change

| Stream offset | Base high-churn rate | Upper 20% acceleration | Lower 20% acceleration |
|---:|---:|---:|---:|
| 0 | 36.7% (n=30) | 50.0% (n=6) | 40.0% (n=5) |
| 1 | 43.3% (n=30) | 60.0% (n=5) | 0.0% (n=3) |
| 2 | 41.4% (n=29) | 57.1% (n=7) | 14.3% (n=7) |
| 3 | 34.5% (n=29) | 66.7% (n=6) | 33.3% (n=6) |
| 4 | 27.6% (n=29) | 50.0% (n=6) | 42.9% (n=7) |

Across the five streams:
- Upper acceleration: 17/30 = 56.7% high-churn events.
- Lower acceleration: 8/28 = 28.6%.
- Stream-specific upper-acceleration rate was above each stream's base rate in all five offsets, but this does not make the five offsets independent folds.

### 5-session R2-C change

Upper 20% vs lower 20% high-churn rates by stream:
- offset 0: 44.4% (n=9) vs 0.0% (n=5)
- offset 1: 40.0% (n=5) vs 25.0% (n=4)
- offset 2: 60.0% (n=5) vs 50.0% (n=6)
- offset 3: 57.1% (n=7) vs 33.3% (n=6)
- offset 4: 22.2% (n=9) vs 44.4% (n=9)

This is materially less consistent and is not selected.

### Updated classification

- R2-C level = **current activity** (supported by current-state correlations).
- Positive 3-session R2-C change = **preliminary setup/acceleration candidate** (upper vs. lower quantile event rates separate in this one-year frozen sample).
- 5-session change = not selected.
- Neither the level nor the 3-session change is a calibrated event probability. The 3-session result is preliminary, based on small groups in one fixed year, and requires another independent year / forward period and a purged out-of-sample holdout.
- Future product design should keep current activity and setup/acceleration as separate outputs. If a probability is required, it must be trained and calibrated separately, not relabeled from either raw score.


## Later point-in-time public snapshot cross-check — 2026-10-22

A later timestamped R3 public snapshot was found in Library. It is a different API snapshot, but not an independent underlying source or separate dataset:
- `zgmini-public-snapshot.json`
- Collected at `2026-10-22T10:22:08.868Z`
- Sector API HTTP 200; stored snapshot `2026-10-22T00:02:55.596Z`
- `observationDate=2026-10-21`, confirmed through 2026-10-21
- `sourceVersion=SECTOR-FEAR-GREED-R3-ROLLING-252-V1`
- 252 aligned daily observations from 2025-10-21 through 2026-10-21 for all 11 sectors.

This is a genuine later point-in-time snapshot, but it contains the public **R3 composite sector-score history**, not the ETF adjusted-close series used in the frozen R2-C. It is not an independent underlying market dataset; the source methodologies may share upstream market inputs. To avoid false equivalence, the same component structure was re-run as a sensitivity check using the **daily change in R3 sector composite scores minus the cross-sector mean change** as the relative-leadership proxy. It is not an ETF-price replication.

### R3 score-change proxy results

| Window | Sessions | Mean R2-shaped activity score |
|---|---:|---:|
| 2026-09-21 to 2026-10-01 | 9 | 61.89 |
| 2026-10-02 to 2026-10-09 | 6 | 59.48 |
| 2026-10-12 to 2026-10-21 | 8 | 64.46 |

Target daily values:
- 10/02 57.00
- 10/05 57.05
- 10/06 57.09
- 10/07 56.44
- 10/08 62.26
- 10/09 67.05

The target period is **not elevated** relative to the preceding period when leadership is ranked by the daily change in the composite R3 sector scores. The following 10/12–10/21 period scores higher. This is counter-evidence to generalizing the ETF-price R2-C result across data representations.

### Forward check in the later snapshot

Using 177 valid samples with five future observations:
- R3 score-change proxy current activity score vs. future Top3 turnover: r=0.079.
- vs. future leader entropy: r=0.014.
- 3-session change in the proxy activity score vs. future Top3 turnover: r=-0.046.
- vs. future leader entropy: r=-0.096.

This later snapshot does not reproduce the 3-session acceleration lead observed in the frozen IEX/ETF data. It is a separate price-vs-composite diagnostic, not an independent calendar-year test.

### Implication

The current evidence supports a **narrow ETF relative-price leadership-churn descriptor** only. It does not yet support a general cross-source sector-rotation indicator or a robust future-acceleration signal. The mismatch must not be fixed by retuning weights to the October target. Before any production decision, identify which data definition the product should represent:
1. ETF relative-price leadership rotation;
2. changes in the R3 five-axis composite scores; or
3. measured fund flow / capital rotation.

These are different phenomena and should not be silently substituted for one another. The R2-C candidate and its 3-session acceleration remain research-only.


## Direct ETF-vs-R3 daily leadership parity — local PC source

The October 22 public snapshot comparison showed that R3 score-change rotation and ETF relative-price rotation were not interchangeable. A direct day-by-day comparison was then run over the common frozen PC history:
- ETF side: daily sector adjusted return minus SPY daily adjusted return, ranked across 11 sectors.
- R3 side: daily change in each sector's completed five-axis score (`fiveRaw * 20/17`), ranked across the same 11 sectors.
- Compared 249 valid common daily observations. The 2026-08-27 price gap and invalid next-day one-day return were excluded under the no-imputation rule.

### Cross-sectional leadership agreement

| Window | n | Mean Pearson | Mean Spearman | Daily top-three overlap |
|---|---:|---:|---:|---:|
| Entire common history | 249 | 0.773 | 0.747 | 67.87% |
| 2026-09-21 to 2026-10-01 | 9 | 0.844 | 0.811 | 70.37% |
| 2026-10-02 to 2026-10-09 | 6 | 0.558 | 0.582 | 55.56% |
| 2026-10-12 to 2026-10-23 | 0 | N/A | N/A | N/A |

This shows that the ETF and R3 composite-change rankings usually agree reasonably well across the full overlap, but agreement weakened materially during the user's 2026-10-02 to 2026-10-09 episode. The ETF leadership signal was less aligned with the R3 composite's daily change ranking exactly in the target interval.

Interpretation:
- The R2-C / R3 target-window score disagreement is not just a different global weight scale. The underlying daily cross-sectional leadership rankings diverged in the target period.
- This supports treating ETF relative-price leadership churn as a distinct observable from changes in the R3 fear/greed composite.
- It does not prove actual capital rotation or net fund flow.
- Later-window direct parity cannot be measured from the R21332 frozen artifact because it ends on 2026-10-09.

### Controller result-check correction

First parity execution #7871 calculated and delivered all results but its automated response check failed because the requested 2026-10-12 to 2026-10-23 window had zero rows in the frozen artifact and therefore null metrics. This was data coverage, not a calculation failure. The output contract now separates:
- three numeric parity summaries (all, preceding, target); and
- a four-window coverage list that explicitly reports the following window as unavailable.

The rerun request is #7873 with new requestId and no change to the two read-only source paths.


## Full 539-session ETF history forward validation — completed #7874

The forward predictor validation was expanded beyond the 252-day R3 freeze, using the entire existing local IEX file. This is the same existing approved input file, not a new provider or fresh data pull.
- Controller: [#7874](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7874)
- Request ID: `pc-r2362-r2c-full-539-session-forward-20261217-09`
- Source SHA: `f22ffa1e3e5da2ecb7116c6482e39919e3d1276e`
- Result: PASS, all 8 checks; operational writes 0, publication disallowed.
- Private result: `ansqhd5774-Choi/zgmini-private-results/research/7874/cc87ba472e15718d2a3aa9e69eed525298f090d588016060de473c1ca0663300.json`.

### Full input coverage
- Calendar union: 540 dates, 2024-08-15 to 2026-10-09.
- Complete common SPY + 11 sector ETF dates: 539, 2024-08-15 to 2026-10-09.
- Incomplete date: 2026-08-27 (no interpolation/forward fill).
- Ready R2-C scores after warm-up and gap exclusion: 479.
- Future five-session evaluation samples: 468, 2024-10-25 to 2026-10-02.

### R2-C current activity vs. future events

Current-state correlations across the full price history:
- Current 10-session top-three turnover: r=0.646.
- Current 10-session leader entropy: r=0.703.
- Current 10-session rank movement: r=0.515.

This further supports R2-C as a **descriptive current ETF relative-leadership activity measure**.

Future five-session results:
- High-churn event base rate: 42.74%.
- R2-C level vs. future top-three turnover: r=0.056.
- R2-C level vs. future leader entropy: r=-0.027.
- R2-C score >=70: n=37, high-churn event rate 24.32%, below base rate.
- Full-history score top quintile: n=95, high-churn rate 40.00%.
- Bottom quintile: n=94, high-churn rate 38.30%.

The R2-C level still does not provide useful forward discrimination.

### Three-session acceleration over the full price history

Broad full-history top/bottom quintile:
- 3D score change top quintile: n=94, high-churn rate 46.81%.
- 3D score change bottom quintile: n=93, high-churn rate 38.71%.
- Delta3 vs. future turnover correlation: r=0.087.
- Delta3 vs. future leader entropy correlation: r=0.035.

The 60-prior-session / five-offset walk-forward signal was also expanded:
- Offset 0 upper/lower: 53.85% (n=13) vs. 33.33% (n=21).
- Offset 1: 38.46% (n=13) vs. 33.33% (n=18).
- Offset 2: 33.33% (n=21) vs. 50.00% (n=16) — inverted.
- Offset 3: 50.00% (n=18) vs. 27.27% (n=11).
- Offset 4: 43.75% (n=16) vs. 37.50% (n=16).

Pooled across the interlaced streams: upper signal 35/81 = 43.21%, lower signal 30/82 = 36.59%, against a 42.74% base rate. This is only a 6.62 percentage point difference; one stream reverses, and the streams are time offsets in the same price series, not independent annual samples.

### Five-session acceleration

- Delta5 vs. future top-three turnover: r=0.057.
- Delta5 vs. future leader entropy: r=0.035.
- Full history top quintile vs. bottom quintile high-churn event rates: 40.86% vs. 41.30%.
- Walk-forward streams are mixed; no stable separation.

### Updated research decision

1. R2-C **level** is reasonably aligned with current ETF leadership churn, not future rotation onset or end probability.
2. R2-C **3-session acceleration** showed a small directional spread in the 539-session history, but only 6.6pp in the stricter walk-forward streams; one stream reverses and the overall relationship is weak. Do not promote it as a probability or confirmed forecast signal.
3. R2-C **5-session acceleration** is not useful in the current evidence.
4. The 2026-10-02 to 2026-10-09 high score result is source-specific; the later R3 composite-change proxy does not reproduce it, and daily ETF/R3 leadership agreement declined during the target.
5. The defensible product semantics, if separately approved, are an activity descriptor for ETF relative leadership churn. The user's requested future likelihood/rotation-ending interpretation is not yet supported by a robust out-of-sample model.
6. Do not change R1, UI, API, labels, bands, or deploy. Continue seeking a genuinely independent calendar-year or later point-in-time ETF/fund-flow holdout before reconsidering a probability model.


## Post-lock temporal holdout using Yahoo Finance adjusted closes — 2026-12-17

A live Yahoo Finance Spark retrieval was run on 2026-12-17 for SPY and all 11 Select Sector SPDR ETFs, using the adjusted-close series. This is a different vendor data extract from the local IEX file; it is not independent of the underlying market itself. It provides a post-discovery temporal holdout that the stored IEX file did not contain.

Source:
`https://query1.finance.yahoo.com/v7/finance/spark?symbols=SPY,XLK,XLC,XLY,XLI,XLF,XLU,XLV,XLB,XLE,XLP,XLRE&range=1y&interval=1d`
(Actual symbol list used: SPY, XLK, XLC, XLY, XLI, XLF, XLU, XLV, XLB, XLE, XLP, XLRE.)
- 12 synchronized series, 250 common sessions, 2025-12-16 through 2026-12-16.
- 46 common post-lock sessions after the 2026-10-09 cutoff, 2026-10-12 through 2026-12-16.
- Daily adjusted closes; relative return = sector adjusted-close return minus SPY adjusted-close return.
- Same frozen R2-C definition and weights: 0.40 E10 + 0.30 T10 + 0.20 D10 + 0.10 P60.
- No weights, thresholds, windows, or event definitions were retuned using post-lock outcomes.

### Cross-provider reproduction of the October target episode

| Window | Sessions | Mean R2-C |
|---|---:|---:|
| 2026-09-21 to 2026-10-01 | 9 | 56.85 |
| 2026-10-02 to 2026-10-09 | 6 | 68.06 |
| 2026-10-12 to 2026-10-23 | 10 | 64.29 |

The Yahoo adjusted-close reconstruction reproduces the target episode's higher activity score versus the preceding window. Its six target-day scores were:
- 10/02 63.24
- 10/05 64.89
- 10/06 70.61
- 10/07 70.86
- 10/08 70.52
- 10/09 68.26

The following 10/12–10/23 interval was lower than the target average, but it was not uniformly quiet; it includes a subsequent 10/22 rebound to 70.84. Therefore this alone does not establish a clean rotation-ending signal.

### Post-lock forward test

Prospective sample: 40 dates, 2026-10-12 through 2026-12-08, each with five subsequent sessions available through 2026-12-16.

Predeclared high-churn event:
next-five-session mean daily Top3 replacement >=66.6667% AND at least four distinct daily #1 sector leaders.

- Holdout event base rate: 37.5%.
- R2-C level vs. future Top3 turnover: r=0.062.
- 3-session R2-C change vs. future Top3 turnover: r=-0.171.
- 5-session R2-C change vs. future Top3 turnover: r=-0.206.
- R2-C level vs. current 10-session leader entropy: r=0.372.
- R2-C level vs. current 10-session Top3 turnover: r=0.158.

For a strictly frozen-threshold comparison, the 20th/80th percentile cutoffs were derived only from pre-cutoff observations through 2026-10-09:
- R2-C level q20=53.94, q80=66.64. Holdout upper group n=7, high-churn event rate 42.9%; lower group n=1 (too small).
- Delta3 q20=-5.01, q80=5.42. Holdout upper group n=6, event rate 16.7%; lower group n=9, event rate 44.4%.
- Delta5 q20=-6.24, q80=7.12. Holdout upper group n=2, event rate 50.0%; lower group n=4, event rate 25.0% (both too small).

### Holdout decision

1. **R2-C level:** The cross-provider reconstruction reproduces the October 2–9 high-activity episode and is still positively related to current leader entropy. However, the small holdout upper/lower groups do not demonstrate useful future discrimination. Keep it as a descriptive current ETF relative-leadership activity measure only.
2. **Delta3:** The post-lock holdout reverses the earlier exploratory direction: high acceleration was associated with a lower subsequent high-churn rate (16.7%) than low acceleration (44.4%), with small samples. Reject it as a forecast/setup signal.
3. **Delta5:** Too few high/low observations and no useful correlation. Reject.
4. Do not label R2-C as a future rotation probability or an impending-end probability. Do not show a fixed 0–100 probability scale.
5. No production UI, API, R1 formula, deployment, or PC source file was modified.

This is a vendor-separated price-data reconstruction and a short temporal holdout (46 post-lock sessions), not a second independent market universe or a full independent calendar-year validation. Direct fund-flow data would still be required to claim actual capital rotation.


### Current PC source freshness confirmation (#7894)

The existing independent Controller was used to reread the current local PC files (read-only):
- Request [#7894](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7894): PASS, 10/10 result checks, operational writes=0, publication disallowed.
- Existing IEX file mtime: 2026-10-12T13:15:11.785Z; source generatedAt: 2026-10-12T13:15:08.247Z.
- All 12 SPY/sector series still contain 539 observations from 2024-08-15 through 2026-10-09.
- Post-lock common ETF dates after 2026-10-09: 0.
Thus no newer post-lock ETF prices were present in the local PC file at the time of the read. Yahoo Finance was used only as a separate vendor extract for the external post-lock test; the local source was not modified.

## Later paid MarketParquet ETF history — read-only PC validation #7902

A later stored ETF source was present on the PC and had not been part of the earlier 539-session IEX-only calculation. The existing marketparquet-paid/etf_daily store was inspected through the approved independent Controller, using only its connection receipt, daily ETF receipts/projections, and the four existing historical price/repair JSON files. No stock batches, provider/network calls, database writes, or data collection were used.

- Controller request: [#7902](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7902)
- Request ID: pc-r2362-marketparquet-postlock-etf-20261217-10
- Executable SHA:  bd8e55c557d6ddbda9e677b658c872eb63965501
- Private result: ansqhd5774-Choi/zgmini-private-results/research/7902/d55efdf1fb1a529aea41ef6872d96d4fc06bac088a3e790078db88c461fca203.json
- Function completed and the complete private result was delivered. The Controller wrapper's three result checks failed only because the check contract expected arrays at object pointers (/sourceCoverage, /postLockR2, /postLockForwardDiagnostics). The result itself contains those objects and valid observations; this was a response-check shape error, not a PC or calculation failure. The research code now emits explicit one-row summary arrays for future response checks. Do not replay #7902.

### Stored coverage and source seam

- MarketParquet plan: full; sectorContinuationAfter=2026-11-11.
- Paid ETF files: 763; overall dates 2023-11-30 to 2026-12-15.
- Post-continuation dates through 2026-12-16: 23; all 23 contain SPY plus all 11 sector ETFs.
- First complete post-continuation session: 2026-11-12. Last: 2026-12-15.
- Thus this PC dataset does not cover 2026-10-12 to 2026-11-11; it begins again on 2026-11-12. Do not interpolate this missing period.
- Existing IEX vs. MarketParquet close overlap on 2026-10-09: all 12 tickers matched; maximum absolute relative close difference 0.0004 (0.04%).
- Historical 2026-08-27 repair was backed by explicit MarketParquet evidence; no price interpolation or carry-forward was applied.
- To avoid interpreting the gap from the last pre-continuation IEX date to the first paid MarketParquet session as a one-day return, the first complete paid session and its following daily turnover/rank-movement observation were invalidated. No source file was changed.

### Later paid-source R2-C observations

After the ten-session window and 60-session P60 warm-up, 13 valid R2-C observations were available from 2026-11-27 to 2026-12-15:
- Mean R2-C: 61.5785.
- Score bands: below 40 = 0; 40–60 = 4; 60–80 = 9; 80+ = 0.
- Current score vs current activity correlations: Top3 turnover r=0.440; leader entropy r=0.830; rank movement r=0.856.
- Forward diagnostic sample: n=7; future high-churn event base rate 42.86%.
- R2-C level vs future Top3 turnover r=0.517; vs future leader entropy r=-0.827.
- 3D score change vs future Top3 turnover r=0.296; vs future leader entropy r=-0.751.
- No five-offset 60-prior-session walk-forward stream had enough post-continuation samples (all offsets n=0).

This is a very small, late-source sample. The correlation swings are unstable at n=7 and are not evidence of probability calibration or a confirmed predictive edge. The missing 2026-10-12 to 2026-11-11 interval and the source transition mean it is a later stored-source cross-check, not a complete contiguous out-of-sample holdout. Keep all post-lock values descriptive only.

### Updated decision

The local PC now has a later 23-session MarketParquet ETF history, so the earlier claim that no post-2026-10-09 ETF history existed is superseded. It does not provide enough observations for a robust independent validation. R2-C remains a current ETF relative-leadership activity descriptor; future likelihood/ending probability remains unvalidated. Delta3 is not promoted. R1/UI/API/deployment remain unchanged.


## Full independent MarketParquet 763-session ETF history — completed #7905

The whole paid ETF daily archive was recalculated independently, without mixing the IEX history into the MarketParquet price series.
- Controller: [#7905](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7905)
- Request ID: `pc-r2362-marketparquet-full-history-20261217-11`
- Source SHA: `ed6c4b074fca73e315329f47f21f89f6eb62a1ff`
- Result: PASS, all seven result checks; operational writes=0, publicationAllowed=false.
- Private result: `ansqhd5774-Choi/zgmini-private-results/research/7905/57de4f0f4a2c3fed769f12187327805b71ebcce02bdf9452b806e92796105e90.json`.

### Data coverage
- 763 paid ETF sessions, 2023-11-30 through 2026-12-15.
- All 763 dates had SPY and all 11 sector ETF rows; incomplete dates = 0.
- 713 ready R2-C scores after rolling warm-up.
- This is split-adjusted MarketParquet ETF price data only. IEX and MarketParquet are not blended. No interpolation, carry-forward, provider call, stock inputs, DB/D1 mutation, or publication occurred.

### User target episode reproduces on the independent source

| Window | Sessions | MarketParquet R2-C mean |
|---|---:|---:|
| 2026-09-21 to 2026-10-01 | 9 | 56.8475 |
| 2026-10-02 to 2026-10-09 | 6 | 68.0630 |
| 2026-10-12 to 2026-10-23 | 10 | 64.2853 |
| 2026-11-12 to 2026-12-15 | 23 | 61.6215 |

The target daily values:
- 10/02 63.2447
- 10/05 64.8861
- 10/06 70.6083
- 10/07 70.8608
- 10/08 70.5180
- 10/09 68.2604

This independently reproduces the 10/02–10/09 elevation seen in IEX (68.2105 target mean vs. 59.9781 preceding). The target episode is therefore not unique to the IEX collection. MarketParquet prices show the target above both the preceding and following windows. This supports the narrower claim that **ETF-relative leadership activity was elevated during the user's chosen October episode**.

### Full MarketParquet future-event diagnostics (708 samples)

- High-churn event base rate: 42.80%.
- Current R2-C vs current Top3 turnover: r=0.624.
- Current R2-C vs current leader entropy: r=0.733.
- Current R2-C vs current rank movement: r=0.497.
- R2-C level vs future Top3 turnover: r=0.096.
- R2-C level vs future leader entropy: r=-0.004.
- R2-C top quintile high-churn event rate: 40.56%; bottom quintile 37.32%.
- Score >=70: n=58; high-churn event rate 37.93%, below the 42.80% base rate.

The full source supports current activity measurement, not future event prediction.

### Acceleration diagnostics

Across the full source, score-change correlations remain small:
- Delta3 vs future turnover / entropy: r=0.041 / 0.028.
- Delta5 vs future turnover / entropy: r=0.043 / 0.029.
- Delta3 top vs bottom quintile high-churn rates: 45.77% vs 39.01%.
- Delta5 top vs bottom quintile: 45.07% vs 38.30%.

The 60-prior-session, five-offset non-overlapping-stream test gives mixed results:
- Delta3: upper/lower high-churn rates (offsets 0..4) = 48.28/30.43%, 58.33/42.86%, 57.14/28.00%, 38.10/33.33%, 39.47/48.00%. Last two offsets weaken/reverse.
- Delta5: upper/lower = 42.86/34.78%, 62.50/46.15%, 57.14/20.83%, 39.29/34.78%, 36.36/33.33%. Upper is higher in all five offsets in this one source, but stream samples are small and interlaced; they are not five independent datasets. The full 708-sample linear correlations remain close to zero.
- Neither acceleration variable is calibrated or sufficiently robust to be represented as a probability.

### Later post-discovery window
The 2026-10-12 to 2026-12-15 period has 46 ready activity scores and 32 forward samples:
- High-churn base rate: 37.5%.
- R2-C vs future turnover / leader entropy: r=0.126 / -0.393.
- Delta3 vs future turnover / entropy: r=-0.088 / -0.358.
- Delta5 vs future turnover / entropy: r=0.191 / -0.351.
- Prior-60-session walk-forward streams are empty because the post-discovery segment does not contain enough history for the prescribed 60-session threshold.

This post-discovery segment does not validate the acceleration hypothesis. It is a small later period, not a full independent-year holdout.

### Updated research conclusion

1. The user's 10/02–10/09 high-activity episode is reproduced across two distinct stored ETF data sources: IEX target mean 68.2105 and MarketParquet target mean 68.0630; both are above their preceding and following windows.
2. R2-C is supportable as a **descriptive ETF relative-leadership activity** measure.
3. R2-C level is not a useful future rotation-onset/ending probability. Future correlation remains weak on both sources.
4. Delta3/Delta5 acceleration is not sufficiently stable or calibrated for a predictive label. The earlier 252-day delta3 separation weakens in longer histories and later data.
5. This still is not direct fund-flow proof. ETF price leadership changes can be called relative rotation/activity, not confirmed cash movement.
6. Keep R1, UI, API, bands, labels, and production untouched. Do not deploy a future probability indicator on this evidence.


## Frozen prospective R2-C signal — 2026-12-15 MarketParquet close (#7909)

A forward-only checkpoint has now been frozen on the latest complete stored MarketParquet session. The formula and event definition are fixed before any subsequent daily price observation is admitted.
- Controller request: [#7909](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7909)
- Request ID: pc-r2362-marketparquet-prospective-lock-20261217-13
- Source SHA: 6bf978a031e74cda86fb7b471ac4e1a6ca515d88
- Result: PASS, 8/8 checks; operational writes=0; publicationAllowed=false.
- Private result: ansqhd5774-Choi/zgmini-private-results/research/7909/ec1dacad4bf2c43d757bc4c0e0febb23f18998798477e605da67dd47aedce5c3.json.

### Frozen signal

- Signal date: 2026-12-15.
- R2-C level: 61.0189.
- Components: E10=76.4993; T10=70.3704; D10=37.3737; P60=18.3333.
- Delta3=+2.5635; Delta5=+8.2641.
- Historical threshold sample: exactly 60 prior valid trading sessions, 2026-09-21 through 2026-12-14.
- Delta3 20th/80th thresholds: -4.7046 / +6.0152.
- Delta5 20th/80th thresholds: -4.0330 / +5.9949.
- Signal flags: Delta3 upper20=false, lower20=false; Delta5 upper20=true, lower20=false.
- Lock contract SHA-256: 3f39b8b88fefacc8fc31e0ecc0e3eff33d320ea69d6e7f7ab845c7c73d4d7851.
- Signal snapshot SHA-256: f1cb5f56add7c598955de1b531968e6f62b3682b5e4fd58f8f072ba525ec41c4.

### Fixed future outcome contract

The next-five-session high-churn event is frozen as:
- Mean daily Top3 replacement >=66.6667%.
- At least four distinct daily #1 relative-return leaders among the five sessions.
- Price source remains MarketParquet paid split-adjusted ETF/SPY daily close.
- No interpolation or forward filling; an incomplete 12-ticker session invalidates the corresponding daily return.
- No retuning after the lock; the 60-session Delta3/Delta5 thresholds remain the values above.

At lock time there were zero post-signal price observations in the saved data. State is FROZEN_WAITING_FUTURE_5D; the next five outcome dates are not present yet. This is a prospective checkpoint, not a result. No probability is calibrated and no success/failure outcome is claimed.

This lock is separate from the retrospective discovery/robustness runs above. It exists to prevent retrospective threshold adjustment; future evaluation must consume this exact snapshot and must not alter the formula, threshold, or event definition.


## MarketParquet coverage inspection — path resolution follow-up

A first read-only request (#7915) executed successfully but returned:
- auditFiles=0, eligibleFiles=0, verifiedFiles=0;
- no coverage sessions;
- sector coverage all 0/0.

This output is **not evidence that no Parquet data exists**. The saved local audit/runtime inventory separately records date-named files under `theme-market-history-r131/marketparquet-r165` and `theme-market-history-r131/marketparquet-r167`; the first request did not expose the actual directory entries, so the path/root mapping remains unverified.

A bounded directory-name diagnostic was added to the same research-only inspector and submitted as Controller #7924:
- requestId: `pc-r2362-marketparquet-path-diagnostic-20261217-11`
- source SHA: `03fda446e9f052e930e45b75233e06576d0438fd`
- exact readPaths remain only `theme-market-history-r131/marketparquet-r165` and `theme-market-history-r131/marketparquet-r167`.
- output includes at most 30 raw filenames and 50 ETF audit candidate names; no price values, rows, or raw data are returned.

The original #7915 result is preserved and not rerun. No source data or operational state was modified.


## MarketParquet directory mapping and audit-filter defect isolated

Controller #7924's private result established that the data-root mapping is correct:
- base directory name: `theme-market-history-r131`
- raw Parquet directory: `marketparquet-r165`, 763 entries
- audit directory: `marketparquet-r167`, 818 entries
- raw Parquet filenames are present through 2026-12-15.
- audit candidate filenames include date-named files after the 2026-10-09 discovery lock, through 2026-12-15.

The reason #7915 reported zero eligible audits was in our source, not missing PC files: its 64-hex-character SHA predicate was accidentally double-escaped (`\\w` in a regex literal), so it did not match hexadecimal digests. The predicate is now explicitly `/^[a-f0-9]{64}$/i` in `isValidMarketParquetAuditMetadata`, with a regression test for valid hex, invalid hex, and wrong digest lengths.

- #7924: completed with a response-check failure only because nested `pathInventory` was checked at the wrong JSON pointer; private result confirms the path contents above. Not rerun.
- #7925: BLOCKED before execution due unsupported `minLength` property in request check; closed without source execution.
- #7926: new execution with supported checks and fixed source SHA `d977818d256a70455b5ed55266dfd1212a1dfe0e`; pending at time of this update.

This does not yet establish that Parquet file hashes match the audit metadata or that all 11 ETF rows exist on a given session. Only the corrected #7926 decode/hash result can establish that. No price values are exposed; no provider call, raw-data publication, or operational write occurs.

## Retained-result verification — 2026-12-17

Controller #7941 completed the research but its array-only check contract failed on five object pointers. The original FAIL is preserved. #7942 was blocked by invalid camelCase check IDs; no execution occurred. Corrected successor #7943 officially returned RESEARCH_COMPLETED, 10/10 checks PASS, private delivery DELIVERED, operationalWrites=0, publicationAllowed=false. Source f4e68ece561a1b23e04c04d6ec8f6a53df46f1a8; private blob b302c7162ce150f018a5173462fd63dda442b7be independently retrieved and matched. No original price calculation was repeated.

The research result establishes coverage and execution integrity, not predictive validity. The frozen five-session prospective checkpoint remains pending. No formula promotion, UI change, or deployment is authorized by this receipt.


## Activity window and blend research — 2026-12-17

#7944 completed PASS 2/2, 40 combinations, 108 derived daily scores each, audited MarketParquet only. Seven-session attainable entropy candidate weights E/T/D/P = 60/20/15/5. Target mean 78.6109, preceding 67.9145, following 66.3241. Five-session candidate is more volatile (6.1475 daily absolute change vs 4.7353); ten-session candidate is smoother (3.2362). Exploratory preference: seven sessions, not a production selection.

Retained-score causal blend: 70% absolute activity plus 30% midrank percentile against previous up to 60 scores, minimum 40. On 68 eligible dates, target 80.5984, preceding 64.3105, following 59.9269. Same discovery episode used for candidate comparison; no independent confirmation of superiority. Missing history returns N/A. Research implementation ba3cc3f439224cfae91f1e9e14eaad032f809ec7; tests 97765e0649165bb97e8690b3a08d4b7e6eeb5ac5. Frozen prospective checkpoint unchanged. No production formula, UI, API, DB or deployment change.

## Activity blend sensitivity checkpoint — 2026-12-17

Retained #7944 data, seven-session attainable candidate. Percentile weights 0/10/15/20/25/30% give target-minus-following gaps 12.2867/15.0816/16.4791/17.8766/19.2740/20.6715 and mean absolute daily changes on Oct 26–Dec 15 of 4.5658/5.4664/5.9167/6.3670/6.8172/7.2675. Exploratory preference 15%, not a unique optimum or independent validation. 85/15 means before/target/after 66.1125/79.6046/63.1255; Dec 15 61.4680. 68 ready, 40 insufficient-history dates; min/max 41.4938/86.3841. Retained function replay reproduced these values. Implementation 849229c70e43896dcc5ee7bcf28d753e23474334; regression 621727e3a51c68ed3a10f765a32780f0316636e6; CI runs 49884877558, 49884877546, 49884877527 all success. Original 70/30 default and frozen R2-C unchanged. No production promotion or deployment.


### Full paid archive activity candidate (#7952)

Controller PASS 2/2; private blob `dd5d51927609665b721bf10f40b82d04a277d5b3`, source `719dab78e5d70dc5c22c3e8e1ac2fb51f0ab7b83`. 763 sessions, 713 base rows, 673 final READY, 40 warmup. First READY 2024-04-11; last 2026-12-15 score 61.46795737256915; range 36.161799–90.345202. Before/target/after means 65.893984/79.652580/63.125520. Compared with #7947: 68 overlapping READY dates, 20 differences confined to 2026-09-10 through 2026-10-07, max 1.603659; remaining 48 equal within 1e-9. Pattern is consistent with short-history percentile reference expanding from 40 to 60 observations; component-level replay needed to establish exact attribution. Full archive is preferred for subsequent research. #7949/#7950 closed superseded; direct decoder failure remains unresolved, not required for paid projection route. No production promotion or forecast probability claim.

### Retained parity replay

All 68 overlapping READY rows compared against #7944 base scores and #7952 full archive. Short reference count 40–59 explains the observed pattern; 48 rows with 60 prior observations agree within 2.85e-14. Implied full-reference percentiles lie on the 60-observation midrank grid within 1.71e-13. This supports, but does not independently prove, early component parity. Candidate weights E7/T7/D7/P60 = 60/20/15/5, then 85% absolute + 15% prior-score percentile. Keep existing production R1 and frozen R2-C unchanged. No publication approval inferred.
> **2026-12-18 PR 정리:** 이 문서는 날짜별 연구·실행 증거의 역사 기록입니다. 아래의 "R2 미선택" 등은 해당 절 작성 시점의 상태이며 현재 제품 판정이 아닙니다. 현재 Main의 R2 공개 reader·Writer·UI는 보존했습니다. 이번 PR의 잔여 변경은 읽기 전용 연구 도구·격리 테스트·이 기록뿐이며, 산식 선택·가중치·운영 게시·Task·DB·UI를 변경하지 않습니다. 공개 API는 별도 PR #2388의 고정 검증 함수로 실제 READY/714개 이력을 확인했습니다. 연구 자료의 가정·과거 수치가 현재 가격·공식 상장 전수·Production 전체 검증을 의미하지 않습니다.

