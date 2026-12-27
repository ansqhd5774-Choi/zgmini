# #2782 일반 챗(ChatGPT) 전용 작업 지시문 (검증된 경로 · Track A)

> **추적 이슈**: [#2782](https://github.com/ansqhd5774-Choi/zgmini/issues/2782)
> **대표 브랜치**: `feat/2782-company-analysis-engine-v4-20261227`
> **기준 설계서**: `docs/2782_COMPANY_ANALYSIS_ENGINE_V4_DESIGN_20261227.md`
> **지표 레지스트리**: `docs/2782_COMPANY_ANALYSIS_METRIC_REGISTRY_V4.yaml`
> **확정 UI 시안**: `docs/2782_COMPANY_ANALYSIS_UI_MOCKUP_V4_3.html`

---

## 1. 최종 목표
실제 `/companies` 페이지(`app/companies/`)를 **`v4.3` 확정 UI 구성(4개 서브 탭 · TradingView `single-quote`/`advanced-chart` · `ZGMINI 목표가` · 초고밀도 데스크톱/모바일)** 으로 구현하고, **D1 비역산 공개 스냅샷 및 SEC 공공 재무 데이터**를 연결한다.

---

## 2. 실행 환경 제약 (중요 — 막힘 방지)
- **사용 가능한 경로만 실행**: GitHub API 파일 커밋 · Draft PR · GitHub Actions(`.github/workflows/node.js.yml`) · Cloudflare `Workers Builds` 결과 조회.
- **실행 금지 (환경 불가)**: 로컬 `git`, `node`, `npm`, `curl https://zgmini.kr/...`, PC 파일시스템(`E:\ZGmini`, `core.sqlite`, `MarketParquet`).
- Track A가 끝나면 로컬 실데이터 실행을 시도하지 말고 **Track B(PC 실데이터·`#8656` V2 설치) 인계 보고**로 종료한다.

---

## 3. 수행 순서 (Track A — 총 65% · 현재 진행률 10% → 목표 75%)

### A-1. 순수 결정론적 엔진 + 15개 단위 테스트 (+15% → 25%)
- `lib/company-analysis-v4/` 아래에 `docs/2782_COMPANY_ANALYSIS_METRIC_REGISTRY_V4.yaml` 기준 순수 계산 모듈 구현 (외부 네트워크·PC·Alpaca 의존 0건).
- `tests/company-analysis-v4.test.mjs`에 30개 골든 픽스처 + 설계서 **15개 필수 단위 테스트** 구현:
  - 가중치 합 100%, `V01→V04` 대체, `Q02` 제거, `S04` 생존 필터 전용, 유효 가중치 재정규화, `coverageWeight < 70%` `PARTIAL`, 실효세율 클램프, Mid-Rank Percentile, 섹터 `<30` 폴백, 생존 상한 캡, PIT `acceptance_at` 누수 0건, **비역산 가드(#12)**, **Alpaca 금지(#13)**, **IP 보호 가드(#14)**, **주관적 표현·개발자 내부 문구 0건(#15)**.
- Draft PR 생성 후 `.github/workflows/node.js.yml` **ALL PASS** 확인 → `#2782` 원장 **25%** 갱신.

### A-2. D1 공개 스키마 · API 계약 (+20% → 45%)
- 설계서 6.2절 기준으로 D1 공개 마이그레이션 SQL 및 공개 API 직렬화 계층 구현 (`company_scores_v4` + 4개 탭용 `sec_public_facts_json`).
- `company_metric_breakdown_v4_internal`은 **PC `core.sqlite` 전용**이며 D1 공개 스키마/API에 절대 포함하지 않는다.
- 기존 `tests/company-*.test.mjs` (24개) 및 `tests/no-alpaca-reuse-guard.test.mjs` 회귀 **ALL PASS** 확인 → `#2782` 원장 **45%** 갱신.

### A-3. 실제 `/companies` 페이지 구현 및 데이터 연결 (+30% → 75%)
- `docs/2782_COMPANY_ANALYSIS_UI_MOCKUP_V4_3.html` 기준으로 `app/companies/` Next.js 컴포넌트·CSS 구현:
  - 상단 헤더 + 공시 사실 알림 바 + `현재가`(TradingView `single-quote`) ↔ `ZGMINI 목표가` + 풀와이드 `주가 차트`(TradingView `advanced-chart`)
  - **4개 서브 탭**: `종합 요약` | `실적·수익성` | `현금·자본배분` | `재무·공시`
  - 섹터 필터 드롭다운은 실제 유니버스에서 동적 생성 (하드코딩 금지)
  - 데스크톱(1280px)·모바일(390px) 초고밀도 간격 유지 (모바일 핵심 비율 2열 유지)
- TradingView 현재가와 `ZGMINI 목표가` 간 **괴리율(%) 자동 계산 금지**.
- `.github/workflows/node.js.yml` + `Workers Builds` **ALL PASS** 확인 → `#2782` 원장 **75%** 갱신 후 **Track B 인계 보고**.

---

## 4. 영구 금지 체크리스트
- [ ] `MarketParquet` 원본 주가·거래량·시가총액·EV 및 원시 `P/E`·`EV/EBITDA`·`EV/Sales`·`FCF Yield`·변동성(`%`)·MDD(`%`)·수익률(`%`) 공개 금지
- [ ] 가중치(`%`), 내부 지표 코드(`G01~R03`/`V04`/`S04`), 재정규화 비중, `base_score`, 상한 수치(`65/45/25`) 공개 금지
- [ ] 주관적 형용사(`강점/우수/양호/보통/약점/최상/부진/취약/매력 구간`) 및 개발자 문구(`독립 위젯/단순 조회용/추상 점수/세부 산식/자체 산출`) 노출 금지
- [ ] Alpaca 호출 금지 (`#5197`)
- [ ] 오너 승인 전 Main 병합·설치·배포 금지
- [ ] `E:\ZGmini` 보호 파일 직접 수정 금지
