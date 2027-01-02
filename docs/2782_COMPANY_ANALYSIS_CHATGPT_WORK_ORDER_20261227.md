# #2782 일반 챗(ChatGPT) 전용 작업 지시문 (Track A/B 현행화 · 2026-12-28)

> **2027-01-03 완료 체크포인트:** [Track B 실제 완료 기록](2782_TRACK_B_COMPLETION_20270103.md)을 우선한다. 아래의 PR 미병합·Track B 대기·미실행 및 당시 환경 불가 표기는 과거 작업 계획이다. 완료된 연구·설치·D1 발행을 반복하지 않는다. 일반 변경의 승인 기준은 저장소 AGENTS.md 최신 Owner 승인 면제 규칙을 따른다. 남은 자료 결측과 실제 관측된 NON_BLOCKING 제한은 완료 기록에 구분했다.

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
- Track A 이후 로컬 PC 직접 실행은 금지한다. Track B 읽기 전용 실데이터 검증은 기존 Independent Controller Research 계약을 통해 수행한다. 설치·배포는 별도 오너 승인 및 정규 운영 계약에 따른다.

---

## 3. 수행 순서 (Track A — 총 65% · 기존 시작점 10% → 목표 75%)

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
- 최신 오너 지시문에 따라 IONQ/일반 기업의 4개 탭 실제 콘텐츠 전환 및 legacy 중복 제거, READY 합성 fixture의 1280/390px DOM 단언(7축 레이더, 종합 점수, 목표가, 분기 재무 차트, aria-selected, 본문 변경, overflow 0, pageerror 0)을 검증한다. Exact HEAD Node.js CI·CodeQL·Secret Scan·격리 Chromium 4/4 PASS → 공식 원장 75% 갱신 및 Draft 해제. 외부 TradingView 실통신, Workers Builds 대기, artifact 재논쟁은 Track A 완료 차단 조건이 아니다. 운영 검증은 Track B로 이관한다.

---

## 4. 영구 금지 체크리스트
- [ ] `MarketParquet` 원본 주가·거래량·시가총액·EV 및 원시 `P/E`·`EV/EBITDA`·`EV/Sales`·`FCF Yield`·변동성(`%`)·MDD(`%`)·수익률(`%`) 공개 금지
- [ ] 가중치(`%`), 내부 지표 코드(`G01~R03`/`V04`/`S04`), 재정규화 비중, `base_score`, 상한 수치(`65/45/25`) 공개 금지
- [ ] 주관적 형용사(`강점/우수/양호/보통/약점/최상/부진/취약/매력 구간`) 및 개발자 문구(`독립 위젯/단순 조회용/추상 점수/세부 산식/자체 산출`) 노출 금지
- [ ] Alpaca 호출 금지 (`#5197`)
- [ ] 오너 승인 전 Main 병합·설치·배포 금지
- [ ] `E:\ZGmini` 보호 파일 직접 수정 금지

---

## 5. 최신 오너 지시 및 실데이터 검증 (2026-12-28)

- 우선 적용: https://github.com/ansqhd5774-Choi/zgmini/issues/2782#issuecomment-8117229338
- 대표 PR #2785 단일 브랜치 유지. 조회 시 HEAD `6563fc2b76bf5055b20e71aa23083e78feb5db2d`, OPEN, Draft 해제, 병합 가능, 미병합. 이 값은 관측 기록이며 이후 실행 전 최신 HEAD 재조회 필수.
- 공식 원장은 마지막 확인된 45%이며 Draft 해제만으로 75% 승격하지 않는다. A-3 완료 증거와 exact HEAD CI를 대조하여 원장 정합성을 복구한다.

### B-1. 읽기 전용 기업 30개 실데이터 검증 (+15% → 90%)
- 기존 기준 연구: https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/8835 ; PASS 영수증: https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/8835#issuecomment-8128503019 . source SHA `c9c9c1b9da06c34ce69e3780d313901fdac1dc59`, rows/snapshots 각각 30개, operationalWrites=0, publicationAllowed=false. 후보 결과이며 상장 상태 미검증; Research PASS는 데이터 품질 또는 운영 발행 PASS가 아니다.
- C축 현금창출력 결측 원인 및 차입금 결합 회귀시험, 산업별 대표 표본 선정 회귀시험, SEC 공개 재무 데이터 충족률 개선을 확인한다. V축은 검증 가능한 승인 원천만 사용하고 미확보 시 결측 처리한다. 목표주가는 현재가 없이 산출하며 상승여력 자동 계산 금지.
- 최신 exact HEAD CI 4/4 확인 후 기존 `scripts/research/company-analysis-v4-readonly.mjs` 및 Independent Controller 읽기 전용 계약으로 기업 30개 연구 요청을 제출한다. 중복 요청 방지 및 기존 영수증 재사용 우선.
- #8835와 신규 결과의 C축 산출률, SEC 재무 충족률, 산업별 표본, 공개 투영 보호를 비교한다. 비공개 결과는 승인된 비공개 저장소에서만 검증하고 원본·내부 산식·제한 가격을 공개 이슈나 D1에 기록하지 않는다. 수치 및 합격 여부는 실제 영수증과 결과 검증 후 기록한다.
- 실데이터 검증 및 상장 상태·공개 계약 충족 증거가 없으면 90% 승격 금지.

### B-2. 운영 반영 및 검증 (+10% → 100%)
- 오너 승인 전 Main 병합·설치·배포·원격 D1 변경 금지. 승인 이후 기존 Native/Writer 설치 계약 및 Cloudflare 운영 검증 경로를 적용한다. #8656 Controller-only 자동 설치를 본체 Native 설치와 혼동하지 않는다.
- 실제 기업 데이터 발행, 운영 API 및 1280/390px UI, 공개 보호 및 운영 무결성 검증 후 100% 종결한다. 실패 시 해당 범위만 재시도하고 성공 후 기존 계획으로 복귀한다.

## 6. 다음 실행 순서
최신 HEAD 및 CI 재조회 → A-3 완료 증거/공식 원장 정합성 확인 → 기존 신규 Research 요청 존재 여부 확인 → 필요한 경우 정규 읽기 전용 요청 제출 → #8835 대비 결과 검증 → 적격 진행률만 원장 갱신. 기존 보호 조건 유지.
