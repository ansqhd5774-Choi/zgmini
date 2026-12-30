# V8 연구 자료 기반 신규 테마 연결

사용자의 2026-12-31 요청으로 기존 공개 38개를 보존하면서 **AI·소프트웨어와 전자상거래**를 추가한다. 연구 ETF 98개를 98개 신규 테마로 계산하지 않는다. 31개 기존 증거의 대부분은 이미 운영 중인 테마다.

## 실제 재사용한 증거

- `recovery-v8-final-20261231_025206_199886`의 JSON/CSV/roster/unresolved/audit/receipt 6개 SHA가 인계서와 전부 일치했다. 통합 AUM JSON SHA는 `8d84fd221e8220ebf9d2701205dc5b204cbedf8a31f511aa842cbd8198b2fa4c`이다.
- 새로 필요한 WISE·IGV·XSW·AIQ·EBIZ만 원본으로 대조했다. IGV/AIQ는 저장 XML과 증거 SHA·Series ID·순자산·보고일, XSW는 저장 공식 HTML/증거 SHA와 정밀 AUM을 확인했다. WISE/EBIZ는 SHA 확인한 기존 SEC ZIP의 FUND_REPORTED_INFO/SUBMISSION/REGISTRANT를 accession/Series ID로 연결했다. 기존 688건 XML 수집을 반복하지 않았다.
- `asOf`는 실제 `REPORT_DATE`/`repPdDate`다. 다른 의미인 `REPORT_ENDING_PERIOD`나 공시일로 AUM 기준일을 바꾸지 않았다. 98개 전부가 같은 날짜의 최신 AUM이라는 주장은 하지 않는다.
- 등록·구성·금액·실제 기준일·공식 URL은 [편입 명세](../config/theme-v8-expansion-20261231.json)에 기록한다. 원가격과 큰 SEC 원본은 Git에 올리지 않는다.

| 신규 테마 | ETF | AUM(USD), 실제 기준일 |
|---|---|---|
| AI·소프트웨어 | WISE | 33,584,626.33 · 2026-06-30 |
| AI·소프트웨어 | IGV | 13,912,004,803.15 · 2026-09-30 |
| AI·소프트웨어 | XSW | 696,870,854.12 · 2026-12-29 |
| AI·소프트웨어 | AIQ | 10,174,133,930.26 · 2026-08-31 |
| 전자상거래 | EBIZ | 28,408,463.82 · 2026-07-31 |

## 입력·이력과 호환성

실제 MarketParquet 분할조정 일봉과 동일 일봉 SPY를 사용한다. 기존 R25/R32 산식, 40:20:40 축, AUM 가중·단일 ETF 정책, 가격 모드와 실제 결측 구분을 유지한다. 기존 38개 ETF/AUM/입력/게시 이력은 바꾸지 않는다. 대상에 현재 미관측 ETF가 있다는 연구 분류만으로 기존 CABZ/GNMX/KYC/LATR/WR 등록을 임의 삭제하지 않는다.

2023-01-01~2026-12-29 선택 시간봉 104-symbol / 일봉 12-symbol의 각 9개 청크를 검증했다. 이는 신규 ETF 부분집합의 계산 입력 확보이며, 98개 전체의 상장 이후 백필 완료가 아니다. 저장 자료 검산에서는 AI·소프트웨어 127점(6/30부터), 전자상거래 105점(7/31부터)이 나왔다. 과거 AUM을 역산하거나 날짜를 앞당겨 252점/1년 전체로 채우지 않는다. 기존 38개 8,805점은 동일했다. 이 검산은 실제 게시/화면 검증과 별도다.

AI·소프트웨어의 기준일 가중은 WISE 0.135331%, IGV 56.059283%, XSW 2.808084%, AIQ 40.997301%다. 표시 반올림 합계는 99.999999%이며 계산은 기존 R32 정규화 그대로다. EBIZ는 100%다. 과거 날짜에는 그 날짜에 적격인 AUM만 사용한다. 이 곡선을 PIT 투자 성과 검증으로 표현하지 않는다.

## 불변 등록과 안전한 갱신

- 기존 미등록 연구 디렉터리 `themes/registered-ai-software`는 보존했다. 새 운영 등록은 충돌하지 않는 `ai-software-etf`이며 표시명은 AI·소프트웨어다.
- 전자상거래의 기존 immutable definition과 기존 AUM 파일은 보존한다. `theme-config/aum-revisions/ecommerce.json`이 정확한 definition SHA와 새 V8 AUM 증거 SHA를 연결한다. 공개 허용 파일도 해당 revision SHA에 묶인다. 기존 공개 38개에는 revision을 추가하지 않는다.
- 신규 두 테마의 `ZGMINI_CONFIGURED_PUBLIC_APPROVAL_V2`는 실제 일봉 입력을 명시한다. 구버전에서 실행 중인 Core는 이해하지 못하는 V2를 비공개로 유지하므로 신규 테마를 시간봉으로 잘못 게시하지 않는다. 기존 V1 공개 38개의 호환성은 유지한다. 이는 현재 사용자 요청을 기술적으로 고정한 것이며 별도 인간 승인을 다시 요구하는 절차가 아니다.

## 운영 반영·검증 경로

1. 관련 회귀/TypeScript/ESLint와 exact HEAD CI 후 main에 병합한다.
2. 기존 Writer A 범위에 `scripts/pc-writer/theme-paid-registry.mjs`, `worker/theme-paid-contract.mjs` 2개 M만 등록한다. 원본 A 및 정확한 AFTER를 기존 Native 선택 설치에 연결한다. 다른 Core 파일과 실행 중인 pin을 보존한다.
3. 설치 manifest/ACL/Config 바인딩·파일 SHA를 대조한다. 신규 두 테마 공개 파일은 V2와 정확한 definition/revision SHA를 사용한다.
4. 기존 인증 Owner 환경에서 설치된 모듈로 저장 입력을 계산하고, 기존 `readPaidThemeSeeds` → `publishPaidThemeRecord` CAS/readback으로 해당 테마 피드만 게시할 수 있다. 이 경로는 SQLite 쓰기·Core 재실행·Task 추가를 요구하지 않는다. 실행 중인 Core 전체 종료를 불필요한 선행조건으로 만들지 않는다. 기존 권한·source 검증·CAS·결과 불확정 시 재시도 금지는 유지한다.
5. 공개 API의 실제 테마 수·점수·이력·입력 모드와 기존 38개 불변을 확인하고 PC/모바일의 선택·곡선·상세 분류를 확인한다. 실제 완료 영수증은 PR에 남긴다. 다음 정규 Core 실행은 관측 전까지 성공으로 보고하지 않는다.

COOL은 공식 AUM과 가격 파일 SHA가 있어도 최신 실제 가격/점수가 미충족이므로 이번 공개 추가에서 제외한다. LUX 종료도 유지한다. 공급자를 바꾸거나 결측일에 숫자를 채우지 않는다.

보호 증거: `E:/ZGmini/data/theme-evidence/v8-expansion-20261231/`. 연구 원본의 `publicationAllowed:false`는 그대로 보존하며, 공개되는 것은 현재 요청으로 검증·허용한 파생 점수뿐이다.
