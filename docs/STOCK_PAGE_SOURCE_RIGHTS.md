# D220 — R2 공급자 권리 및 확보 경로 (2026-12-09 KST)
대상 IONQ 단일 기업. [R1 인벤토리](STOCK_PAGE_DATA_INVENTORY.md)의 G01~G10 기준. 이용권 조사와 실제 API 호출/자료 확보/운영 게시를 분리한다.

## 근거
Main 권리 정본 docs/API_SOURCE_RIGHTS_REGISTRY.md blob c9054fcbcd20ea446027da29476f2fb89cd5a783 및 MARKETPARQUET_REMOVAL.md 기존 유료 결정, D007/D108 증거 재사용. Gmail 실제 기존 4개 스레드(MarketParquet, Twelve Data, Alpaca, AxionQuant) 대조: 유료 구매 날짜의 비복원성 파생 허용, 무료 예외 거절, Twelve Data 사람 거절, Alpaca AI 안내(권리 미확보), AxionQuant 무료 파생 원칙과 유료 Earnings Trend 구분. 원문/개인 주소 미게시, 재문의 0. 다른 공급자의 과거 회신 상태는 정본 유지(이번 직접 재조회하지 않음).

| 공급자 | 무료/상업/공개 판정 | 실제 확보 경로 및 제한 |
|---|---|---|
| SEC EDGAR | 공개 공시 사실 재사용 가능; 제3자 권리 별도 | 기존 PC companyfacts.zip 및 IONQ submissions 보존 자료 우선. CIK 0001824920. 신규 호출 필요 시 기존 공유 quota/승인 scope 계약. 공식 [FAQ](https://www.sec.gov/about/webmaster-frequently-asked-questions), [API](https://www.sec.gov/search-filings/edgar-application-programming-interfaces). |
| SEC 13F/3/4/5/FTD | 공개 자료 후보 | [13F](https://www.sec.gov/data-research/sec-markets-data/form-13f-data-sets), [insider](https://www.sec.gov/data-research/sec-markets-data/insider-transactions-data-sets), [FTD](https://www.sec.gov/data-research/sec-markets-data/fails-deliver-data). 실제 로컬 보유 확인 후 필요한 기간만 기존 승인 경로. CUSIP/CIK 정확 매칭, 정정/중복/공시 지연 분리. FTD는 공매도 잔량 아님. |
| MarketParquet | 기존 유료만; raw/역복원 가능 출력 금지 | 기존 stock_daily projection, 검증된 257개 관측 재사용. 별도 다운로드 불필요. 내부 가치평가 및 기술 계산; 개별 공개 출력 검토 필요. |
| BEA/Census | 공개 정부 통계 후보; Census 약관 준수 | BEA 기존 D007 [재사용 정책](https://www.bea.gov/help/faq/147), [API](https://apps.bea.gov/api/); 이번 BEA 직접 최신 원문 재검증 미완료. Census [약관](https://www.census.gov/data/developers/about/terms-of-service.html), [개발자](https://www.census.gov/data/developers.html) 확인. 기존 무료 키/데이터셋 존재 확인; 산업 분류 근거 없으면 제외. |
| USPTO | 조건부, 등록 필요 | [ODP 등록 안내](https://www.uspto.gov/about-us/news-updates/uspto-open-data-portal-require-registration-access-beginning-june-18-2026), [PatentsView 이전](https://www.uspto.gov/subscription-center/2026/patentsview-migrating-uspto-open-data-portal-on-march-20). 2026-06-18 등록 의무 확인. 기존 승인 계정/무료 quota/API별 권리 미확인. 새 계정·키 임의 생성 금지. 실제 특허 데이터 미확보. |
| OpenAlex | CC0 메타데이터 상업 사용 가능; 무료 사용 한도 | [가격](https://help.openalex.org/access/pricing/), [인증](https://help.openalex.org/api/authentication/), [API](https://help.openalex.org/api/). 무료 계정 $1/day 사용량, 기본 무키 조회 가능. 기존 무료 경로만, 논문 원문 권리 별도, 결제 없음. IONQ 기관/저자 식별 미확인. |
| USAspending | 공개 정부 계약 데이터 후보 | [API](https://api.usaspending.gov/docs/endpoints), [검색](https://www.usaspending.gov/search). recipient/UEI 및 자회사 매칭, award obligation과 ceiling/매출 구분. 실제 IONQ 응답 미검증. |
| GDELT | 무료 상업 데이터 이용, 출처 및 링크 필수 | [이용 정책](https://gdeltproject.org/about.html), [데이터/API](https://gdeltproject.org/data.html). DOC 검색/메타데이터/집계 후보, 기사 전문·사진 제3자 권리 제외. IONQ 기업 매칭 및 기간/누락 검증 필요. |
| 기타 D007 후보 | BLS/EIA/openFDA는 산업 관련성 있을 때만 | 현 단계 필수 아님, 기존 증거 보존. |
| 제외 | 무료 MarketParquet/Twelve Data, Alpaca 무료 공개, AxionQuant 유료 Earnings Trend, FINRA 상업권 미확보, GMH 익명 권리 미확인 | 신규 유료 계약·무료 거절 재문의·우회 금지. 무료 컨센서스/정확한 공매도 잔량 미확보 상태 유지. |

## R3 실행 경로
1. G05 가치평가: 기존 #5911/#5991/#6083 및 #6392 저장 자료와 보호 결과 우선. 동일 날짜의 결산일/표지 주식수·가격 시점, TTM EPS 부재, EV의 이자부채 정의 확인. 공개 EPS/BPS와 정확 PER/PBR를 결합하면 가격 역산 가능하므로 exact 가격비율·시총 등 비공개 연구만. 공개 후보는 비복원성 검증 후 R4에서 결정. 새 공급자 호출 불필요한 범위부터 시작.
2. G06: SEC 기존 공시 사업부문/가이던스 추출, BEA/Census는 실제 분류·기존 키·권리 확인 후에만. 산업 총계를 회사 매출로 표시 금지.
3. G07: SEC R&D 재사용, USPTO는 등록/권리 미확인으로 조건부, OpenAlex/USAspending 공식 무료 경로 후보. 실제 조회 전 기존 승인 수집 경로 확인; 없으면 해당 항목 U 유지하고 다른 작업 계속.
4. G08: 저장 submissions의 소유 공시 식별 우선, 13F/FTD 공개 파일의 실제 보유 및 필요한 분기만 확인. Form 4와 기관 보유, 결제불이행, 공매도 구분.
5. G09: 639 저장 목록의 정규화부터, GDELT 권리 조건과 기업 정확 매칭 검증. 실시간 제외.
6. G10: 비교군 선정 기준 및 대표 표본 자료의 동일 정의/기간 검증. 전수 금지.
G01/G04 기존 공시 재사용 병행. G02 기존 9종 검산 반복 금지, 비복원성 출력 후보만 검토. 기존 공용 PC read-only 연구/저장 입력 경로 우선, 새 수집은 기존 등록·인증·효과 계약 확인 후 필요한 범위만. 외부 문서 조회는 실제 운영 API 연결 증거가 아님.

R2 권리 분류·후보 확보 경로 문서화 완료. 실제 계정/키/등록, API별 적용·응답, 특정 공개 표현과 권리 불명은 R3/R4 해당 항목에서만 확인. 신규 수집/메일 발송/구매/운영 변경 0. R3 첫 작업 G05.
