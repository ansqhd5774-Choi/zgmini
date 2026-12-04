# W06 R4 — G-F 1년 공포·탐욕 운영 적용 (현행 정본)
2026-12-04 사용자 범위 수정: 1년 차트에 필요한 원자료만 사용한다. 장기 검증 연구를 이번 구현의 필수조건으로 삼지 않는다. 이전 3,000거래일 목표와 2,246파일 추가 수집, 57회 예산 계획, 장기 수집기 변경은 폐기한다. 기존 증거는 역사로 보존한다.

## 고정 계약
- 나스닥·다우·러셀 각각 최근 250거래일 출력. 기존 252일 원시창(최초 출력 이전 251일) + 직전 252일 정규화 + 250일 출력 = 753거래일 입력. 신용 proxy 자체에는 522일 필요. 기존 1년 차트/현재 점수/시장 선택·hover·기간·UI 계약 유지.
- G-F = 0.9 × F + 0.1 × credit. F 기존 요인 가중치 [15,10,20,15,20,10,10] 그대로. credit은 HYG 상대 SHY/IEI 가격 로그수익률, 5/20일 40/60, 직전 252일 midrank. 가격/거래량 기반 대리 지표이며 실제 OAS·옵션·공식 구성 종목 폭은 아니다. 중간 F 1자리 반올림 및 G-F 1자리 반올림까지 [연구 불변 소스](https://github.com/ansqhd5774-Choi/zgmini/commit/1ae8c916c3ea08e1fbc31402a3323e7af5cac473)와 동일하게 유지.
- [#5701](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5701#issuecomment-7395359230) 753 입력/3시장×250일 기존 A~E 결과, [#5751](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5751#issuecomment-7402643456) F 750점, [#5757](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5757#issuecomment-7402804237) 6 ETF×522 유효 관측, G-D/G-F 1,500점(그중 G-F 750점) 실제 PASS. [#5769](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5769#issuecomment-7403447856) 현재 753일 결측 0, collectionExecuted=false/providerCalls=0. 기존 #5705 754개 저장 날짜 index 재사용. 실제 게시할 최신 완료 거래일은 기존 Core 자연 실행에서 검증한다. 날짜 index와 개별 종목 유효성의 차이는 유지.
- G-F의 장기 우월성/CNN 대비 정확성 미입증. 기존 탐색 표본의 한계 보존. 장기 독립 검증, CNN 동일 날짜 추가 통계 비교, 신규 OAS/옵션/membership/ALFRED vintage 확보는 이번 운영 구현의 필수 범위에서 제외한다. 사용자가 별도 요구하면 별도 연구. 새로운 수집·가중치 최적화·기존 연구 재실행 금지.
- 현행 A와 이전 게시 기록은 운영 교체 전까지 보존. 운영 전환 시 기존 공개 범위/권리·source revision·CAS·rollback·이력 보존 계약 준수. 250일 변경 대상만 명확하게 버전 관리하고 기존 A 점수의 출처를 G-F로 덮어쓰거나 혼합하지 않는다. 기존 운영 조회/API/페이지 포맷을 불필요하게 변경하지 않는다.

## 활성 5단계 원장 — 2/5 (45%)
- [x] 1 (25%) 1년 범위, 산식 동결, 기존 원자료 확보 및 가용 증거 확인.
- [x] 2 (20%) 기존 A 및 G-F 3시장×250일 실제 탐색 계산·검사·비공개 회수 재사용. 독립 성능 입증 완료를 뜻하지 않는다.
- [ ] 3 (20%) 최신 Main/브랜치 및 실제 운영 계산·저장·게시 계약 대조. 연구 G-F 계산을 최소 운영 모듈로 연결. F/G-F 반올림, 날짜별 250점, 최신일, 결측·미래정보·범위·회귀 검증. 동일 날짜 입력의 기존 #5757 결과와 parity 확인(운영 연결 검증만; A~E 연구 재계산 금지). 기존 관련 CI만 수행.
- [ ] 4 (20%) 필요한 파일만 Main 병합·기존 Writer A/효과/독립 B 선택 설치, 실제 Core 실행에서 G-F 저장·게시 CAS/이력/rollback 검증. 기존 설치 성공 사례 재사용; 새 Controller/Runner/Workflow/Task·수집기 없음.
- [ ] 5 (15%) 실제 local/D1/API/홈페이지 3시장×250일 및 최신 점수·기간별 차트/겹치기/hover 확인. 실제 결과 반환 후 #1929 종료.

## 다음 실제 작업
1. 최신 Main의 `lib/etf-market-fear-greed-r2.mjs`, `scripts/pc-writer/etf-market-fear-greed-stored-r2.mjs`, `scripts/pc-writer/etf-market-fear-greed-cycle-r2.mjs`, 기존 revision 및 CAS/이력·API 계약을 비교한다. G-F 순수 계산 모듈의 실제 필요한 부분만 선택적으로 이식한다. 기존 250일 reader와 공용 ETF archive 그대로 사용.
2. 기존 #5757 보존 결과로 parity 및 필요한 회귀시험 검증. 실제 사용자 운영 적용 범위에 한정한 변경만 준비한다.
3. [Writer B 정본](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/main/docs/operations/writer-b-execution-routes.md) 및 [최소 효과 명세](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/main/docs/operations/writer-compatible-effects.md), [#5644 A](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5644), [#5645 effect](https://github.com/ansqhd5774-Choi/zgmini-pc-control/pull/5645), [#5651 B](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5651) 선례를 재사용한다. 실제 필요한 preimage/effect만 확인하고 기존 유효 증거 재사용. B의 7필드·라벨·인증·무결성·CAS 유지. 기존 W06 readonly Workflow로 적용 후 실제 검증.
4. 추가 과거자료 다운로드/수집기 변경/신규 공급자/장기 연구/동일 가중치 탐색 중단. #5764/#5769는 완료된 읽기 전용 계획 증거만 보존하고 결과를 신규 수집 요청으로 전환하지 않는다.

진행률은 기존 장기 연구 10%에서 새 1년 구현 45%로 분모 재설정한 값이다. 실제 운영 적용은 아직 0건이며 추가 완료를 주장하지 않는다.


## 3단계 — G-F 운영 계산 연결 체크포인트
- 최신 Main 45a7939b0f4ce5f6fbe6d27ca6086164ef8b1dbe 조사. 기존 4파일(산식/저장 adapter/게시 cycle/공개 reader) blob이 작업 브랜치와 동일함 확인. 다른 Main 변경 미수정. 기존 A의 동일일/과거 점수 보존 및 D1 CAS contract 확인. 기존 공개 revision은 UI도 엄격 검사한다. 따라서 G-F는 새 revision으로 분리하고 A 역사와 혼합하지 않는다. 게시/reader/UI 전환은 다음 구현에서 기존 키/rollback 계약과 대조해 최소 변경으로 결정한다.
- [G-F 순수 계산 모듈](https://github.com/ansqhd5774-Choi/zgmini/commit/cd6522736c315ec4bc6832194e7ed003aa0ad10c), [기존 저장자료 adapter 연결](https://github.com/ansqhd5774-Choi/zgmini/commit/4f354fe8e330246849f8b2c7041e95a36ad95bd6): 연구 F 구성/반올림과 credit 5/20·252 midrank·10% overlay 정확 이식. 새 revision NASDAQ/DOW/RUSSELL_ETF_FG_GF_R1. 기존 adapter 옵션 formula=GF로만 작동, 기본 A 및 collector/250일 달력 계약 불변. 2파일 exact readback. 신용 raw 522일, 시장 raw 753일; 결측은 null/PARTIAL 처리. 운영 cycle의 formula 선택 및 게시 전환은 아직 미연결.
- [#5774](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5774) 실제 독립 연구 제출, [검증 코드](https://github.com/ansqhd5774-Choi/zgmini/commit/d05a4a0131f9465eacf8c0363476923d4da46808). #5757 retained G-F 750점과 production adapter만 동일 날짜 재산출 비교. 6 fixture + 시장별 3 boundary checks(결측/부족/1일 rolling parity), 실제 결과 회수 후 delta=0 여부 별도로 확인한다. 공개 체크의 finite count만으로 점수 일치를 판정하지 않는다. 원본 가격 hash의 이전 연구 시점 동일 여부는 아직 확인되지 않았다. 기존 A~E 및 신규 수집/운영 쓰기 없음.
- **다음:** #5774 실제 parity 회수, 점수 mismatch 0 확인 및 최소 게시 revision 전환 구현. 관련 CI/PR 검증. 기존 운영은 A 유지. 3단계 부분 진행, 공식 45% 유지.

## 이전 자료 조사 기록 (역사 보존, 실행 지시 아님)
# W06 R4 1단계 자료 범위 및 확보 결정
2026-12-04 · #1929 · 저장자료 범위 조사 완료(전체 PC의 파일 부재 확정 아님).
## 실제 증거
- [#5672](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5672) 유료 stock_daily 기존 가격/거래량 자료. 해당 자료만으로 과거 지수 구성 종목은 확인되지 않는다.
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
