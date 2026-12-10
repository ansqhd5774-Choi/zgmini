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

## D245-5 — 기술적 분석 출력 권리 분류
## D245-5 — private disclosure contract and risk verification (2026-12-11 KST)
Current main d9e4fa6a23eb9af0fa4a8ce8da7ac4329bd4c321 rights registry blob c9054fcbcd20ea446027da29476f2fb89cd5a783 and paid decision blob 92b1f9406372dbcf05695502c4ca940498a2945f unchanged. Official English license https://marketparquet.com/license rechecked: paid archive license per account/single organization, internal commercial research and non-reconstructible derived works permitted, raw or trivially transformed third-party dataset/API/download forbidden, already delivered paid files perpetual. Existing Gmail thread 1a15ba6fd91c92ed four messages rechecked, no new mail sent: 2026-11-05 direct reply confirms paid archive, covered dates, non-reconstructible independently calculated ETF-based 0–100 indices/charts on public advertising-supported website, no additional attribution conditions for that case; 2026-11-08 KST free market-breadth exception declined. This is general conditional permission, not blanket prohibition on stock-level derived work, nor specific confirmation of recurring individual-security technical display. Existing paid plan/receipt evidence reused. No new purchase or repeat free-rights inquiry.
Research source 71603628d3b3a25696aaa939ea464aa99bf5c46e, scripts/research/company-technical-disclosure-d245.mjs blob 1b17634378aa0f00cbe9104267834728bf8caafa. Protected #6743 result reused via authenticated prior-result transport, no source data reads/recalculation of actual metrics. Strict identity/date/source-proof/independent metric check and exact five-string-field candidate allowlist ticker, exchange, asOf, momentum, movingAverageAlignment. D108 categorical boundaries unchanged; four return directions retained only in private research, not display candidate; no new formula or final UI decision. Exact RSI/SMA/volume/returns, raw/history and additional fields excluded. All returned candidates publicationAllowed=false, PUBLIC_SCOPE_UNVERIFIED. 
[#6745 actual PASS](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6745#issuecomment-7598312210) request pc-1883-d245-disclosure-20261211-01, result SHA256 b6cc9c81083987ed37248296ffa04c1843a124338b96548df8244b93580b6dd3, protected blob 976e13a75806265e227aa68dfd94794e2fc34f54 verified, wrapper COMPLETED/CANDIDATE. 23/23 contract/protection fixtures PASS. Synthetic 280 positive close observations, 279 distinct closes between two affine-related price paths sharing same final known anchor; 30/30 matching six D108 category windows, 30/30 valid. Exact return + anchor reconstructs prior close; FLAT + anchor reveals equality. Finite synthetic collision is not universal proof against reconstruction with multiple known anchors, accumulated releases or other external data. Actual stock-specific output remains PRIVATE_CANDIDATE, not production license grant. No provider calls, D1 writes, operational writes, no raw values or categories copied to public records. No deployment.
D245-5 DONE (rights review, output classification and private contract verification only), D245 5/7 (71.43%). D245-6 public Writer/D1/SSR connection remains conditional, PUBLIC_SCOPE_UNVERIFIED; do not enable automatic publication or add a global gate. Continue independent private automation design using existing shared Core/Writer/read-only storage and already authorized materials, or proceed with SEC refresh provenance independently; no unapproved operational change. Do not repeat #6742/#6743/#6745.

## D245 — 2026-12-11 사용자 범위 결정
사용자 지시: 비공개할 항목은 비공개하고, 공개할 수 있는 항목만 진행한다.
- 공개 권리가 확인된 항목만 기존 운영 공개 경로에 연결한다. SEC 기반의 기존 승인 재무·공시 항목은 유지하고 독립적으로 개발한다.
- MarketParquet 기술적 분석의 원가격, 정확한 RSI/SMA/거래량/수익률, 등락 방향 및 아직 권리·비복원성이 확정되지 않은 개별 종목 범주형 결과는 비공개 보존한다. 기존 #6743/#6745 검증 결과 재사용. 일반 유료 파생권을 무조건 금지로 재해석하지 않으며, 특정 출력이 실제 허용된 범위에 들어오는 경우에만 선별 연결한다. 현재 검증된 공개 기술 지표는 없으므로 비어 있는 기술적 분석용 D1 행/SSR/카드나 무의미한 메타데이터 공개를 새로 만들지 않는다.
- 공개 불가/미확정 항목은 다른 메뉴·기업·공통 수집의 차단 조건으로 삼지 않는다. 동일 권리 검토 및 계산을 반복하지 않는다. 권리 미확정 상태를 임의의 공개 승인으로 승격하지 않는다.
- D245-6의 실제 기술적 분석 공개 연결은 DEFERRED_RIGHTS_SCOPE (미완료, 후속 허용 항목에 한정). D245-7 최종 증거 및 인계 원장은 DONE. 기존 7단계 기준 6/7(85.71%) 완료, 1단계 보류; 전체 완료/배포 주장 금지. 비공개 계산 자동 운영 연결도 아직 미완료이며 별도 필요 범위에서 기존 경로 재사용. D244 완료 유지. 다음 독립 작업은 기존 SEC submissions/financial refresh 수집→보존→정규화→Writer 계보 및 실제 갱신 증거 확인. 기존 승인 범위만 사용하며 신규 수집·예약·DB schema·배포 없음.
