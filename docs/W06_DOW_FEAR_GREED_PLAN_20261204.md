# 다우 공포·탐욕 개발 원장

원본 Issue: https://github.com/ansqhd5774-Choi/zgmini/issues/1884

## 목표
나스닥 완료 원장 기반 다우(DJIA) ETF-only 공포·탐욕 개발 및 적용. [나스닥 정본](https://github.com/ansqhd5774-Choi/zgmini/blob/codex/w06-nasdaq-fear-greed-completion-20261204/docs/W06_NASDAQ_FEAR_GREED_COMPLETION_20261204.md)의 검증된 계산/수집/게시/UI/설치 경로를 재사용한다. 기준 Main 3b47b296aaf5bf989d13a1078df2fe46b6113205; 작업 브랜치 codex/w06-dow-fear-greed-20261204. 나스닥·CNN·러셀의 기존 값/산식/선택/공개 상태는 변경하지 않는다.

## 산식 후보 (다우 전용 R1, 아직 확정/실자료 검증 전)
DIA(다우 30 가격가중 추종), EDOW(동일가중 다우 30), DJD(배당수익률 가중 다우), IEF(7~10년 미국 국채). ETF-only 방식 및 7요인 가중치 20/15/15/15/15/10/10, 125/252/20/252 거래일 기준 재사용 후보.
- momentum DIA / 125일 평균 -1; priceStrength DIA 252일 범위 위치; volumePressure DIA 20일 방향별 ETF 거래량; participationProxy EDOW/DIA 20일 상대수익률; realizedVolatility DIA 20일 연율화 로그수익률 변동성(역방향); riskAppetite DIA/DJD 20일 상대수익률(배당 성향 대비 위험선호 대리값, 성장주 직접 측정 아님); safeHaven DIA/IEF 20일 상대수익률.
- 최초 504거래일, 250점 753거래일. 분할조정 종가(배당 미반영) 및 ETF 거래량. 기존 Nasdaq riskAppetite QQQJ/QQQ를 다우에 그대로 복제하지 않음; 후보의 배당락/중복요인 민감도와 실제 자료 적합성 평가 후 확정.
- 공식 ETF 근거: [DIA](https://www.ssga.com/us/en/intermediary/etfs/state-street-spdr-dow-jones-industrial-average-etf-trust-dia), [EDOW](https://www.ftportfolios.com/retail/Etf/Etfsummary.aspx?Ticker=EDOW), [DJD](https://www.invesco.com/us/en/financial-products/etfs/invesco-dow-jones-industrial-average-dividend-etf.html), [IEF](https://www.ishares.com/us/products/239456/ishares-7-10-year-treasury-bond-etf-ief).
- 실제 4종 유료 저장 영수증과 기간/권리 아직 미확인. 기존 이용권 원장 및 구매 날짜 범위 확인. 무료 입력/누락 값 합성/미확인 데이터 게시 금지.

## 작업 원장
- [x] 1. 나스닥 원장·현행 ETF 모델·권리 대장 확인 및 다우 후보 정의
- [ ] 2. 기존 승인 유료 ETF archive의 4종 753세션 실자료 재고/영수증 확인 (원자료 재수집 전 기존 재고 확인)
- [ ] 3. 다우 산식 적합성 시뮬레이션 및 확정, 시장별 독립 revision
- [ ] 4. 기존 모델의 시장별 설정 확장, Nasdaq 회귀·결측·경계 테스트
- [ ] 5. 기존 공용 Core/40파일 한도 및 저장 reader 재사용, D1 별도 key CAS/readback 및 API
- [ ] 6. READY 조건 다우 UI 활성화, 단일/복수 및 1W 경계 공통 처리, 1D 비활성
- [ ] 7. 기존 CI 및 Main 병합
- [ ] 8. 기존 A preimage→B 선별 설치(필요시 insert-only), 실제 250점 계산 및 공개 게시
- [ ] 9. 실제 운영 D1/GET/PC·모바일 390/1440, 세 시장 선택 조합/기간/실선 확인
- [ ] 10. 최종 원장/관련 이슈·PR 정리 및 종료

## 보호 원칙
신규 전용 수집기/Task/DB table/Workflow/전역 Gate 없음. 승인된 기존 paid archive와 단일 공유 40-file 예산 사용; 날짜별 archive는 모든 ETF가 공유하므로 시장마다 중복 다운로드 금지. 기존 Nasdaq의 정상 기능·공통 Core 반환 및 예외를 보존. 운영 local-cycle Main 전체 덮어쓰기 금지; 나스닥 #5522/#5588 STOP과 #5600 insert-only 성공 선례 재사용. 기존 W06 공식 fixed-workflow-run 관측 이용, 동일 실행 중복 금지. #1854 보호 내부 원장 회수 미확인과 별개의 다우 작업이며 해당 작업을 강제 선행조건으로 만들지 않는다. 현재 진행률 1/10(10%); 제품 코드, 운영 설치/게시 미실행.
