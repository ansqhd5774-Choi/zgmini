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

## 2026-12-12 후속 Batch 1–5 소스 비교
Main pin: 5435f0db174337dc9fc8e3df1f277f7ce753d96e. 기존 12/11 실측 증거 유지.
- 경기 forward/chart collector는 MONTHLY, 24개(M3 9/G17 6/CES 6/BFS 3). reference-history 45–52 월 변경 시 평가, observation-period NOT_PIT. 최신 revision 선택 및 동일 시각 충돌 거부. 소비 R65 backcast는 availableDate/observationDate cutoff 및 발표일 변경 시 평가, 물가 inputs-v2 104ff는 일별 평가 및 월/분기 cutoff. 월간 입력의 반복값 자체는 장애 아님.
- growth worker-domain 49–92: 16개월 chart 범위 및 최근 2개월 target, BFS stored forward proof 보완, forward 저장 분리. 기존 수집기 호출 없이 저장 점수 계산. 실제 예약 주기 미확인.
- run-local 126–154,189,389: 저장 이력 결합, 공통 writeScore/publishMarket. market-operational-store 33–56: 날짜/current 저장, publish 36–43: current 시각/본문 hash readback, API GET은 storedMarketResponse. 과거 SQLite/D1/API 실제 11/11 근거 보존. 현재 API 신규 조회는 웹 도구 접근 실패로 미확인(서비스 장애 증거 아님).
- detail panel 191–193,211–245,277: 성장/소비 calendar window, 성장 reference 기간 비교 별도 선택. 동일 renderer 254–281,345–374: Y 0–100, monotone, connectNulls false. 물가 category, 소비/경기 time axis. gap guides/isolated points는 물가/소비만. 기존 경기 실측 gap0이라 이 차이의 현재 영향 미입증.
- dashboard 252–257,354–404: 성장/소비 calendar geometry 공유, 물가 일반 geometry. calendar-score-display-window: 6–214 x, y=57-score*.54, null 경로 분리. 마지막 점 metadata 원래 날짜/값. CSS 및 신규 실브라우저 미검증.
- PR 파일 목록 확인: #2226 11개, #2243 15개, #2252 1개, #1850 11개. 전체 patch 비교는 미완료. #2223/#1832 CLOSED. #2223 미래 신규 발표 실증은 Owner 유예, 경기에도 임의 신규 Gate 추가하지 않음.
- 후속 조사 6항목 기준 기존 54.2% 유지: 계산1, 수집0.5, 저장1, 렌더0.75, 판정0, 종료0. 신규 실제 API와 PR patch 비교 미완료. 운영 코드/DB/배포 변경 없음. 신규 장애 확정 없음. 다음: 기존 사용자 PC 공개 GET 및 읽기 전용 표시 함수 대조(필요 시), PR 관련 변경 검토, 실제 불일치 시만 수정. 새 Browser UI workflow 금지.
