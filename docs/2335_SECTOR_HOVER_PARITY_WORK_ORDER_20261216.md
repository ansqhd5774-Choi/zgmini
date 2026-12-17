# #2335 대시보드 섹터 차트 호버 작업지시문

## 목표와 현재 범위

- 저장소: `ansqhd5774-Choi/zgmini`
- 이슈: https://github.com/ansqhd5774-Choi/zgmini/issues/2335
- 작업 브랜치: `codex/sector-hover-parity-20261216`
- 조사 기준: 2026-12-16, 브랜치/Main 공통 기준 `05f71e1`. 이 문서 등록 전 제품 변경과 관련 PR은 없었다.
- 목표: **홈 대시보드 섹터별 공포·탐욕 카드**에 기존 미국 공탐의 호버 방식을 재사용하여 세로 점선·포인트 강조·선택 날짜와 하단 11개 섹터 점수를 같은 날짜로 연결한다.
- 이번 등록 작업은 지시문 작성뿐이다. 아래 구현·시험·배포는 실행 담당자가 이어서 수행할 작업이며 아직 완료되지 않았다.

`AGENTS.md`, `docs/CLINE_GLOBAL_RULES.md`, `docs/CLINE_OPERATOR_PROMPT_GUIDELINES_R1.md`의 현행 지침을 적용한다. 기존 사용자 변경을 보존하고 이 전용 브랜치를 계속 사용한다. Main과의 차이는 필요한 파일만 확인하며 reset/rebase/강제 push/자동 stash를 하지 않는다.

## 확인한 기존 코드와 수정 위치

| 파일 | 확인한 역할 및 작업 |
| --- | --- |
| `components/deferred-dashboard-charts.tsx` | 실제 대상 호출부. 현재 `<SectorSentimentChart showProvisionalNotice={false}/>`를 렌더링한다. 여기에서만 호버 연동을 명시적으로 활성화하는 방법을 우선한다. |
| `components/sector-sentiment-chart.tsx` | `dateAxis=embeddedMarket&&Boolean(onInspectPoint)`로 날짜 연동이 비교 차트에 한정된다. `ChartInspectionObserver`, `MarketHoverAxisDate`, `MarketHoverAxisTick`, Tooltip cursor, activeDot, held pointer 및 release 처리는 이미 있다. |
| 같은 파일의 `latestSectorRow` / `legendSeries` / 범례 출력 | 현재 11개 점수와 점수 색상은 `latestSectorRow`에 고정된다. 표시할 row만 선택 날짜에 연결하고, 정렬과 최초 최고점 섹터 자동 선택은 최신 row 기준으로 유지한다. |
| `components/chart-inspection-observer.tsx` | `ChartInspectionObserver`와 `createChartInspectionStore`가 실제로 정의된 파일이다. 별도 `lib/chart-inspection-store.mjs`는 없다. effect 이후 알림과 기존 store를 재사용한다. |
| `app/fear-greed/usa/cnn-panel.tsx` | 미국 공탐 기준. store 생성, 기간 전환 reset, 날짜 인덱스, 선택 점수 및 비교 차트 연결을 참고한다. |
| `app/market-fear-greed-chart.tsx` / `components/market-hover-axis-date.tsx` | 기존 inspection 계약과 날짜 표시·겹친 tick 숨김을 참고한다. 미국 차트 자체의 동작을 바꾸지 않는다. |
| `components/theme-sentiment-dashboard-chart.tsx` | 같은 차트의 테마 호출부다. 이번 기능을 전파하지 않는다. |

## 구현 순서

1. 실제 대상 호출부와 위 파일만 먼저 읽고 수정 범위를 확정한다. 이슈 #2028의 공통 차트 개편을 병합하거나 대신 수행하지 않는다.
2. 대시보드 섹터 카드에만 적용되는 명시적 opt-in을 추가하거나 동등한 기존 전달 경로를 활용한다. 기본값은 기존 동작을 보존한다. `embeddedMarket`를 강제로 켜서 기능을 적용하지 않는다. 이는 높이·축 폭·폰트·기간 처리까지 바꾸기 때문이다.
3. 기존 observer/store와 callback을 연결한다. Recharts Tooltip 렌더 중 부모 setState를 호출하지 않는다. 기존 observer의 effect 이후 알림 방식을 유지한다. 가능하면 점수 범례만 store를 구독하도록 하여 포인터 이동마다 차트 전체의 데이터·선택 상태가 재생성되지 않게 한다. 신규 범용 inspection 엔진이나 이벤트 체계는 만들지 않는다.
4. 선택 날짜를 `visibleRows`의 **실제 동일 날짜 row**에 매핑한다. 점수 표시는 원본 섹터 ID 값에서 가져오며 `__solid`/`__dash` 분할 선 값을 중복 집계하지 않는다. 선 표시 여부와 무관하게 하단 11개 점수는 같은 날짜를 사용한다.
5. 선택이 없으면 `latestSectorRow`를 표시한다. 선택한 row의 특정 섹터가 결측이면 그 섹터만 기존 결측 표시 `—`를 사용한다. 그 섹터만 최신 값이나 전일 값으로 대체하지 않는다. `0`/`100`을 유효값으로 유지하고 null/undefined/NaN을 점수로 만들지 않는다. 숫자 반올림과 `scoreBand` 색상도 **같은 표시 row의 원래 값**에서 산출한다.
6. 범례의 순서와 최초 자동 선택은 계속 최신 점수 기준이다. 과거 날짜 호버로 순서가 바뀌거나 사용자가 켜고 끈 섹터가 자동 재선택되어서는 안 된다.
7. 세로 점선·선택 포인트·날짜 표시를 기존 미국 방식으로 연결한다. 기존 일반 Tooltip/held tooltip과 새 날짜 표시가 동시에 중복 노출되지 않게 한다. 날짜 겹침 처리는 기존 helper를 활용한다. 대시보드의 현재 축 위치·축 폭·그래프 높이·기존 tick 폰트와 여백을 미국 비교 차트의 작은 레이아웃으로 일괄 변경하지 않는다. 공용 날짜 tick에 호환 옵션이 꼭 필요하면 기존 기본값을 보존하는 최소 변경만 한다.
8. 마우스 이탈, pointer up/cancel/lost capture, 창 blur, 기간 변경 및 섹터 선택 변경 시 inspection/held 상태를 정리하여 최신 표시로 복원한다. 입력 history가 갱신되어 선택 날짜가 더 이상 없을 때도 정리한다. 매 렌더마다 새로 만들어지는 rows 배열을 effect 의존성으로 삼아 호버가 즉시 초기화되는 루프를 만들지 않는다.
9. 모바일의 기존 누르기·이동·해제 및 세로 스크롤을 보존한다. 기존 pointer capture와 sourceCapabilities 처리를 재사용하고 새 전역 touch 차단을 추가하지 않는다.

## 보존 범위

- 최저·최고 점의 계산 입력, 표시 조건, 점·라벨·색상 및 기존 단일 선 선택 조건을 보존한다. 호버 날짜를 extrema 계산 입력으로 바꾸지 않는다.
- 카드 크기·배치·색상·기간 버튼·최신 기준 정렬·최초 자동 선택·수동 토글·aria-pressed·링크를 유지한다.
- 테마 카드, 미국 공탐의 기존 섹터 비교 및 다른 호출부는 opt-in하지 않은 상태에서 기존과 같아야 한다.
- 산식·비중·수집 주기·공급자·DB/API 계약·운영 PC·Controller·Runner·Task·새 Workflow를 변경하지 않는다. 새로운 설명 문구·툴팁 UI·디자인 개편·추가 승인 절차를 만들지 않는다.

## 시험과 실제 검증

구현한 코드가 실제 사용하는 선별 로직을 시험한다. 필요하면 작은 순수 함수를 추출하되 테스트용으로 같은 로직을 복제하거나 별도 프레임워크를 추가하지 않는다.

| 경우 | 기대 결과 |
| --- | --- |
| A/B 날짜마다 값이 다른 11개 섹터 | 호버 날짜·점선·포인트와 11개 범례 값/색상이 해당 row와 일치한다. 정렬은 최신 기준으로 고정된다. |
| 선택 날짜에서 일부 값만 결측, 0/100 포함 | 결측은 `—`, 0/100은 정상 숫자다. 다른 날짜 값으로 보충하지 않는다. |
| 마우스 이동 후 이탈·blur, pointer cancel/lost capture | inspection 잔상이 사라지고 11개 값은 최신 row로 복원된다. |
| 기간 전환·섹터 토글·선택 날짜가 사라지는 데이터 갱신 | 이전 inspection이 남지 않고 수동 선택 및 기존 자동 선택 규칙이 유지된다. |
| 최저·최고 및 확정/잠정 분할 선 | 기존 극값·연결 방식이 보존되고 동일 섹터가 중복 집계되지 않는다. |
| 테마 및 미국 비교 차트 | 기존 호버·날짜 연동·툴팁·모바일 동작에 회귀가 없다. |

우선 기존 관련 시험을 확장·재사용한다. 기존 소스 정규식이 정당한 구조 변경 때문에 바뀌면 행동을 검증하는 시험으로 보강하고, 단순 삭제나 기대값 완화로 통과시키지 않는다.

```text
node --test tests/sector-dashboard-compact-legend-r1.test.mjs tests/sector-theme-tooltip-parity-r1.test.mjs tests/market-hover-axis-date-r1.test.mjs tests/us-market-inspection-r1.test.mjs tests/chart-extrema.test.mjs tests/sector-mobile-screenshot-parity-r1.test.mjs
npm run typecheck
```

새로 작성한 관련 시험도 함께 실행하고 변경 TS/TSX 파일의 기존 ESLint 경로를 사용한다. 기존 `npm test`는 build와 전체 테스트를 실행하므로 위 집중 시험의 대체 명령인 것처럼 반복 실행하지 않는다. 정확한 PR HEAD의 기존 필수 CI는 그대로 확인한다.

실제 UI는 홈 `/`에서 섹터 카드가 지연 로드된 뒤 확인한다. PC 약 1440×900, 모바일 약 390×844에서 날짜가 다른 2개 이상 지점을 이동/누름·해제하고, `/api/sector-fear-greed`의 실제 history에서 같은 날짜의 11개 값을 대조한다. 테스트 fixture만으로 공개 데이터 검증을 대신하지 않는다. 이탈 복원·기간 전환·수동 토글·극값 유지·날짜 라벨 겹침·추가 툴팁 미노출도 확인한다. 테마 카드와 `/fear-greed/usa/`의 기존 비교 차트를 함께 확인한다. PC와 모바일의 좌표·스크린샷은 실제 렌더링 후 확보한다.

## PR부터 실제 완료까지

1. 이 전용 브랜치에 관련 파일만 명시적으로 stage/commit/push한다. 기존 PR이 생겼으면 같은 PR을 보완하고, 없으면 한국어 제목·본문의 Draft PR을 생성한다.
2. 전체 diff 범위와 정확한 HEAD의 필수 CI를 확인한다. 요청 범위의 구현 담당자가 정상 병합과 기존 공식 Cloudflare 자동배포 결과 회수까지 이어간다. 작업자 이름을 이유로 검수자 인계·새 Owner 승인을 강제하지 않는다. 보호 우회·강제 병합은 하지 않는다.
3. 현재 실제 배포 연결을 확인하고 기존 공식 경로만 사용한다. 새 Workflow나 임의 배포 명령을 추가하지 않는다. 관련 없는 PC 상태나 다른 이슈를 배포 선행조건으로 만들지 않는다.
4. 배포 SHA/배포 결과와 **실제 공개 화면의 호버·11개 값 연동**을 분리해서 기록한다. merge/CI/HTTP 200만으로 완료 처리하지 않는다. 도구 제약은 해당 검증 범위의 AUTOMATION_BLOCKED로만 구분한다.
5. #2335에 변경 파일, source/merge SHA, 실행한 시험과 CI 링크, 배포 링크, 실제 PC/모바일 검증 결과를 짧게 남긴다. 목표 동작과 회귀 검증까지 확인되면 체크리스트를 갱신하고 종결한다. 근거 없는 진행률은 만들지 않는다.

**이번 지시문 등록 상태:** 문서만 반영. 제품 구현·시험 실행·PR·병합·배포·공개 UI 검증은 미실행이다.
