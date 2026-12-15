# ZGMINI 기업 페이지 개발 명세 — D233 공통 주식 시스템 / IONQ 최초 검증 (2026-12-09 KST)

관리 이슈 [#1883](https://github.com/ansqhd5774-Choi/zgmini/issues/1883) · 전용 브랜치 `codex/stock-page-20261204`.

**현행 실행 정본:** 이 문서와 #1883 본문. D001~D232의 충돌하는 실행 순서·완료율은 현행 기준으로 사용하지 않는다. [D218~D231 역사](archive/STOCK_PAGE_SPEC_D218-D231.md), [D001~D176 역사](archive/STOCK_PAGE_SPEC_HISTORY_D001-D176.md), 이슈 댓글은 증거 및 확정 요구사항 보존용이다.

## 최상위 사용자 확정 원칙 — D233
**개발 범위는 미국 상장주식 공통 시스템, 현재 실제 검증 범위는 IONQ 한 기업.** IONQ부터 시작하는 이유는 전체 약 5,000개 기업을 미리 수집/생성하지 않고 단일 기업으로 자동 데이터 연결과 완성도 높은 UI를 검증한 뒤, 동일 시스템을 확장하기 위함이다.
- 티커·기업명·기업 고유 코드 중 적절한 식별자를 입력하면 공급자 식별번호·요청 주소·저장 위치·추출·계산·조회·갱신이 자동으로 결정되어야 한다. 특정 식별 방식은 현행 저장/식별 계약 조사 후 선택한다. 기업별 코드 수정 및 수동 조사 없이 동일 코드가 동작해야 한다.
- 기업별 차이는 식별자와 실제 데이터 및 그 데이터에 따른 상태(N/A, 결측, 산업별 적용 여부)뿐이다. UI/메뉴/차트/표/반응형/계산 및 갱신 방식은 공통. 하나의 UI 템플릿 수정으로 전체 기업에 적용한다. 5,000개 개별 페이지/컴포넌트 복제 및 기업별 전용 수집기 추가 금지.
- IONQ 수집~페이지 UI~자동 갱신을 먼저 완성한다. 공통 코드의 호환성은 서로 다른 기업의 기존 저장자료 또는 격리 fixture로 검증하고, 실제 소수 대표 기업 검증 및 전체 확장은 IONQ 완성 이후 별도 범위로 진행. 지금 5,000개 실수집, 전체 DB 구축, 새 예약 또는 실제 대량 페이지 생성은 요구하지 않는다.
- 자동 수집이 불가능하거나 기업마다 사람이/AI가 원문을 조사·전사해야 하는 자료는 운영 후보에서 제외/보류한다. 공급자가 제공하는 정형 원자료, 공통 기계 추출이 검증된 자료만 채택. 업종별 회계 정의·회계연도·인수·결측은 공통 데이터 규칙에서 처리한다.
- 기존 IONQ UI와 유효 운영/저장 증거 보존. 공통화는 기존 기능 재사용 및 최소 변경, 기존 IONQ URL/데이터 계약 호환과 회귀 검증을 포함한다. 기존 PC 수집→SQLite/계산→승인 projection→Writer→D1→SSR, 권리, quota, CAS/백업 유지. 권리/가격 역산 제한·신규 유료 계약 금지·사용자 미확정 산식 금지 유지. D228~D231 수동 연구 자료는 운영 입력 아님.

## 실제 구조 점검 — D233
Main 및 전용 브랜치 소스 확인. 다음은 코드 증거이며 현재 배포/UI/실행 증거는 아님.
| 대상 | 현재 실제 구조 | 공통화 방향 |
|---|---|---|
| [기업 목록](https://github.com/ansqhd5774-Choi/zgmini/blob/main/app/companies/company-data.ts) | IONQ 한 건 고정 배열 | 기존 기업 식별 목록 재사용 |
| [기업 카드](https://github.com/ansqhd5774-Choi/zgmini/blob/main/app/companies/company-directory.tsx#L23) | IONQ만 링크 | 공통 기업 식별자 기반 링크 |
| [상세페이지](https://github.com/ansqhd5774-Choi/zgmini/blob/main/app/companies/ionq/page.tsx#L52-L63) | 정적 ionq 경로, 4개 고정 조회 함수 | 공통 템플릿과 동적 식별자 입력 |
| [Overview](https://github.com/ansqhd5774-Choi/zgmini/blob/main/app/companies/ionq/ionq-overview.tsx) | name/ticker props 존재, 기존 UI 재사용 가능 | 공통 컴포넌트 유지·추출 |
| [fallback](https://github.com/ansqhd5774-Choi/zgmini/blob/main/app/companies/ionq/filing-snapshot.ts) | IONQ name/CIK/공시/값 고정 | 기업별 검증된 저장자료 또는 N/A, 타 기업으로 오염 금지 |
| [submissions 수집](https://github.com/ansqhd5774-Choi/zgmini/blob/main/scripts/pc-writer/ionq-submissions-intake.mjs) | CIK/URL/경로 고정, 최초 1회 | 식별자 기반 공통 수집 및 갱신 |
| [재무 추출](https://github.com/ansqhd5774-Choi/zgmini/blob/main/lib/ionq-filing-candidate.mjs), [보충 추출](https://github.com/ansqhd5774-Choi/zgmini/blob/main/lib/ionq-supplemental-source.mjs) | IONQ CIK 고정 | 기존 공통 archive에서 기업별 추출 |
| [filing](https://github.com/ansqhd5774-Choi/zgmini/blob/main/lib/ionq-filing-public.mjs), [history](https://github.com/ansqhd5774-Choi/zgmini/blob/main/lib/ionq-financial-history-public.mjs), [supplemental](https://github.com/ansqhd5774-Choi/zgmini/blob/main/lib/ionq-supplemental-public.mjs), [submissions](https://github.com/ansqhd5774-Choi/zgmini/blob/main/lib/ionq-submissions-public.mjs) | 공통 D1 테이블, IONQ 고정 key/schema/identity | 검증된 식별자별 key 및 공통 계약; 기존 IONQ key 호환 보존 |
| [가이던스 수집](https://github.com/ansqhd5774-Choi/zgmini/blob/main/scripts/pc-writer/earnings-r5-sec-history-backfill.mjs) | 복수 CIK 지원, 8-K 범위 | 기존 범위 재사용, 정기공시 지원 별도 검증 |
확인한 app/companies/[ticker]/page.tsx 및 [symbol]/page.tsx는 양 브랜치 404. 다른 동적 경로 전수 확인은 A1 잔여. Main 페이지 blob 3dfe482f89513c202c9feffaeff2299d07543dfc, 작업 브랜치 blob 8abdc67c0e113630dd4fd66b9c62069a034eecd3 (Main UI 최신 요소를 잃지 않도록 선택 통합). 기업 카드 blob 76b97301741d64e21fe9d490f4ee7a3d80f63029. 현재 코드 확인만 완료; 공통화 구현 아님.

## 재사용 가능한 기존 증거
- 주가: #6391/#6392, 2026-12-07까지 저장 projection IONQ 유효 257/257, 신규 3일 3/3, 최소 입력 창 9/9. 전체 거래일 완전성 아님: 2025-11-20/21/24/25/26 공백, raw parquet 전체 재해시 및 최신 범위 독립 달력 검증 미완료. D104/D107/D111 기술 9종 검산과 연결 후보 33/33 재사용. 개별 공개 권리와 실제 기술 Writer/D1/SSR 미확정.
- SEC filing 12/12, history 167/167 계약 슬롯(역사 검증 149 직접/16 파생/2 EPS 결측), 매출 11개 분기, 성장 비교 53/54, 재무비율 66/66, TTM 40/40, BPS/재무상태, 공시 참조 12건, supplemental R&D/PPE/유동자산/유동부채/SBC 5종 및 파생 60슬롯은 기존 증거 재사용(D063~D148). 결측을 0으로 채우지 않는다.
- SEC submissions: D205 실제 기존 저장 ALREADY_STORED, recentCount=639, olderFileCount=0, 최신 공시 2026-12-04, bytes=101014, SHA256=242a63b0cadcbe56c64288b0e9ea8475344dcf77b5742d35e7472a76cd30ce55, providerRequests=0. 실제 runtime flag TRUE/root EXISTS_VERIFIED/ledger VALID. 전체 과거 공시 확보·신규 외부 호출 성공 또는 승인 scope provenance의 증거는 아니다. #5974 잔여 provenance는 별도 조건부 과제; 기존 자료 사용 및 독립 연구의 전역 차단 금지. 강제 재수집 금지.
- D217 현재 D1 고정 조회 3/3 계약 PASS. [#6471](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6471#issuecomment-7528921207), 실제 실행 SHA ab9cf2d5acab3d6601627214627616047ed91cf8와 [#6469 설치](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6469#issuecomment-7528889766) 일치. Native Parser/기존 독립 D1 Client 분리 복구 6/6 완료. 공개 영수증은 세부 포인트·storedAt을 가림. 최신 SSR 분기/화면 전체 검증은 별개. D148 기존 supplemental D1/SSR 증거 보존. #6457/#6465 실패 재실행 금지.
- D176 전용 브랜치 46개 파일 선택 통합 완료, Main 전체 병합 금지. 전용 브랜치 조합 CI 및 최신 화면 미확인. D206 composite archive 실패는 IONQ 외 별도 문제이며 본 페이지 재료 확보의 전역 차단 조건 아님.

## 10대 메뉴 자동 확보 현황
| 메뉴 | 현재 판정 | 부족한 증거 |
|---|---|---|
| 기업 개요 | 저장 SEC 식별자료 있음 | 수집 주기·갱신 증거 대조 |
| 기술적 분석 | 자동 공급자 저장 일봉 및 계산 연구 있음 | 갱신·공개 가능 표현·운영 연결 |
| 재무 | 저장 SEC 원자료 및 계산/기존 D1 계약 있음 | 원자료 자동 갱신 증거 대조 |
| 실적 | 저장 분기·연간·TTM 있음 | EPS 결측, 가이던스 자동 추출/갱신 |
| 가치평가 | 저장 입력 기반 연구 3/6 조건부 후보 | 정기 계산, PER/EV 정의·권리; 정확 가격 역산 가능 결과 비공개 |
| 성장성 | 기존 재무/R&D만 저장 증거 재사용 | RPO·지역·사업 매출·가이던스·산업 참고자료 자동 수집/추출/갱신 미검증 |
| 경쟁력 | 기존 R&D만 저장 증거 재사용 | USPTO/OpenAlex/USAspending 자동 수집/저장/갱신 미검증 |
| 주주·수급 | 미확보 | 13F/13D/G/Form4/FTD 실제 수집; FTD≠short interest |
| 뉴스·공시 | 공시 목록 639 저장 증거 | 신규 자동 갱신·정규화·GDELT |
| 경쟁사 비교 | 미확보 | 대표 기업 동일 정의·자동 자료 확보 |

## 현행 실행 계획
| 단계 | 작업 | 완료 기준 |
|---|---|---|
| A1 | 공통화 전수 점검 | 공급자별 수집기/등록/주기/원자료/실행 증거와 고정 기업 식별자, 추출/Writer/D1/SSR/UI 의존성 목록. 재사용·변수화·자동화 필요·수동 의존 분류. |
| A2 | 연구·운영 자료 분리 | 수동 전사 파일 목록·용도·금지 범위 및 운영 데이터 연결 부재 확인. |
| A3 | API/원자료 접근 검증 | 기존 승인 경로, 계정/키 존재 여부(값 미노출), 실제 응답/권리/한도. 불가 항목만 별도 보류. |
| A4 | 자동 수집 코드 | 공급자별 공통 코드와 검증된 기업 식별자 입력; 실제 IONQ 범위. 기존 공용 실행기/저장자료 재사용, 중복·quota·오류·원본 보존. |
| A5 | 실제 PC 저장 | 실제 수집 영수증, 시각/기간, bytes/hash, 원본 및 저장 경로·무결성. |
| A6 | 자동 추출/산출 | 공통 추출·계산 엔진: 기업 식별자 입력, 저장 원자료만 사용, 회계연도/단위/기간/결측/인수/중복/검산, 수동 입력 의존 없음. |
| A7 | 자동 갱신 | 기존 승인 주기에서 후속 실행 증거, 새 원자료 갱신 또는 공식 미변경 정상 판정, 실패시 보존. 강제 신규 호출/새 예약 금지. |
| A8 | 메뉴·페이지 설계 | 검증된 자동 자료로 IONQ UI 완성 및 반복 수정. 단일 공통 템플릿/컴포넌트, 기업별 데이터 입력, 결측 표시. 수동 의존/권리 차단 제외·보류. 사용자 결정 전 점수 확정 금지. |
| A9 | 운영 연결·검증 | 공통 식별자 기반 Writer/D1/SSR 연결, 기존 IONQ 호환, exact-head CI/선택 PR/자동 배포, IONQ 실제 화면/갱신 검증. Main 전체 병합 금지. |
| A10 | 범용성/확장 검증 | IONQ 완성 후 소수 대표기업에 동일 코드·UI를 식별자만 변경하여 검증; 약 5,000개 부하/호출량/저장량 시뮬레이션. 실제 전체 확대는 후속 범위. |

A1~A7은 필요한 공급자/자료군별로 독립 진행한다. 유효한 기존 증거 재사용, 전역 차단 금지. 과거 #6483/#6484 실패 재실행 금지, #6485 저장 목록 PASS 재사용; #5974 승인 scope provenance는 해당 신규 SEC 호출에만 적용. 원자료 부족을 가짜 값/수동 입력으로 채우지 않는다.

## 완료 판정
기업 식별자만 바꾸어 동일 코드가 자동 처리하는지 확인하는 COMMON_IDENTITY / COMMON_COLLECTOR / COMMON_EXTRACTOR / COMMON_READER / COMMON_UI / CROSS_COMPANY_VERIFIED를 별도 기록. 기존 IONQ 이름이 함수/파일에 있다는 사실만으로 실패 판정하지 않고 실제 입력과 실행 경로를 검증한다. 테스트 fixture는 운영 수집 실적 아님. UI를 한 번 수정하면 같은 템플릿의 모든 기업에 반영되는지 테스트한다. 실제 약 5,000개 처리 완료와 확장 가능 구조 검증을 혼동하지 않는다.
각 자료군에 COLLECTOR_CODE, EXECUTION_REGISTERED, ACQUIRED, STORED_VERIFIED, EXTRACTED_VERIFIED, REFRESH_VERIFIED, RIGHTS_VERIFIED, PUBLISHED_VERIFIED 상태와 정확한 증거 링크/시각/SHA를 별도 기록한다. MANUAL_RESEARCH_ONLY, UNVERIFIED, MISSING, RIGHTS_BLOCKED, NOT_APPLICABLE도 구분한다. 웹 조회, 코드 커밋, 연구 PASS, 기존 파일 존재, D1 PASS는 각각 자동 갱신 증거가 아니다. 자동 재료 완료는 필요한 A3~A7 및 권리 범위 실제 검증 기준이며 공개 완료는 A9 별도. 미확정 필드 분모 전체 진행률 산출 금지. 단계 진행률과 실자료 확보율 분리.

## 수동 연구 자료 격리
- [RPO](research/ionq-rpo-evidence-20261209.json), [지역/사업 매출](research/ionq-revenue-growth-evidence-20261209.json), [산업 참고](research/ionq-industry-benchmark-20261209.json), [경쟁력](research/ionq-competitiveness-evidence-20261209.json), [D223 조사](STOCK_PAGE_VALUATION_GROWTH_EVIDENCE.md) 모두 연구 참고용; 운영 입력/자동 확보 분자 제외. 기존 수집 자료에서 실제 확인한 SEC/가격/R&D 증거는 별도 보존. 양자산업 직접 성장률 없음, 산업 참고통계 대체 금지. USPTO 계정/공식 API, OpenAlex 전체 응답, USAspending 의무지출 미검증.

## 현행 작업 — D236
A1 진행 중. [공통화 의존성 조사](STOCK_PAGE_COMMON_DEPENDENCY_AUDIT.md) D234–D236 증거. Main Core 실제 소스 연결 확인: MarketParquet collectPaidCurrent shared 40-file budget; SEC official-refresh-cycle existing Core dispatch, KST 18시 이후 일 1회, 최대 2 요청, 실패 시 이전 자료 보존. researchOnly flag는 점수 활성화와 구분. 현재 운영 Task/정확 실행 SHA/실제 SEC 갱신 영수증은 미확인. 다음 exact state report 읽기 전용 검증, 공통 identity 계약, A2 운영 참조 검사. 신규 수집/예약/운영 변경 없음.

## D237 update
#6501 actual SEC bulk refresh receipt PASS: 2026-12-08 KST 18:06–18:12, COMPLETE / SEC UPDATED, 500/500 selected, one SEC request and two total official requests. Both retained reports agree on recorded SHA256; raw ZIP independent rehash and per-company extraction are separate. Reuse current refresh; no new provider requests/schedule. Next A1/A2 targeted manual research reference scan and common identity implementation. See common dependency audit.

## 현행 작업 — D244 (D237 이후 갱신, 2026-12-09 KST)
D238–D243의 유효 완료 증거는 [공통화 의존성 조사](STOCK_PAGE_COMMON_DEPENDENCY_AUDIT.md)에 보존. A6 중 공통 기업 식별·최근 재무 추출·재무 이력 추출은 검증 범위에서 EXTRACTED_VERIFIED. A6 전체 및 A7–A9 완료를 뜻하지 않는다.
- D242 #6515/#6516: IONQ 별도 저장 submissions 기존 SHA256 일치, 501/501 문서 유효, 664 고유 증권 키, IONQ 12/12, ADI 0→9/12. Windows 충돌 시험 5/5 PASS at f5150a0.
- D243 #6525: IONQ 공통화 전후 실제 이력 전체 deep equality true, 149 직접/16 파생/2 결측; ADI 151/18/19, ADP 154/12/40. Windows 13/13 PASS at b80a927; 누적 서로 다른 단위시험 36/36 (7+11+5+13), 최신 전체 통합 CI 아님. D243 8/8 완료는 읽기 전용 추출 범위 한정.
- #6522 ADI/ADP 일부 재무 항목 결측은 NON_BLOCKING/DEFERRED. 유동·비유동부채 합산 및 영업비용 차감의 의미/정합성 확인 전 신규 산식 채택 금지. 지배기업 값으로 연결값 대체 금지.
- D244 완료 8/8(100%, 2026-12-11 KST): 공통 history Writer/Reader/UI 구현, CI, 기존 운영 Writer UNCHANGED, 실제 D1 원자료 일치, 활성 배포, PC/모바일 18/18, 최종 원장 정리. 전체 #1883 및 A1–A10 완료는 아님. 아래 8단계는 D244 범위의 단계 진행률이며 전체 프로젝트 완료율 아님.

| 단계 | 구체 작업 | 완료 증거 | 상태 |
|---|---|---|---|
| D244-1 | 기존 Writer/공개 projection/D1 reader/UI 계약 조사 | 기존 소스와 실제 기존 게시 증거 구분 | DONE (source inspection) |
| D244-2 | 공통 공개 history 검증 계약 구현; 실제 회계기간·CIK·단위·출처·결측·파생 검산, legacy IONQ schema/key/anchor floor 보존 | 기존 IONQ canonical deep parity, 변동 결산 및 잘못된 입력 fixture | DONE |
| D244-3 | 기존 Writer에서 명시적으로 검증된 기업 identity/저장 키/원장 경로 입력 연결; 기존 IONQ key/ledger 재사용, CAS/unknown reconcile/이력 보존 유지 | 정확한 source·ledger namespace·mock CAS/충돌/재실행 시험 | DONE |
| D244-4 | 기존 D1 reader/SSR 데이터 연결; identity별 조회, GET은 저장 projection만 조회; 미게시 기업 null | reader 계약·격리 및 기존 IONQ 경로 호환 시험 | DONE |
| D244-5 | 기존 IONQ 상세페이지와 재무 차트를 공통 템플릿으로 분리; CIK 기반 SEC 링크, 실제 회계기간 라벨, 비율/TTM 기존 정의 및 결측 보존 | 단일 템플릿, IONQ URL/디자인 보존, 타 기업 fixture로 격리 검증 | DONE |
| D244-6 | 관련 전체 회귀시험, exact-head CI 및 기존 실제 IONQ 결과 비교 | 실제 시험 결과와 선택 PR, 변경 파일 및 의존성 검증 | DONE |
| D244-7 | 기존 승인 설치/Writer 및 Git Integration 배포 경로로 IONQ 실제 연결; 기존 주기 갱신·local result/ledger·D1 readback·SSR/UI PC/모바일 확인 | 설치/실행/배포 SHA, 시각·수치·마지막 점·결측 대조; 신규 공시 없으면 공식 unchanged 근거 | DONE (actual IONQ) |
| D244-8 | 명세·이슈 원장 갱신 및 잔여 자료군 인계 | 정확한 완료 증거와 미완료 목록 | DONE |

실행 순서: D244-2→3→4→5→6→7→8. 독립적인 조회/UI 연구는 병행 가능, 동일 D1/운영 파일 쓰기는 직렬. D244 종료 후 다음 작업은 아래 인계된 기존 A1–A9 잔여 범위이며 기존 IONQ 공개 계약 byte/canonical 호환을 유지한다. 새 공급자·수집기·예약·DB schema·권리·가격 역산·산식·전체 기업 실게시 추가 금지. 기존 운영 효과 승인/정규 manifest/CAS/lease/백업 경로를 사용; 승인 범위 밖 효과는 별도 판단. 대표기업 결측은 IONQ 완료의 차단 조건 아님. 전체 10개 메뉴 중 미확보 자료군은 A1–A9 잔여로 유지, D244만으로 전체 완료 선언 금지.

## D244-7 diagnosis and common handoff (2026-12-10)
PR #2178 exact-head CI PASS and merge 32ab927a757a81f667485fe10547e9c40111205e; #6542 Native registration SUCCEEDED, runtimeVerified=false. #6543 actual detail STATE_UNKNOWN/NATIVE_CORE_LAUNCHER_BINDING_CHANGED. PR #6478 historical/current Task hashes and #6442 actual cadence compatibility prove historical 5→30-minute change. Writer already authenticates cadence-only drift via bindNativeTaskSnapshot; observer compares original coreReleaseInstall task hash literally and combines leaf check. Exact live original/current/leaf hashes not separately observed; strong code discrepancy, not definitive PC fault. Common handoff https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6572. No replay, no protection weakening. Next use existing independent business D1/deployment checks in parallel with common observer correction. D244 6/8 (75%).

## D244-7 D1 actual readback (2026-12-10)
User-returned [#6574](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6574) receipt PASS/IONQ_D1_CONTRACTS_VERIFIED, actualExecutionSha 82db971a2c35e35a7afc00965e008f3dab4bd83d, sourceSha 78ba5d0fa8109393781185be652f0f6dabcf0a37, clientSourceSha 72e78ff9fa311840b573973198db2a48fdda76ad. Three VALID results; COMPLETE return, zero missingFields, zero providerCalls/d1Writes/sqliteWrites/operationalWrites. Delivery SHA256 795259ddb4821bfacebb2500bd9e23a17167e4ee3d267a0cc60ca05d8161e976. This proves current D1 contract validity, not new Native execution or exact payload/storedAt parity: those details absent. No replay. Next confirm actual native Writer business lineage and exact Git Integration deployment/UI, using #6572 common correction without blocking independent checks. D244 6/8 (75%).

## D244-7 최종 운영 검증 — 2026-12-11 KST

**DONE / IONQ history integration (기존 원자료·게시 데이터 유지 및 실제 화면 연결).** 
- [PR #2178](https://github.com/ansqhd5774-Choi/zgmini/pull/2178) merged 32ab927a757a81f667485fe10547e9c40111205e; exact-head CI PASS. [#6572 복구](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6572#issuecomment-7595544517), [#6733 실제 Native 관측](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6733#issuecomment-7595493045) seat 5 PASS, Controller fd0b6ddaefcf3399efc9f6322f699216ad353bee; selected/active/completed lineage verified at 7dc8099422440fdfbeb701f8893b6ec9f65b7c87. Seat 6 reused, not independent. Completed prior cycle 094b1ead-a5cf-4331-b5fb-941e81b33512 COMPLETE, exits 0/0; allBusinessDataVerified=false retained. 
- [Native/Writer PC receipt](https://github.com/ansqhd5774-Choi/zgmini/issues/1883#issuecomment-7596499158): later selected cfbf00fffbec62ed08fec21b6b4ef6d1c24cf871, [#6736](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6736#issuecomment-7596283426), manifest 33febccef07dbea8a340681a9b72901ef6512572103f8f693fe507e00cb0580f; approved 7/7 files, bounded manifest 20/20, shared dispatcher call references 5/5. Latest selected is not asserted as a completed cycle. Existing Writer VERIFIED, filing/history/supplemental UNCHANGED_SOURCE and three ledger UNCHANGED with matching archive fingerprints. No new D1 publication claimed. Existing history reads retained ZIP directly; SQLite history row absent by design of current implementation, not proof of common SQLite persistence.
- [Actual R4 D1 parity](https://github.com/ansqhd5774-Choi/zgmini/issues/1883#issuecomment-7597158458): exit 0, Native 8/8 exact and Legacy 3/3 canonical CRLF→LF, 3/3 VALID actual D1 queries, 0 writes. Full history series and anchor equality true, series SHA256 580238ef467dec08146fbf19473f86a9e1df9ead898224edb02e72d896beabe7 on both local archive projection and D1; 149 reported, 16 derived, 2 missing. Anchor 2026-09-30 filed 2026-11-05 accession 0001193125-26-449829. Full body hash parity not claimed; filing and supplemental actual contracts/values checked, not full archive parity.
- [Actual deployment](https://github.com/ansqhd5774-Choi/zgmini/issues/1883#issuecomment-7597254669): deployment e496d668-15f0-4fc2-8e61-542400b160a5, version e81651bf-7a73-43da-9ef2-46364aeef074 (#1689), traffic 100%, domain zgmini.kr verified; observed 2026-12-10T19:04:08.580Z. Workers Build SUCCESS maps to d9e4fa6a23eb9af0fa4a8ce8da7ac4329bd4c321, merge ancestor 32ab927a… ahead 33 behind 0; 8/8 UI/read/display files identical. Controller's direct sourceShaVerified=false retained, independent GitHub Build linkage is not binary attestation. #6576 original skipped/unanswered preserved, no replay.
- [Actual UI R3](https://github.com/ansqhd5774-Choi/zgmini/issues/1883#issuecomment-7597638479): exit 0, 1440×900 PC 9/9 and 390×844 mobile 9/9, total 18/18. Both modes match D1/derived expectations: revenue Q3 173831000, FY2025 130016000, TTM 380439000; operating cash flow Q3 -315537000, YTD -570318000 USD. Period control, selected date, final SVG point, SEC links verified. EPS 2024 Q4 and 2025 Q4 remain —. Scroll widths 1425/390, chart bounds 122.5..1302.5 / 46..344. Diagnostic R1–R3/D1 and R2/UI errors resolved; no app or Controller changes needed.
- No new provider collection, D1/SQLite writes, deployment, schedule or schema changes in final verification. Historical official refresh and unchanged Writer evidence reused; not proof of fresh post-install SEC collection, future update, all-business health or every company/menu.

## D244-8 완료 범위 및 인계 — 2026-12-11 KST

D244 8/8 (100%) is the eight-stage **financial-history common integration** scope only. #1883 parent remains open. COMMON_IDENTITY / COMMON_EXTRACTOR / COMMON_READER / COMMON_UI implemented and verified in prior scoped tests; IONQ PUBLISHED_VERIFIED (existing data and actual UI, history scope). COMMON_COLLECTOR across all providers, broad REFRESH_VERIFIED and CROSS_COMPANY_VERIFIED in actual production are not complete. ADI/ADP fixtures/existing archive extraction are not real production publication. #6522 missing accounting fields nonblocking/deferred, no unapproved formulas. No new SQLite schema or per-company collector; common persistence architecture and remaining data groups are separate work, not new D244 gates.

Next existing A1–A9 work: (1) inventory technical daily-price collection/current rights and stored-data gaps, reuse #6391/#6392 and existing tests; (2) trace common technical calculation→approved projection→Writer→D1→SSR with IONQ only, keep rights-blocked outputs private; (3) trace SEC submissions/financial refresh provenance and retained normalized inputs without forced fetch; (4) finish other menu groups in existing specification, then A10 representative actual-company verification and scale simulation. These are handoff items, not completed or newly initiated tasks. No whole-branch main merge, no mass registration, no new recurring jobs.

## 현행 작업 — D245 (2026-12-11 KST)
D244 8/8 완료 보존. D245 기술적 분석 공통화 6/7(85.71%), 공개 연결 1단계 보류, 전체 프로젝트 진행률 아님. [상세 조사 원장](https://github.com/ansqhd5774-Choi/zgmini/blob/codex/stock-page-20261204/docs/STOCK_PAGE_COMMON_DEPENDENCY_AUDIT.md#d245--기술적-분석-공통화-착수-2026-12-11-kst).
1) 기존 수집/저장/권리/구현 조사 DONE; 2) 보호 결과 거래일/최소창 대조 DONE; 3) 최신 저장분 및 raw SHA·공통 security identity 검증 DONE; 4) 기존 후보 계산 재사용 및 독립 검산 DONE; 5) 개별 출력 권리·비복원성 확인 DONE (private only); 6) 허용 범위 내 기존 Writer/D1/SSR 실제 연결 DEFERRED_RIGHTS_SCOPE; 7) 최종 원장 DONE (보류 범위 인계).
#6392 보존 projection 257/257 유효, 2025-11-28~2026-12-07 독립 달력 집합 대조 누락/초과 0, 최소창 9/9. 최신 날짜/원본 parquet 재해시/실제 최신 계산값 미검증. #6391 receipt index 258건(11/19부터)이며 2025-11-20/21/24/25/26 누락 유지. D107 9/9·D111 33/33 기존 비공개 계산/모의 연결 증거 재사용(12/02). 공개 개별 출력 권리 미확정; private calculation allowed, no new public projection. 신규 공급자 호출·스케줄·DB schema·운영 쓰기·일괄 게시 없음. 다음 D245-3 기존 저장 자료와 기존 공통 reader/identity 경로를 사용하여 실제 최신 상태를 검증한다.

D245-3 실행 접수: [#6742](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6742), source `314ced7cd06c4028bdbacfa9b07c4d3926d729a9`, 대상 2025-11-28~2026-12-09 기대 259 거래일, 공통 Reader/identity 재사용. 실제 실행 및 결과 회수 대기; D245 2/7 유지. 상세 감사 원장 Commit `fd068fe0a493609ebe0d9e5ff72f3e9b3474eb38`.

D245-3 [#6742](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6742#issuecomment-7597977808) PASS: 259/259 원본·projection, 9/9 최소창, 8/8 fixture, IONQ identity RESOLVED, 762 receipt index (전체 원본 검증 아님). D245-4 [#6743](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6743) 접수, source a747a975a3dfa8945ce13fd2d72e71ceff293aa2, 기존 9개 산식 보존 및 15개 fixture/독립 검산 실제 실행 미확인. 3/7 유지. 감사 원장 Commit 3128795cea6276d584b9cc10727f95265a3e9d7e.

D245-4 [#6743](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6743#issuecomment-7598089690) 실제 PASS: 259/259 원본·projection, 9/9 지표 계산/독립 검산, 15/15 fixture, 기존 산식 유지, 비공개 결과만. D245 4/7(57.14%). D245-5 공개 출력 계약 및 권리 검토가 다음 단계이며 실제 공개·Writer 연결은 미완료. 감사 원장 Commit 7cd52d73ae6177abfe765956df4002a81712ac1c.

D245-5 [#6745](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6745#issuecomment-7598312210) 실제 PASS: 23/23 출력 계약 시험, 30/30 합성 범주형 시계열 비교, 5-field 최소 표시 후보. 개별 종목 반복 공개 범위는 미확정, publicationAllowed=false. 단계 완료 5/7(71.43%)는 검토 완료이며 공개 승인/배포 완료 아님. D245-6 공개 연결 조건부; 비공개 연결 설계 및 독립 SEC 자료군 작업 가능. 권리 원장 Commit 47e949bbc3594501446beb3ab3ef191dd6405fb9, 감사 원장 Commit 7939861c3ef58d7de36451e59bb544c33c8f9360.

## D245 — 2026-12-11 사용자 범위 결정
사용자 지시: 비공개할 항목은 비공개하고, 공개할 수 있는 항목만 진행한다.
- 공개 권리가 확인된 항목만 기존 운영 공개 경로에 연결한다. SEC 기반의 기존 승인 재무·공시 항목은 유지하고 독립적으로 개발한다.
- MarketParquet 기술적 분석의 원가격, 정확한 RSI/SMA/거래량/수익률, 등락 방향 및 아직 권리·비복원성이 확정되지 않은 개별 종목 범주형 결과는 비공개 보존한다. 기존 #6743/#6745 검증 결과 재사용. 일반 유료 파생권을 무조건 금지로 재해석하지 않으며, 특정 출력이 실제 허용된 범위에 들어오는 경우에만 선별 연결한다. 현재 검증된 공개 기술 지표는 없으므로 비어 있는 기술적 분석용 D1 행/SSR/카드나 무의미한 메타데이터 공개를 새로 만들지 않는다.
- 공개 불가/미확정 항목은 다른 메뉴·기업·공통 수집의 차단 조건으로 삼지 않는다. 동일 권리 검토 및 계산을 반복하지 않는다. 권리 미확정 상태를 임의의 공개 승인으로 승격하지 않는다.
- D245-6의 실제 기술적 분석 공개 연결은 DEFERRED_RIGHTS_SCOPE (미완료, 후속 허용 항목에 한정). D245-7 최종 증거 및 인계 원장은 DONE. 기존 7단계 기준 6/7(85.71%) 완료, 1단계 보류; 전체 완료/배포 주장 금지. 비공개 계산 자동 운영 연결도 아직 미완료이며 별도 필요 범위에서 기존 경로 재사용. D244 완료 유지. 다음 독립 작업은 기존 SEC submissions/financial refresh 수집→보존→정규화→Writer 계보 및 실제 갱신 증거 확인. 기존 승인 범위만 사용하며 신규 수집·예약·DB schema·배포 없음.

## 현행 작업 — D246 (2026-12-11 KST)
D245 6/7(85.71%) 보존, 기술 분석 공개 연결 보류. D246 SEC 공시·재무 자동 갱신 4/6(66.67%, 단계 기준), 기존 수집/갱신/Writer 조사 DONE, 실제 운영 계보 대조 DONE [#6746](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6746), 이후 공통 submissions 갱신 계약, 공시 projection/Writer/Reader 검증, 허용된 실제 운영 연결, 최종 원장. 기존 #6501 SEC CompanyFacts 일괄 갱신 성공 증거와 #6447 guard TRUE/root/ledger 및 IONQ ALREADY_STORED 보존. IONQ submissions 기존 수집은 최초 1회 전용; 주기 갱신 없음. 공개 reader는 존재하나 기존 run-local에 submissions Writer 연결 없음, D1 해당 key 실존 미확인. 공통 guard 및 기존 예약 유지; 신규 공급자 호출·DB schema·운영 변경 없음. #6746 기존 5개 보고서/3개 원장/원본 submissions/ZIP IONQ entry 읽기 전용 대조, source 04f1e2a983f0893001d8e602b29d8dfb85c1f196. 실제 결과 미회수. 감사 원장 Commit 1f78afe9ee6078ade06b7af08599a60ffbea394e.

D246-2 #6746 사전 모듈 검증 차단: 전용 브랜치에 Main 전용 intake 모듈 없음. 순수 검증 함수 추출, 모듈 graph 2/2 일치, [수정 요청 #6747](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6747), source 2cd1f48a8ced5c0a292680a0e7cf611b5c5fce1b. 원본 요청 보존, 신규 수집 없음. 감사 원장 246b365064b81c1ebad7967a079885565a7e6fc0.

D246-2 [#6747](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6747#issuecomment-7598710867) 실제 PASS: 9/9 파일, IONQ ZIP entry CRC/CIK, Writer 원장 fingerprint 3/3, stable=true. 12/10 18:32 KST 기존 SEC 일괄 갱신 COMPLETE/UPDATED, 500/500; retained updater와 standalone 일치. Core guard TRUE/root verified/ledger VALID. submissions 639건/최신 12/04/원본 SHA 일치, ALREADY_STORED, 신규 호출 없음; Writer 3종 UNCHANGED_SOURCE, submissions dispatch 없음. 최신 collection/Writer cycle은 일치하지만 completed report는 이전 cycle로 cycleIdsMatch=false. D1 submissions key/실제 표시 경로 미검증. #6746 사전 모듈 차단 수정 후 #6747 PASS. D246 2/6(33.33%)이며 전체 #1883 또는 자동 갱신 완성 아님. 다음 D246-3 공통 submissions 갱신 계약과 fixture, 기존 Core/guard/최초 claim/last valid 보존. 강제 수집·새 예약·배포·운영 변경 없음. 감사 원장 Commit 8e0fd8ddbf382d9c50225e4dbeb06abf1ab17d78.

D246-3 공통 갱신 후보 구현, [#6749](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6749) 격리시험 30건 및 기존 IONQ 원본 검증 접수. source 28a1486d8a15dfa922f4e05b5e8df59518451c11, graph 3/3. 기존 Core 보호 fetch/claim/CAS 계약 사용, 18시 KST 이후 issuer/date 1회 논리 요청 후보. 실제 파일 교체 어댑터·Core 연결·실행 미완료, 기존 최초 수집 및 다른 자료군 영향 없음. D246 2/6(33.33%) 유지. 감사 원장 bc37bc6259dbf407179359395e7f90ebd6b0e978.

D246-3 [#6749](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6749#issuecomment-7599018242) 실제 PC 30/30 synthetic PASS, 보존 IONQ 639건 원본/공통 식별 검증 PASS. 파일 어댑터 및 시험 exact blob 일치, 격리 Linux Node 19/19 PASS, 2-process 단회 claim, 백업·CAS·불명 결과 보존 및 기업별 실패 격리. D246 3/6(50%) 후보 완료, Windows 실제 파일 교체/통합/불명 claim 조정 및 Core 활성화는 D246-5 선행 검증으로 유지. 운영 변경 및 신규 호출 0. 다음 D246-4 공통 공시 projection/Writer/Reader 계약, 기존 IONQ key 호환 및 D1 read-only 확인. 감사 원장 1176155e7a1a4cea9e03f9d27631f081bb29efef.

D246-4 [#6750](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6750#issuecomment-7607879499) 실제 PC 37/37 격리시험 PASS, 보존 원본 639건→최신 20건(2026-09-10~12-04), SEC 공식 링크/legacy key 일치. 공통 projection/Reader 및 CAS Writer effects 후보 구현; 실제 D1 쓰기/운영 연결 없음. 기존 D1 진단기 3개 재무 키만 지원하여 submissions key 실제 점유/계약은 미검증. D246-4 IN_PROGRESS, 3/6(50%) 유지. 다음 단일 key 읽기 전용 대조 및 실제 저장소/원장 어댑터 검증. 감사 원장 a21cdb109368bedff0b99a97afba04d8b3826ae5.

D246-4 실제 source/ledger adapter 후보 및 12개 신규 시험 등록, exact source da4065f16267baa5e189aa58043e0f3443dd3205. Windows 31개 파일 시험(기존 19+신규 12)과 기존 인증 D1 공시 key 1개 조회 미실행. Main be9b5010c44e405b1d5ca587936aa20e6fdd6d30 D1 client 변경 보존. 3/6(50%) 유지. 감사 원장 bbbef0eaeb45267b5ed1e1855f2320ad0751c6ad.

D246-4 Windows R1: 후보 8/8, D1 기존 인증 3/3, 공시 key SELECT 1회 MISSING(0행/0 writes), 신규 게시 어댑터 12/12, 갱신 어댑터 18/19 Windows. 유일 실패는 시험용 파일 symlink 생성 EPERM; 기존 Linux 19/19의 실제 symlink 검사 PASS 재사용. 수정된 시험 655154ce704932a00155f2bbe63a0f3be1f27c61은 Windows EPERM fixture만 skip 처리하며 미실행, 운영 보호 변경 없음. Windows 30/31 원본 결과 보존. D246-4 후보/호환 검증 DONE, D246 4/6(66.67%). D246-5 IN_PROGRESS: 기존 Core/Writer 연결, 선택적 PR/CI/설치, 실제 D1/UI 및 정규 갱신 검증. 감사 원장 0cc6eb47e286de73d9c4fb585bcac2ce93af8425.

D246-5 [PR #2227](https://github.com/ansqhd5774-Choi/zgmini/pull/2227) 생성. 선택적 branch codex/1883-d246-sec-submissions-integration-20261211, HEAD 13657bc6d69ace65ed3469d39b898d216c105d1f, 8 운영 파일+3 시험만. Main 변경은 Cline 2개 파일로 비충돌. Secret Scan PASS, Node/CodeQL 실행 중. 기존 Core guard·최초 수집·3 재무 Writer·기존 예약 유지, IONQ 1개 등록만. CI 완료 후 선택 병합, 기존 Native A/B 및 실제 정규 cycle/D1/UI 검증. 공유 dispatcher 전체 교체 금지, 선택적 삽입. D246 4/6(66.67%) 유지; 운영 설치/배포 미완료. 감사 원장 214e89c3a4f14f7d6d0033a5fcd5d065ecdb0119.

D246-5 #2227 CI 3/3 PASS 및 Main 병합 9dfd91476f9e5d327a44cf32dbe8abe44b5a8324, 11/11 blobs, Cloudflare Git Build SUCCESS(실제 배포/UI 미검증). 제어 #6755 CI 3/3 병합, [#6756](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6756#issuecomment-7608772569) A 실제 PASS, 8개 범위와 4개 nativeAfter 삽입 해시 확인, 보호 변경 없음. B 효과 [PR #6757](https://github.com/ansqhd5774-Choi/zgmini-pc-control/pull/6757) 등록. 4/6(66.67%) 유지, B 설치/정규 cycle/D1/UI 미완료. 감사 원장 6d8ba5ed09f3a935a52bd0dcec47f0894908e3e4.

D246-5 #2227 Main 병합/CI 완료 및 Cloudflare Build SUCCESS; #6755 A 명세/CI 병합, #6756 실제 A PASS, #6757 B 효과 CI 3/3 병합, [#6759](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6759) 기존 B Native ACTIVATE 접수 QUEUED. 후보 source 9dfd91476f9e5d327a44cf32dbe8abe44b5a8324, effect f822348f8893772b23268d86fa5104d1d42b378965346e153469928ee51afb67, 8개 운영 파일(6 A+2 M 선택 삽입). 실제 설치/정규 cycle/D1/UI는 미완료. 4/6(66.67%) 유지. 감사 원장 06acdb29e82a7a03b2a00b85b8aa4c205a4b0622.

D246-5 [#6759](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6759#issuecomment-7608924708) B 실제 SUCCEEDED, 8파일 등록, Native bdc32b0cac7ea6a358c3f89082a649eb0b890953, manifest 27c813c26a850521061d193b70de58254b98b8581d54b4cb23a26be69ce640e3, JSON/TXT 2/2. runtimeVerified=false. 기존 A core-status [#6761](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6761) 접수. 4/6(66.67%) 유지, 실제 정규 실행/공시 D1/UI 검증 남음. 감사 원장 78e1672418d8841fe827ce608d13033e5e13e49a.

D246-5 [#6761](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6761#issuecomment-7608971776) actual Native selected VERIFIED (#6759 match), IDLE, last authenticated completed prior version. Latest checkpoint publication gaps; affected output unknown. [#6762](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6762) bounded current collection/Writer/ledger observation requested, no write/provider. Do not repeat install. 4/6(66.67%). Audit 41b41c29fc5637c8eca402bf1e0e29b6fed1d0ac.

#6762 RESEARCH_PREPARATION_FAILED (prelaunch); optional-file missing is a supported hypothesis, exact cause unproven. Use existing PC read-only fixed reports/ledger and one D1 key after #6759, no repeat install or expanded scope. 4/6(66.67%). Audit 93e368d6694080b80c8fba2386a01f25361e47d5.

D246-5 실제 운영 확인: 사용자 D246_RUNTIME_READBACK_V1 2026-12-11 12:59 KST, 신규 Native Writer VERIFIED / 동일 Core cycle / D1 신규 게시 1건, 639→20 공시, 원본·원장·D1 본문 및 시각 일치. 저장 12:51:31.941 KST. 기존 Korea 게시 오류와 독립. Refresh BEFORE_KST_18, 신규 SEC 호출 미입증, 최종 Core 완료 영수증 이전 실행. 공개 UI 미확인: 기본 웹/직접 HTTPS 접근 제한, TinyFish 금지 및 그 결과 제외. 공식 A 배포 조회 #6764 접수. 4/6(66.67%) 유지. 감사 원장 e336120f3bf8290590e3e9651e4fecb6c00da42d.

D246-5 [#6764](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6764#issuecomment-7609457020) Cloudflare 공식 A PASS, 활성 배포·도메인 인증, JSON/TXT 2/2, 보호 불변, active Version ID 보호 처리로 정확 source 매칭 미확인. D244 R3의 기존 무료 로컬 Chrome/Edge CDP 재사용 예정. 공시 목록 실제 PC/모바일 및 18시 이후 갱신 증거 미확인. 4/6 유지. 감사 원장 2c3130eec52c2684746daca9e8c924046a9a4f8f.

D246-5 사용자 실제 UI 검증 2026-12-11 13:21 KST: 원본 verifier hash 일치, Chrome PC1440x900 10/10 및 mobile390x844 10/10 PASS, 공시 20/20(9/10~12/04) 날짜/링크/행/폭 일치, exit0. 기존 D1 본문/시각 검증 재사용(UI 자체 bodySha256=null). 동일 Core cycle 4fe0edcf-dbba-4221-b86a-b4cabf70c46a, 신규 Native bdc32b0cac7ea6a358c3f89082a649eb0b890953, 13:02:02 KST COMPLETE, exits0/0. 후속 Writer UNCHANGED/d1Writes=0. 실제 게시/UI/정규 Core 실행 완료; 공시 신규 갱신은 BEFORE_KST_18로 아직 미관측. 기존 18시 조건 이후 정규 refresh 결과만 남음, 강제 호출/재설치/기존 시험 반복 없음. D246 4/6(66.67%) 유지, 다른 승인 업무 독립 진행 가능. 감사 원장 40362e10dc68886064b9c92e885fc3ab34377ddf.

## D008/D232/D233 공통 수집 원칙 재확인 — 전체 이력 점검 (2026-12-11 KST)
사용자 재확인: 특정 한 종목만 적용되는 자료/수집 경로 및 수동 조사·전사를 공통 운영 자료로 채택하지 않는다. IONQ는 최초 검증 표본이다. #1883 댓글 331/331, Timeline 676/676, 전용 브랜치 고유 커밋 메타데이터 333/333, 변경 파일 108/108 원본 blob, 직접 연결 PR 23/23 병합 상태 대조. 상세 [감사 원장](STOCK_PAGE_COMMON_DEPENDENCY_AUDIT.md), commit 9d55a88cbd5356be9d025620d4418ad8ed224922. 기존 D008에서 특허/논문/정부계약/산업통계는 보조 후보이며, 수동 연구 자료는 D232에서 자동 수집 실적 제외 확정. 기존 후보표는 필수 수집 대기열이 아니다. 공통 SEC/MarketParquet 기존 입력 우선, 기존 최초 IONQ 고정 수집기·Core/Writer [0] 호출·일부 reader/registry 제한은 실제 범용 연결 미완료로 유지. 공통 13F/소유공시/FTD 및 기계 추출 가능한 기존 공시 세부항목은 필요성/범용성·자동 식별·권리 검증 범위에서만 후보, USPTO/OpenAlex/USAspending/GDELT는 자동 공통화 미입증 시 보류/제외. D244/D245/D246 기존 완료 증거 및 18시 이후 사용자 확인 보존, 강제 호출/재설치/새 예약 없음. 이번은 이력·소스 조사만 수행, 새 운영 변경 없음. 전체 역사적 patch 재실행이나 실PC 현재 수집 전수조사 완료로 확대하지 않는다.


## D247 — Controller 요청 검증·Watchdog 실행세대 진단 갱신 (2026-12-15 KST)

이 항목은 #1883의 Core/Controller 진단 의존성을 갱신한 별도 추적 단계다. D244 금융 이력 통합, D245 기술적 분석 권리 판정, D246 SEC 공시 자동 갱신의 기존 단계 수치를 소급 변경하지 않는다.

### 현재 확인된 실행 기준
- Controller B [#7534](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7534) SUCCEEDED. Target=Actual `2be76cef5a08720a6cc38e674a5ecdc0df8ed97f`; recovery 없음, protected state unchanged=true, workflow enabled=true, report upload VERIFIED.
- [#7535 postcheck](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7535) PASS / CORE_READONLY_DIAGNOSIS. Read-only 검증에서 operationalWrites=0, providerCalls=0, d1Writes=0, sqliteOpened=false, 보호 해시 전후 일치.
- Watchdog 수명주기 관측 필드를 추가한 [PR #7532](https://github.com/ansqhd5774-Choi/zgmini-pc-control/pull/7532)은 Main 병합(`f4c52ee38bdc29db9c006608de0b7310955dff12`), CI 12/12 PASS. 노출 필드: `watchdogLeaseCreatedAt`, `watchdogStatusAt`, `watchdogLeasePidMatchesStatus`, `watchdogLeaseOwnerAlive`. PID·nonce·원문 레코드·명령행·로컬 경로는 반환하지 않는다.
- 정확 승인 Pin/Manifest 및 단일 파일 overlay [PR #7533](https://github.com/ansqhd5774-Choi/zgmini-pc-control/pull/7533)은 Main 병합(`afb9c94a9774881d0aa76d9c0930c499e9d6a6e5)), Controller Update Approval Preflight PASS. 설치 변경은 `controller/operations.mjs` 한 파일로 제한했고 설치 후 실제 결과는 #7534/#7535에서 별도 확인했다.
- [#7525](https://github.com/ansqhd5774-Choi/zgmini-pc-control/pull/7525) exact 9-key Validator 회귀시험도 Main 병합(`dd436c9c54ac15ade9ae41855d02aa4d874c8ab5`). 그러나 소스 회귀시험 PASS가 Independent Watchdog의 실시간 요청 처리까지 증명하지는 않는다.

### REQUEST_FIELDS 현재 판정
- [#7528](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7528) 및 [#7488](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7488): 9-key 요청이 `REQUEST_FIELDS`로 차단된 런타임 증거.
- [#7529](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7529): 기본 7-key 요청은 Validator를 지나 `CORE_PUBLICATION_REQUEST_INVALID`까지 도달.
- exact #7488 9-key 본문은 현재 소스의 `corePublicationScoped` 계약에서 허용된다는 테스트가 #7525에 반영되어 있다. 7-key/9-key 실시간 결과 차이와 정적 소스 검증 사이 모순은 재현됐지만 실제 런타임 차단 원인은 아직 확정되지 않았다. ESM cache/Watchdog 장수 프로세스는 조사 가설이지 확정 원인이 아니다. Validator 완화, 필수 cycle/source 필드 제거, 기존 요청 재실행은 금지한다.

### 최신 Core 증거
- #7535 사후검사에서 선택 Native source와 완료 Native source가 모두 `9a6552ce38157fdbf55ef7b893b33f05df23e9ec`로 일치한다.
- 최신 완료 cycle: `215ea831-04de-4221-b64c-535aa2cd209f`. 이전 `79873962...`, `8ec76b91...`, `ff2447fe...` cycle을 새 진단의 current ID로 재사용하지 않는다.
- 선택/활성 Native source와 완료 cycle의 동일성은 확인됐지만 업무 완료 상태는 아니다: Writer `VERIFIED_WITH_GAPS`, `publicationExit=1`, `processExitAt=null`, `processExitTimeVerified=false`, `allBusinessDataVerified=false`. Core Publication은 계속 `PUBLICATION_NOT_VERIFIED`.
- 12개 Boolean binding evidence는 아직 회수되지 않았다. 이제 cycle/source 불일치가 선행 차단 사유는 아니며, 9-key 요청의 런타임 Validator 모순을 먼저 해결해야 한다.

### 다음 실행 계획
1. #7534 이후 설치된 고정 감사 기능을 **새 standard PC Worker 프로세스**에서 `controller-operating-audit-readonly`로 한 번 읽는다. Watchdog lease 생성시각/STATUS 시각/소유자-PID 일치/소유자 생존만 회수하고 민감한 식별자는 공개하지 않는다. #7535의 `core-status` postcheck는 이 네 필드의 실행 결과가 아니므로 대체 증거로 취급하지 않는다.
2. 회수한 시각을 #7518/#7521/#7534의 설치 시각과 대조해 Watchdog 실행 세대 가설을 판정한다. 정보가 부족하면 `UNKNOWN`으로 남기고 무리한 재시작이나 cache-busting을 하지 않는다.
3. 9-key 차단의 실제 입력 경계(이슈 본문 파싱→Watchdog handoff→Engine Validator)를 읽기 전용으로 추적한다. 최소 7-key 대조의 기존 #7529, 실패한 9-key #7528/#7488은 재생하지 않는다.
4. Validator 동작이 정합화된 뒤에만 새 고유 A 요청을 만든다. 입력은 최신 완료 cycle `215ea831-04de-4221-b64c-535aa2cd209f`와 selected source `9a6552...`를 정확히 짝지으며 12 Boolean을 모두 반환하는지 확인한다.
5. 12개 binding 결과를 확보해도 Writer/Publication 완료로 간주하지 않는다. `VERIFIED_WITH_GAPS` 원인, exit code, 업무 데이터 완전성, 실제 공개 projection 및 same-cycle 계보를 별도 증거로 확인한다.

기존 D245 공개 기술 분석 보류 및 D246 SEC 자동 갱신 범위는 독립적으로 유지한다. D244 8/8(해당 금융 이력 통합 범위), D245 6/7(기술 분석 단계), D246 4/6(SEC 자동 갱신 단계)는 각자의 분모 안에서만 보고한다. #1883 전체 단일 진행률은 분모가 정규화되지 않았으므로 계산하지 않는다.
