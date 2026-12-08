# D234 공통화 의존성 조사 — 2026-12-09
Main 파일 blob 기준 소스 점검. 운영 설치/갱신/실제 데이터 신규 확보와 별개. D233 UI 및 D232 자동화 기준 유지.

| ID | 실제 파일 (Main) | blob | 확인 결과 | 처리 |
|---|---|---|---|---|
| C01 | scripts/research/company-universe-identity.mjs | 50b37e46549173f34a20ce9dbf1f3b734ca83f45 | Nasdaq/other/SEC directory parse + mapping summary | REUSE_RESEARCH |
| C02 | scripts/research/company-universe-coverage.mjs | 7f73f9a04af5e988d7a5f4d0d0ca9b8772bd43d4 | ticker normalization, exchange match, CIK ambiguity, per-CIK cache; aggregate coverage not production resolver | REUSE_LOGIC |
| C03 | scripts/research/company-official-identity-coverage.mjs | c3b2ad73bab34465334b700c0f11fb5faad5e53a | receipt hashes; selected non-ETF/non-test candidates not final common stock universe | REUSE_RESEARCH |
| C04 | scripts/research/company-stored-submissions-coverage.mjs | 69c002c9540781545616552abda7004370379ca7 | existing CIK files, ticker/exchange mapping, ambiguous identities | REUSE_LOGIC |
| C05 | scripts/research/company-universe-intake.mjs | be34966c4dbd369aec7035879983d50e7a55be77 | guarded three-source research intake, private workspace receipts | REUSE_RESEARCH; no scheduled activation proven |
| C06 | lib/company-facts-archive-readonly.mjs | 1252e2e56ee72aace036241513481965614a8c3b | common archive reader, CIK entry | REUSE |
| C07 | scripts/pc-writer/earnings-r5-official-refresh-r1.mjs | eca604e9abfa6418826926dc2c3d47920dab30ed | bulk SEC ZIP, CIK universe selection, conditional HTTP, atomic swap; explicit researchOnly/productionActivation:false | REUSE_CANDIDATE; actual active refresh path unverified |
| C08 | scripts/pc-writer/asset-r10-marketparquet-stored.mjs | 37e2afa68c754e4d7dfd75756c5c368b6b27eef0 | stored shared paid data, ticker variants, PIT scope | REUSE; rights retained |
| C09 | scripts/pc-writer/collect-local.mjs | a83efa1859a8cd384e2d7d2e83961f93b38bed38 | core-only calls collectIonqSubmissionsOnce after normal job, catches failure; registration in source not actual runtime | PARAMETERIZE_EXISTING_LANE |
| C10 | scripts/pc-writer/run-local.mjs | bb391110061d2d98dab60d385c61d078086af1d7 | three fixed IONQ publication calls in existing writer | PARAMETERIZE_EXISTING_LANE |
| C11 | scripts/pc-writer/ionq-filing-publication.mjs | 230f7949421a6d39b3e357a4f3fe822153e2e6e0 | fixed key/ledger, CAS select/insert/update | PARAMETERIZE_WITH_COMPAT |
| C12 | scripts/pc-writer/ionq-financial-history-publication.mjs | 93aa2dd56cf0050b1687d7fb55577779f955c9c5 | fixed history key/ledger and CAS | PARAMETERIZE_WITH_COMPAT |
| C13 | scripts/pc-writer/ionq-supplemental-publication.mjs | d2b9867a253678422a37eb1cad4cc9eb48874f87 | fixed ledger; shared archive; effects helper | PARAMETERIZE_WITH_COMPAT |
| C14 | lib/ionq-financial-history-source.mjs | d1c32db49dbf2530865b4375d998bde694796b3d | hardcoded CIK and ticker | PARAMETERIZE |
| C15 | lib/ionq-financial-history.mjs | 61a14264e9c6e0be8bbe45a57e25365b31b8e5e1 | identity validation fixed; history algorithm reusable, fiscal-period assumptions need audit | PARAMETERIZE |
| C16 | lib/ionq-financial-history-vintage.mjs | 32ee491fda6a1ca3f41f5e05212887549c60febe | historical fixed IONQ/date forensic tool | RESEARCH_ONLY not production prerequisite |
| C17 | lib/ionq-filing-references.mjs | 11dea24f9eeabc4da6c67414462cb6c018991219 | fixed CIK/schema/ticker; anchor match | PARAMETERIZE |
| C18 | scripts/pc-writer/earnings-r5-sec-history-backfill.mjs | a13380fed50f93e73c83b41d1b81e03691885cc4 | multi-CIK 8-K/A scope (D233) | REUSE_SCOPE |

D233 separately records fixed submissions intake, filing/supplemental source, four D1 readers, card, fallback and overview. Do not count C01–C18 as complete repository enumeration. Searches were bounded, not recursive tree. No production resolver, actual scheduled SEC ZIP refresh, all-provider operational receipts, manual JSON reference absence or complete dependency inventory proven.

Next: locate active Core SEC and paid MarketParquet refresh registrations and retained identity research receipts, confirm exact existing identity input coverage. Then design one identity parameter contract (issuer CIK vs security ticker/exchange; multiple share classes and ticker changes; no ambiguous mapping or name-only join). Keep old IONQ D1 keys/URL and CAS ledgers compatible; do not publish or migrate yet.

## D235 retained actual evidence (no replay)
- [#5719 PASS](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5719#issuecomment-7402011207), private blob 505426505a51902922b4bc191795056d011f377c verified by exact fetch. AsOf 2026-12-03; price observation 2026-12-02; stored submissions scope only: 663 securities, 488 unique issuers, 663 facts available, 526 price matches. Not official listed universe.
- [#5815 PASS](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5815#issuecomment-7406193294), private blob fd1b7e150da7560835eb7225d5c4f1be7e3b3446 exact. 6481 normalized unique price tickers, 500/500 valid stored submission documents, 12 ambiguous-exchange documents, 526 matched, 5955 missing, 0 ambiguous matched tickers; 485 matched issuers. 526/6481=8.116%. No raw prices reproduced. No new API calls/writes; no full universe coverage claim.
- [#5779 final](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5779#issuecomment-7408252663) and [#5726 final](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5726#issuecomment-7408251897): official directory source receipts 0/3, original preclaim BLOCKED then not_planned scope withdrawal. No reactivation, no global gate change. #5672 inventory PASS only; #5675 ZIP scan PARTIAL, not operational refresh proof. Existing D205 IONQ stored submissions and later D217 D1 evidence preserved.
- Automatic scheduled refresh for identity directory and CompanyFacts ZIP not yet proven. Existing shared archive and retained mapping are usable inputs, not complete identity registry. Next narrow actual Core source registration and refresh evidence; issuer/security identity contract candidate from existing validated sources (ticker/exchange vs CIK, ambiguous match fails closed; no name-only joins; no 5000 collection). A1 remains partial.
