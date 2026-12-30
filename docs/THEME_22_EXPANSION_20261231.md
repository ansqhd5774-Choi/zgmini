# 신규 테마 22개 요청의 편입 상태와 실행 경로

2026-12-31 사용자 요청으로 기존 공개 40개를 유지하면서 22개 후보를 검토한다. 데이터와 ETF 신원이 확인된 19개를 기존 공통 등록·R25/R32 계산·일봉 게시 경로에 추가한다. 기존 AI·소프트웨어와 별도로 인공지능·생성형 AI 및 소프트웨어를 구성하며 기존 40개의 ETF·방법론·점수·이력은 변경하지 않는다.

## 편입 명세

정확한 ETF 구성, 공식 AUM 금액·실제 기준일·Series ID·accession·원본 SHA는 [편입 명세](../config/theme-22-expansion-20261231.json)를 사용한다. 19개 테마의 고유 ETF는 61개다. 등록은 데이터 전용 V2 정의를 사용하고 신규 테마별 Task·Controller·공급자를 추가하지 않는다.

| 테마 | ETF |
|---|---|
| 사물인터넷 | SNSR |
| 소셜미디어 | SOCL |
| 종합 신재생에너지 | ICLN, ACES, PBW, PBD, FRNW, RNRG, VCLN, SMOG |
| 석유·가스 생산 | XOP, IEO, FTXN, PXE |
| 유전 서비스·시추 | OIH, XES, PXJ, IEZ |
| 에너지 파이프라인·인프라 | ENFR, MLPX, TPYP, AMLP, EMLP |
| 정유 | CRAK |
| 천연가스 생산 | FCG |
| 금 채굴 | GDX, GDXJ, RING, SGDM, SGDJ, AUMI |
| 은 채굴 | SIL, SILJ, AGMI, SLVP |
| 5G·차세대 통신 | NXTG |
| 디지털 인프라 | SRVR |
| 인터넷 플랫폼 | FDN, PNQI |
| 전력망·스마트그리드 | GRID |
| 건설·주택 | ITB, XHB |
| 철강 | SLX |
| 해운·물류 | BOAT, SEA |
| 인공지능·생성형 AI | AIQ, THNQ, CHAT, WTAI, AGIX, AIFD, AIS, FAI, WISE, XAIX, BAI, JHAI, LRNZ, IGPT |
| 소프트웨어 | IGV, XSW |

## 등록하지 않는 잘못된 매핑

- 스마트시티: SEC Series/Class의 SMCT는 YieldMax SMCI Performance & Distribution Target 25 ETF다. 스마트시티로 연결하지 않는다.
- 5G의 후보 FIVG: 공식 [티커 변경 기록](https://www.defianceetfs.com/wp-content/uploads/funddocs/sixg/SIXG-AnnualReport.pdf)상 과거 티커다. 공급자에 동일 문자열의 일부 최근 행이 있어도 동일 ETF라고 인증하거나 NXTG 이력에 이어 붙이지 않는다. 확인된 NXTG만 편입한다.
- 지열에너지: 미국 전용 ETF가 확인되지 않았다. 여러 신재생 업종을 담은 RNRG를 지열 전용 지표로 포장하지 않는다.
- 에너지 저장장치: 전용 ETF 매핑 미확인. ION은 배터리 금속, 미국 VOLT는 전력화이며 유럽 VOLT와 혼동하지 않는다. BATT는 저장장치·소재·전기차 범위이므로 전용 지표로 임의 변경하지 않는다.

위 3개 미확정 테마는 원장을 남기고 정상적인 19개 편입을 막지 않는다. 기존 COOL의 최신 실제 관측일 미충족은 별도 상태로 보존한다.

## 증거와 실자료 검산

- 저장 SEC CSV의 ticker→Series 연결과 기존 N-PORT ZIP의 Series/accession→순자산·REPORT_DATE를 대조한다. 자산-부채=순자산도 확인했다. BAI/SGDM/SGDJ/SILJ는 정확한 공식 펀드명으로 연결하며 SILJ covered-call 펀드와 혼동하지 않는다.
- ZIP SHA `2f5ee059234d2e28f16d0451d9fcb405aab3dad5d92cded74c8ea9ffc4b66c38`를 재확인했다. 이전 V8에서 이미 확인한 AIQ/IGV/XSW/WISE는 유효한 증거를 재사용했다. AUM 날짜를 공시일이나 REPORT_ENDING_PERIOD로 바꾸지 않는다.
- MarketParquet 유료 실제 일봉과 일봉 SPY를 사용한다. 2023-01-01~2026-12-29 입력을 180일 이하 청크로 확보·해시 검증했다. 새 모음의 기존 ETF 중복 데이터는 공통 공급자 캐시에 보존하며 같은 세대 청크를 반복 다운로드하지 않는다.
- 저장 실자료 검산 결과 59개가 READY이며 기존 40개 9,037점은 정확히 동일했다. 신규 19개는 실제 AUM 적격일에 따라 63~147점이다. 숫자 보간·AUM 역산·가짜 1년 이력을 만들지 않는다. 3개 이상은 기존 날짜별 AUM 가중, 2개는 기존 pair 정책, 단일은 기존 100% 정책 그대로다.
- 보호 증거: `E:/ZGmini/data/theme-evidence/expansion-22-20261231/`. 원가격과 SEC 대용량 원본은 공개 저장소에 올리지 않는다.

## 운영 반영과 완료 검증

1. 관련 회귀 55개, TypeScript, 변경 파일 ESLint를 실행했다. exact HEAD CI 후 main에 병합한다. UI 변경은 상세 분류에 신규 19개 이름 추가만 포함한다. 차트·선택·색상 로직은 변경하지 않는다.
2. 기존 Native 선택 설치의 A 원본 조회→효과 명세→B 단회 설치로 `worker/theme-paid-contract.mjs` 1개만 반영한다. 다른 Core 파일·선택 시점의 기존 실행 pin·Korea/CNN 경로는 유지한다.
3. 신규 V2 공개 허용 파일을 정확한 definition SHA와 일봉 입력에 연결한다. 기존 버전은 이해하지 못하는 새 로스터를 비공개로 유지하며 시간봉으로 잘못 게시하지 않는다.
4. 기존 인증 Owner의 저장 결과 게시 경로를 재사용한다. 설치 manifest·ACL·config 바인딩·파일 SHA 확인 후 설치된 공통 계산기와 `readPaidThemeSeeds`→`publishPaidThemeRecord` 단회 CAS/readback으로 테마 피드만 게시한다. Core 재실행, Provider 재호출, SQLite 쓰기는 필요하지 않다. 결과 불확정 시 자동 재시도하지 않는다.
5. 실제 공개 API 59개·신규 19개 점수/관측일/이력·기존 40개 불변과 PC/모바일 렌더링을 확인한다. 병합·설치·실제 게시·화면 검증 영수증은 PR에 각각 기록한다. 이 문서의 실자료 검산을 운영 완료로 혼동하지 않는다.
