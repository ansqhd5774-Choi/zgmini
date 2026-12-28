# E1-R5 guidance completeness improvement
Baseline: 1a38865860feebd1d2efb282e5fda0f2dd77791c
Existing audit 87.6% preserved. No production activation authorized.

## Current checkpoint — 2026-12-28
M4 development checkpoint remains **50%**; M5 has not passed. Draft PR #2837 remains the same development scope. Do not resume unrelated ETA538/DOL diagnosis, Controller installation or Native verification loops for this isolated benchmark.

- Fixed original sample verified:168 distinct accessions,58,884 bytes, SHA256 `65e5f656a9884006b8c6543ec692be5f33d4c22892b2b46deb912b91c3343d7a`.
- Retained document paths were checked against the actual collector layout and current499 / historical995,1984,2961 ledger entries. None of the fixed168 accessions has a retained original or matching ledger entry. This is a missing benchmark input, not a failed PC or Provider call.
- [Offline readiness evidence](evidence/2783-m5-offline-readiness-20261228.json):0 replayed documents; precision/recall `null`, not0% or100%. Existing87.6% audit is a different measure and remains unchanged.
- [Exact acquisition specification](evidence/2783-m5-acquisition-manifest-20261228.json):168 primary and directory URLs, all marked **PROPOSED_NOT_EXECUTED**. It is not official-universe verification or proof of downloaded bytes. `acceptedAt` stays null until obtained from official filing metadata; filed dates must not become guessed midnight timestamps.
- New offline replay consumes exact source text, independently reviewed source-bound labels and a complete attachment inventory. It reports TP/FP/FN, precision/recall, unresolved exclusions, future outputs and duplicate records. Uncovered/empty data cannot satisfy M5. A supplied boolean alone is not evidence that real filings were reviewed.
- `prepareM5ReplayReadonly(base,{asOf,documents,references,filingInventories})` reuses the existing sample/inventory readers. It performs no fetch and no writes. The caller may save its returned preparation report outside operating data. `replayGuidanceSampleR3()` is pure and reusable with M4 reviewed text; no operating imports or formula changes.

### Exact next execution
1. Within the approved source-collection scope, retain the fixed168 filings' official accepted timestamps, directory inventories and every relevant original exhibit. Reuse SEC authentication/contact identity, shared rate budget, access-error stop and resumable checkpoints. Do not run a per-file unbudgeted downloader or replace the sample with already-retained different filings. The manifest does not authorize SEC calls or operational mutation.
2. Bind M4 reviewed text to original bytes and hashes. Prepare independent expected records with reviewer/time and exact text spans; do not generate the benchmark truth from the extractor under test.
3. Invoke the existing offline replay with all168 identities, verified reviewed documents, complete filing inventories and independent references at an explicit UTC cutoff. Preserve all unresolved evidence. Only the existing G15 thresholds and coverage can promote M5 to60%.
4. Continue M6 historical replay and M7 shadow checks. G10 aggregation approval and M8 operational activation remain distinct from M5 development. No production activation, main merge, SQLite/D1 mutation or Controller installation was performed for this checkpoint.
## Findings
R1 history collector defaults to 550 days and 2 prior filings per issuer; R3 uses 730 days and 6. Both use recent submissions and first matching HTML/TXT exhibit. Production and reference forward modules share blob 438d93a2c00e16ba6a9043d026357c442033c90a. Reuse module also selects latest filing and requires found.length===1. Native parser is separate. Do not infer installed version from repository source.
## Requirements
- G01: use verified official point-in-time universe; preserve membership provenance.
- G02: enumerate all eligible filings in approved date interval, no per-issuer total cap.
- G03: retain SEC request budgets, throttling, resumable checkpoints and stop on access errors.
- G04: enumerate overlapping submissions archives; deduplicate CIK/accession.
- G05: inventory all exhibits; preserve originals, support PDF/image review, record unresolved attachments.
- G06: preserve point, range, qualitative, withdrawn and non-EPS forecasts separately; point values normalize low=high only when explicit.
- G07: resolve fiscal period, metric, basis, unit from explicit document context; never guess.
- G08: preserve first forecasts and unresolved records; missing prior affects comparison only.
- G09: independent timelines by CIK/period/metric/basis/unit; preserve reaffirmations and revisions; do not bridge withdrawals or unresolved conflicting events.
- G10: multiple comparable keys must not silently exclude issuer; proposed issuer-level aggregation requires explicit approval and shadow sensitivity testing before activation. No change to existing formula yet.
- G11: persist source hash, accession, document, evidence location, extraction version and reason for every exclusion.
- G12: retain PIT, source integrity, same-key comparison, no lookahead, no duplicate weighting; withdrawal is not downgrade, missing is not neutral.
- G13: preserve S12B CFO source, existing weights and missing-weight policy.
- G14: verify production, reference, reuse and Native parity; inventory active collector and installed versions before implementation approval.
- G15: shadow replay original 168 filings and full approved historical universe; independent labeled truth, precision/recall target >=99%, zero PIT violations and duplicate weighting; report all unresolved cases.
## Milestones
M1 10% inventory and spec; M2 25% isolated extractor; M3 40% normalization/comparison; M4 50% attachments; M5 60% 168 replay; M6 75% historical replay; M7 85% CI/shadow; M8 95% approved deployment; M9 100% live verification.
## Open gates
Active current collector full source and R2 collector inventory, installed SHA, exact regression execution, aggregation approval, official universe verification. M1 remains incomplete until source inventory is closed. No operational data mutation or SEC requests for this documentation change.
