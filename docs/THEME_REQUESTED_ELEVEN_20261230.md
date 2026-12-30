# 요청 ETF 11개 테마 연결 — 2026-12-30

사용자가 제시한 ETF를 확인해 기존 V2 등록·MarketParquet 유료 분할조정 시간봉·R25/R32·Native Core·D1 CAS 경로에 연결한다. 기존 29개 테마의 구성·산식·공개 점수는 보존한다. 등록·게시 허용과 실제 점수 제공을 구분한다.

## 실제 검증 결과

공통 최신 관측일 2026-12-29. 공식 N-PORT 원문 13건의 상품명·순자산·실제 보고 기준일을 대조했다. [등록 및 제외 근거](../config/theme-requested-eleven-20261230.json)에 URL·금액·날짜·범위를 보존한다.

| 요청 테마 | 실제 연결 ETF | 현재 실자료 계산 | 비고 |
|---|---|---|---|
| 항공산업 | JETS | READY · 252점 | 항공사·항공기 제조·공항·관련 서비스 |
| 여행·관광 | AWAY | 관측 대기 | 예약·가격 비교 등 여행 기술 기업 중심 |
| 카지노·스포츠베팅 | BETZ | 관측 대기 | BJK는 GENZ로 전략 전환, 재사용 안 함 |
| 반려동물 산업 | PAWZ | 관측 대기 | 반려동물 관련 상품·의료·서비스 |
| 비만 치료제 | OZEM·HRTS | 관측 대기 | GLP-1 및 심장·대사질환/의료기술 포함 |
| 유전자 편집·유전체 | GNOM·ARKG | READY · 252점 | 기존 바이오·신약의 ETF/이력 변경 없음 |
| 고령화 산업 | AGNG | READY · 58점 | 실제 유효 점수만 제공 |
| 대마 산업 | MSOS·MJ | READY · 252점 | 최신 MJ는 개별 점수 미충족, 기존 R32의 유효 ETF 선별 적용 |
| 명품·프리미엄 소비 | 없음 | 폐쇄 상품으로 미연결 | LUX 2025/08 종료, 다른 ticker 임의 대체 없음 |
| 환경서비스·폐기물 | EVX | 관측 대기 | 사용자 확인으로 자원 재활용 명칭 정정, WWOW 청산 |
| 데이터센터 액체냉각 | COOL | 관측 대기 | 열관리·전력공급 포함, 구 TEMP는 폐쇄된 기후변화 ETF |

## 관측 대기의 구체적인 원인

일봉 조회의 최신일과 실제 계산 입력인 기준 시간봉의 존재 여부를 구분한다. 일반일 15시, 기존 조기 폐장일 12시의 실제 시간봉이 없는 날짜는 null이며, 다른 시각/일봉/이전 값을 대신 채우지 않는다. 기존 adaptive 계산은 해당 날짜와 연속된 실관측으로 각 축을 계산하고 실제 순위 표본이 확보된 경우에만 점수를 낸다.

| ETF | 최근 기준 시간봉 | 최근 252일 중 실제 기준 봉 | 현재 연속 실관측 | 실제 결과 |
|---|---|---:|---:|---|
| AWAY | 12/28 | 196 | 0 | 최신일 기준 봉 없음 |
| BETZ | 12/29 | 221 | 3 | 최신 계산에 필요한 연속 관측 부족 |
| PAWZ | 12/23 | 139 | 0 | 최신일 기준 봉 없음 |
| OZEM | 12/29 | 237 | 6 | 최신 계산에 필요한 연속 관측 부족 |
| HRTS | 12/24 | 167 | 0 | 최신일 기준 봉 없음 |
| EVX | 12/24 | 201 | 0 | 최신일 기준 봉 없음 |
| COOL | 12/28 | 30 | 0 | 최신일 기준 봉 및 40개 실관측 부족 |

가격 수집·코드 실행 실패나 새 인간 승인 대기가 아니다. 대상 10개는 사용자 요청에 따라 기존 공개 허용 계약까지 연결하며, 공통 계산기가 준비된 테마만 실제 게시한다. 대기 6개도 새 코드/승인 없이 다음 정규 Core의 동일 검증을 통해 준비되면 게시된다. 이 6개를 완료된 공개 테마 수에 포함하지 않는다. `dataQuality.pendingPublicIds`로 준비 상태를 구분하고 정상 테마의 게시·표시를 막지 않는다. 연결만으로 미래 데이터 확보나 향후 게시 성공을 보장하지 않는다.

## 폐쇄·전환 상품의 근거

- [BJK → GENZ 전략 전환 공지](https://www.vaneck.com/us/en/press-releases/vaneck-converts-gaming-etf-into-genz-etf-targeting-digital-native-economy/): 2026-04-09 디지털 네이티브 경제 전략으로 전환.
- [LUX 종료 원장](https://www.sec.gov/Archives/edgar/data/1944285/000119312526223851/primary_doc.xml): Tema Luxury ETF 종료 08/2025.
- [WWOW 청산 공지](https://infomemo.theocc.com/infomemos?number=50956): 마지막 거래 2022-09-23.
- [TEMP 청산 발표](https://www.prnewswire.com/news-releases/jp-morgan-asset-management-announces-liquidation-of-jpmorgan-carbon-transition-us-equity-etf-jctr-and-jpmorgan-climate-change-solutions-etf-temp-302532603.html): JPMorgan Climate Change Solutions ETF. 액체냉각 ETF로 둔갑시키지 않는다.
- [EVX 현재 투자 범위](https://www.vaneck.com/us/en/investments/enviromental-services-etf-evx/overview/), [COOL 공식 상품 정보](https://vegasharesetfs.com/COOL).

## 실제 작업·검증 경로

1. `loadPaidRegistry()`의 기존 설치 manifest 검증 → 기존 `registerDefinition()` V2 등록기 재사용. 선정·AUM SHA는 `<DATA_ROOT>/theme-config/definitions/`에서 보호 증거를 참조한다.
2. 기존/신규 ETF와 SPY를 합친 100-symbol universe를 공통 수집기로 9청크 저장·해시 확인. 입력 모드와 기존 계산기는 변경하지 않는다.
3. 저장 자료로만 비공개 검산 후 기존 `ZGMINI_CONFIGURED_PUBLIC_APPROVAL_V1`을 등록한다. 사용자의 연결 요청이 권한 근거이며 새 Owner 승인 절차는 없다. 폐쇄 LUX는 등록하지 않는다.
4. 유휴 상태에서 기존 Native Local-Core Task를 1회 실행. `theme-paid-cycle.mjs`가 등록을 자동 발견해 준비된 출력만 기존 D1 CAS/readback으로 게시한다. 현재 준비된 수는 기존 29 + 신규 4 = 33개, 연결 대상은 39개이며 실제 게시와 별도 확인한다.
5. 공개 API의 실제 점수와 저장 검산을 대조하고 기존 29개 이력의 겹치는 모든 점수를 비교한다. 대시보드 + 선택·범례·곡선 및 상세 분류를 PC/모바일에서 검증한다. 배포·실측 최종 증거는 해당 PR 완료 기록에 남긴다.

원본·영수증·비공개 결과·기준 API·구체적 결측 진단은 `E:/ZGmini/data/theme-evidence/requested-eleven-20261230/`에 보관한다. 가격·인증정보를 Git에 저장하지 않는다. 새 Task·Controller 설치·별도 수집기·공급자·산식 변경은 없다.

회귀검사: 관련 화면/선택/메타데이터 검사 54개, 기존 유료 계산·준비되지 않은 등록 격리 검사 21개 PASS. 실제 API·화면 검증은 이 fixture 결과와 구분한다.
