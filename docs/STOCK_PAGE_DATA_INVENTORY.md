# D219 — IONQ 재료 인벤토리 (R1, 2026-12-09 KST)

현행 계획: [STOCK_PAGE_SPEC.md](STOCK_PAGE_SPEC.md), [#1883](https://github.com/ansqhd5774-Choi/zgmini/issues/1883). 이 표는 기존 실제 증거와 현재 소스 계약을 대조한 목록이다. 새 공급자 호출·원자료 재수집·계산 재실행은 하지 않았다. 후보 필드 수는 최종 메뉴 분모가 아니다.

## 판정 기준
V=VERIFIED(명시한 과거 시점/범위), P=PARTIAL, U=UNVERIFIED(증거 미확보), M=MISSING(실제 결측 확인), R=RIGHTS_BLOCKED(해당 공개 범위 미확정/금지), N=NOT_APPLICABLE. 원자료/저장/계산/Writer/D1/SSR은 별개다. D1의 현재 3/3 PASS는 계약 단위이며 상세 값/시각은 비공개. SSR 소스 존재와 실제 현재 화면은 구분한다. 동일 재무값의 메뉴 간 재사용은 중복 확보 실적으로 합산하지 않는다.

## A. 실제 자료 사전

| ID | 데이터 필드 | 단위·주기·범위 | 원자료·저장 | 계산 | Writer/D1/SSR | 권리·한계 | 증거 |
|---|---|---|---|---|---|---|---|
| A01 | 기업명, ticker, CIK, SIC, 회계연도 말 | 식별/공시 시점 | V: SEC 공식 공시, 기존 #5840 | N | 기업명/ticker/CIK 소스 연결; SIC/회계연도 UI U | SEC 공개 사실, 로고 별도 | D046, page.tsx |
| A02 | 결산일, 공시일, accession, form, 원문 URL | 공시별; 기준 2026-09-30/11-05 | V SEC | N | filing Writer/D1 V; 과거 화면 V, 현재 SSR U | 공개 사실/링크 | D063, #6471 |
| A03 | 일별 종가·거래량 | USD/주, 주; 저장 projection 2026-12-07까지 257/257 유효 | V projection; 원본 parquet 전체 재해시 U; 과거 5일 M | N | 기술 Writer/D1/SSR U | R 원가격·원거래량·역복원 결과 | #6391/#6392, D104 |
| A04 | RSI14 | 0~100; 최신 2026-12-02 계산 | A03 재사용 | V 1종 | U (후보 연결만) | R 정확값/개별 공개 계약 미확정; 정성 구간 후보 | #6075/#6076/#6081 |
| A05 | SMA20/50/200 | USD/주; 20/50/200 거래일 | A03 | V 3종 | U | R 정확 가격 공개 금지; 배열 구간 후보 | D107/D108 |
| A06 | VOLUME20 | 주/일; 20일 평균 | A03 | V 1종 | U | R 정확 거래량 공개 금지 | D107 |
| A07 | RETURN20/60/120/250 | %; 거래일 수익률 4종 | A03 | V 4종 | U | R 정확값/역복원 가능 시계열; 등락 방향 후보 | D107/D108 |
| A08 | 매출, 영업손익, 귀속 순이익, 연결 순이익, 기본 EPS | USD, EPS USD/주; 최신 분기/연간 | V SEC facts | N 직접 | filing V 12/12 중 5; D1 현재 계약 V; 과거 화면 V/현재 U | 공개 SEC 사실 | #5883/#6471 |
| A09 | 총자산, 총부채, 지배기업 자본, 연결 총자본, 현금 | USD; 결산일 | V | N 직접 | filing V 중 5; 현재 D1 계약 V/SSR U | 공개 SEC 사실 | #5883/#6471 |
| A10 | 영업현금흐름 | USD; 연초누적/연간 | V | N 직접 | filing V 중 1; 현재 D1 V/SSR U | 누적과 단일분기 구분 | #5883/#6471 |
| A11 | 공시 표지 발행주식 수 | 주; 표지 기준일 | V | N 직접 | filing V 중 1; 현재 D1 V/SSR U | 결산일 주식수와 구분 | #5883/#6471 |
| A12 | 매출·영업손익·귀속/연결 순이익·기본 EPS 이력 | USD, USD/주; 2024Q1~2026Q3, 연간 2023~2025 | V SEC history | V 직접/검증 차분; 2024/25 Q4 EPS M | history Writer/D1 V; 매출 11막대 과거 V/현재 U | EPS 연간-누적 차감 금지 | #5911/#5929, D074/D077 |
| A13 | 총자산·총부채·지배기업 자본·현금 이력 | USD; 12 결산일 관측/항목 | V | N 직접 | history V/현재 SSR U | 연결 총자본 이력은 A-L 파생과 구분 | D063/D074 |
| A14 | 영업현금흐름 이력 | USD; 분기·연간·누적 | V | V 검증된 누적 차분 | history V/현재 SSR U | 동일 회계연도 차분 | D074 |
| A15 | 표지/결산일 발행주식 이력 | 주; 각 12 관측 | V | N 직접 | history V/현재 SSR U | 표지/결산일 혼합 금지 | D063/D094 |
| A16 | 영업이익률, 연결순이익률, 영업현금흐름률 | %; 분기11+연간3 각 | A12/A14 | V 42/42 | 기존 history에서 계산; 별도 D1 키 N, 현재 화면 U | 양의 매출/동일 공시 | #5943 D078 |
| A17 | 부채비율, 자기자본비율 | %; 결산일12 각 | A13 | V 24/24 | history 기반, 별도 D1 N/현재 화면 U | 연결 자본=A-L; 지배기업 자본 아님 | #5943 D078 |
| A18 | BPS | USD/주; 12 결산일 | A13/A15 | V 9 유효/12, 3 M FILING_MISMATCH | history 기반, 별도 D1 N/현재 화면 U | 동일 공시의 귀속 자본/결산일 주식수 | #5991 D101 |
| A19 | 손익/매출/EPS/CFO 전년 비교 | USD 또는 USD/주 및 %/부호; 분기·연간 | A12/A14 | V 53/54, 1 M | history 기반, 별도 D1 N/현재 화면 U | 음수 분모·부호전환은 절대 변화 | #5936 D076 |
| A20 | 자산·부채·귀속 자본·현금·결산일 주식수 전년 비교 | USD/주식수 및 %; 각8 pairs | A13/A15 | V 40/40 | history 기반, 별도 D1 N/현재 화면 U | 발행주식 변화≠주주별 희석률 | #5982 D095 |
| A21 | TTM 매출·영업손익·귀속/연결 순이익·CFO | USD; 4연속 분기 합, 2024-12~2026-09 | A12/A14 | V 5×8=40/40 | history 기반, 별도 D1 N/현재 화면 U | EPS TTM 단순합 N(부적합 산식); 과거 당시 알려진 값 아님 | #6083 D114 |
| A22 | R&D | USD; 분기/연간 및 원본 관측 | V 23/23 과거 | N 직접 | supplemental Writer/D1 V; 과거 SSR V, 현재 U | 공개 SEC 사실 | #6088 D122, D148 |
| A23 | PPE 취득 지출, 유동자산, 유동부채, 주식기준보상 | USD; PPE/SBC 누적·연간, 자산/부채 결산일 | V 각15/15 과거 | N 직접 | supplemental V/현재 SSR U | 단일분기 임의 생성 금지 | #6088 D122, D148 |
| A24 | 보충용 매출/CFO 동일기간 직접 입력 | USD; 분기/연간, CFO 누적 | V 30 observations, 6 복원 포함 | N 직접 | supplemental inputs V/현재 SSR U | 동일 공시·기간 | #6093 D125 |
| A25 | R&D 집약도, FCF, 유동비율, 순운전자본 | %, USD, 배, USD; 각각15 슬롯 | A22~24 | V 60/60 복원 이후 | supplemental 입력 기반, 파생값 별도 D1 N/현재 SSR U | 분기 R&D/매출, 동일 누적 CFO-PPE, 동일 결산 유동자산/부채 | #6093 D125, D148 |
| A26 | 재무자료 출처 공시 | accession/form/filed/url; 과거 12건(10-Q9/10-K3) | V history 추출 | V 중복 제거 | history/supplemental 기반 소스 V, 현재 SSR U | 전체 공시 목록 아님 | #5951 D081 |
| A27 | SEC submissions recent 목록 | 639 entries, 최신 2026-12-04; olderFileCount=0 | V 저장, 101014 bytes, D205 SHA | U 목록 정규화/필드별 검사 | Writer/D1/SSR U | 전체 과거 공시 아님; raw 전체 공개 권리 별도 | D205 |
 
A12~A15 history 합계 167 계약 슬롯(149 직접+16 파생+2 결측), 165 유효값. A16~A17 66/66. A19~20 총94 비교 슬롯 중93 유효. A22~A23 83 과거 직접 관측, A24 30 지원 관측, A25 60 파생(과거 초기54/60은 D125 복원으로 대체). A03 257/257은 실제 저장 유효 구간 분모로 전체 달력 분모 아님; A04~07 실제 계산 날짜는 12-02이며 12-07 새 입력 검증을 계산 재실행으로 해석하지 않는다.

## B. 10대 메뉴별 재료 매핑 및 R2/R3 누락 큐

| ID | 메뉴 | 확보 재료 | 추가 후보(단위/주기) | 현 상태/정확한 부족 사항 | 공급 후보 |
|---|---|---|---|---|---|
| G01 | 개요 | A01,A02 | 사업 설명·사업부문·제품·본사·경영진(공시별 텍스트) | P: 기본 식별 확보, 세부 개요 사실 추출/갱신 U. 기존 카드 보존 | SEC 10-K/10-Q |
| G02 | 기술적 분석 | A03~07 | 정성 RSI/배열/방향(일별 범주); OHLC·ATR·캔들 후보 | R: 개별 출력 계약 U; OHLC/ATR 현재 종가 projection으로 산출 N. 원자료 5일 결측은 필요한 범위만 | MarketParquet |
| G03 | 재무 | A09~18,A20,A22~25 | 현 재무 메뉴 추가 필드 확정(R4) | 확보 자료 충분, BPS 3 결측 유지; 현재 화면 U | SEC |
| G04 | 실적 | A08,A10,A12,A14,A19,A21 | 가이던스/컨센서스/실적 서프라이즈(분기, USD/%) 후보 | 기존 실적 확보; 미래 가이던스 실제 추출 U, 무료 컨센서스 경로 미확보. EPS TTM 별도 정의 필요 | SEC/기존 후보만 |
| G05 | 가치평가 | A03,A08,A11,A15,A18,A21 | 시총 USD, PER/PBR/PSR 배, EV USD, EV/매출 배 | P 입력 존재, 실제 동시점 가격·주식수·부채 정의/TTM EPS·이자부채 U. 원가격 역산 위험 R; BPS 자체는 확보 | SEC + MarketParquet |
| G06 | 성장성 | A12,A19~22,A25 | 사업별 매출/성장률 USD/%, 가이던스, 산업 GDP/규모 USD/% | P 재무 성장·R&D 확보; 산업 분류/사업별 실제 자료 U. 산업 총계≠개별 기업 성장 | SEC/BEA/Census |
| G07 | 경쟁력 | A22,A25 | 특허 출원/등록 건수·일자·기술, 논문/인용 건수, 계약 USD/건·일자 | P 보조 R&D만 확보; 기업 식별/자회사/중복/실제 자료 U. 건수→경쟁력 점수 임의 변환 금지 | USPTO/OpenAlex/USAspending/SEC |
| G08 | 주주·수급 | A11,A15,A06 | 13F 기관별 보유 주/분기, 13D/G 지분 %, Form4 내부자 주/일, FTD 주/일, 공매도 잔량 주/기준일 | U: 주식수는 보유자 자료 아님; SEC 자료 실제 보유/정규화 U; FTD≠short interest; FINRA 상업권 미확보, 거래량 R | SEC/SEC FTD/MarketParquet |
| G09 | 뉴스·공시 | A02,A26,A27 | 8-K 등 공시 유형/일자/링크, 뉴스 건수·제목/링크·시각/관심도 | P: 639 저장 원자료 정규화/범위 U, 뉴스 기업 매칭/실자료 U; 기사 전문·사진 재배포 금지 | SEC/GDELT |
| G10 | 경쟁사 비교 | IONQ A01~25 | 비교기업 식별, 동일 공시 기준 재무 USD/%/배, 사업/기술 비교 자료 | U 비교군 및 대표 표본 미확정, 실제 경쟁사 자료 미검증. 전수 수집·순위/점수 임의 확정 금지 | SEC 및 승인된 동일 자료 |

R3 순서 G05→G06→G07→G08→G09→G10. G01/G04 추가 세부 후보는 기존 SEC 자료로 독립 확인하며 전역 차단하지 않는다. G02 공개 권리 검토는 R2에 포함한다. G03/G04 기존 재무 검증 재실행 금지. 모든 후보는 R4 사용자 결정 전 최종 표시 필드가 아니다.

## C. 연결 경계 및 현재 근거

- 전용 브랜치 실제 소스 검토: [filing](../lib/ionq-filing-public.mjs) ae303a2890ef821648cb760e844dd8d665a21837, [history](../lib/ionq-financial-history-public.mjs) f527b8e31b637d02867d13017c7c586aec47f6e6, [ratios](../lib/ionq-financial-ratios.mjs) 8889fb087d38048a8fe6c764b9463ed0c9791382, [supplemental](../lib/ionq-supplemental-public.mjs) 0a2e009b6624e3c2b75c0929d25bda24c4a67362, [references](../lib/ionq-filing-references.mjs) 11dea24f9eeabc4da6c67414462cb6c018991219. 실제 page.tsx는 3 key 병렬 조회, filing fallback, history 없으면 생략, reference 10-Q/K 제한. 파생 60 슬롯은 supplemental의 5 direct series+2 inputs로 계산하며 별도 저장값 아님.
- D1 현재 계약 3/3: [#6471](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6471#issuecomment-7528921207), 설치 [#6469](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6469#issuecomment-7528889766). 실제 execution SHA 일치. 상세 수량은 역사 증거와 분리.
- [D205](https://github.com/ansqhd5774-Choi/zgmini/issues/1883#issuecomment-7525767653): SEC 저장 관측 flag TRUE, root/ledger VALID, recent 639, hash 242a63b0cadcbe56c64288b0e9ea8475344dcf77b5742d35e7472a76cd30ce55; 신규 호출 0. 승인 전체 scope 미확인.
- [역사 명세](archive/STOCK_PAGE_SPEC_HISTORY_D001-D176.md) D063,D074,D076,D078,D081,D095,D101,D104,D107,D108,D111,D114,D125,D166의 원본 링크/해시 재사용. D148 supplemental 운영 완료는 #1883 D148/D217 원장 근거. 새로운 원본 파일 회수나 SQLite 내부 테이블 조회는 하지 않았으므로 정확한 내부 저장 위치·테이블별 연결은 U로 둔다.
- R1 완료 조건: 10/10 메뉴 분류, 27개 기존 자료군과 10개 누락/권리 검토 행, 단위/기간/단계별 상태와 증거 정리. R1 목록은 최종 확정 필드 분모가 아니므로 전체 확보율 산출 금지. R2는 현행 Main 권리 대장 및 기존 회신부터 검토한다.
