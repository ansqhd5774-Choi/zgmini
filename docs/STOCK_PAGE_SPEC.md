# ZGMINI 기업 페이지 개발 명세 — D232 자동 수집 정정 (2026-12-09 KST)

관리 이슈 [#1883](https://github.com/ansqhd5774-Choi/zgmini/issues/1883) · 전용 브랜치 `codex/stock-page-20261204`.

**현행 실행 정본:** 이 문서와 #1883 본문. D001~D231의 실행 순서·완료율은 현행 기준으로 사용하지 않는다. [D218~D231 역사](archive/STOCK_PAGE_SPEC_D218-D231.md), [D001~D176 역사](archive/STOCK_PAGE_SPEC_HISTORY_D001-D176.md), 이슈 댓글은 증거 및 확정 요구사항 보존용이다.

## 목표 및 정정
IONQ(CIK 0001824920) 한 기업에서 자동 수집·저장·추출·갱신이 실제 입증된 재료를 먼저 확보하고, 그 재료로 메뉴 및 페이지를 설계한다. D228~D231 웹 조사 후 수동 전사 JSON은 연구 참고/fixture 후보일 뿐 운영 원자료나 자동 수집 실적이 아니다. D230 성장성 100%, D231 경쟁력 43% 등은 폐기한다. 기존 PC 수집→SQLite/계산→승인 projection→Writer→D1→SSR, SEC 공용 quota, 권리 대장, CAS 및 백업 보호 유지. 새로운 공급자 계정·유료 계약·공개 권리 확대·점수/가중치 임의 확정 없음. 기존 카드/한국어/정렬/점수 배치의 사용자 요구는 역사 D001~D006 및 #1965 보존. 전체 종목 전수조사·실시간 기능은 범위 밖.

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
| A1 | 기존 자동 수집기 전수 점검 | 대상 공급자/수집 함수/등록 실행기/주기/저장/실제 증거 매핑. 코드 존재와 실제 실행 분리. |
| A2 | 연구·운영 자료 분리 | 수동 전사 파일 목록·용도·금지 범위 및 운영 데이터 연결 부재 확인. |
| A3 | API/원자료 접근 검증 | 기존 승인 경로, 계정/키 존재 여부(값 미노출), 실제 응답/권리/한도. 불가 항목만 별도 보류. |
| A4 | 자동 수집 코드 | 필요한 단일기업 범위, 기존 공용 실행기 재사용, 중복·quota·오류·원본 보존·테스트. |
| A5 | 실제 PC 저장 | 실제 수집 영수증, 시각/기간, bytes/hash, 원본 및 저장 경로·무결성. |
| A6 | 자동 추출/산출 | 저장 원자료만 사용, 단위/기간/결측/인수/중복/검산, 수동 입력 의존 없음. |
| A7 | 자동 갱신 | 기존 승인 주기에서 후속 실행 증거, 새 원자료 갱신 또는 공식 미변경 정상 판정, 실패시 보존. 강제 신규 호출/새 예약 금지. |
| A8 | 메뉴·페이지 설계 | A1~A7 검증된 재료만 운영 후보. 미확보/권리 차단은 제외·별도 후보. 사용자 결정 전 점수 확정 금지. |
| A9 | 운영 연결·검증 | 기존 Writer/D1/SSR, exact-head CI, 선택 PR, 자동 배포, 실제 화면 검증. Main 전체 병합 금지. |

A1~A7은 필요한 공급자/자료군별로 독립 진행한다. 유효한 기존 증거 재사용, 전역 차단 금지. 과거 #6483/#6484 실패 재실행 금지, #6485 저장 목록 PASS 재사용; #5974 승인 scope provenance는 해당 신규 SEC 호출에만 적용. 원자료 부족을 가짜 값/수동 입력으로 채우지 않는다.

## 완료 판정
각 자료군에 COLLECTOR_CODE, EXECUTION_REGISTERED, ACQUIRED, STORED_VERIFIED, EXTRACTED_VERIFIED, REFRESH_VERIFIED, RIGHTS_VERIFIED, PUBLISHED_VERIFIED 상태와 정확한 증거 링크/시각/SHA를 별도 기록한다. MANUAL_RESEARCH_ONLY, UNVERIFIED, MISSING, RIGHTS_BLOCKED, NOT_APPLICABLE도 구분한다. 웹 조회, 코드 커밋, 연구 PASS, 기존 파일 존재, D1 PASS는 각각 자동 갱신 증거가 아니다. 자동 재료 완료는 필요한 A3~A7 및 권리 범위 실제 검증 기준이며 공개 완료는 A9 별도. 미확정 필드 분모 전체 진행률 산출 금지. 단계 진행률과 실자료 확보율 분리.

## 수동 연구 자료 격리
- [RPO](research/ionq-rpo-evidence-20261209.json), [지역/사업 매출](research/ionq-revenue-growth-evidence-20261209.json), [산업 참고](research/ionq-industry-benchmark-20261209.json), [경쟁력](research/ionq-competitiveness-evidence-20261209.json), [D223 조사](STOCK_PAGE_VALUATION_GROWTH_EVIDENCE.md) 모두 연구 참고용; 운영 입력/자동 확보 분자 제외. 기존 수집 자료에서 실제 확인한 SEC/가격/R&D 증거는 별도 보존. 양자산업 직접 성장률 없음, 산업 참고통계 대체 금지. USPTO 계정/공식 API, OpenAlex 전체 응답, USAspending 의무지출 미검증.

## 현행 작업
A1 자동 수집기 점검 착수. 기존 R1 인벤토리·R2 권리 조사 재사용: [인벤토리](STOCK_PAGE_DATA_INVENTORY.md), [권리](STOCK_PAGE_SOURCE_RIGHTS.md). 공급자별 Main 실제 소스 및 실행 등록/영수증 대조부터 시작. A2 수동 연구 분류는 명세상 완료, 운영 참조 여부 검사 남음. 기존 연구 파일을 삭제하거나 운영으로 승격하지 않는다.
