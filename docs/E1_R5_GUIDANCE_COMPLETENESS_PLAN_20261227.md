# E1-R5 guidance completeness improvement
Baseline: 1a38865860feebd1d2efb282e5fda0f2dd77791c
Existing audit 87.6% preserved. No production activation authorized.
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
