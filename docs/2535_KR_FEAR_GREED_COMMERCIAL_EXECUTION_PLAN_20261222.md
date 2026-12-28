# 한국 시장 공포탐욕지수 상업용 데이터 전환 및 코스피·코스닥 개별 지표 구축 작업 계획서 (#2535)

> 문서 작성일: 2026-12-22 KST
> 최신 상태(2026-12-28): 한국 종합·코스피·코스닥·코넥스 네 지수의 Native 계산·저장·공개 API 및 대시보드 실측 완료. 국가 종합은 KOSPI 별칭을 폐기하고 전일 시가총액 가중 R1로 전환했다. 정본은 [국가 종합 R1 및 최종 증거](2535_KOREA_NATIONAL_MARKET_R1_20261228.md). 아래 단계·과거 모델 문구는 당시 작업 기록이며 현행 계약을 대체하지 않는다.

## 1. 개요 및 고정 기준

| 항목 | 확정 값 |
| --- | --- |
| 이슈 | [`ansqhd5774-Choi/zgmini#2535`](https://github.com/ansqhd5774-Choi/zgmini/issues/2535) |
| 전용 브랜치 | [`feat/2535-kr-fear-greed-commercial-data-20261222`](https://github.com/ansqhd5774-Choi/zgmini/tree/feat/2535-kr-fear-greed-commercial-data-20261222) |
| 기준 `main` SHA | `69574b38462ba2132321eb63f104ea6c1ad2e6fb` |
| 목표 | 상업적 이용 불가 한국 공탐 원천 자료 전량 제거 및 무료 상업용 자료 대체. 한국 종합 공탐 유지, 코스피·코스닥 개별 점수와 기존 차트 연결. 기존 UI/색상/게이지/토글/기간/레이아웃 무변경. |
| 지침 정본 | [`AGENTS.md`](../AGENTS.md), [`docs/API_SOURCE_RIGHTS_REGISTRY.md`](./API_SOURCE_RIGHTS_REGISTRY.md), [`docs/CLINE_GLOBAL_RULES.md`](./CLINE_GLOBAL_RULES.md) |
| 원칙 | 기존 무료 실행 경로와 수집기/SQLite Writer·Reader 재사용. 새 전역 Gate/유료 도구 금지. |

## 2. 사전 확인된 현행 코드·저장·권리 구조 (M1 시작점)

### 2.1 수집 공급자 (`worker/korea-rev7-provider.mjs`)
- **KRX Open API** (`https://data-dbg.krx.co.kr/svc/apis/`):
  - `idx/kospi_dd_trd` (코스피 지수)
  - `idx/bon_dd_trd` (KTB 지수 / 국고채프라임지수)
  - `idx/drvprod_dd_trd` (코스피 200 변동성지수)
  - `sto/stk_bydd_trd` (유가증권 종목별 시세)
  - `drv/opt_bydd_trd` (코스피200 옵션)
  - 코드상 `researchOnly: true, productionEligible: false` 명시.
- **한국은행 ECOS** (`https://ecos.bok.or.kr/api/`):
  - 통계표 `817Y002`: `010300000` (AA- 3년), `010320000` (BBB- 3년).

### 2.2 엔진·저장·게시·투영
- 산출 엔진: `worker/korea-rev7-engine.mjs` (7개 신호 1/7 동일가중, 504관측 정규화 창)
- 로컬 계산/수집: `scripts/pc-writer/korea.mjs` (`1030 <= dates.length <= 2000`, `REV7_VERSION` 일치 검사)
- 게시/Readback 검증: `scripts/pc-writer/korea-publication.mjs` (`ON CONFLICT(date) DO NOTHING`, 기존 날짜 불변, readback 검증)
- D1/백필/갱신: `worker/korea-rev7-d1.mjs`, `worker/korea-rev7-backfill.mjs`, `worker/korea-rev7-refresh.mjs`
- 공개 투영: `worker/projection-builders/koreaFearGreed.mjs` (7개 신호: `momentum`, `strength`, `breadth`, `putCall`, `volatility`, `safeHaven`, `junkBond`, `PUBLIC_HISTORY_LIMIT=270`)
- 현행 테이블: `kfg_rev7_market_dates`, `kfg_rev7_kospi_rows`, `kfg_rev7_daily_series`, `kfg_rev7_snapshots`

### 2.3 화면 (`app/fear-greed/korea/page.tsx` 및 기존 데이터 패널)
- 경로: `https://zgmini.kr/fear-greed/korea/`
- 본문 하단 출처 표기 및 안내 문구는 현재 KRX 통계정보 / 한국은행 ECOS 기준이므로, 실제 데이터 전환 완료 시 권리·출처 표기만 사실에 맞게 동기화하되 레이아웃·색상·게이지·토글·기간 UI는 변경하지 않는다.

## 3. 확보 API 6종 및 M3 최우선 실측 체크리스트

### 3.1 사전 확보 API (사용자 확보 확인, 실제 호출 미검증)
1. 지수시세정보
2. 주식시세정보
3. KRX상장종목정보
4. 증권상품시세정보
5. 금융투자협회종합통계정보
6. 공시정보

- 공공누리 1유형 / CC BY-SA 적용 자료는 **출처 및 해당 라이선스 표기 준수** 하에 상업 이용 허용으로 분류한다.
- **API 키/토큰 공개·커밋·로그 출력 절대 금지.**

### 3.2 M3 최우선 확인 4항목
1. **일일 트래픽 한도 vs 전 종목 호출량**: 코스피+코스닥 전 종목(~2,500개)의 시세·52주 신고가/신저가·등락폭 조회 시 페이지네이션 포함 실제 호출 건수가 일일 무료 한도를 초과하지 않는지 검증한다.
2. **전영업일 종가(T+1) 제공 지연 시점**: 기준일·제공 시각·영업일 지연을 실측하고 실시간으로 오표기하지 않는다.
3. **과거 백필 가능 연수**: 상단 1년 차트 및 3개월/6개월/1년 변화량 공백 방지를 위한 최소 1년+ 과거 데이터와, 기존 504관측 정규화 기준창(및 `dates.length` 요건) 충족 여부를 확인한다.
4. **VKOSPI / 풋콜 / 국채 / 신용스프레드 직접 대체 가능 여부**: 직접 대체 가능한 공식 상업용 자료를 우선 조사하고, 대리지표는 검증 전 채택 금지한다.

## 4. 작업 계획 및 진행원장 (M0~M10)

| 단계 | 완료 조건 | 비중 | 진행률 | 실전 가드레일 |
| --- | --- | ---: | ---: | --- |
| M0 | 이슈·전용 브랜치·계획·검증 경로·지시문 등록 | 5% | 100% | 본 문서 및 `#2535` 본문·댓글 반영 완료 |
| M1 | 한국 공탐 실제 원천 URL·수집/저장/계산/게시 경로 및 미국 산식 조사 | 10% | 100% | §2 파일 목록을 출발점으로 전수 감사 및 미국 산식 대조 |
| M2 | 이용권 대장 대조, 제한 자료 전수 식별, 허용 대체 공급원 확정 | 10% | 100% | `docs/API_SOURCE_RIGHTS_REGISTRY.md` 기준 분류(거절/미확인 재문의 금지) |
| M3 | API 실제 호출, 필드·단위·발표일·과거 범위·한도 검증 | 10% | 100% | §3.2 4항목 최우선 실측; 미달 시 즉시 STOP 보고 |
| M4 | 제한 수집 경로 제거, 기존 수집기에 허용 자료 연결 | 15% | 100% | 제한 원천 활성 의존성 0건; `researchOnly` 플래그 사실 기반 갱신 |
| M5 | SQLite Writer/Reader 재사용, 제한 이력 활성 사용 제거 및 허용 자료 재구축, 정상 이력 보존 | 10% | 100% | **스키마 가드레일**: 기존 PC SQLite 테이블 스키마 변경 시 Native Core B 설치가 `WRITER_NATIVE_DATA_CONTRACT_CHANGE_USE_MAINTENANCE`로 차단되므로 기존 테이블/private kind 재사용 우선 검토 |
| M6 | 기존 종합 공탐 산식 최대 보존, 필요한 대체만 검증 | 10% | 100% | 기존 공식/미국 구조 확인 전 임의 가중치 변경 금지 |
| M7 | 코스피·코스닥 개별 공탐 및 저장/API 계약 연결 | 10% | 100% | 시장별 원자료·계산·결측 상태 분리 검증 |
| M8 | 실제 이력 백테스트, 결측·중복·단위·시점·저장·회귀시험 | 10% | 0% | 0/null/missing 구분, 유효 성공+비정상 거부 결과 기반 회귀시험 |
| M9 | 기존 UI 데이터 연결, PC/모바일 Chromium 실측 | 5% | 0% | 기존 UI 변경 금지. 대표 모바일(`390`)·데스크톱(`1280`) 필수 실측, 필요 시 `320/375/430/540/1440` 확장 검증 |
| M10 | 영향 범위 기존 CI exact Head PASS, PR 병합, Cloudflare 및 실제 운영 검증, 종결 | 5% | 0% | Source/CI/배포/설치/자동실행/실API·UI 각각 분리 증거 기록 |

- **전체 진행률**: **80%** (계획 가중치 기준).

## 5. 검증된 작업·실행·배포 경로 (Verified Paths)

### 경로 A — 로컬 격리 워크트리 개발·검증 (권장 기본)
- 운영 체크아웃(`E:\ZGmini\VScode\zgmini`) 및 보호 경로(`E:\ZGmini\automation\pc-control`, `pc-maintenance`, `pc-watchdog`, `shared-ops-8074`, `data\pc-writer`)를 수정하지 않는 외부 워크트리에서 `feat/2535-kr-fear-greed-commercial-data-20261222`를 작업한다.
- 실행 도구 절대 경로:
  - Node: `E:\ZGmini\runtime\node.exe`
  - Git: `C:\Program Files\Git\cmd\git.exe`
  - GitHub CLI: `C:\Program Files\GitHub CLI\gh.exe`
- 로컬 검증 명령:
  - 관련 테스트: `E:\ZGmini\runtime\node.exe --test <관련 테스트 파일들>`
  - 품질 검사: `npm run lint`, `npm run typecheck`, `npm run build`
- PowerShell 5.1 규칙: `$ErrorActionPreference = 'Continue'`, `$LASTEXITCODE -ne 0`으로 실패 판정, `&&`/`||` 금지, `gh --body-file`은 UTF-8 no-BOM 사용.

### 경로 B — 원격 격리 개발 검증·푸시 (`zgmini-pc-control` `pc-job`, Live Controller `231819af`)
- **`cline-development-isolated-publish`**: `codex/*`·`fix/*`·`feat/*` 브랜치를 허용한다 (`node --test` `PASS` 시에만 커밋·푸시; `main`/`master`/`--force`/임의 `merge`·`rebase` 금지, 필수 추가 필드 `commitMessage` 단일 행 4~200자).
- **`cline-development-isolated-verify` (브랜치명 주의)**:
  - 현재 `zgmini-pc-control`의 `controller/cline-development-request-contract.mjs` (`DEVELOPMENT_BRANCH`)는 **`codex/*`·`fix/*`만 허용**한다.
  - 따라서 원격 GPT가 `isolated-verify`를 호출해야 하는 경우, `feat/2535-kr-fear-greed-commercial-data-20261222`에서는 `UNAPPROVED_TARGET_BRANCH`로 차단된다.
  - 대응 방법: (1) 로컬(경로 A) 및 GitHub PR CI(경로 C)로 검증하거나, (2) 원격 `isolated-verify`가 필수일 때만 `codex/2535-kr-fear-greed-commercial-data-20261222` 보조 브랜치를 사용한다.

### 경로 C — GitHub PR 병렬 CI 검증 (exact-HEAD)
- `Node.js CI / check`: `lint_typecheck` + `build_bundle` + `regression_tests` 3-shard 병렬 실행
- `Economic Earnings Footer Readonly / chromium-readonly`: `earnings-footer-css` + `dashboard-density` 병렬 실행
- `CodeQL`, `Source Secret Scan` 등 PR 필수 체크 전부 `SUCCESS` 확인 (최신 Head 기준).

### 경로 D — `main` 병합 및 실제 운영 반영·검증
1. Draft PR 생성 → 코드/CI 확인 후 Ready 전환 → `main` squash 병합.
2. Cloudflare Pages/Worker 자동 배포 결과 확인.
3. PC Writer 코드(`scripts/pc-writer/*`, `worker/*` 등 Core 포함 파일)가 변경된 경우:
   - `zgmini-pc-control`의 정규 **Native Core B 설치** 절차(`docs/operations/immutable-core-release.md`, 64자 SHA-256, 릴리스 등록 PR → 사전 검증 `pc-job` → 설치 요청 `pc-job`)를 사용한다.
   - 설치 후 운영 PC `shared-ops-pc-watcher.mjs`의 `ZGMINI-PC-Local-Core` Idle 1회 자동 실행 결과로 SQLite / D1 / 공개 API / `https://zgmini.kr/fear-greed/korea/` 실측을 확인한다.
   - `#8074` 공통 최신 정보 창구를 우선 조회하되 `tools/shared-ops-*` 및 워처 설정은 절대 수정하지 않는다.
   - 정규 수집 주기를 짧게(예: 5분) 변경하지 않는다.

## 6. 복사·전달용 작업 지시문 (표준 작업자 프롬프트)

```text
대상: ansqhd5774-Choi/zgmini #2535
작업 제목: 한국 시장 공포탐욕지수 상업용 데이터 전환 및 코스피·코스닥 개별 지표 구축
전용 브랜치: feat/2535-kr-fear-greed-commercial-data-20261222
기준 main SHA: 69574b38462ba2132321eb63f104ea6c1ad2e6fb
계획서 정본: docs/2535_KR_FEAR_GREED_COMMERCIAL_EXECUTION_PLAN_20261222.md

[사전 확인된 현행 파일·구조 (M1 출발점)]
- 수집 공급자: worker/korea-rev7-provider.mjs
  - KRX Open API (https://data-dbg.krx.co.kr/svc/apis/): idx/kospi_dd_trd, idx/bon_dd_trd, idx/drvprod_dd_trd, sto/stk_bydd_trd, drv/opt_bydd_trd (researchOnly: true, productionEligible: false)
  - BOK ECOS (https://ecos.bok.or.kr/api/): 통계표 817Y002 (010300000 AA- 3년, 010320000 BBB- 3년)
- 엔진/저장/게시/투영: worker/korea-rev7-engine.mjs, scripts/pc-writer/korea.mjs, scripts/pc-writer/korea-publication.mjs, worker/korea-rev7-d1.mjs, worker/korea-rev7-backfill.mjs, worker/korea-rev7-refresh.mjs, worker/projection-builders/koreaFearGreed.mjs
- 현행 테이블/창: kfg_rev7_market_dates, kfg_rev7_kospi_rows, kfg_rev7_daily_series, kfg_rev7_snapshots (1030<=dates.length<=2000, 7신호 1/7 동일가중, 504관측 정규화 창, ON CONFLICT(date) DO NOTHING readback)
- 화면: app/fear-greed/korea/page.tsx (https://zgmini.kr/fear-greed/korea/)
- 사전 확보 API 6종(실호출 미검증): 지수시세정보, 주식시세정보, KRX상장종목정보, 증권상품시세정보, 금융투자협회종합통계정보, 공시정보

[단계별 수행 순서 M1~M10]
1. M1: 현행 한국 공탐 원천 URL·수집/저장/계산/게시 경로 및 미국 공탐 산식 전수 조사.
2. M2: docs/API_SOURCE_RIGHTS_REGISTRY.md 대조, 제한 자료 전수 식별, 허용 대체 공급원 확정(공공누리 1/CC BY-SA 출처·라이선스 준수 분류).
3. M3: 확보 API 6종 실제 호출 검증. 아래 4항목을 최우선 실측한다:
   (a) 일일 트래픽 한도 vs 코스피+코스닥 전 종목(~2,500개) 페이지네이션 호출량
   (b) 전영업일 종가(T+1) 제공 지연 시점 (실시간 오표기 금지)
   (c) 과거 백필 가능 연수(최소 1년+ 차트/3M·6M·1Y 변화량 및 504관측 기준창 충족 여부)
   (d) VKOSPI/풋콜/국채/신용스프레드 직접 대체 가능 여부(검증 전 대리지표 채택 금지)
4. M4: 제한 수집 경로 활성 의존성 전량 제거 및 기존 수집기에 허용 자료 연결.
5. M5: SQLite Writer/Reader 재사용, 제한 이력 활성 사용 제거·허용 자료 재구축·정상 이력 보존(기존 PC SQLite 테이블 스키마 변경 금지 원칙 우선, 필요 시 기존 테이블/private kind 재사용).
6. M6: 기존 종합 공탐 산식 최대 보존, 필요한 대체만 검증(임의 가중치 변경 금지).
7. M7: 코스피·코스닥 개별 공탐 및 저장/API 계약 연결.
8. M8: 실제 이력 백테스트, 결측·중복·단위·시점·저장·결과 기반 회귀시험(유효 성공+비정상 거부).
9. M9: 기존 UI 데이터 연결(레이아웃/색상/게이지/토글/기간 변경 금지) 및 Chromium 실측(대표 390/1280 필수, 필요 시 320/375/430/540/1440 확장).
10. M10: PR exact-HEAD 필수 CI(Node.js CI / check, chromium-readonly, CodeQL, Source Secret Scan) 전부 PASS → Ready/squash 병합 → Cloudflare 배포 확인 → PC Writer 변경 시 zgmini-pc-control 정규 Native Core B 설치(64자 SHA-256) 및 Idle 1회 자동 실행 후 SQLite/D1/API/라이브 화면 실측 → #2535 종결.

[검증된 작업·실행·배포 경로]
- 경로 A(권장 기본): 운영 체크아웃 외부 격리 워크트리 + E:\ZGmini\runtime\node.exe --test / lint / typecheck / build.
- 경로 B(원격 pc-job, Live Controller 231819af):
  - cline-development-isolated-publish: feat/* 포함 허용(node --test PASS 시에만 커밋·푸시, commitMessage 단일 행 4~200자).
  - cline-development-isolated-verify: codex/*·fix/*만 허용되므로 feat/2535-...에서 UNAPPROVED_TARGET_BRANCH 발생 주의(로컬/CI 검증 또는 필요 시 codex/2535-... 보조 브랜치 사용).
- 경로 C: GitHub PR 병렬 CI exact-HEAD PASS.
- 경로 D: main 병합 + Cloudflare 배포 + 필요 시 zgmini-pc-control 정규 Native Core B 설치 및 #8074 조회(수정 금지).

[절대 금지 / 운영 환경 규칙]
- 운영 체크아웃(E:\ZGmini\VScode\zgmini) 및 보호 경로(E:\ZGmini\automation\pc-control, pc-maintenance, pc-watchdog, shared-ops-8074, data\pc-writer) 직접 수정 금지.
- 기존 UI/색상/게이지/토글/기간/레이아웃 변경 금지, 무관 DB 초기화 금지, 정규 수집 주기 단축(예: 5분) 금지.
- API 키/토큰 출력·커밋 금지, 발표 전 자료 사용 금지, 0/null/missing 혼동 금지, 일간 지연의 실시간 오표기 금지.
- PowerShell 5.1: $ErrorActionPreference='Continue', $LASTEXITCODE 확인, &&/|| 금지, gh --body-file UTF-8 no-BOM, 절대 경로 사용.
- Source/CI 통과를 운영 완료로 혼동 보고하지 말고 코드/시험/CI/병합/배포/설치/실운영을 각각 구분 보고할 것.

[STOP 조건]
- 필수 상업용 원천 자료 부족으로 사용자의 추가 API 신청이 필요한 경우
- 일일 트래픽 한도 초과 또는 과거 백필 범위가 1년 미만·504관측 미달로 확인된 경우
- 기존 PC SQLite 테이블 스키마 변경이 불가피하여 Maintenance 경로가 필요한 경우(WRITER_NATIVE_DATA_CONTRACT_CHANGE_USE_MAINTENANCE)
- 동일 명령·동일 오류가 2회 연속 재현되는 경우

[보고 형식]
각 단계 완료 시 실제 관측값으로 보고:
- 단계 / 진행률(누적 %) / 상태(PASS|BLOCKED|STOP)
- 브랜치·HEAD SHA / 수정 파일 목록 / 시험 결과 / CI Run / PR·설치 요청 ID
- 장애·미검증 항목 및 다음 단계
```


## M1 원본 조사 기록 — 2026-12-22
- 조사 기준 HEAD c39d7a084dc85b523c1dc6d45915c9ca39982237, main 69574b38462ba2132321eb63f104ea6c1ad2e6fb. 기능 변경 없음.
- provider 0a68d843: 정상 거래일 KRX 5회+ECOS 2회. KOSPI close, VKOSPI close, KTB total return, prime total return(보조), KOSPI 종목 OHLC 중 H/L/C 및 등락액·거래량, 표준 KOSPI200 옵션 PUT/CALL 거래량, ECOS AA-/BBB- 3년. KOSDAQ 원천 없음. ECOS exact TIME 실패 시 첫 행 fallback 존재, 향후 날짜 검증 필요.
- engine 89c9aac: momentum close/SMA125-1; strength 이전 251관측 high/low 비교 신고가-신저가; breadth 상승-하락 거래량 EMA19-EMA39 누적; putCall SMA5; volatility VKOSPI/SMA50-1; safeHaven 주식-국채 20관측 수익률; junkBond BBB--AA-. 504 유효 관측 sample Z/CDF, 역방향 3종, 7개 모두 READY 필요. 1030~2000일 저장 입력 계약 유지.
- 실제 SQLite 경로 확인: local-cycle -> collect-local --korea -> refreshKoreaRev7(maxDates=1,deferCalculation=true) -> Rev7D1Store(history.sqlite); run-local -> calculateKorea(local query) -> saveSnapshot -> projection(history) -> core 공개 snapshot. korea.mjs는 D1형 인터페이스지만 실제 local history 사용. 기존 refresh 18시 당일 선택은 T+1 신규 공급자에 그대로 사용 불가. 기존 date PK/immutable insert 충돌은 M5에서 검토.
- UI: korea-funds-store.ts -> /api/indicators/korea-funds -> KoreanCountryCard; 기존 projection 270개, 연구 플래그 유지. 현재 브랜치 UI 개별 시장 연결 및 API 라우팅 세부 추적 잔여.
- 미국 개별 GF 원본 lib/etf-market-fear-greed-gf-r1.mjs 2cee22dd: 7개 ETF 신호 15/10/20/15/20/10/10, F 90%+credit 10%, 252 prior 및 63/252 rank+robust logistic, 250 공개 이력. ETF cycle -> stored history -> 시장별 D1 key -> reader/selector. 한국에 미국 가중치 이식 금지.
- M1 부분 진행: 원천/산식/로컬 수집저장 경로 확인, 공개 라우팅 및 미국 종합/개별 활성 계약 추가 추적 잔여. M1 60% (5개 조사 영역 중 원천·한국 산식·로컬 저장 3개 완료), 누적 11%. M2~M10 미착수. 실제 API 호출/시험/CI/운영 변경 없음.
- 다음: 공개 API 라우팅 및 UI 토글 실코드, 미국 종합/개별 활성 reader 계약 확인 후 M1 완료 판정. 이후 이용권 대장 및 공식 공급자 대체표.


## M1 잔여 조사 — 2026-12-22
- 기준 HEAD 8472c52a2f1b74345eef4476682440e9b1cd740e; main 69574b38462ba2132321eb63f104ea6c1ad2e6fb. AGENTS.md 기존 규칙 적용, 변경 없음.
- worker/index.ts:114 -> koreaFunds; projection-runtime-r52.mjs 동일 공개 route 매핑. korea-funds.mjs 기존 snapshot reader, GET only, query 거부, 270개, KRX/ECOS attribution. app/korea-composite-view.tsx:346,357 PC/모바일 코스피·코스닥 버튼 disabled 및 점수 — 확인. app/korea-funds-store.ts 기존 API 소비.
- 미국 3개 app/api/fear-greed/{nasdaq,dow,russell}/route.ts 모두 readPreferredEtfScore 사용. observations/route.ts CNN 저장 원장 조회, 공급자 호출 없음. cnn-panel.tsx:573~584 READY/revision 확인 후 토글 활성화. 한국 별도 Next route 추정 경로 404, worker route 확인됨. 실제 운영 배포 라우팅 및 실데이터는 M9/M10 검증 대상.
- M1 소스 조사 완료, 누적 15%. M2 다음: 이용권 대장 및 기존 FSC 수집 모듈 확인, 6개 제한 의존성별 직접 대체 자료 검증. 기능 코드/시험/CI/운영 변경 없음.


## M2 중간 검증 — 2026-12-22
- 신규 파생상품 API 신청 정보 확보. 공식 가이드 3/10/13~15쪽 확인: 상업 이용 허용, T+1 13시 이후, 옵션 상품명/거래량/종목코드, 최대 10000행/페이지. 예제 24242행은 3페이지, 1030일 동일 규모 가정 3090회(실측 아님).
- 이용권 대장 커밋 0a1c40a8c762a6e61277949b3da59a0bfae85e5c. 기존 7개 FSC 신청 확보. KRX 6종 중 4종 명세 후보 확인, VKOSPI 및 KTB 총수익지수 정확한 반환 종목 미확인. 옵션 PUT/CALL 실제 범위 및 1030일 이력 미검증.
- M2 BLOCKED: 승인된 비밀키 사용 실행 경로에서 실제 호출 증거 미확보. 누적 확정 15% 유지. M3 미착수. 기능 코드/시험/CI/운영 변경 없음. 다음: 기존 승인 읽기 전용 실행 경로에서 지수/옵션/과거 날짜 검증. 인증키 공개 기록 금지.

- 정정: M2 IN_PROGRESS. 실제 HTTP 호출 미실행은 장애가 아니며 확인된 외부 장애 없음. 이전 BLOCKED 판정 철회. 누적 15% 유지.

## M3 FSC 검증 구현
- 11f9d8ce: 읽기 전용 지수/옵션 페이지 및 이력 검증 함수.
- bbc4c620: 회귀시험 11개 추가, 실행 미확인.
- 63ce9ff9: 기존 loadLocalProviders 연결. 운영 쓰기/게시 없음.
- 실제 HTTP 실행 및 반환 종목 확인 미실행. M2 IN_PROGRESS, 누적 15%. 다음: 실제 시험 실행 및 승인된 HTTP 실행 경로 확인.

## M3 CI 검증 증거
- Draft PR #2544, tested head 2a231918717fb0a228f75e1f175db96d123d9c10.
- Node CI 50991726238: 6/6 jobs success. Job 157423635319 original logs confirm all 11 FSC tests PASS.
- Controller main config/operations.json and controller/operations.mjs reviewed: no generic FSC authenticated HTTP probe operation identified. Existing provider-activity-runtime-readonly inspects stored activity, not a new request. No authorization bypass attempted.
- Live FSC calls not executed; M2 IN_PROGRESS, cumulative 15%. No operational writes.

## M3 isolated FSC entry
- 0c3c4d2: explicit --fsc-probe YYYYMMDD CLI before collectLocal, separate failure handling, no operational DB or publication path.
- af092de: two focused regression tests added; execution pending.
- Existing remote admission does not yet expose this CLI. No live call or install performed. Historical coverage arguments not yet wired to CLI. M2 IN_PROGRESS, cumulative 15%.


## M2/M3 단계 분류 정정 — 2026-12-22
- M2는 이용권 및 대체 공급원 확정, M3는 실제 호출·이력·한도 검증이다. 위 M3 구현 기록의 M2 상태 표기는 당시 오분류이며 M3 구현 증거로 해석한다.
- FSC 지수시세 공식 명세 https://www.data.go.kr/data/15094807/openapi.do : 2020-01-01 이후 제공 명시, T+1 13시 이후, 개발계정 10000, 무료. 실제 유효 관측치 및 호출량은 미검증.
- Source PR #2544, Controller PR #8296 모두 Draft 미병합 확인. Controller 신규 실행 경로는 M3의 보조 수단이며 필수 선행 조건이 아니다. 기존 승인 경로 우선, 보호 계약 우회 금지.
- M2/M3 IN_PROGRESS, M4 완료 증거 미확보, 확정 누적 15%. 다음: 기존 승인 실행 경로의 인증 HTTP 지원 여부 확인, 가능한 경로로 실측. 실제 호출·설치·운영 쓰기 없음.


### 2026-12-22 FSC B registration preflight evidence
- Source `29642dccc513997958b76c0730225c481cd47ace`; Controller `a3f3cc7820b800abc9aab1aad69b7f1c32788e5b`.
- Controller CI 12/12; FSC tests 12/12; run 51044957802: existing B staging and fixture host CAS plan PASS, isolated import PASS, 4 files / 7270 bytes.
- Manifest SHA256 `0d4791c4dfac8c1c67fc9b5a53ac77fdd717aa47199dfa28c63adbb2c742ed06`.
- Operational registration, Controller installation, live FSC calls and history coverage remain pending. M2/M3 IN_PROGRESS; weighted completion 15%. No operational writes or publication.


### 2026-12-22 — 운영 Source Bundle 등록
- #8318 SUCCEEDED / BUNDLE_REGISTERED / HOST_CAS_READBACK / FIRST_FAIL NONE. 공식 JSON 및 #8074 교차 확인. CAS 전후 해시 원문 미반환.
- Controller #8296 Head 422580110f23fc1aaf6a0d71a44e98701e59c11b CI 12/12 PASS. 병합 가능 상태 미충족. 설치 및 FSC 실호출 미실행.
- M2/M3 IN_PROGRESS, 전체 15% 유지.


### 2026-12-22 — Controller 설치 및 재현시험 정산
- Controller #8296 merged 5864daa8c6e7748146296cf900d00c01d9e0de0d; #8323, #8324, #8325 merged. FSC six-file atomic candidate be65b0ea2b102f481e461356ba400a07a1483bd4; hosted tests 12/12, approval preflight PASS.
- #8327 BLOCKED / UPDATE_VALIDATE_FAILED / RECEIVED; actual Controller 231819afa831308993ed3d521bf271cec881a669 unchanged; protected state UNVERIFIED. No duplicate effect submitted.
- #8270 official SUCCEEDED confirms prior selective overlay; #8252 handoff PASS identifies receiver 6478d1de779c1eab4a486fc73c62f91f757a4da2. Current receiver runtime file hashes not independently measured.
- #8329 head 69016b175323cf42cc08e03db6b51b0f00c70699, CI 6/6, run 51084842627: ORIGINAL_PASS and PREPARED_PASS using exact receiver source; raw manifest SHA256 1dd6af3e06b977d80ac6fe3af534c13b8b74818cf66235239ecb9c0dc109fd2d. Earlier selectiveSource/chatId incompatibility hypothesis withdrawn.
- #8074 snapshot 14:39:33Z Controller integrity 153/153, receiver LISTENING, active installs 0. Internal operational validation error not yet recovered. No new B, no FSC live HTTP, no publication. M2/M3 IN_PROGRESS; cumulative 15%. Next: existing read-only diagnostic path for actual receiver/updater validation evidence; correct proven mismatch only, then B and FSC live probe.

### 2026-12-22 — #8330 post-failure operating diagnosis
- Run 51085876279 JSON/TXT verified, request 25350000-2535-4e7c-9a51-202612220003. Observed 14:45:06Z: receiver 6478d1de integrity VERIFIED, Controller 231819a, lock false, recovery false, six runners online, HEALTHY. Operational writes/retries zero.
- ORPHAN_EXECUTION_LEDGER persists: four identical hashes to #8317. No direct #8327 exception evidence returned. No duplicate B submitted. M2/M3 IN_PROGRESS, 15%. Next: shared maintenance settlement and targeted validation error evidence, not another general inventory.

### 2026-12-22 — execution-source provenance correction
- #8324 merge lacks selective pin (404); #8325 merge contains it. Installed receiver 6478d1de verifyControllerExecutionSource reads pin at approval PR merge SHA; validateControllerSelectivePin requires matching approvalRef. Corrected both references to #8331, CI 4/4 PASS, merged 20728420ab8f2726c4bc1a1479e00ab0d57ecc6e. Both records verified at merge SHA; six payload hashes unchanged.
- New raw manifest SHA256 3d33d8ddc57727c16ac02b076b183e893bf93f400edf65cdc1583f80f3db8040. B #8333 submitted with required labels; receipt pending. Owner directed #8309 settlement not to be a prerequisite. M2/M3 remain IN_PROGRESS, 15%; next verify installation then live FSC probe and history.

### 2026-12-23 KST — Controller installation succeeded
- #8333 official JSON verified: SUCCEEDED / APPROVED_UPDATE_AND_DIAGNOSTIC_VERIFIED, target=actual be65b0ea2b102f481e461356ba400a07a1483bd4, protectedStateUnchanged=true, workflowEnabled=true, no recovery, idle wait 3915ms, retries 0.
- A #8335 submitted fsc-2535-isolated-probe, fixed registered source 29642dccc513997958b76c0730225c481cd47ace, observation date 20261221. Snapshot first to discover exact index names; history requests follow verified names. M2/M3 IN_PROGRESS, 15%, live result pending.

### 2026-12-23 — ordinary PC job route
- #8335 BLOCKED REQUEST_FIELDS. #8074 observation 2026-12-22T15:34:03.205Z confirms Watchdog 23b0e16, PID 28200, PAUSED, watchdogPredatesControllerInstall=true; installed Controller be65b0ea. Old common.mjs lacks FSC fields; new common.mjs accepts them. In-memory cache is the working diagnosis, not directly inspected.
- Owner directed existing ordinary pc-job route instead of Watchdog refresh. #8337 submitted with pc-job label, fresh request ID 25350000-2535-4e7c-9a51-202612220006, fixed source 29642dc, date 20261221. No Controller reinstall or Watchdog mutation. M2/M3 pending live evidence, 15%.

### 2026-12-23 — Controller lease clearance observed
- #8337 two LEASE_BUSY receipts, runs 51097766884 and 51097766827; no provider calls or writes. No forced lock deletion.
- #8339 run 51247653747 JSON/TXT independently read: PASS S6_PRE_DRAIN_INPUTS_OBSERVED_ONLY at 04:32:21Z; relatedLeaseCount=0, relatedLeasesAbsent=true, pendingWorkCount=0, inputClearAtObservation=true. Runner inventory unverified; historical owner not identified. Parallel generic intake TITLE_MISMATCH did not invalidate dedicated inventory PASS.
- #8340 fresh ordinary pc-job submitted after observed clearance, request 25350000-2535-4e7c-9a51-202612230002, source 29642dccc513997958b76c0730225c481cd47ace, date 20261221. Live result pending; M2/M3 IN_PROGRESS, cumulative 15%. Next: receipt and exact FSC index names, history coverage, quota and rights validation before M4.

### 2026-12-23 — FSC live probe execution PASS
- #8340 run 51248563117 seat 6 official JSON independently read: PASS, ALLOWLISTED_OPERATION_COMPLETED, actual Controller be65b0ea, 1.685s, operationalWrites=0, d1Writes=0. Stock 172, bond 3, derivative 328, options 4178. Public projection removes index names/values; protectedFieldCount=4403. Outer providerCalls=0 is not HTTP request accounting. Raw HTTP payload not recovered.
- Options putCount=0, callCount=0, ratio=null, unknown=[]; source summarizeOptions skips rows unless prdCtg exactly matches the literal. Actual category field/value not established. History coverage=[]; no 1030-day evidence or measured quota. M2/M3 IN_PROGRESS, 15%; M4 not started. Next: approved private evidence retrieval or bounded field projection; verify category and names before history and collector replacement.


### 2026-12-23 — FSC recovery installation and execution
- Controller approval PR #8348 merged at `9ba158d00f4a6ecfa071710395ab526e54a4259c`; CI 7/7, candidate tests 21/21 PASS.
- [#8349](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/8349): official JSON verified SUCCEEDED; target and actual `7c4fc35155df6772a6c24e9fd34fc47ec55a4221`, protectedStateUnchanged=true, workflowEnabled=true, recoverySha=null.
- [#8351](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/8351): ordinary pc-job submitted for fixed FSC ledger recovery; execution and original hash verification pending. No repeat installation or FSC provider call requested.
- M2/M3 remain IN_PROGRESS; overall 15%. M4 not started. Completion requires original evidence, exact index names, options coverage and historical validation.

- #8351 run 51260521175: FAIL FSC_DELIVERY_PENDING; second run 51260521807 reused=true. Installed SHA 7c4fc35155df6772a6c24e9fd34fc47ec55a4221 verified. Local ledger and expected SHA validation precede transport in installed code; failure is in gh invocation/JSON transport, exact cause not exposed. No provider calls, operational writes or D1 writes. Do not repeat unchanged request. M2/M3 remain IN_PROGRESS, overall 15%. Next: reuse approved parent-only authenticated private delivery route; verify original remote bytes before historical validation.


### 2026-12-23 — FSC parent delivery approval
- #8356 merged `624ccab85eace95777a47393389f152e822dadb1`; CI 7/7, preflight 9/9, overlay 26/26.
- Atomic target `26c1332060e8a19ddcf76ce490870aa93b31141c`, direct parent `7c4fc35155df6772a6c24e9fd34fc47ec55a4221`.
- Manifest raw SHA256 `fd94a4f913514de099e2ac6098bfd3ceb5f33e96a74632fe4e08f3d6fcae4bc4`.
- B installation request #8359 submitted; receipt pending. Original FSC recovery and live validation pending. M2/M3 IN_PROGRESS; overall 15% unchanged.


### 2026-12-23 — verified parent delivery installation
- #8359 official JSON independently read: SUCCEEDED / APPROVED_UPDATE_AND_DIAGNOSTIC_VERIFIED; target and actual `26c1332060e8a19ddcf76ce490870aa93b31141c`; protectedStateUnchanged=true, workflowEnabled=true, recoverySha=null, retryCount=0.
- Ordinary pc-job #8361 submitted for existing ledger recovery only, request `25350000-2535-4e7c-9a51-202612230008`; original FSC effect not rerun.
- Private delivery receipt, original report hash and data/history verification pending; M2/M3 IN_PROGRESS, overall 15%.


### 2026-12-23 — FSC private recovery PASS
- #8361 PASS FSC_PRIVATE_DELIVERY_VERIFIED; private report retrieved and parsed; blob SHA `4cf4cb10720a379769282d20b61c3b96b88185e3` matches receipt; receipt SHA256 `33b03a4335a9f6756655c6f86d001a120909054b275de18339b77d7732d503b2`, 142245 bytes. Independent byte-level SHA256 recomputation pending.
- Snapshot 20261221: stock 172, bond 3, derivative 328, options 4178. Exact names 코스피, 코스닥, 코스피 200, KTB 지수, 코스피 200 변동성지수 confirmed.
- Option parser rejected 3390 names; whitespace/comma tolerant regex classifies 1695 C and 1695 P, zero unmatched among those names. Raw volume unavailable in recovered summary; ratio not verified. Remaining 788 rows require scope validation.
- History probes #8362 KOSPI, #8363 KOSDAQ, #8364 KTB, #8365 VKOSPI submitted for 20200101–20261221. Results pending. M2/M3 IN_PROGRESS; overall 15% unchanged.


### 2026-12-23 — history coverage and parser correction
- #8362–#8365 all PASS, coverage.meets1030=true; exact counts/dates redacted. Initial lease blocks resolved by subsequent executions.
- Independently recomputed UTF-8 report SHA256 `33b03a4335a9f6756655c6f86d001a120909054b275de18339b77d7732d503b2`, bytes 142245; matches receipt.
- Parser correction `ab4352dce4ea5be5cf9fe9574fe80144e4ebe14b`, regression tests `b76b5c6e1083cf2a62387053e8fcf2032ff55396`. New source approval and live volume validation pending. M2/M3 IN_PROGRESS; overall 15%.


### 2026-12-23 — corrected source approval candidate
- Source head `5e08151076cd6dab1a7ddc3996172812a5752f8b` CI 4/4 PASS; two new option tests confirmed in logs.
- Control PR #8371 draft; manifest SHA256 `e59e862e9efe928bc588b42644b7282ea1ed9cc8234482c9c33e4c0c4cfb13ed`; B approval SHA256 `b3b1120623282660b8ef91724f371cf54639bd89a6574e5180c5b9b5d398df76`; approval head `adef0b434b9712e6233ece5a65d847f0e85fb362`.
- Registration and controller pin update pending approval CI and merge. M2/M3 IN_PROGRESS, overall 15%.


### 2026-12-23 — source registration submitted
- #8371 CI 4/4 PASS, ready and merged `4b0d3de9c08fdee86b95284cdd7730e8e54f8646`. Approval bytes identical to approved head; source manifest blob `64392e5eda07597ad3ed7b9953b4bfe8bd060c85` unchanged.
- #8374 pc-source-bundle-register submitted, request `pc-25350000-2535-4e7c-9a51-202612230013`; official receipt pending. Controller pin and live option validation pending. M2/M3 IN_PROGRESS; overall 15%.


### 2026-12-23 — registration rejection and rebound approval
- #8374 BLOCKED BUNDLE_B_APPROVAL_CONTRACT_INVALID; installed Controller changed. #8074 latest installed `7bd5fd6867d6394395e4f9a25e1d28bf0817d1bf`.
- #8381 approval candidate `efd88061d7839f30c1698aab26aa3d904dd4ee59`, digest `d7573469e77ff3d278254125a1ad8712954bcd924cd97ea3b1e275fd22e3c74a`; original source manifest SHA256 independently matched. CI/merge and new registration pending; M2/M3 IN_PROGRESS, overall 15%.


### 2026-12-23 — approval CI status refresh
- #8381 head `efd88061d7839f30c1698aab26aa3d904dd4ee59`; PR state open, merged=false.
- CI: [{"name":"ZGMINI Agent Handoff PR Evidence CI","status":"completed","conclusion":"success"},{"name":"Intake focused regression","status":"completed","conclusion":"success"},{"name":"Development lifecycle advisory","status":"completed","conclusion":"success"}].
- Next: recheck #8074 installed SHA immediately before registration, merge approval if pending, submit new registration, verify BUNDLE_REGISTERED, update controller pin and validate live options/history/quota.
- M2/M3 IN_PROGRESS; overall 15%. No new registration or live validation claimed in this ledger update.


### 2026-12-23 M4/M5 검증 기록
- 사용자 확정 M2/M3 PASS: Controller #8424 PCR 0.43308, 4개 지수 1030+일; #8425 2020-01-02 930건, put/call 각 447. 누적 35%.
- M4: #2544 HEAD c8069d20 CI 4/4 PASS (Node 51343613508, CodeQL 51343613653, Secret 51343613480, Credit 51343613473). #2607 Main 동기화 완료 당시 behind=0. 단, productionEligible=false/researchOnly=true 및 기존 수집기 활성 경로 최종 대조 미완료이므로 M4 50% 확정 보류.
- M5: 11ed076d 기존 컬럼 재사용 FSC 카운터 반영; 스키마 변경 없음. 백필 재개 및 수집기 통합 검증 대기.

- M4 PASS (source integration scope), cumulative 50%: FSC/ECOS active collector connection, direct KRX provider removed from refresh path, FSC derived-use rights per registry §7, exact HEAD 8fe6cd41 CI 4/4 PASS. Publication flags remain protected; production approval is separate. M5 lineage isolation and historical reconstruction remain pending.

### 2026-12-23 — M5 exact-HEAD 검증
- 9c10d6204e16e2ff2d46b466188d8351f5c51fdc: CI 4/4 PASS, Node 51354331663 jobs 6/6. Job 158657820879 confirms Canary limit, dynamic anchor, multi-date budget, resume, deadline, atomic rollback PASS; job 158657820811 confirms both publication fence source tests PASS.
- M5 implementation verified in fixtures; production history.sqlite presence of public_feed_snapshots_v1 not established, and 1030-day FSC reconstruction not executed. M5 completion withheld, cumulative 50%. No operational writes or deployment. Next: verify existing history storage contract without schema mutation, then reconstruct via approved hourly collector.

### M5 implementation acceptance — 2026-12-23
- M5 100%, cumulative 60%: exact implementation HEAD 351d2ef897a882e1bfe768d7a4ec3def9916662f, CI 4/4 PASS, Node 51356523350 jobs 6/6; split SQLite transaction, lease, rollback, legacy preservation and budget tests PASS. FSC private kind uses existing core table, no schema changes.
- Actual authenticated hourly collection, operational database readback and 1030 trading-day reconstruction remain M10 operational acceptance requirements; not executed or claimed complete. This supersedes earlier M5 hold on operational evidence.

- M6 implementation acceptance: exact HEAD 0af82b7c CI 4/4, Node jobs 6/6, seven-factor equivalence and zero/null/duplicate/no-lookahead tests PASS. #8424 private blob ddf8e9ee0a8299cb9ecf98debbf9597274a98683 recovered; #8425 confirms 930 rows, 447 put and 447 call identities, not contract volume units. Detailed FSC/ECOS unit documentation not present in recovered evidence; retain as M10 verification item, not a verified fact. No formula or weight change.

### M7 implementation acceptance
- Exact HEAD 2988792eb468cc571c3975641aa2db1778859280: CI 4/4 PASS, Node 51377353198 jobs 6/6; job 158737747300 confirms SQLite calculation/storage/API round trip and both publication fences PASS. API market projection connected; production authorization remains protected. Actual FSC KOSDAQ option category and operational data backtest remain unverified. M7 100%, cumulative 80%; M8 started.


### 2026-12-24 M4 checkpoint
- Official progress: 35%; M4 remains open pending exact-HEAD CI.
- Main synchronization: `7de223a7cb1bb148b2715c6438fdd469eda29e71` (behind 0 at verification).
- Native Core collection wiring and retired legacy lane guard: `09de87529e5470d48784950958b09903faddb7a3`.
- Static isolation and US publication regression: `b14a21d66c5979bc2dc28a3ce5bf854fead8ec21`.
- No operational installation, schema changes, or additional Controller probes. CI and runtime verification remain pending.


### 2026-12-24 — M4 source integration revalidation
- M4 PASS (source integration scope), cumulative 50% from the latest 35% checkpoint. Exact implementation HEAD `9608cf2420291c3da2f5c464c2469980ebfa6b5f`: workflows 4/4 PASS, Node jobs 6/6 PASS, main regression shards 7429 tests / 7419 pass / 0 fail. Native Core isolation and both publication fence tests passed.
- M5 verification resumed: existing SQLite private-kind transaction/lease/rollback/legacy-preservation tests retained. Actual authenticated hourly reconstruction and operational SQLite readback remain unverified; no new M5 progress credited in this checkpoint. Publication eligibility remains fenced. No schema changes, additional probes or operational writes.


### 2026-12-24 — M5 implementation revalidation
- M5 PASS (implementation scope), cumulative 60%. Exact HEAD `a6f94a18d58b9c7340f4738636bab79840d3649f`: workflows 4/4 PASS, Node 51430493974 jobs 6/6 PASS. Hourly reservation test job 158921998827 PASS; 1030-date bounded reconstruction simulation job 158921998740 PASS.
- Existing SQLite private kind reused; no schema change. Actual provider holiday coverage, authenticated reconstruction, operating SQLite readback and deployment remain M10 acceptance gates. M6 formula/API verification resumed; no new M6 credit.


### 2026-12-24 — M6 formula acceptance
- M6 PASS, cumulative 70% (M0–M6). Exact HEAD `e810545c2792e734accc93064c5399bdc55e54a3`, workflows 4/4 PASS, Node run 51433983579. Seven equal weights, RV20 sample annualization, independent market scores, missing derivative isolation and SQLite/public projection round trip all passed in CI fixtures.
- M7 API contract verification next; no additional M7 progress credited by this entry. Operational readback remains pending; no production publication or schema mutation.


### 2026-12-24 — M6 revalidation
- M6 PASS, cumulative 70%. Exact implementation HEAD `e810545c2792e734accc93064c5399bdc55e54a3`, workflows 4/4 PASS, Node 51433983579 jobs 6/6 PASS. Seven equal weights and RV20 numerical reference PASS in job 158933916663. No formula changes.
- M7 verification resumed; SQLite/public projection round trip PASS in job 158933916583. Operational API readback remains M10; no additional M7 credit yet.


### 2026-12-24 — M7 revalidation
- M7 PASS (implementation scope), cumulative 80%. Implementation HEAD e810545c2792e734accc93064c5399bdc55e54a3 CI 4/4 PASS. Projection and API tests PASS in job 158933916578; SQLite round trip PASS in 158933916583. M8 synthetic stress/recovery and duplicate/missing PCR tests PASS; actual historical replay and Chromium 390/1280 remain unverified. Ledger-only HEAD 7e7105e CI was in progress at inspection. No operational writes or deployment.


### 2026-12-24 — user-directed UI acceptance change
- User explicitly waived automated screenshot/resolution inspection (390/1280); visual inspection delegated to user. Existing UI data contract and other CI gates remain mandatory. M8 actual historical replay remains required; synthetic evidence is not live evidence. Cumulative progress remains 80% pending actual replay. No additional Controller probes.


### 2026-12-24 — M9 UI implementation acceptance
- M9 PASS (UI wiring and CI scope; user waived automated viewport inspection), cumulative 85% including M9's 5% while M8 actual-history replay remains pending. Exact implementation HEAD be5eb2ec41da2fbbb0a4cc089c44b6b177a7b434 workflows 4/4 PASS, Node 51494506656 jobs 6/6 PASS; independent API market store regression PASS job 159138201248. No layout/color changes intended. M8 real historical data evidence, M10 merge/install/deploy/readback remain pending.


### 2026-12-25 — KONEX private evidence recovery complete
- Controller approval #8702 merged 29f9f2766413b1f2bcb1d9e543acf91e886c150d; B #8703 SUCCEEDED, target=actual 5cd29bee1034ee5208efd289f417364a19f01058, protected state unchanged, workflow enabled.
- Recovery #8705 run 51788791939 PASS FSC_PRIVATE_DELIVERY_VERIFIED; private original #8667 independently fetched and SHA256 verified, 41099 bytes, blob 0329150b6a2fb9150588cd762c2cce4c93d5d3ae, digest 10e79271f2191f33cd37d7526f1a9bde4e001ffbe3b39c992beaf130533f9126. No operational writes, provider calls or D1 writes. Private values not published.
- Recovery subtask 100%; project baseline 85% unchanged pending KONEX implementation and actual-history replay. Official KONEX index unavailable in sample; replacement and zero-volume treatment require validation. No additional Controller work. Next: preserve existing seven-factor contract, implement KONEX collector/calculator and exact-HEAD regression CI.

### 2026-12-25 KONEX research integration CI checkpoint
- PR #2746, two-parent merge HEAD 4087259349760b96befef2fa706b8dad9d43b6b1, mergeable=true. Main KOFIA changes retained.
- Exact implementation HEAD workflows 3/3 PASS: CodeQL 51790370997, Secret Scan 51790371058, Node 51790370996 (jobs 6/6). Logs 160110086690 and 160110086697 confirm KONEX index, private SQLite, collection and corporate-action/replay tests passed.
- KONEX research only; no PCR substitute approved. Corporate-action adjustment and actual-history replay remain pending. No production publication, merge or deployment authorized by this checkpoint.
- Overall baseline remains 85%; M8/M10 pending. Documentation-only checkpoint requires exact new HEAD CI before merge.

### 2026-12-25 M8 research replay checkpoint
- Implementation HEAD 25baec631538d0555d0c606d0ee6123ee4f2285f: workflows 4/4 PASS, Node jobs 6/6, dedicated replay tests 3/3 PASS (job 160116733161).
- Existing shadow runner is fixed-branch/fixed-entrypoint and theme-output-specific; no verified admission for KONEX replay. No execution request submitted, no operational writes attempted. Actual SQLite coverage/correlations and point-in-time evidence remain unavailable.
- M8 pending; overall 85%. Do not use synthetic tests as actual-history evidence or bypass source admission. Next: establish approved existing execution route or obtain explicit authorization for a scoped alternative.


### 2026-12-26 — Owner manual KONEX backfill evidence / resume checkpoint (85%)
- Owner supplied actual PowerShell transcript: COMPLETE, expectedDates=955, completedDates=955, resumedDates=955, newlyCollected=0, totalRows=114651, failedDates=0, remainingDates=0, providerCalls=0, rateLimitResponses=0, elapsedSeconds=0.946, operationalDatabaseWrites=0, publicationAllowed=false.
- Staging directory: `E:\ZGmini\data\konex-2535-backfill`; daily YYYYMMDD.json files, date range 20230126–20261223 selected from SUCCESS raw SQLite dates. Existing rows validated for date, KONEX market, unique ISIN and eight mandatory integer fields. 114651 is the owner-observed count, not an estimate. Do not recollect or search for an automated backfill receipt.
- Previous exact implementation HEAD b0155ea04c90c23c4383d05053be57be4fe3763f CI 5/5 PASS; local scheduled R3 run 51910236063 PASS. Existing #8705 private evidence and #8722/#8731 empty-storage replay evidence retained; neither is proof of staged-history replay.
- NEXT: verify staged files and SHA256 manifest through approved read-only source; actual 955-date replay and PCR availability/acceptance, preserve fail-closed publication, reconcile #2726 unique changes, exact new HEAD CI, #2746 merge only after acceptance, regular Native Core B, #8074 and Cloudflare/API/UI verification. No operational mutation or publication authorized by this ledger entry. Official progress 85%.

### 2026-12-27 — KONEX 실제 저장 자료 재생 및 전용 모델 개발
- 사용자는 KONEX 전용 대체 산식을 실자료로 검증하며 계속 개발하도록 선택했다. 기존 KOSPI/KOSDAQ 변경 없음.
- 955일/114651행/164종목, 필수 8필드 누락 0. 기존 strict index는 20230127 무거래 가격 변경에서 연결 중단; PCR 및 KONEX credit 입력은 현재 경로에 미연결.
- 전용 7팩터 연구 모델과 커버리지/유동성 10개 조합을 구현·실측했다. 2개 후보 201점/후반 200관측 산출, prefix 재생 일치. 운영 적격·공개 게시로 승격하지 않았다.
- 원료 재수집/운영 SQLite/D1 쓰기 0. 실제 집계 증거와 정의·한계·다음 경로는 `docs/2535_KONEX_RESEARCH_VALIDATION_20261227.md`.
- 기존 PR #2726의 전용 probe/회귀/계획 변경은 #2746 작업 브랜치로 병합 보존했다. 새 PR을 중복 생성하지 않는다.
- KONEX는 연구 진행 중. 원래 KOSPI/KOSDAQ 완료 상태와 혼합한 근거 없는 전체 진행률은 갱신하지 않는다. 운영 모델 확정·추가 과거 관측·투영/UI·Native 적용은 미완료다.

## 2026-12-27 — 네 지수 실제 운영 검증 완료

이 절은 위의 연구 중·설치 전·85% 등 과거 체크포인트를 대체하는 최신 상태다.

- 데이터 PR #2746 / Main `f87a5e487ce86e39d278f1f9f4dab94d971632a9`, UI #2781 / `1a38865860feebd1d2efb282e5fda0f2dd77791c`, 데스크톱 배치 #2804 / `334fd26d07838e477aed41dcae3504d70b91659e` 병합. 관련 로컬 317/317·타입 검사 및 각 정확 HEAD CI PASS.
- Control scope #8787 → 읽기 전용 A #8789 `WRITER_APPROVED_PREIMAGE_READONLY` / 반환 COMPLETE → Effect #8790 → 독립 B #8792 `SUCCEEDED / WRITER_NATIVE_CORE_REGISTERED`의 기존 경로를 사용했다. 15개 파일 해시와 실제 A 실행 SHA를 연결했다. #8791은 작성자가 chatId 형식을 혼동해 접수 거부된 요청으로 종결했고 재실행하지 않았다.
- 실제 Native `a7a0d7502aef8f01065223a2871e071457d490d0`, cycle `2daa86f6-8040-4a0c-adf5-dfd751daa7a0`, 완료 `2026-12-27T04:39:05.809Z`, Writer VERIFIED. 등록 영수증과 실제 실행 완료를 별도로 확인했다.
- 공개 `/api/indicators/korea-funds`: 한국 종합·코스피·코스닥·코넥스 모두 READY/productionEligible, 유효 이력 각270(20251118–20261223). 점수 각각53.57417816302318 /53.57417816302318 /53.37908758001746 /59.99240899268182. 변경 전 두 시장의 READY 이력·팩터와 정확히 일치한다.
- 실제 공개 상세390/1280의 코넥스 선택 및 1년 비교선, 대시보드390 선택 동작을 확인했다. #2804 자동배포 후1280에서 세 선택의 top=161로 동일 행임을 확인했다. 배포 관측 Version `9e8c97c0-6cc4-4969-8045-0115645338a4`; 별도 수동 배포는 하지 않았다.
- 입력 수집·저장·계산·API의 세부 집계 증거는 [운영 검증 JSON](evidence/2535-four-market-production-20261227.json). 원자료·인증정보는 공개하지 않는다. 과거 point-in-time 및 예측 성능을 검증했다고 주장하지 않는다.
- 한국 종합은 기존 KOSPI 기반 R7을 보존한 출력이다. 세 시장의 새 가중 평균을 만든 것이 아니다. 코넥스는 비교 가능 종목집합의 자체7팩터 모델이며 공식 KONEX 지수나 실제 PCR/신용잔고 값으로 표시하지 않는다.

### 다음 작업자가 재사용할 실제 경로

1. 먼저 #8074의 현재 Native 선택/완료 SHA와 본 이슈의 최신 완료 증거를 확인한다. 동일 입력·소스에 대한 원자료 재수집·재설치·전체 백테스트를 반복하지 않는다.
2. 변경 시 해당 소스만 수정·기존 회귀/CI 후 PR→Main. 고정 scope는 control `approvals/writer-preimage/korea-four-markets-2535-20261227.json`이며 효과 명세는 같은 basename의 `approvals/writer-effects/`에 있다. 신규 변경 범위가 다르면 과거15파일 명세를 무조건 재사용하지 않는다.
3. A는 `tools/pc-job-request.mjs --prepare/--submit`의 검증을 사용한다(`pc-job` 제목/동시 라벨, requestId `pc-…`, chatId `chat-…`). B는 `validateIndependentWriterIssueEnvelope()`를 먼저 통과시킨다(requestId와 chatId 모두 UUID). 두 규격을 혼동하지 않는다. 이미 소비된 request/effect를 재전송하지 않는다.
4. 기존 Native ACTIVATE는 실행 중 회차의 pin을 보존하고 다음 선택을 갱신한다. Core 강제 종료·Legacy Korea 재활성화·예약 주기 변경·Controller 재설치는 선행조건이 아니다.
5. 등록 성공만으로 끝내지 않는다. 실제 새 source/cycle→SQLite projection→공개 API의 네 지수·관측일·이력 수→390/1280 시장 선택 및1년 차트를 확인한다. Source Main SHA와 운영 overlay SHA는 다르다.
6. 입력 manifest가 이미 COMPLETE이면 기존75일 warmup/955일 KONEX를 다시 내려받지 않는다. 이후 수집은 기존 T+1 Core 경로에서 새 날짜를 이어받고, 계산은 연속된 최근1030일을 사용한다.

비차단 불일치: 기존 Writer의 `koreaPublication=FSC_PRIVATE_HISTORY_PUBLICATION_PENDING`은 Legacy 전용 placeholder다. 현재 FSC projection은 실제 API와 SQLite 대조 PASS로 확인했다. 이 문자열만으로 기능 실패·재수집·재설치 대상으로 판정하지 않는다.
