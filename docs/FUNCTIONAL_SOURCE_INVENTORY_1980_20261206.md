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
    "NORMAL": 17,
    "PARTIAL": 1,
    "FAILED": 1,
    "UNKNOWN": 3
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
| raw.githubusercontent.com | HTTP | UNKNOWN | 관측 및 breadth 성공은 확인, 실제 현재 입력 의존성/원본 결과 연결 미확정 | 6077 |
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
| fred.stlouisfed.org | HTTP | UNKNOWN | PCEC96 238행 및 DPCERA3M086SBEA 814행 STORED, supplyR10 최종 산출은 별도 실패 | 6080 |
| press.spglobal.com | HTTP | UNKNOWN | PIT universe READY/36 calls; 최신 researchBreadthProspective FAILED/0 providerCalls | 6080 |

## Source evidence
- [#6074](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6074) inventory; [#6077](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6077) route/output; [#6078](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6078) paid bytes; [#6080](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6080) PASS at 15:39:33 KST, 11/11 files read, result SHA256 b8320e74155665b29a7175331d350c654680b92f518fcd1a30dec7964bd555d4, protected blob fbada9f2bc9e1d12328f55349fc890fb219318fc. #6079 request exceeded 12-path limit and did not run; corrected in #6080.
- [#1999 final browser result](https://github.com/ansqhd5774-Choi/zgmini/issues/1999#issuecomment-7452642601) production PC/mobile PASS, headline37.3, 11/13 component scores, canonical consumption/overall null; official historical gaps preserved. [#5820](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5820) nine input groups stored, 4591 rows. No evidence that BEA/FRED API transport itself failed. Previous statements saying consumption has no displayed score were local canonical only, not current UI.
- #6080 current Core at 15:37:15 KST PUBLICATION_NOT_VERIFIED (publicationExit1, collection PARTIAL), separate from known verified theme/breadth records; do not infer all outputs failed. Latest official earnings refresh BEFORE_KST_18; previous SEC updated. Inflation recurring NO_VERIFIED_RELEASE_DUE, gas processed. SF-PCE failed format, other 9 supply R10 sources stored. PIT 12/5 READY with 36 provider calls; prospective 12/6 FAILED with zero provider calls, not upstream outage.
- Existing confirmed market score counts 11/12 canonical as of #6078; no global D1/UI equivalence claimed. Latest approved supply/SEC/BEA/other independent collectors need current active registry/receipt reconciliation; source code and available evidence are not a complete global denominator.

## Next
Resolve UNKNOWN three HTTP roles and verify exact source-to-output lineage for job-level links, check whether any additional independent scheduled tasks/collectors are active using existing authenticated registry and receipts, and reconcile latest publication failures with exact cycle. Do not add new provider calls, change operating code, UI, DB, schedule, or re-run completed requests solely for a count.
