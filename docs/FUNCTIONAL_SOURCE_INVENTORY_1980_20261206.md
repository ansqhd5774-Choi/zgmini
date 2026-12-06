# #1980 functional source inventory — 2026-12-06 KST

## Scope / limits
34 distinct evidenced hosts (31 observed + 3 independent collectors), API-used 14 and file/HTML-used 22, two mixed (not additive). This is the recovered operating evidence scope, not a guarantee that all configured/independent services are included. Normal here means **representative intended data workflow succeeded with stored input or output and mapped workflow outcome**; not every endpoint, all roles, or fresh public UI. A normal representative outcome can coexist with another downstream gap. PARTIAL means a known role has an incomplete output; FAILED means an observed source-level failure; UNKNOWN means stored/transport evidence alone cannot establish the representative final function. Use no HTTP status-only normal rule. Mixed hosts counted in both group views, deduplicate for host union. This is an analyst classification (not a newly deployed health contract). Source-level results not reassigned based on unrelated same-run calendar logs. Some normal entries are job-level linked evidence rather than individual source-to-output lineage; explicitly noted in rows. Do not publish as final website aggregate.

{
  "API": {
    "total": 14,
    "NORMAL": 13,
    "PARTIAL": 1,
    "FAILED": 0,
    "UNKNOWN": 0
  },
  "HTTP": {
    "total": 22,
    "NORMAL": 18,
    "PARTIAL": 3,
    "FAILED": 1,
    "UNKNOWN": 0
  }
}

| Host | Type | Representative outcome | Evidence | Receipt |
|---|---|---|---|---|
| api.bls.gov | API | NORMAL | growth·employment READY; BLS 요청과 정상 수집 업무 연결 | 6074/6077 |
| api.census.gov | API | NORMAL | growth STORED, READY; M3/BFS 수집 | 6074/6077 |
| api.earningsapi.com | API | NORMAL | 실적 일정 저장 12/6 및 earnings-display HTML output 저장 | 6074/6077 |
| api.stlouisfed.org | API | NORMAL | macro·inflation 수집 및 정상 점수; 소비 입력 9그룹 정상 확보 | 6077/5820 |
| apps.bea.gov | API | PARTIAL | 소비 PCE·income 저장 성공, 실제 소비 11/13 구성점수·기존 37.3 출력; 최신 canonical PARTIAL | 5820/1999 |
| data-dbg.krx.co.kr | API | NORMAL | 한국 시장 수집 COMPLETE 및 koreaFearGreed LOCAL_READY | 6074/6077 |
| data.financialresearch.gov | API | NORMAL | OFR credit 수집 COMPLETE/COLLECTED, credit READY | 6074/6077 |
| data.sec.gov | API | NORMAL | earnings STORED·READY, 선택적 frame 404 제외 | 6074/6077 |
| ecos.bok.or.kr | API | NORMAL | 한국 시장 수집 COMPLETE 및 koreaFearGreed LOCAL_READY | 6074/6077 |
| en.wikipedia.org | API | NORMAL | 기업 실적 universe 공급, earnings STORED·READY | 6074/6077 |
| markets.newyorkfed.org | API | NORMAL | rates READY 및 점수 저장 | 6074/6077 |
| production.dataviz.cnn.io | API | NORMAL | fear-greed COMPLETE 및 output 저장 | 6074/6077 |
| marketparquet.com | API+HTTP | NORMAL | stock/ETF raw+projection 해시 최신 검증; theme10/10 및 breadth D1 readback verified | 6078/6080 |
| www.treasurydirect.gov | API+HTTP | NORMAL | API/XML 각각 exact route, treasury 달력 READY; 그룹 공동 결과 | 6077 |
| cdn.www.census.gov | HTTP | NORMAL | BFS CSV exact route, growth STORED·READY; 역사 CSV의 개별 최종 차트 동치 미확인 | 6074/6077 |
| data.bis.org | HTTP | NORMAL | DSR/TC bulk 각각 완료 및 저장 | 6077 |
| home.treasury.gov | HTTP | NORMAL | TIC 달력 READY | 6077 |
| ir.eia.gov | HTTP | NORMAL | EIA 달력 READY 및 WNGSR 입력 저장; EIA 복수 경로 공동 결과 | 6074/6077 |
| oui.doleta.gov | HTTP | NORMAL | employment 성공 및 READY 점수 | 6074/6077 |
| raw.githubusercontent.com | HTTP | NORMAL | exact fingerprint + 12/04 universe 503 provenance verified; SUCCESS run 501/503 (99.60%) | 6077/6084 |
| thedocs.worldbank.org | HTTP | NORMAL | supply 수집 COMPLETE/COLLECTED 및 정상 commodity 출력; 업무 연결, 개별 파일 동치 미검증 | 6074/6077 |
| www.bea.gov | HTTP | NORMAL | BEA 달력 READY | 6077 |
| www.bls.gov | HTTP | NORMAL | BLS 달력 READY | 6077 |
| www.census.gov | HTTP | NORMAL | Census 달력 READY | 6077 |
| www.cftc.gov | HTTP | NORMAL | CFTC 달력 READY | 6077 |
| www.eia.gov | HTTP | NORMAL | EIA/EPM 달력 READY, supply R10 6개 STORED | 6077/6080 |
| www.federalreserve.gov | HTTP | NORMAL | FED·FED calendar·FOMC READY; 발표 전 미래 일정 제외 | 6077 |
| www.nass.usda.gov | HTTP | NORMAL | USDA NASS 달력 READY | 6077 |
| www.newyorkfed.org | HTTP | PARTIAL | NY Fed 발표 달력 SOURCE_FAILED, GSCPI STORED | 6077/6080 |
| www.sec.gov | HTTP | NORMAL | SEC fundFlows COMPLETE/COLLECTED·READY | 6074/6077 |
| www.usda.gov | HTTP | NORMAL | USDA 달력 READY | 6077 |
| www.frbsf.org | HTTP | FAILED | supply R10 sf-pce SOURCE_FAILED / SOURCE_FORMAT_ERROR | 6080 |
| fred.stlouisfed.org | HTTP | PARTIAL | 1,052 rows stored through 2026-10; combined input has 814 consumption rows, previous bundle retained; sf-pce failure prevents latest bundle | 6080/6084 |
| press.spglobal.com | HTTP | PARTIAL | PIT current 12/04 READY; research prospective FAILED with 0 provider calls, not provider outage | 6080/6084 |

## Source evidence
- [#6074](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6074) inventory; [#6077](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6077) route/output; [#6078](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6078) paid bytes; [#6080](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6080) PASS at 15:39:33 KST, 11/11 files read, result SHA256 b8320e74155665b29a7175331d350c654680b92f518fcd1a30dec7964bd555d4, protected blob fbada9f2bc9e1d12328f55349fc890fb219318fc. #6079 request exceeded 12-path limit and did not run; corrected in #6080.
- [#1999 final browser result](https://github.com/ansqhd5774-Choi/zgmini/issues/1999#issuecomment-7452642601) production PC/mobile PASS, headline37.3, 11/13 component scores, canonical consumption/overall null; official historical gaps preserved. [#5820](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5820) nine input groups stored, 4591 rows. No evidence that BEA/FRED API transport itself failed. Previous statements saying consumption has no displayed score were local canonical only, not current UI.
- #6080 current Core at 15:37:15 KST PUBLICATION_NOT_VERIFIED (publicationExit1, collection PARTIAL), separate from known verified theme/breadth records; do not infer all outputs failed. Latest official earnings refresh BEFORE_KST_18; previous SEC updated. Inflation recurring NO_VERIFIED_RELEASE_DUE, gas processed. SF-PCE failed format, other 9 supply R10 sources stored. PIT 12/5 READY with 36 provider calls; prospective 12/6 FAILED with zero provider calls, not upstream outage.
- Existing confirmed market score counts 11/12 canonical as of #6078; no global D1/UI equivalence claimed. Latest approved supply/SEC/BEA/other independent collectors need current active registry/receipt reconciliation; source code and available evidence are not a complete global denominator.

## Next
Verify exact source-to-output lineage for remaining job-level links, distinguish provider collection from dependent calculation and web publication, and reconcile active independent scheduled tasks/collectors with existing authenticated inventory. The three formerly UNKNOWN roles now have actual stored evidence; two remain partial at the downstream boundary. Do not add new provider calls, change operating code, UI, DB, schedule, or re-run completed requests solely for a count.

## #6084 update — 16:05:34 KST
PASS/DELIVERED, source 60690b1d3321533af39d83cd4e4907337b7bb068, protected blob e99342938b8abe50737a5388e0961cef11b81787, SHA256 2a0b3dfcde3cf2cc515b22f042bc169ab3714b73a768240cf33ecdc445926aed. GitHub exact fingerprint db1c4a737f4dbf2614ba6a257a109cf8 matches #6077; 5 stored universe dates, latest 503 and 501/503 breadth success. FRED two datasets through Oct 2026 stored, older combined supply bundle retained. SPGlobal PIT latest READY, prospective FAILED without provider call. Both classified PARTIAL for dependent outcomes, not source communication failure. 34 evidenced hosts: representative outcomes NORMAL29/PARTIAL4/FAILED1/UNKNOWN0 (mixed two normal hosts deduplicated); API 13/14 normal and HTTP 18/22 normal. This is not an independently verified end-to-end public website count. Latest Core 16:02:36 publicationExit1 with collection COMPLETE; Writer 16:01:54 market VERIFIED, composite-archive-local COMPOSITE_OBSERVATION_UNVERIFIED, ledger PARTIAL. Distinguish market verification from composite gap and do not assign failure to providers.

## 17:33 KST — active legacy GMH failure and paid replacement
- #6085: 16 scheduled tasks, 8 enabled, including ZGMINI-PC-GetMarketHistory-ETF. #6097/#6099: latest R181 STOP, 1 request, HTTP400, rawStored0, publicWrites0. Legacy publication ledger remains October.
- Official https://getmarkethistory.com/docs/bars/ restricts anonymous sample to daily bars; other timeframes return HTTP400. https://getmarkethistory.com/docs/migrating-2026-11/ rejects unknown parameters. Repository optional collector uses anonymous /api/v1/bars/stocks/us/{symbol}/1h; exact actual R181 parameters not yet attested.
- Current user decision docs/MARKETPARQUET_REMOVAL.md: paid MarketParquet unified theme source, GMH dependency removed from new common path. #6078/#6080 verify paid source and 10/10 public theme outputs. GMH still executes but is not proven a required public dependency. Do not purchase another plan or revive obsolete dependency. Exact obsolete-task retirement requires verifying independent roles, preserving XML/raw archives, and valid scoped maintenance; old MP retirement tool explicitly protects GMH and cannot be retargeted.
- Observed 35 distinct hosts (API-used15, HTTP-used22, mixed2). Representative API13 normal/1 partial/1 failed; HTTP18 normal/3 partial/1 failed. Separate obsolete executing task from required public-source inventory. No completed retirement, no confirmed irrecoverable deletion. Not complete live public counts.
- #2034 main cf068458, #6091 native 269445d2, #6094 selected/active VERIFIED. #6099 supply RETRY_DEFERRED, last manifest XLSX_NO_SHEETS; no successful post-fix input yet.
- Production run 47627145256/job/146011083035 17:20 KST: HTTP200, API13/14 HTTP28/31, PC/mobile button aria labels same, popup unverified. Latest local 17:31:54 KST API13/14 HTTP29/31; not public readback. #2039 model CI3/3 PASS; runtime adapter and complete roster not deployed.
