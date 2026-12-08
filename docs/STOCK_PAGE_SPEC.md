# ZGMINI 기업 페이지 개발 명세 — D218 (2026-12-09 KST)

관리 이슈 [#1883](https://github.com/ansqhd5774-Choi/zgmini/issues/1883) · 전용 브랜치 `codex/stock-page-20261204`.

**현행 실행 계획 단일 정본:** 이 문서의 D218과 #1883 본문만 사용한다. D001~D217의 과거 실행 지시, 진행률, 승인 대기, 완료 항목의 재실행 계획은 폐기하며 증거와 사용자 확정 요구사항은 보존한다. [역사 명세](archive/STOCK_PAGE_SPEC_HISTORY_D001-D176.md) 및 이슈 댓글은 증거 전용이다. 전체 종목 전수조사, 신규 유료 공급자, 실시간 기능은 범위 밖이다.

## 목표와 보호 계약

IONQ(CIK 0001824920) 한 기업의 실제 자료를 먼저 확보하고 메뉴·세부 항목을 결정한 뒤 종합 투자 분석 페이지를 구상한다. 기존 기업 카드, 한국어 표시, 확정된 점수 배치 및 이름/티커 정렬 요구는 역사 명세 D001~D006과 후속 #1965를 따른다. 기존 PC 수집→SQLite/계산→승인 projection→Writer→D1→SSR 구조 및 SEC 공용 보호·호출 제어·권리 대장·CAS를 유지한다. 새로운 산식/점수/가중치 및 공개권 확대를 임의 확정하지 않는다. 권리 미확보 자료는 내부 연구만 가능하다.

## 완료 증거 및 현재 한계

- 주가: #6391/#6392, 2026-12-07까지 저장 projection IONQ 유효 257/257, 신규 3일 3/3, 최소 입력 창 9/9. 전체 거래일 완전성 아님: 2025-11-20/21/24/25/26 공백, raw parquet 전체 재해시 및 최신 범위 독립 달력 검증 미완료. D104/D107/D111 기술 9종 검산과 연결 후보 33/33 재사용. 개별 공개 권리와 실제 기술 Writer/D1/SSR 미확정.
- SEC filing 12/12, history 167/167 계약 슬롯(역사 검증 149 직접/16 파생/2 EPS 결측), 매출 11개 분기, 성장 비교 53/54, 재무비율 66/66, TTM 40/40, BPS/재무상태, 공시 참조 12건, supplemental R&D/PPE/유동자산/유동부채/SBC 5종 및 파생 60슬롯은 기존 증거 재사용(D063~D148). 결측을 0으로 채우지 않는다.
- SEC submissions: D205 실제 기존 저장 ALREADY_STORED, recentCount=639, olderFileCount=0, 최신 공시 2026-12-04, bytes=101014, SHA256=242a63b0cadcbe56c64288b0e9ea8475344dcf77b5742d35e7472a76cd30ce55, providerRequests=0. 실제 runtime flag TRUE/root EXISTS_VERIFIED/ledger VALID. 전체 과거 공시 확보·신규 외부 호출 성공 또는 승인 scope provenance의 증거는 아니다. #5974 잔여 provenance는 별도 조건부 과제; 기존 자료 사용 및 독립 연구의 전역 차단 금지. 강제 재수집 금지.
- D217 현재 D1 고정 조회 3/3 계약 PASS. [#6471](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6471#issuecomment-7528921207), 실제 실행 SHA ab9cf2d5acab3d6601627214627616047ed91cf8와 [#6469 설치](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6469#issuecomment-7528889766) 일치. Native Parser/기존 독립 D1 Client 분리 복구 6/6 완료. 공개 영수증은 세부 포인트·storedAt을 가림. 최신 SSR 분기/화면 전체 검증은 별개. D148 기존 supplemental D1/SSR 증거 보존. #6457/#6465 실패 재실행 금지.
- D176 전용 브랜치 46개 파일 선택 통합 완료, Main 전체 병합 금지. 전용 브랜치 조합 CI 및 최신 화면 미확인. D206 composite archive 실패는 IONQ 외 별도 문제이며 본 페이지 재료 확보의 전역 차단 조건 아님.

## 10대 메뉴 재료 현황 — 잠정 분류

| 메뉴 | 상태 | 확보 자료 / 부족한 재료 |
|---|---|---|
| 기업 개요 | 확보 | SEC 기업 식별·공시 기반 |
| 기술적 분석 | 부분 | 내부 일봉·9종 검산 완료; 공개 가능 표현 및 최신 연결 미확정 |
| 재무 | 확보 | 기본·이력·비율·BPS·보충 재무 |
| 실적 | 확보 | 분기·연간·TTM·성장 비교, EPS 결측 보존 |
| 가치평가 | 부분 | EPS/BPS/매출 등 재무 입력; PER/PBR/PSR/시총/EV 후보의 시점·분모·가격 권리 검토 필요 |
| 성장성 | 부분 | 재무 성장·R&D 확보; 사업별/산업 성장 자료 후보 BEA/Census/SEC |
| 경쟁력 | 미완성 | R&D 보조자료 확보; 특허/논문/정부계약 등 USPTO/OpenAlex/USAspending 실제 자료 미검증 |
| 주주·수급 | 미확보 | SEC 13F/소유공시/내부자 거래 및 MarketParquet 수급 후보; FTD≠공매도 잔량 |
| 뉴스·공시 | 부분 | SEC 참조 12건 및 submissions 639 recent entries 저장; 목록 연결/뉴스 GDELT 실제 자료·권리 미검증 |
| 경쟁사 비교 | 미확보 | 비교기업 선정 기준 및 동일 기간·정의 데이터 필요; 전수 수집 금지 |

분류 집계 3 확보 / 4 부분 / 3 미완성·미확보. 메뉴 수 기준의 잠정 분포이지 전체 필드 확보율 또는 프로젝트 진행률이 아니다. 공급자는 기존 조사 후보이며 신규 계약 또는 이용권 승인으로 간주하지 않는다.

## 현행 남은 작업 — 순서 및 완료 기준

| 단계 | 작업 | 상태 / 완료 기준 |
|---|---|---|
| R1 | 기존 재료 인벤토리 및 누락표 | 완료(D219): [데이터 인벤토리](STOCK_PAGE_DATA_INVENTORY.md), 10/10 메뉴·27 자료군·10 누락/권리 검토 행. |
| R2 | 공급자 권리 및 실제 확보 경로 | 완료(D220): [권리·확보 경로](STOCK_PAGE_SOURCE_RIGHTS.md). 조건부 권리/실제 API 응답은 R3/R4 해당 항목에서 확인. |
| R3 | 부족한 IONQ 재료 확보 | 가치평가→성장성→경쟁력→주주·수급→뉴스→비교기업 순으로 독립 조사. 기존 저장 자료 우선, 부족한 자료만 기존 허용 경로에서 단일 기업 검증. 비교기업은 필요한 대표 표본만 검토. 실제 bytes/hash/날짜/필드·결측과 이용권 확보; 불가 항목은 사유 기록하고 대체/제외 후보 제시. |
| R4 | 메뉴·소제목·표시 항목 확정 | R1~R3의 실제 자료 기반. 정의·주기·기간·null/N/A·출처·공개 가능 범위 명시. 미확정 점수/가중치/공개 산식은 사용자 결정 전 후보 유지. |
| R5 | 페이지 구상 | 메뉴별 차트·표·분석 방식, 레이아웃·반응형·데이터 상태 표시 설계. 기존 카드/스타일 보존; 구상과 운영 구현 구분. 사용자 검토용 시안 제공. |
| R6 | 확정 범위 구현 | 사용자 결정 반영 후 최소 변경. 전용 브랜치 exact-head CI, Main 선택 PR 및 기존 Cloudflare Git 자동 배포 경로. 대규모 병합·새 예약 금지. |
| R7 | 실제 연결 및 종료 검증 | 각 확정 필드의 원자료/저장/계산/Writer/D1/SSR/실제 화면·조작 검증. D217 및 기존 완료 증거 재사용, 최신 SSR stored-vs-fallback/활성 배포 등 부족한 증거만 확인. 공개권 미확보는 private까지만 검증. |

R1~R7은 현행 잔여 작업 목록이며 기존 완료 자료를 다시 수집하라는 뜻이 아니다. 권리/기술 차단은 해당 필드에만 적용하고 나머지는 계속한다. #5974 승인 소유권/전체 호출자 scope 및 실제 신규 수집 증거는 필요한 SEC 신규 호출이 있을 때 기존 계약으로 확인한다. 이미 저장된 submissions와 현재 D1 계약 PASS를 무효화하지 않는다. 기술적 공개 권리 및 과거 5일 공백은 필요한 출력 범위에 따라 별도 검증하고 현재 9종 최소 창을 위해 재다운로드하지 않는다.

## 완료 및 보고 규칙

단계별 실제 증거, numerator/denominator(확정 필드만), 기준 시각, 출처/영수증/SHA/권리 상태 기록. VERIFIED/PARTIAL/MISSING/RIGHTS_BLOCKED/NOT_APPLICABLE/UNVERIFIED를 분리한다. 전체 진행률은 분모 확정 전 미산출. 현재 D1 복구 100%는 하위 과제에만 적용. 문서 갱신은 데이터 확보 또는 구현 완료가 아니다. 현재 다음 실행은 R3 G06 산업 성장률 후보 검증 및 성장성 재료 최종 판정이며 운영 설치·재수집은 선행조건이 아니다.

## R3 현행 작업 — D229
- G05 입력 조사 종료(D223): #6472 3/6 유한 후보, #6479 9/17 anchor 유효. PER/EV/EV-Sales 미확정, 가격 공개 제한 보존. 재실행 금지.
- G06: 기존 Main c033d528373d167f2ecd34c86cd3c2a721dc01b9의 earnings-r5-sec-history-backfill.mjs / r3 코드에서 기존 guidance corpus 및 8-K/8-K/A 범위 확인. 10-Q/K 보유 여부는 미확인. #6484 단일 IONQ read-only corpus 검사 요청(소스 e1c60922f56d94eadabb5522a110131834ee9884), D205 submissions hash 고정, 해당 issuer 문서 디렉터리만 읽기. 실제 완료/파일 존재/내용 추출 미검증.
- 공식 IR [2026-09-08](https://www.ionq.com/news/ionq-announces-increased-full-year-2026-financial-outlook-following-skywater-acquisition) FY26 revenue guidance USD450–460m → [2026-11-05](https://www.ionq.com/news/ionq-announces-record-3q26-revenues-and-raises-fy2026-guidance-to-505---515-million-as-backlog-grows-to-1-2-billion) USD505–515m, midpoint 455→510m, +12.0879%. Same fiscal target, changed acquisition scope disclosed, not actual revenue. Official web evidence only, no stored source bytes/hash or automated parser PASS yet.
- 다음: #6485 실제 결과의 파일별 해시/커버리지 확인, 기존 원문이 있으면 추출·검산, 없다면 필요한 공시만 기존 허용 수집 계약 확인. 산업 분류·시계열 확인은 독립 진행. 신규 수집/운영 설치/게시/배포 없음. [D223 증거](STOCK_PAGE_VALUATION_GROWTH_EVIDENCE.md).

- D225: #6483 BLOCKED RESEARCH_REQUEST_INVALID. Main validator actual isolated execution: original RESEARCH_CHECKS_INVALID (unsupported minLength, required exact length absent); corrected checks=[] PASS. Dynamic corpus length unknown; private result must be validated after return (nonempty, counts and hash). New request #6484, same source/input/scope; original preserved no replay. Exact installed validator source at controller SHA not retrievable; actual terminal original and Main validator reproduction support diagnosis. No controller changes.

- D226: #6484 terminal BLOCKED RESEARCH_PREPARATION_FAILED; Main source confirms readScopes lstat/realpath occurs before source staging and missing paths are mapped to generic preparation failure. Exact local error not exposed; missing issuer guidance directory hypothesis only. New independent #6485 isolates D205 known submissions file/hash, source bf32853dadaea4b6a6bfa09b774d739488cb2cdf; validates 639 entries and nonempty selected corpus internally. No parent-scope expansion, no replay or controller changes. Next #6485 private result; guidance directory existence remains unverified.

- D227: #6485 actual PASS, private blob b286db6e6ff04c214d8b9617c471a9fec0456d5c exact, D205 source hash unchanged, 639 records, 58 selected since 2025-01-01 (8 periodic, 50 current reports), SIC 7373. Filing index only, not document bytes. #6484 combined scope failed; exact directory cause remains unverified. Next prioritize eight periodic filings and guidance exhibits corresponding to 2026-09-08 and 11-05, verify existing authorized acquisition route before new downloads. No duplicate research or broad directory permission.

- D228: eight periodic SEC source references (#6485) now have RPO and next-12-month recognition percentage observations in [research evidence](research/ionq-rpo-evidence-20261209.json). 8/8 RPO dates, 16/16 reported approximate values. Manual web-source transcription only, not automated extraction or PC raw bytes. Existing fixed identity collector cannot fetch these arbitrary filing documents; existing earnings guidance backfill covers 8-K/8-K/A, not 10-Q/K. No new operational acquisition submitted. Next complete geographic/segment comparable series and determine approved bounded source storage route; industry classification independently. Do not broaden identity collector or replay #6484.

- D229: [revenue research evidence](research/ionq-revenue-growth-evidence-20261209.json) eight quarters US/non-US and revenue categories, 8/8 arithmetic reconciliation to geographic totals, 2024Q4/2025Q4 derived annual less nine months. SkyWater acquisition 2026-07-31, foundry comparables unavailable before acquisition; intersegment excluded. Official SEC web transcription, raw bytes and operational automation not verified. BEA NAICS 5415/3344 candidate broad benchmarks only; quantum-specific industry growth not established. Next industry benchmark series verification and growth research closure with remaining automation boundary. No operational writes or new collection request.
