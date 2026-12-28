# E1-R5 guidance completeness improvement
Baseline: 1a38865860feebd1d2efb282e5fda0f2dd77791c
Existing audit 87.6% preserved. No production activation authorized.

## Current checkpoint — 2026-12-28
M4 development checkpoint remains **50%**; M5 has not passed. Draft PR #2837 remains the same development scope. Do not resume unrelated ETA538/DOL diagnosis, Controller installation or Native verification loops for this isolated benchmark.

- Fixed original sample verified:168 distinct accessions,58,884 bytes, SHA256 `65e5f656a9884006b8c6543ec692be5f33d4c22892b2b46deb912b91c3343d7a`.
- The legacy collector archive and current499 / historical995,1984,2961 ledgers have0 matches to the sample. **This is not global source absence.** Further scoped inspection found the existing M5 `sec-originals-v2` cache. All168 complete-submission parents and primary documents were verified against retained hashes and filing identities, yielding3,371 embedded documents and actual accepted clocks.
- [Offline readiness evidence](evidence/2783-m5-offline-readiness-20261228.json):167/168 complete directory inventories. One primary has a4-byte discrepancy between the index and embedded body and no verified standalone receipt; preserve the exact unresolved evidence. Do not waive this check or block the other167. The SEC directory's840 empty-size support metadata entries are recorded as metadata, not missing exhibits. Content size/hash checks remain enforced.
- [Retained source reuse manifest](evidence/2783-m5-retained-source-manifest-20261228.json):all168 identities, parent/index hashes and accepted UTC instants. No new SEC collection is needed to reuse this evidence. The original candidate sample still does not independently establish official universe membership.
- Original `.txt` byte ranges provide both text-body and full-document envelope views; the index determines which exact size matches. Existing hashed binary files are reused first. Three missing binary receipt entries were decoded from their verified parent's SEC UU representation, checked against index sizes and recorded with parent and decoded hashes. No protected original was changed. Header document counts are preserved as observations, not confused with directory inventories.
- Actual M4 applicability exposed a real gap: the synthetic-only HTML reviewer initially deferred all359 relevant documents. A separate retained-SEC HTML adapter now reuses the existing visible-text normalizer, supports attributes/inline XBRL/numeric entities and preserves table cell/row boundaries without inferring headers.358 HTML documents are text-ready;1 PDF needs binary review. The strict M2 grammar still extracts0 records from this real prose. **Normalization readiness is not successful guidance extraction.**
- The parent corpus also contains1,224 GRAPHIC documents. Their guidance relevance/content has not been assessed; they are not counted as completed OCR or covered by the358 HTML result. Triage referenced images before deciding which need M4 image review; do not make all logos an automatic global barrier or silently assume every graphic is irrelevant. The1 PDF count is not the total unresolved visual-content count.
- Precision/recall remain `null`, not0% or100%; independent labels are not yet supplied. Existing87.6% audit is a different measure and remains unchanged. M5 is not complete.
- A scoped search found the prior19-pair manual-review PASS and matching review pack from2026-10-13. Its fingerprint and sample count differ from the fixed168 sample. Preserve it for that original audit; do not relabel it as the new168-filing independent benchmark.
- Private review packets have been materialized at the operating user's temporary `2783-m5-independent-review/` directory:168 filings /358 full normalized HTML documents /9 chunks of up to20 filings. `index.json` is the resume entry. Each document carries original, parent and text hashes plus a deliberately unreviewed reference draft (`expected:null`, `independentReview:false`). The packets contain source text and must not be committed or published as new benchmark truth. The PDF remains a separate review item. Reuse the packets while the source hashes remain valid instead of re-reading the whole corpus for every resume.
- New offline replay consumes exact source text, independently reviewed source-bound labels and a complete attachment inventory. It reports TP/FP/FN, precision/recall, unresolved exclusions, future outputs and duplicate records. Uncovered/empty data cannot satisfy M5. A supplied boolean alone is not evidence that real filings were reviewed.
- `prepareM5ReplayReadonly(base,{asOf,documents,references,filingInventories,retained})` reuses existing sample/inventory readers plus the retained-submission reader; pass a prior valid `retained` result to avoid repeated hashing. It performs no fetch and no writes. `inspectM5RetainedTextReadonly()` measures actual reviewer/extractor applicability and explicitly is not an accuracy benchmark. `replayGuidanceSampleR3()` is pure; no operating imports or formula changes.

### Exact next execution
1. Reuse the verified M5 cache, not a downloader or Controller installation. Resolve the single primary size discrepancy independently and review the retained PDF. Existing accepted clocks come from the SGML header, with the existing DST-aware `officialIcsReleaseAt()` conversion; do not infer midnight or trust date-only metadata.
2. Improve real-prose extraction without inventing missing basis/units/periods. Bind M4 reviewed text to original bytes and hashes. Prepare independent expected records with reviewer/time and exact text spans; do not generate benchmark truth from the extractor or legacy parser under test. A diagnostic probe found22 legacy EPS candidates in17 documents, including questionable cross-context cases: these are not labels or accepted R3 outputs.
3. Invoke the existing offline replay with all168 identities, verified reviewed documents, complete filing inventories and independent references at an explicit UTC cutoff. Preserve all unresolved evidence. Only the existing G15 thresholds and coverage can promote M5 to60%.
4. Continue M6 historical replay and M7 shadow checks. G10 aggregation approval and M8 operational activation remain distinct from M5 development. No production activation, main merge, SQLite/D1 mutation or Controller installation was performed for this checkpoint.

Read-only resume inventory (no Provider calls or operating writes):
```js
import fs from 'node:fs';
import path from 'node:path';
const root=path.join(process.env.TEMP,'2783-m5-independent-review');
const index=JSON.parse(fs.readFileSync(path.join(root,'index.json'),'utf8'));
// Review the next chunk's entire source text; expected:null is not no-guidance.
const chunk=JSON.parse(fs.readFileSync(path.join(root,'chunk-01.json'),'utf8'));
```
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
