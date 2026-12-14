# 미국 거시·신용 스트레스 모니터링 웹 플랫폼 최종 작업 계획서

- **대상 서비스 경로**: `https://zgmini.kr/economic-indicators/credit/`
- **관련 GitHub Issue**: `#2307`
- **기준 브랜치 / 커밋**: `origin/main` (`1dad228a0`)
- **작성일**: `2026-12-15`

---

## 개요

본 작업 계획서는 미국 재무부(U.S. Department of the Treasury), 연방준비제도(Fed), 금융연구청(OFR)이 공개하는 8대 거시·신용·자금시장 데이터를 기반으로 단일 모니터링 웹 플랫폼(v1 MVP)을 구축하여 `/economic-indicators/credit/` 채권·신용 지표를 고도화하기 위한 총 4~5주(Phase 0 사전 검증 1~2일 포함) 단위 실행 청사진입니다[1]. 불필요한 파이프라인 중복 개발을 없애기 위해, 2026년 11월 12일 맞춤형 패키지(BYP) 기능이 종료되고 2027년 3월 31일 사전 구성 패키지 폐지 및 2027년 7월 1일 페이지 전면 종료가 예정된 연준 DDP(Data Download Program) 방식은 초기 설계부터 배제합니다[6]. 대신 연준이 공식 대안으로 안내하는 세인트루이스 연은 FRED 시계열과 재무부·연준 공식 XML/CSV/XLS 직접 피드로 수집 경로를 단일화하여 향후 DDP 종료에 따른 재작업 위험을 줄입니다[6].

전체 일정은 착수 전 스키마 검증(Phase 0, 1~2일차)을 시작으로 수집·정규화 파이프라인 구축(Phase 1, 1~2주차), 파생지표 및 데이터 왜곡 방어 로직 구현(Phase 2, 2~3주차), 대시보드 UI·저작권 준수·AdSense 배치(Phase 3, 3~4주차), 통합 검증 및 최소 운영 전환(Phase 4, 4~5주차) 순으로 진행합니다. 초기 버전은 실시간 틱 처리, 자체 거시계량 예측 모델 개발, 비정형 공시 NLP 크롤링, 제3자 유료 지수 연동을 모두 제외하고 퍼블릭 도메인 기반의 핵심 시그널 시각화와 법적·정책적 리스크 차단에 역량을 집중합니다[1].

본격 개발에 착수하기 전 **Phase 0에서 반드시 확인해야 할 세 가지 미확정 사항**이 있습니다.

1. **OFR 금융스트레스지수(FSI)**: 공식 페이지는 전체 데이터 다운로드 기능과 33개 변수·5개 범주·3개 지역 구조를 명시하고 있으나 직접적인 CSV 다운로드 URL, 정확한 컬럼 헤더명, 날짜 형식이 공개 텍스트에 드러나 있지 않으므로 브라우저 네트워크 검사를 통한 실제 엔드포인트 확인이 선행되어야 합니다[1].
2. **재무부 HQM `.xls` & 연준 초과채권프리미엄(`ebp_csv.csv`)**: 재무부 HQM 회사채 수익률 곡선 안내 페이지에는 갱신 일정(발표 시각)과 전체 컬럼 구조가 명시되어 있지 않고 실제 `.xls` 파일 역시 다중 행 헤더를 사용하므로 파일별 시트 구조 확인이 필요하며, 연준 초과채권프리미엄(`ebp_csv.csv`) 또한 2개의 과거·현행 경로가 혼재하므로 활성 경로와 원문 헤더 검증이 필요합니다[10].
3. **Google AdSense 광고 배치**: 상단 앵커 광고와 하단 320×50 고정 푸터 광고 동시 게재는 커뮤니티 게시자 질의 사례만 확인될 뿐 공식 정책 답변이 확보되지 않았으므로 공식 도움말 확인 전까지는 단일 고정 광고 원칙으로 보수적 설계를 적용합니다[18].

---

## 1. 작업 범위 및 불필요한 작업 배제 원칙

초기 웹 플랫폼이 안정적으로 수익화 및 운영 단계에 진입하려면 데이터 수집의 정확도와 저작권·광고 정책 준수를 확보하는 선에서 기능 확장을 엄격히 통제해야 합니다. 특히 연준이 2026년 하반기부터 DDP 기능을 단계적으로 폐기하고 FRED 및 공식 통계 발표 페이지의 XML 포맷으로 전환하고 있는 만큼, 종료 예정인 DDP 패키지 URL 기반 스크래퍼를 구축하거나 자체 대용량 시계열 API 서버를 별도로 띄우는 작업은 전형적인 과잉 투자에 해당합니다[6]. 아울러 연준 보고서 차트 등에 인용된 S&P Dow Jones Indices, ICE Data Indices, Bloomberg, DTCC 등 민간 기관 데이터는 별도 서면 허가나 라이선스 없이는 재배포가 금지되므로 수집 단계에서부터 원천 배제해야 법적 분쟁과 재작업을 피할 수 있습니다[12].

| 영역 | 포함 작업 (v1 MVP) | 배제·보류 작업 (과잉 작업 방지) | 배제 사유 및 근거 |
| --- | --- | --- | --- |
| 연준 데이터 수집 | FRED 공식 시계열(`DCPN3M`, `IORB`, `DRTSCILM`, 30·90일 CP 등) 및 연준 발표 페이지 XML 직접 수집 | DDP BYP(`Choose.aspx`/`Review.aspx`) 및 사전 구성 CSV 패키지 전용 파서 신설 | BYP는 2026년 11월 12일 종료되었으며 사전 패키지도 2027년 3월 31일 폐지 예정[6] |
| OFR 데이터 범위 | OFR 금융스트레스지수(FSI) 단일 세트(총지수, 5개 범주, 3개 지역)[1] | OFR 헤지펀드 모니터(HFM) Form PF 분기 데이터셋 및 API 연동 | SEC Form PF 집계 특성상 개별 보고자 보호를 위한 의도적 결측치(null) 처리 부담 발생[23] |
| 경기·신용 모델링 | 연준 `ebp_csv.csv` 내장 값 및 단순 스프레드 산출[3] | 자체 프로빗/머신러닝 경기침체 예측 모델 재학습 및 백테스트 엔진 구축 | Favara 외(2016) 기반 월별 EBP가 공식 제공되며, 외부 연구자 정리 페이지에 따르면 침체확률(`est_prob`)도 파일에 포함됨(Phase 0 검증)[3] |
| H.8 단절 보정 | 전주 대비 급변 구간 자동 감지 경고 배지 및 수동 주석(Annotation) 반영 | H.8 각주(`h8notes.htm`) 자연어 처리(NLP) 기반 자동 매각·재분류 금액 파싱 | 비은행 매각 및 콜리포트 벤치마킹 공지 문구 형식이 비정형 서술문이므로 이상치 알림으로 충분[7] |
| 저작권·데이터 라이선스 | 연방정부·연준·재무부 퍼블릭 도메인 시계열만 활용 및 출처 표기[12] | S&P, ICE, Bloomberg, DTCC 등 민간 지수 연동 및 연준 웹페이지 `iframe` 임베딩 | 제3자 데이터는 별도 서면 허가 필수이며 연준 페이지 프레이밍(framing)은 금지됨[12] |
| 광고 수익화 구조 | 비겹침 단일 앵커 광고 및 고정 최소 높이 본문 내 디스플레이 슬롯 | 상단 Auto Anchor + 하단 320×50 고정 푸터 광고(또는 타사 푸터) 동시 강행 | 동시 배치 허용 여부에 대한 공식 정책 답변이 미확보되어 정책 위반·콘텐츠 가림 위험 존재[18] |

---

## 2. 핵심 8대 데이터 파이프라인 명세 및 수집 아키텍처

수집 아키텍처는 유지보수 공수를 최소화하기 위해 **FRED 시계열 조회를 1차 표준 경로**로 삼고, FRED에 없거나 원본 구조가 필요한 데이터만 **재무부 XML·XLS 및 연준·OFR 직접 파일로 보완하는 이원화 구조**로 설계합니다[6].

- 미국 동부표준시(EST, UTC-5)와 한국시간(KST, UTC+9)의 시차는 **+14시간**이며, 일광절약시간제(EDT, UTC-4) 적용 기간에는 **+13시간**입니다.
- 주요 일간 지표 가운데 연준 IORB(동부시간 16:30, FRED 3:31 PM CST), H.15(16:15 ET, `DCPN3M` 기준 FRED 3:16 PM CST), 재무부 국채 수익률(15:30 ET 부근 호가 기준), 연준 CP(통상 13:00 EST, FRED 12:01 PM CST)를 한국시간으로 환산하면 **동절기 기준 익일 06:30 KST, 하절기 기준 05:30 KST**까지 당일 미국 영업일 데이터가 모두 출고됩니다[2].
- 따라서 **일간 수집 배치는 매일 07:00 KST에 1차 실행**하고, 연준 CP 간헐적 지연 사례와 미국 장 마감 후 산출되는 OFR FSI 갱신 시차를 포괄하기 위해 **09:00 KST에 실패·미갱신 항목만 재시도**하도록 고정하면 서머타임 전환과 무관하게 연중 단일 스케줄로 운영할 수 있습니다[1].

| 지표/데이터셋 | 공식 출처 및 수집 경로 | 갱신 주기 및 발표 시각 | 주요 제약 및 시계열 주의사항 | 산출 파생지표 |
| --- | --- | --- | --- | --- |
| OFR FSI (글로벌 금융스트레스지수) | OFR 웹사이트(`financialresearch.gov/financial-stress-index/`) "Download all data" 경로(CSV 추정, Phase 0 확인)[1] | 일간 (미국 영업일 종료 후 산출, 매일 갱신)[1] | 2영업일 지연(T-2) 발표(12/14 접속 기준 2026-12-09 `-1.728` 표시 및 정정 공지 이력 존재), CSV 직접 URL 및 헤더 Phase 0 확인 필수[1] | 총지수, 5대 부문(신용·주식·자금·안전자산·변동성), 3대 지역 기여도 추이[1] |
| 연준 EBP (초과채권프리미엄) | 연준 `ebp_csv.csv` 직접 다운로드 (`econres/notes/feds-notes/ebp_csv.csv` 등 2개 경로 점검)[3] | 월간 (2026년 12월 기준 최신 업데이트 확인)[3] | 1973년 1월 시작[25], 외부 연구자 정리 페이지(GitHub)에서 `gz_spread`, `ebp`, `est_prob` 컬럼이 인용되나 연준 원문 헤더는 Phase 0 직접 검증 필요[26] | EBP 수준(역사적 평균 0 기준 위험선호 괴리), 12개월 경기침체 확률(`est_prob`)[25] |
| 재무부 일별 국채 수익률 곡선 (CMT) | 재무부 XML 피드(`pages/xml?data=daily_treasury_yield_curve`, 연/월 파라미터 지원) 및 CSV[2] | 일간 (영업일 15:30 ET 부근 NY Fed 호가 기준)[2] | 1990년부터 제공, **2021-12-06 보간 방식 변경(HS → MC 스플라인)** 및 **2006-02-09 선형외삽 폐지** 주의[2] | 장단기 금리차(`10Y - 2Y`, `10Y - 3M`), 회사채 스프레드 기준 무위험 금리[2] |
| 재무부 HQM 회사채 수익률 곡선 | 재무부 `.xls` 파일 (`system/files/226/hqm_24_28.xls`, `hqm_qh_pars.xls`, `hqmeom_*.xls`)[10] | 월간 (월평균 및 월말 기준, 안내 페이지에 발표 시각 미기재)[10] | 구형 바이너리 `.xls` 포맷 및 다중 행 헤더, 2024-11-04 XRM 방법론 문서 존재 및 시트 구조 확인 필요[10] | 우량 회사채-국채 신용스프레드(HQM Par - CMT 2·5·10·30년)[17] |
| 연준 CP 금리 (AA vs A2/P2 비금융) | FRED 시계열 (`RIFSPPNAAD30NB`, `RIFSPPNA2P2D30NB`, `DCPN3M`, `RIFSPPNA2P2D90NB`)[29] | 일간 (통상 13:00 EST 발표, 발표 지연 가능)[28] | 발표 시각 미보장 및 간헐적 지연 이력 존재(2026년 7월 등), 비계절조정(NSA) 할인수익률[28] | 단기 기업자금 신용스프레드(`30D A2/P2 - AA`, `90D A2/P2 - AA`)[4] |
| 연준 IORB 및 H.15 정책금리 | FRED `IORB` (주 7일 일간) 및 H.15 발표 페이지 XML[31] | 일간 (H.15 평일 16:15 ET, IORB 영업일 16:30 ET 익영업일 금리)[31] | 연준 웹페이지 스냅샷(12/7 갱신·12/8 적용 3.90%)과 FRED(12/11 갱신·12/10~14 4.15%) 간 기준일 차이가 있어 단일 정본 고정 및 7일 달력 정렬 필요[31] | IORB 대비 단기 CP 금리 스프레드 및 통화정책 금리 수준[31] |
| 연준 H.8 상업은행 C&I 대출 | 연준-FRED 크로스워크 기반 FRED ID 확정 또는 H.8 발표 페이지 XML[6] | 주간 (매주 금요일 16:15 ET 발표)[7] | 분기별 콜리포트 벤치마킹 및 비은행 자산 매각·재분류(2026-11-04 종료 주간 `-$6.4B`, 2026-04-01 종료 주간 `$1.4B` 등)로 원계열 단절 발생[7] | 상업·산업(C&I) 대출 주간·전년비 증감률 및 급변 구간 경보[7] |
| 연준 SLOOS 대출태도조사 | FRED `DRTSCILM` (대·중견기업 C&I 대출태도) 및 SLOOS 단일 SDMX/ZIP XML(5.1 MB)[5] | 분기별 (예: 2026년 4분기 1.7%는 11월 2일 발표)[49] | DDP 패키지 의존 금지, 분기별 비계절조정(NSA) 서베이 시계열이므로 주간 지표와 주기 정합 필요[49] | 은행 대출 기준 강화 순비율(%)과 C&I 대출 증가율 간 시차 비교[45] |

---

## 3. 단계별 상세 실행 계획

### Phase 0. 사전 스키마 확정 및 환경 고정 (1~2일차)

개발 코드를 작성하기 전 조사 단계에서 비어 있던 파일 경로와 스키마를 확정해야 중간 수정 비용을 없앨 수 있습니다. 특히 재무부 HQM `.xls` 파일은 5년 단위 구간별 스팟 금리 시트(`hqm_24_28.xls`)와 전체 기간 Par Yield 시트(`hqm_qh_pars.xls`)의 행·열 배치가 다르므로 실제 파일을 1회 열어 파싱 규칙을 확정해야 합니다[10]. 연준 H.8 역시 기존 DDP URL(`rel=H8`)은 2027년 3월 31일 사전 패키지 폐지 이후 중단될 예정이므로 연준이 제공하는 DDP-FRED 크로스워크 파일을 조회해 C&I 대출의 영구 FRED ID를 확정하는 절차가 필수입니다[6].

1. OFR 금융스트레스지수 페이지(`financialresearch.gov/financial-stress-index/`)에서 "Download all data" 버튼 클릭 시 호출되는 네트워크 요청을 개발자 도구로 확인하여 실제 CSV 다운로드 URL, 컬럼 헤더명, 날짜 포맷을 확정합니다[1].
2. 연준 초과채권프리미엄 CSV의 두 후보 URL(`econres/notes/feds-notes/ebp_csv.csv` 및 `econresdata/notes/feds-notes/2016/files/ebp_csv.csv`)을 실제 호출해 HTTP 200 응답 경로와 2026년 12월 최신치 레코드, 그리고 외부 정리 자료에 언급된 컬럼명(`gz_spread`, `ebp`, `est_prob`)의 실제 일치 여부를 확정합니다[3].
3. 재무부 `hqm_24_28.xls`, `hqmeom_24_28.xls`, `hqm_qh_pars.xls`, `hqmeom_qh_pars.xls` 파일을 다운로드하여 만기(2년·5년·10년·30년 등)와 날짜 컬럼 인덱스를 문서화하고, 전체 장기 이력이 필요할 경우 1984~2023년 구간별 파일의 헤더 동일성을 점검합니다[10].
4. 재무부 일별 국채 수익률 XML 피드(`data=daily_treasury_yield_curve`)의 실제 응답에서 3개월·2년·5년·10년·30년 만기 태그명을 확인하고(3개월물 미포함 시 `daily_treasury_bill_rates` 병행 또는 `10Y - 2Y` 중심으로 단순화), 연준 DDP-FRED 공식 크로스워크에서 H.8 상업은행 C&I 대출(계절조정·비계절조정)의 FRED 시계열 ID와 `Public Domain: Citation Requested` 태그를 확인합니다[6].
5. Google AdSense 공식 정책 도움말에서 모바일 상단 앵커 광고와 하단 고정 푸터 광고 동시 배치 제한 규정을 확인하고, 확인 전까지 단일 앵커 광고 적용을 기본 정책으로 잠정 확정합니다[18].
6. 시계열 저장용 관계형 DB 테이블 3종(`sources_meta`, `raw_observations`, `derived_metrics`)과 단일 백엔드·프론트엔드 모노레포 구조를 초기화합니다.

### Phase 1. 수집기 및 정규화 파이프라인 구축 (1~2주차)

수집기는 각 원천 포맷의 특성에 맞춰 **4개 어댑터**(FRED API 어댑터, 재무부 XML 어댑터, 재무부 바이너리 `.xls` 어댑터, OFR·연준 CSV 어댑터)로 간결하게 분리합니다.

- 재무부 일별 국채 수익률 XML 피드는 연도(`field_tdr_date_value=2026`), 월(`field_tdr_date_value_month=202612`), 전체 페이지네이션(`field_tdr_date_value=all&page=xx`) 파라미터를 공식 지원하므로 초기 적재 시 1990년 이후 전체 이력을 1회 백필하고 일간 배치에서는 당월 파라미터만 호출해 네트워크 부하를 줄입니다[9].
- 재무부 HQM 과거 `.xls` 아카이브(1984~2023년) 역시 최초 1회만 적재하고 월간 배치에서는 현행 구간 파일(2024-2028 및 `qh_pars`)만 갱신합니다[10].
- 일간 스케줄러는 **07:00 KST 메인 배치**와 **09:00 KST 미갱신 시리즈 재시도 잡**으로 이원화해 연준 CP 발표 지연이나 OFR 일간 갱신 시차를 흡수합니다[1].
- 모든 관측치는 `(series_id, observation_date)` 복합 키 기준 `UPSERT`로 적재해 H.8 콜리포트 벤치마킹이나 OFR 과거치 정정 공지가 발생했을 때 최신 값으로 자동 교체하며, 경제 기준일(`observation_date`)과 출처 발표·수집 기준일(`as_of_date`)을 분리 기록해 OFR FSI의 T-2 영업일 시차와 IORB의 익영업일 고시 체계를 명확히 보존합니다[1].
- 미국 연방 공휴일 및 주말로 원천 데이터가 비어 있는 영업일 외 구간은 임의 보간하지 않고 결측을 유지한 채 UI 계층에서 직전 유효 관측일을 함께 표시합니다[31].

### Phase 2. 파생 지표 산출 및 품질 방어 로직 구현 (2~3주차)

원천 데이터를 단순 나열하는 대신 시장 참여자가 스트레스 국면을 직관적으로 판독할 수 있는 **5종의 핵심 파생 지표**를 DB 뷰 또는 배치 후처리 단계에서 사전 계산합니다.

1. **단기 CP 신용스프레드**: 30일물(`RIFSPPNA2P2D30NB - RIFSPPNAAD30NB`) 및 90일물(`RIFSPPNA2P2D90NB - DCPN3M`)[29]
2. **국채 장단기 금리차**: `10Y - 2Y` 및 Phase 0 확인 결과에 따른 `10Y - 3M`[9]
3. **우량 회사채 신용스프레드**: 재무부 HQM 월평균·월말 Par Yield 2·5·10·30년 대비 동일 만기 국채 CMT 월간 평균[2]
4. **단기자금-정책금리 스프레드**: `30D/90D CP - IORB`[29]
5. **은행 신용공급 시차 비교**: 상업은행 C&I 대출 주간·전년비 증감률과 `SLOOS(DRTSCILM)` 시차 비교 지표[45]

다만 장기 국채 금리차 차트에서는 **2021년 12월 6일 재무부 보간 모델 전환(준입방 에르미트 스플라인에서 단조 볼록 스플라인으로 변경) 시점에 수직 구분선을 표시**해 방법론 단절에 따른 해석 오류를 차단하며, OFR FSI 5대 부문·3대 지역 및 EBP 원천 지표는 별도 계산 없이 정규화 적재 후 직접 노출합니다[1].

| 대상 데이터 | 발생 가능한 데이터 왜곡·오류 | v1 품질 방어 및 경보 로직 |
| --- | --- | --- |
| H.8 C&I 대출 | 2026년 11월 4일 종료 주간 `-$6.4B` 비은행 매각이나 4월 1일 종료 주간 `$1.4B` 재분류, 분기 콜리포트 벤치마킹에 따른 급격한 레벨 단절[7] | 전주 대비 변동폭이 운영 임계치(예시 기준: `±0.5%` 또는 과거 52주 표준편차 2배) 초과 시 관리자 알림 발송 및 차트에 "H.8 각주 확인 필요" 수동 주석 플래그 노출[7] |
| IORB 정책금리 | 연준 웹페이지 스냅샷(12월 7일 갱신·12/8 적용 `3.90%`)과 FRED IORB(12월 11일 갱신·12/10~14 `4.15%`) 간 시점 차이 및 주 7일 달력 불일치[31] | FRED IORB를 단일 정본(Single Source of Truth)으로 고정해 영업일 지표와 내부 조인하고, H.15 XML과 주 1회 값 일치 여부 교차 점검[32] |
| OFR FSI | 공식 기준 2영업일(T-2) 지연 발표(12/14 접근 시 12/9 기준 `-1.728` 노출) 및 과거치 정정 공지 이력 존재[1] | 대시보드 카드에 "기준일(T-2)" 명시 및 최근 30일 롤링 구간 재조회 시 이전 저장값과 불일치하면 자동 갱신 로그 기록[1] |
| 연준 CP 금리 | 13:00 EST 정시 발표 미보장 및 2026년 7월 7일 발표 지연·7월 27일 DDP 지연 등 간헐적 지연 이력[28] | FRED 업데이트 타임스탬프 검사 후 당일 미반영 시 전일 값 유지 + "발표 지연 대기 중" 배지 출력[28] |
| 재무부 HQM `.xls` | 다중 행 헤더를 가진 구형 `.xls` 포맷 파싱 실패 또는 2024년 11월 XRM 방법론 문서 등에 따른 향후 시트 구조 변경 가능성[10] | 파서 실행 전 기대 시트명 및 연도·만기 행 위치 검증(Assertion) 통과 시에만 적재, 실패 시 기존 데이터 보존 후 즉시 경보 |

### Phase 3. 프론트엔드 대시보드, 저작권 준수 및 AdSense 배치 (3~4주차)

프론트엔드는 사용자 인지 부하를 줄이기 위해 **상단 핵심 KPI 요약 바**(OFR FSI, 연준 EBP·침체확률, `10Y-2Y` 금리차, `30D CP` 스프레드, IORB, `SLOOS DRTSCILM`)와 **4개 주제별 차트 패널**(시스템 스트레스, 채권·경기침체, 단기자금·통화정책, 은행 신용공급)의 단일 스크롤 구조로 구성합니다[1]. 모든 차트와 카드 우측 상단에는 **데이터 빈티지(As-Of Date와 최종 갱신 시각)**를 고정 표기하여 일간(T-2 포함), 주간(H.8), 월간(EBP·HQM), 분기(SLOOS) 지표가 한 화면에 섞이더라도 시점 혼동이 없도록 설계합니다[1].

법적·라이선스 준수와 광고 정책 방어는 서비스 운영 안정성의 핵심입니다. OFR과 연준은 공개 데이터가 정보 제공 목적일 뿐 정확성에 대한 법적 책임이나 보증, 투자·재무 자문에 해당하지 않음을 명시하며, 연준은 웹사이트 프레이밍(`iframe`)과 연방법(`18 U.S.C. § 709`) 등에 따른 공식 인장·로고 및 연방준비제도 회원사 오인 명칭 사용을 금지합니다[1]. 아울러 상단 Auto Anchor 광고와 하단 320×50 고정 푸터 광고 동시 게재는 정책 위반 및 콘텐츠 가림 위험을 해소할 공식 답변이 확인되지 않았으므로[18], v1에서는 단일 앵커 광고만 허용하고 본문 내 디스플레이 슬롯에 고정 최소 높이(`min-height`)를 확보하는 아래의 출시 전 점검 체크리스트를 강제 적용합니다.

- **출처 명시 자동화**: 모든 차트 하단에 원천 기관명(`"Board of Governors of the Federal Reserve System"`, `"Office of Financial Research"`, `"U.S. Department of the Treasury"`)과 FRED 시리즈 ID·접근 일자를 자동 렌더링합니다[1].
- **제3자 저작권 필터링**: FRED 및 연준 데이터 추가 시 메타데이터 태그가 `Public Domain: Citation Requested`인지 확인하고, S&P·ICE·Bloomberg·DTCC가 원천인 시리즈는 등록 단계에서 차단합니다[19].
- **프레이밍 금지 및 링크 원칙**: 연준·재무부·OFR 원본 페이지는 `iframe`으로 삽입하지 않고 새 탭 하이퍼링크로만 연결하며, 연방정부 공식 인장이나 연준 로고를 도용하지 않습니다[12].
- **면책 조항 고정 노출**: 사이트 푸터 및 각 데이터 카드 하단에 `"본 서비스의 지표는 공개 데이터를 가공한 참고용 정보이며, 정확성 보증이나 투자·재무 조언을 제공하지 않는다"`는 고지를 상시 배치합니다[1].
- **AdSense 비겹침 검증**: 모바일 뷰포트에서 단일 앵커 광고(상단 또는 하단 중 1종)와 본문 고정 높이 슬롯만 적용하고, 푸터 면책 문구와 차트 UI가 가려지지 않도록 여백을 강제합니다[18].

### Phase 4. 통합 검증, 배포 및 최소 운영 체계 가동 (4~5주차)

출시 직전 일주일은 기능 추가를 중단하고 수집-저장-산출-화면 노출 전 구간의 정합성 테스트와 경량 운영 자동화에만 집중합니다. 프로덕션 환경은 복잡한 분산 클러스터 대신 단일 컨테이너 웹 서버(또는 정적/SSR 호스팅) + 관리형 DB + 일간 Cron 워커 조합으로 배포하여 월 고정비와 장애 지점을 최소화합니다.

1. **값 대조 검증**: 백엔드 적재 값과 공식 페이지 공표치(2026년 12월 9일 OFR FSI `-1.728`, 12월 10일 30일 A2/P2 CP `4.48%`, 12월 14일 IORB `4.15%`, 4분기 SLOOS `1.7%`)를 1:1 교차 대조합니다[1].
2. **장애 복구 테스트**: 연준 CP 또는 재무부 XML 응답 지연·타임아웃을 모의 발생시켜 직전 유효 데이터 유지, 지연 배지 출력, `09:00 KST` 재시도 알림이 정상 작동하는지 점검합니다[28].
3. **모바일 뷰포트 QA**: 모바일 화면(`360px~414px`)에서 AdSense 앵커 광고가 푸터 면책 조항이나 차트 범례·기간 선택 버튼을 가리지 않는지 육안 검증합니다[18].
4. **2027년 상반기 사전 점검 알림 등록**: 만약 H.8 등 일부 보조 데이터를 DDP 패키지에 임시 의존한 항목이 남아 있을 경우를 대비해 **2027년 3월 15일(사전 패키지 폐지 2주 전)** 및 **2027년 6월 15일(DDP 완전 종료 2주 전)** 캘린더 리마인더를 등록해 무중단 전환을 보장합니다[6].

---

## 4. 전체 일정 요약 및 완료 기준

전체 개발 기간은 1~2인 전담 기준 총 4~5주(Phase 0 1~2일 포함)로 산정하며, 각 단계는 직전 단계의 확정 산출물을 넘겨받은 뒤 진행하되 불필요한 문서화나 중간 승인 절차를 줄여 실행 속도를 유지합니다.

| 단계 | 기간 | 핵심 산출물 | 단계 완료 기준 (Definition of Done) |
| --- | --- | --- | --- |
| Phase 0 (사전 확정) | 1~2일차 | 확정 엔드포인트·스키마 명세서, DB DDL, 리포지토리 | OFR FSI 직접 CSV URL, `ebp_csv.csv` 활성 경로, HQM `.xls` 구조 및 H.8 FRED ID 100% 확정[1] |
| Phase 1 (수집 파이프라인) | 1~2주차 | 4종 데이터 어댑터, KST 07:00/09:00 배치 스케줄러 | 8대 데이터셋 과거 전체 이력 백필 완료 및 일간 자동 증분 UPSERT 무오류 3일 연속 성공[2] |
| Phase 2 (파생·방어 로직) | 2~3주차 | 5종 파생지표 뷰/모듈, H.8 급변 감지 및 지연 배지 | 스프레드·금리차 산출 일치 검증 및 2021-12-06 스플라인 단절·H.8 이상치 플래그 정상 작동[2] |
| Phase 3 (UI·법무·광고) | 3~4주차 | 대시보드 4개 패널, 출처/면책 모듈, AdSense 슬롯 | 퍼블릭 도메인 출처·면책 고지 전 화면 적용, `iframe` 미사용 및 모바일 광고 비겹침 검증 완료[12] |
| Phase 4 (검증·출시) | 4~5주차 | 프로덕션 배포 환경, 실패 알림 훅, 2027년 점검 일정 | 공식 공표 수치 1:1 정합성 통과, 장애 복구 테스트 합격, 운영 대시보드 실서비스 오픈[1] |

---

## 5. ZGmini 기존 코드베이스 관련 경로 매핑

향후 Phase 0~4 구현 시 연결·수정 대상이 되는 `zgmini` 저장소(`origin/main` 기준 확인) 경로입니다.

- **웹 라우트 및 UI (`https://zgmini.kr/economic-indicators/credit/`)**:
  - `app/economic-indicators/credit/page.tsx`
  - `app/economic-indicators/economic-detail-page.tsx`
  - `lib/economic-detail-catalog.ts`
  - `app/credit-risk/page.tsx`
  - `app/credit-risk/credit-risk-panel.tsx`
  - `app/credit-risk/credit-release-calendar.mjs`
  - `app/credit-risk/credit-favorite-button.tsx`
  - `app/credit-risk/credit-indicator-r2.css`
  - `app/credit-risk/credit-hero-typography-r1.css`
  - `app/credit-risk/credit-favorite-r2.css`
  - `app/risk-liquidity-credit-mobile-parity-r3.css`
- **API 및 Worker / Projection**:
  - `app/api/credit-risk-detail/route.ts`
  - `worker/credit-input-policy.mjs` (현행 `dvpRepoRows`, `triPartyRepoRows`, `cmdiRows` 입력 유효성 검증)
  - `worker/projection-builders/creditRisk.ts`
  - `worker/projection-builders/credit-current-score-anchor.mjs`
- **점수 산출 및 저장 표시 라이브러리**:
  - `lib/market-score/credit-r2.mjs` (현행 가중치: `hy: 0.35`, `ig: 0.35`, `nfciCredit: 0.10`, `bondVolatility: 0.20`)
  - `lib/diagnostic-layer/bond-vol-r6-components.mjs`
  - `lib/economic-credit-stored-display-r4.mjs`
  - `lib/economic-credit-calendar-display-r1.mjs`
  - `lib/credit-risk-stored-display-r4.mjs`
- **수집기 / PC-Writer**:
  - `scripts/pc-writer/credit-r2-refresh.mjs`
  - `scripts/pc-writer/run-local.mjs`
  - `scripts/pc-writer/functional-provider-runtime.mjs`
- **기존 테스트**:
  - `tests/credit-r2.test.mjs`
  - `tests/credit-input-preservation.test.mjs`
  - `tests/credit-current-score-anchor-r1.test.mjs`
  - `tests/credit-risk-full-parity-r2.test.mjs`
  - `tests/earnings-credit-parity-r27.test.mjs`
  - `tests/r4-credit-risk-stored-display-44.test.mjs`
  - `tests/r4-economic-credit-stored-display-52.test.mjs`
- **관련 운영·저작권 기준 문서**:
  - `docs/API_SOURCE_RIGHTS_REGISTRY.md`
  - `docs/API_OPERATIONS_R1.md`
  - `docs/INDICATOR_RAW_PUBLICATION_PLAYBOOK_20261029.md`
  - `docs/COLLECTION_RECOVERY.md`
  - `docs/DATA_PUBLICATION_SAFETY.md`

---

## 6. 참고 자료

1. OFR Financial Stress Index, https://www.financialresearch.gov/financial-stress-index/
2. Daily Treasury Rates, https://home.treasury.gov/resource-center/data-chart-center/interest-rates/TextView
3. Economic Research Data - Federal Reserve Board, https://www.federalreserve.gov/econres/economic-research-data.htm
4. The Fed - Commercial Paper Rates and Outstanding Summary, https://www.federalreserve.gov/releases/cp/rates.htm
5. sloos - Data Download Program - Choose - Federal Reserve Board, https://www.federalreserve.gov/datadownload/Choose.aspx?rel=sloos
6. The Fed: DDP: Policy Rates - Federal Reserve, https://www.federalreserve.gov/feeds/prates.html
7. DDP: Assets and Liabilities of Commercial Banks in the United, https://www.federalreserve.gov/feeds/h8.html
8. The Fed: DDP: Selected Interest Rates (H.15) - Federal Reserve, https://www.federalreserve.gov/feeds/h15.html
9. Treasury Daily Interest Rate XML Feed, https://home.treasury.gov/treasury-daily-interest-rate-xml-feed
10. HQM Corporate Bond Yield Curve Spot Rates: 2024-2028 - Treasury, https://home.treasury.gov/system/files/226/hqm_24_28.xls
11. Monetary Policy Report – June 2025 - Federal Reserve, https://www.federalreserve.gov/monetarypolicy/2025-06-mpr-data-notes.htm
12. Disclaimer - Federal Reserve Board, https://www.federalreserve.gov/disclaimer.htm
13. The Fed - Does Mutual Fund Fragility Impact Primary Market Pricing, https://www.federalreserve.gov/econres/notes/feds-notes/does-mutual-fund-fragility-impact-primary-market-pricing-evidence-from-commercial-paper-20250212.html
14. Corporate Bond Yield Curve - Treasury, https://home.treasury.gov/data/treasury-coupon-issues-and-corporate-bond-yield-curve/corporate-bond-yield-curve
15. The Fed - Updating the Recession Risk and the Excess Bond Premium, https://www.federalreserve.gov/econres/notes/feds-notes/updating-the-recession-risk-and-the-excess-bond-premium-20161006.html
16. Debt Maturity Choice and Aggregate Growth, https://www.runi.ac.il/media/pvzb4mcx/debt-maturity-choice.pdf
17. HQM Corporate Bond Yield Curve Par Yields, end of month - Treasury, https://home.treasury.gov/system/files/226/hqmeom_qh_pars.xls
18. releated to Anchor ad and footer sticky ad - Google adsense policy, https://support.google.com/adsense/thread/300626960/releated-to-anchor-ad-and-footer-sticky-ad-google-adsense-policy?hl=en
19. The Transmission of Global Risk, Accessible Data - Federal Reserve, https://www.federalreserve.gov/econres/notes/feds-notes/the-transmission-of-global-risk-accessible-20230627.htm
20. Monetary Policy Report, July 9, 2021 - Federal Reserve, https://www.federalreserve.gov/monetarypolicy/files/20210709_mprfullreport.pdf
21. Monetary Policy Report – February 2021 - Federal Reserve, https://www.federalreserve.gov/monetarypolicy/2021-02-mpr-part1-accessible.htm
22. Monetary Policy Report, February 19, 2021 - Federal Reserve, https://www.federalreserve.gov/monetarypolicy/files/20210219_mprfullreport.pdf
23. Hedge Fund Monitor - Number of Qualifying Hedge Funds (count), https://www.financialresearch.gov/hedge-fund-monitor/categories/size/chart-1/
24. API - Hedge Fund Monitor - Office of Financial Research, https://www.financialresearch.gov/hedge-fund-monitor/api/
25. FRB: FEDS Notes: Recession Risk and the Excess Bond Premium, https://www.federalreserve.gov/econresdata/notes/feds-notes/2016/recession-risk-and-the-excess-bond-premium-20160408.html
26. finsets - Gilchrist and Zakrajsek (2012), https://ionmihai.github.io/finsets/02_papers/gilchrist_zakrajsek_2012.html
27. Assets and Liabilities of Commercial Banks in the United States - H.8, https://www.federalreserve.gov/releases/h8/h8notes.htm
28. FRB: Data Download Program (DDP) - Federal Reserve, https://www.federalreserve.gov/feeds/datadownload.html
29. 90-Day AA Nonfinancial Commercial Paper Interest Rate (DCPN3M), https://fred.stlouisfed.org/series/DCPN3M
30. The Fed - Commercial Paper Rates and Outstanding Summary, https://www.federalreserve.gov/releases/cp/about.htm
31. Interest on Reserve Balances - Federal Reserve Board, https://www.federalreserve.gov/monetarypolicy/reserve-balances.htm
32. Federal Reserve Board - H.15 - Selected Interest Rates (Daily), https://www.federalreserve.gov/releases/h15/
33. Interest Rate on Reserve Balances (IORB Rate) (IORB) - FRED, https://fred.stlouisfed.org/series/IORB
34. 30-Day A2/P2 Nonfinancial Commercial Paper Interest Rate - FRED, https://fred.stlouisfed.org/series/RIFSPPNA2P2D30NB
35. The Fed: DDP: Commercial Paper - Federal Reserve, https://www.federalreserve.gov/feeds/cp.html
36. Recession Risk and the Excess Bond Premium, Accessible Data, https://www.federalreserve.gov/econresdata/notes/feds-notes/2016/recession-risk-and-the-excess-bond-premium-accessible-20160408.html
37. 1. Asset Valuations - Financial Stability Report - Federal Reserve, https://www.federalreserve.gov/publications/2026-may-financial-stability-report-asset-valuations.htm
38. Yield Curve Methodology Change Information Sheet - Treasury, https://home.treasury.gov/policy-issues/financing-the-government/yield-curve-methodology-change-information-sheet
39. HQM Corporate Bond Yield Curve Spot Rates, end of month, https://home.treasury.gov/system/files/226/hqmeom_24_28.xls
40. Sheet1 - Treasury, https://home.treasury.gov/system/files/226/hqm_qh_pars.xls
41. 30-Day AA Nonfinancial Commercial Paper Interest Rate - FRED, https://fred.stlouisfed.org/graph/?g=zkNx
42. 90-Day A2/P2 Nonfinancial Commercial Paper Interest Rate - FRED, https://fred.stlouisfed.org/series/RIFSPPNA2P2D90NB
43. The Term Structure of Commercial Paper Rates - Federal Reserve, https://www.federalreserve.gov/pubs/feds/2004/200418/200418pap.pdf
44. The Central Bank Balance-Sheet Trilemma, Accessible Data, https://www.federalreserve.gov/econres/notes/feds-notes/the-central-bank-balance-sheet-trilemma-accessible-20260114.htm
45. Assets and Liabilities of Commercial Banks in the United States - H.8, https://www.federalreserve.gov/releases/h8/current/default.htm
46. FEDERAL RESERVE statistical release - FRASER, https://fraser.stlouisfed.org/files/docs/releases/h8/h8_20260731.pdf
47. FEDERAL RESERVE statistical release - FRASER, https://fraser.stlouisfed.org/files/docs/releases/h8/h8_20250321.pdf
48. h8.pdf - Federal Reserve, https://www.federalreserve.gov/releases/h8/current/h8.pdf
49. Net Percentage of Domestic Banks Tightening Standards for ... - FRED, https://fred.stlouisfed.org/series/DRTSCILM
50. Federal Reserve Board - SLOOS - Data Download Program, https://www.federalreserve.gov/datadownload/Download.aspx?rel=SLOOS&series=538a57335ef089e6a6058f699aa57c1b&filetype=spreadsheetml&label=include&layout=seriescolumn&from=03/01/1990&to=09/30/2015
51. The Fed: DDP: Senior Loan Officer Opinion Survey on Bank Lending, https://www.federalreserve.gov/feeds/sloos.html
52. H8 - Data Download Program - Review - Federal Reserve Board, https://www.federalreserve.gov/datadownload/Review.aspx?rel=H8&series=fce2318909bacbc8ce268096deddd180&lastobs=&from=&to=&filetype=csv&label=include&layout=seriescolumn&type=package
53. HQM Corporate Bond Yield Curve Spot Rates: 2019-2023 - Treasury, https://home.treasury.gov/system/files/226/hqm_19_23.xls
54. World - Financial Stress Index [FSI] | US Market | Collection, https://en.macromicro.me/collections/9/us-market-relative/3997/global-ofr-fsi
