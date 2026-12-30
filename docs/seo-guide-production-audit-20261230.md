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
