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
## 2026-12-12 후속 Batch 7 — 전체 PR 패치 대조 및 공개 렌더링 제한 확인

- 기존 비교 대상 PR 패치 원문을 다시 회수: #1850 11/11, #2226 11/11, #2243 15/15, #2252 1/1, 총 38/38 변경 파일 패치 비어 있지 않음. 전체 변경 파일·주요 hunk를 대조 완료.
- 비교 분류:
  - #1850 물가 전용: V2 mixed-frequency 입력/실제 sourceStoredAt/평가 이력 및 V1 보존 관련. 경기 산식이나 Growth adapter로 복제하지 않음.
  - #2226 소비 전용: R65 발표일 기준 CURRENT_VINTAGE_RELEASE_DATE_NOT_PIT, 실제 저장 점수 우선, 소비 조건부 상세 비교·표시. 소비 전용 분기이며 경기 장애의 증거가 아님.
  - #2243 경기 전용: G16 현재 점수 불변, CURRENT_VINTAGE_OBSERVATION_PERIOD_NOT_PIT 참조와 STORED_DAILY_GROWTH_R2 실저장 이력 분리, 성장 전용 calendar adapter, 기존 상세/대시보드 연결 및 회귀시험.
  - #2252 Native BFS dependency closure: 기존 BFS proof reader import 분리. D1 store/DDL·점수 산식·UI 변경 없음.
- 코드 경로 판정: Growth 24지표 산식/검증기 및 detail/dashboard adapter는 #2237 목적에 맞게 분리되어 있음. 소비·물가 변경은 각 도메인 조건으로 한정되어 경기 계산·공용 차트에 새로운 공통 동작을 강제하지 않음. 이번 패치 대조에서 신규 수정 필요 불일치 미확인.
- Main/작업 브랜치 관계: compare main...fix/growth-score-history-20261211 결과 status=diverged, Main ahead 23 / 작업 브랜치 ahead 2, merge-base 1bba5adf0896eb919bfb1a7e0a2ca1ab6c55f9bf. 비교 파일 차이는 작업 브랜치에 추가된 원장 문서 1개뿐. Main에는 후속 변경이 있어 작업 브랜치 코드 SHA가 일부 파일에서 다르지만, 이는 Main-only 진행분이며 브랜치 변경분에 의한 덮어쓰기 아님. 작업 브랜치 코드를 Main에 병합/강제 갱신하지 않음.
- 현재 공개 상세 URL의 웹 조회 결과는 HTML 초기 상태에서 점수 —, 0/24, 불러오는 중으로 보임. 이는 JS 실행 후 브라우저 상태가 아닌 서버 초기 HTML 추출이므로 데이터 장애로 확정하지 않음. /api/market-score 직접 GET은 사용 가능한 일반 웹 조회에서 URL 접근 불가로 반환; 도구 접근 실패는 운영 서비스 장애 증거가 아님. TinyFish/Browser 자동화·유료 브라우저·외부 작업자 지침 사용하지 않음.
- 실제 현재 API JSON, hydration 이후 상세/대시보드, CSS 및 렌더 좌표는 이번 세션의 허용된 비자동화 조회 수단으로 확보하지 못함. 기존 12/11 API/화면 증거는 그대로 보존하고 최신 결과로 갱신하지 않음.
- 결론: 기존 code PR의 전체 변경 파일 대조 완료. 새 코드 수정·새 PR·배포·DB/운영 변경 없음. 기존 장애 미재현. 후속 차트 조사는 API/실제 렌더 증거 확보 전까지 미종결.
## 2026-12-12 후속 Batch 8 — 기존 PC 읽기 전용 경로 적합성 확인

- 사용자 소유 저장소의 현재 PC 표준 및 설치된 고정 operation dispatch를 확인. 표준은 공개 GET 가능 시 기존 무료 HTTPS/GitHub/승인 PC read-only 경로 우선, 동일 JSON 조회를 위해 유료 브라우저를 추가하거나 실패한 수단을 반복하지 않도록 규정.
- 현행 controller/operations.mjs에 등록된 공개/D1 readback은 CNN, Consumption R5, W05, Inflation 등 도메인별 고정 operation으로 분리되어 있음. Growth R2 전용 공개 API readback operation은 없음.
- consumption-r5-d1-api-readback-readonly는 /api/market-score를 호출하지만 D1 current 및 공개 응답을 Consumption comparator로 검증하는 고정 범위. 이를 Growth R2 판정에 재사용하지 않음. writer-publication-evidence-readonly는 로컬 Writer/ER1·W01 evidence이며 publicApiUiVerified=false로 명시; Growth API·화면 검증 대체 불가.
- 따라서 현행 승인 PC 경로에는 이번 후속 범위의 Growth 전용 public GET/D1/API 대조를 그대로 수행할 고정 operation이 없음. 새 operation/Workflow/Runner, 다른 도메인 operation의 범위 확장, 유료 브라우저, Browser UI 자동화는 만들거나 사용하지 않음.
- 가능한 소스·PR·현재 HTML 원문 비교는 완료·원장 반영. 실제 최신 JSON과 JS hydration 이후 상세/요약 화면 및 CSS/SVG 좌표는 미확인으로 유지. 공개 GET 접근 실패는 도구 관측 한계이며 서비스 장애가 아님.
- 다음 허용 경로: 사용자 소유 환경에서 이미 승인·등록된 Growth 전용 read-only operation이 존재하는지 확인되면 그 기존 경로를 재사용. 없는 경우 현재 범위에서는 증거 미확인으로 남기며, 별도 신규 operation 설계로 임의 확대하지 않음. 운영 코드/DB/D1/배포 변경 0.
## 2026-12-12 후속 Batch 9 — 상세·요약 차트 정적 렌더링 코드 대조

- Main source pins: economic-detail-panel.tsx `410b9c1d5f0d9b1cef7a6e1c066d3971a9556d67`, dashboard-ui.tsx `13ce2c1e525246b839405b1d666ceced842e8e3f`, renderer `5e7c6f25556fc2eeaeab90be3a76833ebb2c1a2f`, mini geometry `0cd19aa74a9275a0dd20e6794c82253325665c26`, calendar window `d201b86e993aad1e283da720ee448fe2c71885c0`, globals CSS `2e11b51c2fe6a414b3f43084913093cb74246ae3`, responsive CSS `33ac2a3b824eedadd784d2351d923c1b50cb9291`.
- Detail path: `readyEconomicCalendarDisplayWindow` is selected for Growth. Its calendar `points` override the legacy chart points, feed the existing `MarketFearGreedChart` with calendar time axis and `connectNulls=false`; comparison periods use the growth reference only when adapter returns `reconstructed`, with actual periods kept distinct.
- Dashboard path: `growthCalendar` uses the same `readyEconomicCalendarDisplayWindow` and selected period. Growth card plots `calendar.points` through `CardTrend` using returned mini geometry; no separate score calculation or provider call occurs in dashboard.
- Mini coordinate contract: SVG viewBox 220×60, x maps 6..214 across the selected calendar window, y=`57-score*0.54` for 0..100. `mini-trend-geometry.mjs` also uses 6/214 and the same y mapping for generic dated series. For date-calendar path, null rows are omitted rather than fabricated; remaining valid points are connected. This is the existing compact mini-chart behavior, while detail chart preserves null gaps with `connectNulls=false`.
- CSS: detail renderer/slot are width/height 100% with min-width/min-height 0; mobile responsive rules reflow `.fg-chart-slot`. Mini SVG is width/height 100%, with fixed 220×60 viewBox and `preserveAspectRatio=none`; global mini CSS applies scale labels and strips Recharts styles only. No obvious Growth-specific selector overrides width, offsets, chart colors, or hides the raw SVG path. Mobile 4px transform selector is restricted to Recharts surfaces, not the raw mini SVG.
- 판정: 정적 소스상 상세/요약의 공용 입력·선택 기간·0–100 scale 일치는 확인. 렌더러 표현 차이(상세 Area chart는 null gap 유지, 작은 요약 SVG는 유효점 연결)는 코드에 드러난 의도된 컴팩트 표시 차이이며, 실제 성장 데이터에서 시각 오해/잘림을 일으킨다는 증거 없음. CSS/좌표 수정 필요성을 입증하지 못함.
- 제한: 이 검토는 소스·CSS 정적 읽기만 수행. 최신 실제 API JSON, hydration 이후 SVG DOM/실제 pixel 좌표, mobile viewport 결과는 여전히 미검증. 기존 Browser UI workflow 금지 및 Growth 전용 PC read-only operation 부재를 우회하지 않음. 운영 코드/DB/D1/배포 변경 및 CI 재실행 없음.
## 2026-12-12 후속 Batch 10 — 최신 공개 HTML·PC Core 상태 및 종단 증거 재확인

- 공개 성장 상세 페이지를 다시 직접 열어 서버 초기 HTML을 확인. 데이터 기준일 `—`, 종합점수 `—`, 1W/1M/3M/6M/1Y 모두 `—`, 차트 `불러오는 중`, 구성 지표 `0/24`. 이는 현재 페이지가 미완성 초기 상태를 전달함을 입증하나 hydration 이후 실제 DOM 또는 API 데이터 부재를 단독 입증하지는 않음.
- `https://zgmini.kr/api/market-score`는 Web 조회기가 URL을 열지 못했고, 실행 환경의 HTTPS 요청도 DNS resolution failure로 실패. 두 관측은 조회 환경 제한이며 운영 서비스 장애 판정 아님. API JSON 최신값은 미확인.
- 관련 앱 PR 상태 재확인: #1850 MERGED 2026-12-03 03:29:35Z, #2226 MERGED 2026-12-11 04:10:04Z, #2243 MERGED 2026-12-11 05:52:45Z, #2252 MERGED 2026-12-11 07:14:53Z. merge SHA 각각 d14cc062b4087b5502fa9385a25987838a9b32f3, 7765824c769ac74b77f8c8a7aef3ce67b9e08b1c, 393ccd3e4e5ce09db93c2dd4b105e3250fc1fe8a, 70555059ea63405c08d8ddafe1bb29c80e524aba. Merge commit의 pull_request 이벤트 runs endpoint는 네 대상 모두 0건을 반환했으므로 그 결과만으로 CI PASS/FAIL 추정하지 않음. PR merge는 확인, 별도 CI 증명은 이 조회에서 확보하지 못함.
- PC 제어 저장소 최신 기존 결과 `results/906813-1-seat-1.json`, requestId `pc-2237-growth-core-status-20261211-05`: `executionRoute=INDEPENDENT_WATCHDOG`, status PASS는 Core 상태 조회 자체의 PASS. Native Core selected source `a948dd3b85b59f23908a667892cfe08390f767f9`, active process source `d46d447f2a32919d927e034389aac3fe50acd081`, `selectedDiffersFromActive=true`. Completed cycle는 `UNVERIFIED / NATIVE_CORE_COMPLETED_CYCLE_SOURCE_MISMATCH`, lineageVerified=false. 조회 시각 2026-12-11; 현재 2026-12-12 실시간 상태로 간주하지 않음.
- 동일 시기 Writer preimage 결과 `results/48734902716-1-seat-4.json` 및 seat-6 재사용 결과: `FIXED_CHECKOUT_NOT_LIVE_CORE_PROCESS`, `runtimeSourceVerified=false`, `sourceIdentityConsistent=false`, `coreTaskSourceLinked=false`, `sourceHead/config=72e78ff9fa311840b573973198db2a48fdda76ad`, `checkpointSource=cb54ac19c1221ce8b169ed7fa463b66b5de117ba`. 이는 preimage 조사 PASS이지 Growth 코드의 실제 Writer 설치·실행·게시 PASS가 아님.
- 최신 상태 확인을 위해 기존 allowlisted `core-status` 독립 읽기 전용 operation으로 PC 제어 Issue [#6900](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6900), requestId `pc-2237-growth-core-status-20261212-01`을 한 번 제출. main source pin `5435f0db174337dc9fc8e3df1f277f7ce753d96e`. 확인 시점 Issue OPEN, comments=0. 접수 확인만 완료; 실제 실행·최종 결과 미확인. 중복 요청·Writer 설치·공급자 호출·D1/SQLite 쓰기 없음.
- 결론: 앱 코드 PR 네 건은 모두 Main 병합 확인. 최신 웹 초기 HTML에서 0/24·차트 대기 현상 지속. 직전 운영 Core source identity 불일치 및 cycle mismatch는 확인되지만 12/12 최신 실시간 재확인은 아직 대기. 현재 운영 writer source/프로세스 검증과 API JSON·hydrated UI 대조가 남아 있으므로 #2237 OPEN 유지. 본 단계 운영 코드·DB/D1·배포 변경 0.
## 2026-12-12 후속 Batch 11 — #6900 접수 후 상태 확인

- [PC 제어 #6900](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6900) 재조회: OPEN, updatedAt 2026-12-12T09:38:04Z, comments=2. 원본 Issue에는 requestId `pc-2237-growth-core-status-20261212-01`이 유지됨.
- Repository search에서 해당 requestId를 포함한 새 결과 artifact를 찾지 못함. comments 증가만으로 실행·결과 PASS를 추정하지 않음. 기존 공통 규칙상 전체 issue 댓글 스레드 조회는 하지 않음.
- 최신 Core status 결론은 여전히 `요청 접수 후 결과 미확인`. 12/11 Core 상태의 source mismatch를 12/12 현재 상태로 전파하지 않으며, 12/12 결과 원문이 확보되기 전 운영 source/활성 프로세스/완료 cycle 판정 보류.
- 다음은 동일 #6900 원본의 정식 결과 artifact/requestId readback을 정확히 회수하는 것. 같은 요청을 중복 제출하지 않음. Writer 설치/실행/수집/게시/API 쓰기/배포 0.
## 2026-12-12 후속 Batch 12 — #6900 실행 결과 재조회

- #6900 현재 상태: OPEN, `updatedAt=2026-12-12T09:38:04Z`, `comments=2`. 본문 requestId `pc-2237-growth-core-status-20261212-01`, operation `core-status`, main SHA `5435f0db174337dc9fc8e3df1f277f7ce753d96e` 확인.
- 동일 requestId 및 issue number로 repository issue search를 재조회했으나 결과 artifact를 가리키는 별도 issue/결과 기록은 검색되지 않음. 댓글 수만으로 실행을 증명하지 않음. 전체 스레드를 반환하는 API는 공통 지침상 호출하지 않음.
- 현재 실시간 Native Core selected/active/completed 상태는 미확인. 12/11의 `selectedDiffersFromActive=true`, `NATIVE_CORE_COMPLETED_CYCLE_SOURCE_MISMATCH` 결과를 12/12 현재 상태로 간주하지 않음.
- 중복 작업 요청·새 Runner/Workflow·Browser/TinyFish 자동화·Writer 설치·provider call·SQLite/D1 쓰기·배포 없음. #6900 원본을 유지하고 결과 도착 전 재제출하지 않음.
- #2237 코드 PR 네 건 Main 병합 및 관련 38/38 패치 검토 사실은 유지. API JSON, Core 최신 상태, hydration 이후 실제 UI 검증은 미완료. 진행률은 기존 산정 근거를 재평가할 신규 성공 증거가 없어 54.2% 유지.
## 2026-12-12 후속 Batch 13 — post-recovery Writer cycle 및 기존 저장 검증 재개

- 기존 B 설치 등록 #6812는 실제 `SUCCEEDED / WRITER_NATIVE_CORE_REGISTERED`. Effect SHA `9010ee2a25ee7b002e9b6593cd201e1c454e8633b6b0f92fa0b59d39374b735a`; candidate Main `70555059ea63405c08d8ddafe1bb29c80e524aba`; 2개 파일 Native overlay source `a948dd3b85b59f23908a667892cfe08390f767f9`, manifest `09790ab090a68a5596522f511c27901e45896284ae18fbe200e319ce61ae8b9e`. Result JSON `results/maintenance-22370000-1211-4a91-8b22-202612110005.json` records `runtimeVerified=false`; registration PASS와 runtime PASS는 구분.
- 설치 후 실제 Native cycle: [#6813 historical readback](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6813) 및 `results/906819-1-seat-1.json`. Source `a948dd3…`, cycle `33245ee9-3a5a-4c4e-8838-365190a06052`, started `2026-12-11T07:50:09.059Z`, final report `08:02:04.385Z`, collection COMPLETE, Writer VERIFIED, cycle COMPLETE, allBusinessDataVerified=true, exits 0. 이것은 실제 Growth release가 한 번 정상 완료된 증거이며, 설치 미실행으로 분류하지 않음.
- 이후 cycle `results/906830-1-seat-1.json`: source 동일 `a948dd3…`, cycle `f98b3f14-7e12-427a-b21c-7b5b67285457`, started `2026-12-11T08:20:09.782Z`, final report `08:35:34.576Z`, cycle COMPLETE / Writer VERIFIED이나 collection PARTIAL, allBusinessDataVerified=false. 이전 COMPLETE cycle 증거와 후속 PARTIAL은 별개로 보존.
- 12/12 #6900 latest Native core-status A readback at `2026-12-12T09:37:55Z`: selected source `98c38b9eb002a8f5483cc416510902eda716ee06`, active `OTHER_LANE`, completed source `0896a188fa8dac44eb5d240812b060a3fc8f597a`, latest core cycle COMPLETE. This is shared Core observation, not evidence that Growth's past cycle did not run; current selected/active has since moved to another lane. #6900 remains a diagnostic-only result; provider/D1/SQLite/operational writes 0.
- Historical stored-data diagnostic #6805 exact private result [blob c5c51b7b7146685dbbe802540841d47a838a71cc](https://github.com/ansqhd5774-Choi/zgmini-private-results/blob/main/research/6805/10522e8c1c4533c98cb61e996a0ce044f1fead0fdf990593d0a885f280f4e226.json) is pre-recovery at `storedAt=1796970698491`: current/day body hash matched, score 51.36690787426081, coverage24, but backcast/actual absent, display12, comparisons all null; `NOT_VERIFIED`. Do not apply this result to the later 08:02/08:35 cycles.
- Existing exact research module source commit `1f6dcfb3a09a2f8027e8bebecef8d9dd3640d161`, `scripts/pc-writer/growth-r2-stored-verification-2237.mjs` blob `827be1cd3eae94c531352b1304b67687591f58aa`, inspected. It opens only fixed `pc-writer/storage/core.sqlite` in readOnly mode, reads `market_public_snapshots_v1` current/day and checks Growth score/24 coverage, verified 365-day reference, actual same-day history, display 366 days, 5 finite periods and current/day body hash; no network or writes. Reuse exact script, same request schema and same fixed path after new completed cycle.
- New single read-only request [PC-Control #6907](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6907), requestId `pc-2237-growth-post-native-stored-publication-20261212-01`, same script/source/readPaths/packages/checks as previous #6801/#6805. At last observation it was OPEN with `RESEARCH_RESOURCE_WAIT`; no duplicate request. Wait for its result artifact; transport completion alone does not imply business PASS.
- Accidental redundant A query #6902 was created with the obsolete 7-file effect manifest; it returned BLOCKED `WRITER_NATIVE_AFTER_PREVIEW_UNVERIFIED` / `NATIVE_AFTER_PATCH_ALREADY_PRESENT`, with protected SHA unchanged and operational/provider/D1 writes 0. It was marked superseded by the already-existing exact #6810 2-file A evidence and closed `not_planned`. Do not retry or use its preview as installation authority.
- Static Main code path pins: `scripts/pc-writer/run-local.mjs` `4f48badf84a421aa7c8aef4e48258b2cb43eda1f` reads prior snapshots with `oneYearHistoryStart(now), limit:370`, then calls `attachGrowthDailyHistory` before `assertCompleteMarket` and `writeScore`; `worker/market-operational-refresh.mjs` `15bd3942c81bd3975ed0802661b2a23416fe1468` independently reads up to 370 prior day snapshots and attaches Growth daily history before store write. Therefore a hypothesized 30-day limit in the Growth path is not supported by Main source.
- `worker/growth-r2-daily-history.mjs` `6478a9c9dcfd25f948cdcd9ae526d8722d8bf782` filters successful same-method prior snapshots with exact day/storedAt provenance and adds current verified day; it never fabricates earlier actual rows. `marketOperationalStore.writeScore` stores body to date and current; `/api/market-score` GET uses read-only `storedMarketResponse` and does not calculate. Detail and dashboard reuse `readyEconomicCalendarDisplayWindow`. No static path/contract defect demonstrated in this turn.
- Public `/api/market-score` remains inaccessible to current web fetch tool; initial HTML still shows hydration placeholder. Treat this as observation limitation, not outage. Existing PC operation inventory has no Growth-specific D1/public API body comparator. Do not borrow Consumption/ER1/CNN comparators, create a new PC operation/Workflow, or perform Browser UI automation.
- 결론: Native registration and a real successful Growth cycle are proven; a later cycle is PARTIAL; pre-recovery #6805 is stale historical evidence. Latest post-recovery actual SQLite status is pending #6907. Public D1/API/UI current readback remains unverified. No code/DB/D1/deployment modifications; #2237 remains OPEN.
