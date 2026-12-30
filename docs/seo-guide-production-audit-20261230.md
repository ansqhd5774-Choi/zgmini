# SEO guide production audit — 2026-12-30

- PR: #2961; exact CI head: 7165b824be485aff8b57f695b97318b0af451fc7 (9 successful jobs)
- Main: 30a1bd90170322c55594ead62b63c4d7d2c3da0b
- Request: #2964; run: 52754189729; receipt: https://github.com/ansqhd5774-Choi/zgmini/issues/2964#issuecomment-8221533779
- Observed: 2026-12-30T12:54:45.967Z
- Artifact: 18240914166; ZIP 426252 bytes; independently computed SHA256 f23fd6718d21663eb072fc40e74d839c0ef398d3051e4653bcd658f77b0191b1 matches GitHub digest.
- Independent ZIP member SHA256: 37/37 manifest entries match; report file hashes 36/36 match.
- HTTP cases: 32/32 final expected URL and HTTP 200; no reported request, SEO, crawl or legacy-link errors; agentDifferences empty.

## Redirect ledger

Each row represents two agents (browser and Googlebot), with identical observed status chains.

| Path | HTTP slash | HTTP no slash | HTTPS slash | HTTPS no slash |
|---|---|---|---|---|
| /guides/fear-greed-buying | 301→200 | 301→308→200 | 200 | 308→200 |
| /guides/cpi-pce-release | 301→200 | 301→308→200 | 200 | 308→200 |
| /guides/fomc | 301→200 | 301→308→200 | 200 | 308→200 |
| /guide/fear-greed | 301→308→200 | 301→308→308→200 | 308→200 | 308→308→200 |

## Document integrity

- sitemap.xml: HTTP 200; source and deployed bytes match; SHA256 383897012d66522ab131fc547778c8e97662757f5e87606af40ea8ff29cd0b7c.
- robots.txt: HTTP 200; source and deployed bytes match; SHA256 04b19f5b471aeafa0e77d97ba50df8fc6b6aadcf959ba3acba38e8a5e9eac792.
- Mismatch ledger: zero detected within the 32-case scope. Multi-hop redirects are observed optimization opportunities, not failed checks.
- Limitations: user-agent simulation is not actual Googlebot access or Search Console indexing confirmation. Artifact retention expires 2027-01-06; ledger preserves results, not full response bytes. Independent hash verification used downloaded ZIP bytes, not a second live HTTP collection.

## PR #2965 — credit/debt risk HTML direct-link verification (2026-12-30)

- Original fix: PR #2965, merged Main `c20726a39a58afb39c5eab94522ab4b6daad835a`.
- Read-only evidence extension: PR #2969, merged Main `e792c15c683918b690986584a53211433bfc9d6e`; approved GitHub issue #2970 (requestId `9e35298e-8b3b-497f-94ea-f2c1d2ed6b4c`).
- Workflow: [run 52760184756](https://github.com/ansqhd5774-Choi/zgmini/actions/runs/52760184756), success. Observed at `2026-12-30T13:30:47.871Z`.
- Archive: `seo-guide-audit` artifact `18243194782`, 502044 bytes; GitHub and independently measured ZIP SHA256 `e0e2f0144ab22e44a6590a1539e208fcc49469680873aecdadd077b78ee6bf5c` match.
- Manifest: SHA256SUMS `41/41 PASS` by both GitHub `sha256sum -c` and separate local Python `hashlib.sha256` checks on extracted ZIP member bytes.

| Page | User-Agent simulation | Raw HTML bytes | HTML SHA256 | Retired href | Replacement href | HTTP/canonical |
|---|---|---:|---|---:|---:|---|
| /credit-risk/ | browser | 140505 | `f3d3bab96a458490d4cb96bdbc1fcfa390d935dc47a6435a547ded24d153579c` | 0 | 3 | 200 / 0 errors |
| /credit-risk/ | Googlebot | 140505 | same as browser | 0 | 3 | 200 / 0 errors |
| /debt-risk/ | browser | 112957 | `b2241318b8a4340508d95bf08f30d9c60c8010a2a24649810e5b14f5c0e0b407` | 0 | 2 | 200 / 0 errors |
| /debt-risk/ | Googlebot | 112957 | same as browser | 0 | 2 | 200 / 0 errors |

- Retired href refers specifically to `/liquidity-crisis/`; replacement href refers specifically to `/stagflation-risk/`. Verified from raw HTML anchor href extraction, with independent raw-byte link count and matching SHA256. Browser and simulated Googlebot responses were byte-identical per page.
- `sitemap.xml` live and source SHA256: `383897012d66522ab131fc547778c8e97662757f5e87606af40ea8ff29cd0b7c`; `robots.txt` live and source SHA256: `04b19f5b471aeafa0e77d97ba50df8fc6b6aadcf959ba3acba38e8a5e9eac792`. Both matched.
- Evidence receipt: [PR #2965 final comment](https://github.com/ansqhd5774-Choi/zgmini/pull/2965#issuecomment-8222495013); [#2970 success comment](https://github.com/ansqhd5774-Choi/zgmini/issues/2970#issuecomment-8222478336).
- Conclusion: `PASS`, retired active href 0 on both pages; replacement links present; reported canonical mismatch 0. Note: Googlebot-like User-Agent is not proof of Google's actual crawl or reindexing. Artifact is retained until 2027-01-06; permanent ledger keeps hashes and counts, not binary HTML contents.
