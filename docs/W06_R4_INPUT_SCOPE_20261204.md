# W06 R4 1단계 자료 범위 및 확보 결정
2026-12-04 · #1929 · 저장자료 범위 조사 완료(전체 PC의 파일 부재 확정 아님).
## 실제 증거
- [#5672](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5672#issuecomment-7391104941) 유료 stock_daily 기존 가격/거래량 자료. 해당 자료만으로 과거 지수 구성 종목은 확인되지 않는다.
- [#5740](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5740#issuecomment-7402383277) credit/macro batch 조사 PASS 및 비공개 DELIVERED. 기존 CMDI 3종/NFCICREDIT 장기 이력 확인. OAS/IV는 조회 대상 batch에 없음. 이용권 및 발표 당시 vintage 확인과 구분.
- [#5741](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5741#issuecomment-7402426133) 실제 구성 테이블 조사 PASS 및 비공개 DELIVERED. R2 universe 비어 있음; B1 및 earnings universe는 기존 S&P500 계열, 세 대상 시장의 PIT 자료라는 증거 없음. 실제 테이블 세부 범위는 비공개 JSON에만 유지. 동일 DB 점검 반복 금지.
- [#5718](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5718#issuecomment-7401780016) 상관 및 후보 진단 원본 재사용.
## 공급원 결정 (외부 공식 문서 확인)
- MarketParquet https://marketparquet.com/documentation 및 https://marketparquet.com/guides/free-historical-stock-data : OHLCV 일봉의 날짜·심볼·asset_type·가격·거래량 계약; 역사 지수 membership으로 오인 금지. 기존 Complete Archive 계약으로 필요한 부족 가격 날짜만 확보 가능. 일별 정확 구성 공급원은 별도 미확보. 공식 Nasdaq Composite와 Nasdaq-100 혼동 금지.
- SEC N-PORT https://www.sec.gov/data-research/sec-markets-data/form-n-port-data-sets : ETF 공시 구성의 시점별 대리 자료 후보. ONEQ/DIA/IWM의 실제 filing·reportDate·acceptedAt·종목 식별·보유 구성 및 라이선스 검증 필요. 공시 후 사용, 일별 공식 지수 구성이라고 표기하거나 과거 공시 이전에 소급하지 않음. 유료 공식/상용 PIT 후보는 https://algoseek.com/dataset/us-equities-index-components/ (Dow/Russell/Nasdaq100; Composite 아님), 기존 권리 없는 구매를 실행하지 않는다.
- NY Fed CMDI https://www.newyorkfed.org/research/policy/cmdi : 주별 측정값이지만 실제 발표는 월 마지막 수요일 10시 ET 무렵. 2022-06-29 최초 정기 발표(https://www.newyorkfed.org/newsevents/news/research/2022/20220629). 과거 주별 행 전체를 당시에 공표된 값으로 처리하지 않는다. 당시 vintage 확보 전 독립 평가의 주 입력 보류, 현재 vintage 기술 비교만 가능.
- NFCICREDIT https://www.chicagofed.org/research/data/nfci/current-data : 금요일 관측, 통상 수요일 08:30 ET 공개, 수정 가능. ALFRED https://alfred.stlouisfed.org/series?seid=NFCICREDIT 및 https://alfred.stlouisfed.org/release?rid=221 실제 빈티지·발표일 조회 경로. 기존 인증 FRED 수집기 패턴 `scripts/pc-writer/collect-dollar-r21-pit-shadow.mjs`의 vintage_dates/realtime_start/end, 페이징·quota·중복 검증 재사용 검토. 신용 입력은 NFCICREDIT 우선. 과거 각 날짜에 실제 가용한 버전만 as-of 결합. 고정 지연 추정 금지.
- CBOE 옵션 https://www.cboe.com/us/options/market_statistics/historical_data/ : 공개 다운로드가 존재하나 이용 조건 및 시장별 풋/콜 분리 가능성 확인 전 보류. RVX 등 CBOE 권리 FRED https://fred.stlouisfed.org/series/RVXCLS . IV/옵션 구간 미확보를 기존 자료 개선의 전역 조건으로 만들지 않음.
## 2단계 실행 순서
1. 기존 NFCICREDIT 실자료는 보존. 실제 ALFRED vintage/공개일 확보를 위해 기존 FRED 사용범위·권리 정본 및 해당 시계열의 기존 저장 vintage 존재 여부만 확인한다. 없을 때 기존 승인 provider 수집 경로를 이용한 범위 한정 신규 수집(연구 child 직접 호출 금지). 실제 신규 수집 전 필요한 기간 산정 및 중복 제외.
2. 구성 자료는 기존 승인 유료 가격 archive와 별개: SEC holdings의 공개 시각 기준 대리 후보만 범위를 확인한다. 실제 index membership이 없으면 해당 지표를 공식 일별 구성 기반으로 채택하지 않고 D의 기존 대리값을 유지한다. 정확한 과거 구성 또는 다른 권리가 필요한 경우 해당 지표만 보류.
3. 기존 상관 결과 기반 R4 중복 완화 설계를 독립 진행. 후속 실자료 비교는 #5701/#5718 retained input을 활용하며 A~E 전체 재계산 금지. 추가 기간/후보만 계산. 운영 A/DB/공개 점수 변경 금지.
