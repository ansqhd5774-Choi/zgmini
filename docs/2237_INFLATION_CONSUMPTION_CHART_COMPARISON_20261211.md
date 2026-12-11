# #2237 — 물가·소비 종합점수 차트 공통점 전수조사 원장
상태: 조사 진행 중. 후속 재점검 100% 판정 철회. 기존 실제 시험 증거 및 기존 병합 기록 보존. 임의 SVG는 운영 렌더링 증거가 아니다.
## 확인한 Main 소스 (2026-12-11 조회)
- scripts/pc-writer/inflation30-stored-domain-v1.mjs:84–90: verifiedInflationBackcast → calculateInflation30Backcast → domain.inflationBackcast.
- worker/consumption-r5-reader.mjs:205–217: calculateConsumptionR65 → calculateConsumptionBackcast → consumptionBackcast.
- lib/economic-inflation-stored-display-r4.mjs: 유효 실제 점수가 없는 날짜에 유효 backcast 삽입.
- lib/consumption-accepted-display-window.mjs: backcast Map 생성 후 실제 points 덮어쓰기. null 처리까지 동일하다고 단정하지 않는다.
- app/economic-indicators/economic-detail-panel.tsx:277: gapGuides 및 showIsolatedPoints는 소비·물가 전용 분기. marketScoreBands는 물가 false, 소비 true. X축도 범주형/달력형 차이 존재.
- app/market-fear-greed-chart-renderer.tsx:278–285,345–374: Y축 0~100, Area type="monotone", connectNulls=false, gap guide strokeDasharray="4 5". step 전용 렌더러 아님.
- app/dashboard-ui.tsx:248,266–268: 소비 calendar projection, 물가 inflationChartDisplay 기반 재계산 이력 사용.
- scripts/pc-writer/run-local.mjs:189,389: writeScore 및 publishMarket 공통 호출.
## 성공 사례
#1832 물가 및 #2223 소비 완료 원장 확인. 과거 재계산/실제 저장 분리, 기존 Writer 및 SQLite→D1→API 경로 재사용. 물가 관측기간, 소비 발표일 기준; NOT_PIT. 미래 신규 발표 자동 갱신 실증은 소비에서 유예.
## 보존할 #2237 증거
Main 7ab98ee43086f01a7b60725cf5ea1fafe8e3b20a, 사용자 PC 회귀시험 19/19, 실제 API 365 reference/51 actual/366 display, mismatch0/gap0. 이는 데이터/표시 함수 검증이며 최신 실제 브라우저 렌더링 검증이 아니다.
## 남은 조사
원자료 수집 및 갱신 함수 전체, 과거 재계산 내부 알고리즘, 저장/게시/API 내부 구현, 미니차트 좌표 생성 및 기간 전환, CSS/실제 브라우저 화면과 좌표, 관련 PR 변경 전체 비교. 이후 경기 종합점수 차트와 성공 사례의 실제 코드 차이를 확정하고 사용자 요구에 어긋나는 부분만 최소 수정. 기존 산식/가중치, 다른 지표, 수집기/DB/컨트롤러 보호. 임의 그래프 및 근거 없는 완료 판정 금지. 현재 운영 코드 수정 없음.
