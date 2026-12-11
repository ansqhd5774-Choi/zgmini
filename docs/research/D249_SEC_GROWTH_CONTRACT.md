# D249 SEC company growth — source classification and RPO candidate contract

Parent #1883. Evidence: issue comment 7617504339; Windows retained archive inventory 3/3 PASS, selected Native 3fe1cf744da7c2d8a42548c0752ae0f168a56c0c. No new provider calls or operating writes.

## Source classification
- Revenue growth: reuse common financial history, no new formula.
- RPO: exact us-gaap RevenueRemainingPerformanceObligation USD, IONQ 13 retained rows; ADI/ADP absent in sampled archive. Row count is not period coverage.
- R&D/SBC/current assets/current liabilities: existing supplemental source present in 3/3 samples; common fiscal calendar adaptation needs separate compatibility proof. CAPEX exact checked tags present 2/3; no unapproved substitutes.
- EPS guidance: existing EPS-only extractor; current corpus has zero IONQ records, ADI/ADP each 7 accession directories and 14 documents. Inventory is not parsed or fresh guidance evidence. Investigate existing enrollment and approved shared guard before any acquisition.
- Revenue guidance: distinct metric contract, no modification of E1-R5 EPS parser. Segment count is not segment revenue. Geographic/segment revenue and backlog not established by inventory; defer pending automated source proof.
- No manual transcription, individual issuer collector, new schedule or mass collection.

## First implementation: pure RPO candidate
Reuse normalizeCompanyCik/Ticker/Exchange and resolved security identity contract from company filing candidate, and withCompanyFactsArchive for retained ZIP access. Exact tag only; USD only; 10-K/Q and amendments; strict dates and accession; filed <= asOf, end <= filed; nonnegative safe integer USD; instant facts only (no start); do not equate deferred revenue, bookings or backlog with RPO. Missing source/tag/valid observation stays missing, not zero.
Group by actual period end; no calendar-quarter assumption. Select most recent filing date per period; equal-date conflicting values remain missing, never silently choose an accession. Retain exact source tuple and deterministic accession ordering for equal values. Latest period conflict must not fall back to stale period as current. Keep historical period and filing date distinct. No future-as-of data. Bound input size and fail closed on malformed shape. This is a private candidate, publicationAllowed=false. No D1 schema/key, Writer, schedule or runtime changes at this stage.
Tests: identity mismatch, missing issuer/tag, explicit zero, negative/invalid unit, duration contamination, future filing, amendments, same-date conflicts, deterministic duplicate collapse, non-calendar reporting dates, no legacy mutation. Real retained archive comparison after fixture tests; inventory alone does not establish exact values. Public schema and approved effect path remain later stages.
