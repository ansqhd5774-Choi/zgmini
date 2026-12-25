# #2731 ZGMINI 종합 시장 지표 v2 (`CM-V2`) — 12개 도메인 최종 점수 기반 실행 계획서

## 1. 문서 메타 및 기본 정보
| 항목 | 내용 |
|---|---|
| 저장소 | `ansqhd5774-Choi/zgmini` |
| 관리 이슈 | [#2731](https://github.com/ansqhd5774-Choi/zgmini/issues/2731) |
| 작업 브랜치 | `feat/2731-composite-market-score-v2-20261225` |
| 기준 `origin/main` SHA | `25ae09a0bdf867150e25d332f0cc78c049bd8817` |
| 입력 계층 | 기존 12개 도메인 최종 점수 (`domainResults`) 단독 입력 |
| 신규 외부 API 수집 | **0건** |
| 공식 진행률 | **70%** (3단계 중 2/3 완료) |

---

## 2. 핵심 아키텍처 원칙 (단일 연결 구조 / SSOT)
```text
각 도메인 세부지표 (v1 → v2 → … → v999)
    └─> 12개 도메인 최종 점수 (domainResults)
            └─> 종합 시장 점수 v2 (CM-V2)
                    └─> 시장 국면 (market-regime-2525) · 대시보드 UI
```

1. **별도 원자료 파이프라인 구축 금지**: 종합 시장 지표는 `lib/market-score/composite-model-r1.mjs`에 정의된 **12개 도메인 최종 점수(`domainResults`)**만 입력으로 받습니다.
2. **도메인 진화 자동 흡수 & 오차 0**: 각 도메인이 앞으로 v2, v3, v999로 고도화될 때마다 종합 시장 점수가 자동으로 최신 결과를 반영하며, 대시보드 하단 12개 도메인 카드와 상단 종합 점수 간 오차를 **0**으로 유지합니다.
3. **각 도메인 내부 산식 불간섭**: 본 작업은 종합 결합 단계(`CM-V2`)만 다루며, 개별 도메인의 원자료 수집·산식은 건드리지 않습니다.

---

## 3. 결합 산식 명세 (`CM-V2` · 12개 도메인 ID·가중치 현행 일치)

### 3.1 선행(`lead`, 51%) / 동행·후행(`lag`, 49%) 2축 구성
(`lib/market-score/composite-model-r1.mjs`의 `DOMAIN_WEIGHTS`와 정확히 일치)

| 축 | 도메인 ID | 도메인명 | 가중치 |
|---|---|---|---:|
| 선행 (`lead`, **51%**) | `rates` | 금리 | 10 |
| 선행 | `credit` | 채권·신용 | 10 |
| 선행 | `liquidity` | 유동성 | 10 |
| 선행 | `fundFlows` | 자금흐름 | 8 |
| 선행 | `breadth` | 수급·폭 | 8 |
| 선행 | `dollarFx` | 달러·환율 | 5 |
| 동행·후행 (`lag`, **49%**) | `inflation` | 물가 | 8 |
| 동행·후행 | `employment` | 고용 | 7 |
| 동행·후행 | `growth` | 경기 | 8 |
| 동행·후행 | `consumption` | 소비 | 7 |
| 동행·후행 | `earnings` | 실적 | 13 |
| 동행·후행 | `commodities` | 유가·원자재 | 6 |
| **합계** | **12개 도메인** | | **100** |

### 3.2 결합 수식
- 선행 종합 점수: `L = Σ(w_i × D_i) / 51` (`lead` 6개 도메인)
- 동행·후행 종합 점수: `C = Σ(w_i × D_i) / 49` (`lag` 6개 도메인)
- 최종 종합 점수: `S = 0.51 × L + 0.49 × C`
  - 전 12개 도메인이 `READY`이고 유효 점수(`0 <= score <= 100`)일 때 수학적으로 `Σ(w_i × D_i) / 100`과 일치하며, 동시에 **선행(`L`)과 동행·후행(`C`)을 분리 산출·비교**할 수 있습니다.

### 3.3 `CM-V2` 개선 범위
1. **선행(`L`) / 동행·후행(`C`) 2축 분리 산출 및 과거 추세(`trend`) 일관성 개선**: 현재 시점뿐 아니라 과거 `trend`에서도 `lead`, `lag`, `score` 3개 시계열이 동일한 날짜 앵커와 동일한 결측 규칙으로 생성되도록 정렬합니다.
2. **도메인 결측·신선도(`freshness`/`TTL`) 처리 규칙 명확화**: 결측·만료된 도메인을 임의 대체값이나 왜곡된 재가중으로 덮지 않고 상태(`READY` / `UNAVAILABLE` / `STALE`)와 결측 도메인 목록을 명시적으로 반환합니다.
3. **국면(`market-regime-2525`) 호환성 및 실데이터 비교**: 기존 저장된 12개 도메인 최종 점수 이력만으로 `CM-R1` vs `CM-V2`(`lead`·`lag`·`score`·`trend`·결측 구간·국면 전환)를 실데이터 비교합니다.

---

## 4. 검증된 작업 경로 (Repository Verified Paths)

### 4.1 참조 · 운영 보호 경로 (오너 승인 전 미수정)
- `lib/market-score/composite-model-r1.mjs` (현행 `DOMAIN_WEIGHTS` 및 `buildCompositeMarketScore`, `buildCompositeTrend`)
- `lib/market-score/composite-reconstruction-r1.mjs`
- `lib/market-score/market-regime-2525.mjs`
- `lib/market-score/market-regime-2525-production-contract.mjs`
- `worker/market-score-r1.mjs`
- `worker/composite-history.mjs`
- `worker/market-publication-validation.mjs`
- `scripts/pc-writer/market.mjs`
- `scripts/pc-writer/composite-observed-archive-r1.mjs`
- `app/dashboard-ui.tsx`
- `tests/no-alpaca-reuse-guard.test.mjs` (CI 필수 통과)
- `scripts/check-candidate-writer-scheduled-r3.mjs` (CI 필수 통과)

### 4.2 신규 Shadow 구현 대상 경로 (운영 무영향)
- `lib/market-score/composite-model-v2.mjs` — `domainResults` 12개 최종 점수만 입력받는 순수 `CM-V2` 결합 엔진
- `tests/composite-model-v2.test.mjs` — 가중치 합(51/49/100), 전 도메인 `READY` 시 `CM-R1` 수치 일치, `lead`/`lag` 분리 산출, 결측·신선도 규칙, `trend` 앵커 일관성 단위테스트
- `scripts/pc-writer/composite-v2-shadow-compare.mjs` — 기존 저장된 12개 도메인 최종 점수 이력(SQLite/아카이브) 기반 `CM-R1` vs `CM-V2` 실데이터 Shadow 비교 리포트 생성기

---

## 5. 실행 계획 (3단계 · 합계 100%)
| 단계 | 작업 내용 | 비중 | 완료 증거 | 상태 |
|---|---|---:|---|---|
| **1단계** | **`CM-V2` 결합 엔진 + 단위테스트**: `lib/market-score/composite-model-v2.mjs`, `tests/composite-model-v2.test.mjs` 구현 및 통과 (`domainResults` 단독 입력, `lead 51%`·`lag 49%`·`score`·`trend`·결측/신선도 규칙 검증) | **35%** | 커밋 SHA 및 단위테스트·`#5197` 가드 PASS 로그 | 완료 |
| **2단계** | **실데이터 Shadow 비교**: `scripts/pc-writer/composite-v2-shadow-compare.mjs`로 기존 저장된 12개 도메인 최종 점수 이력 기반 `CM-R1` vs `CM-V2` 비교 결과 산출 및 `#2731` 공식 등록 (신규 외부 API 수집 0건, 실제 `paired > 0` 필수) | **35%** | `paired > 0` 비교 리포트 및 `#2731` 공식 댓글 | 완료 |
| **3단계** | **결과 검토·승인 후 운영 반영**: 2단계 결과를 `#2731`에 보고해 오너 승인을 획득. 승인 이후에만 운영 배선, 전체 CI(`tests/no-alpaca-reuse-guard.test.mjs`, `scripts/check-candidate-writer-scheduled-r3.mjs`), Native Core B 설치(Preimage → Effect → Install), Cloudflare 배포 및 라이브 UI 검증 후 종결 | **30%** | 오너 승인 코멘트, CI PASS, 설치/배포 검증 | 대기 |
| **합계** | | **100%** | | **70%** |

---

## 6. 필수 안전 원칙 (운영 보호 · 거버넌스)
1. **Shadow 우선 · 기존 운영 무수정**: 오너 승격 승인 전까지 `composite-model-r1.mjs`, `market-score-r1.mjs`, `market-regime-2525.mjs`, `app/dashboard-ui.tsx`와 개별 도메인 산식을 수정하지 않습니다.
2. **`#5197` Alpaca 영구 금지**: 코드·문서·계획 어디에도 Alpaca 재사용을 제안하거나 임포트하지 않습니다(`#8074` 23번 `alpacaPresent=false`는 정상). `tests/no-alpaca-reuse-guard.test.mjs` 통과 필수.
3. **운영 런타임 및 예약 작업 보호**: `E:\ZGmini` 직접 수정 금지. `ZGMINI-PC-Local-Core` `PT3H` 주기 및 레거시 `ZGMINI-PC-Local-Korea` `Disabled` 유지.
4. **`#8074` · `#8564` · Cloudflare 가드**: 운영 확인은 `#8074` 8번 상세 진단 우선, `zgmini-pc-control` 요청 시 `#8564` 라벨–제목 일치 준수, 병합 전 `scripts/check-candidate-writer-scheduled-r3.mjs` CI 통과 확인.

---

## 7. 작업자 지시문 (0% 신규 착수 · 복사·붙여넣기용)
```text
작업 대상: ansqhd5774-Choi/zgmini 이슈 #2731 — ZGMINI 종합 시장 지표 v2 (CM-V2 · 12개 도메인 최종 점수 기반)
작업 브랜치: feat/2731-composite-market-score-v2-20261225
기준 명세: docs/2731_COMPOSITE_MARKET_SCORE_V2_EXECUTION_PLAN_20261225.md
현재 진행률: 0%

절대 준수 사항:
1. 단일 연결 구조(SSOT): 오직 lib/market-score/composite-model-r1.mjs의 12개 도메인 최종 점수(domainResults)만 입력으로 사용하라. 별도 원자료 수집이나 독립 세부지표 파이프라인을 절대 만들지 마라.
2. 신규 외부 API 수집 0건. 기존 저장된 12개 도메인 최종 점수 이력만 재사용하라.
3. 오너 승인 전까지 기존 운영 파일(composite-model-r1.mjs, market-score-r1.mjs, market-regime-2525.mjs, app/dashboard-ui.tsx)과 개별 도메인 내부 산식은 절대 수정하지 마라.
4. Alpaca는 #5197 영구 금지다(tests/no-alpaca-reuse-guard.test.mjs 통과 필수). E:\ZGmini 직접 수정 금지. ZGMINI-PC-Local-Core(PT3H), 레거시 ZGMINI-PC-Local-Korea(Disabled) 유지. 운영 확인은 #8074 우선, 요청 시 #8564 라벨-제목 일치 준수.
5. CI 통과를 실데이터 비교 완료 근거로 쓰지 마라. 2단계에서 실제 paired > 0이 나오지 않으면 절대 완료로 보고하지 마라.

실행 순서 (3단계):
1단계 (35%) — CM-V2 결합 엔진 구현 및 단위테스트:
- lib/market-score/composite-model-r1.mjs의 DOMAIN_WEIGHTS 12개 도메인 ID·가중치를 그대로 재사용해 lib/market-score/composite-model-v2.mjs를 구현하라.
  - 선행(lead 51%): rates(10), credit(10), liquidity(10), fundFlows(8), breadth(8), dollarFx(5)
  - 동행·후행(lag 49%): inflation(8), employment(7), growth(8), consumption(7), earnings(13), commodities(6)
  - L = Σ(w×D)/51, C = Σ(w×D)/49, S = 0.51×L + 0.49×C, 동일한 날짜 앵커 기반 trend 및 도메인 결측·신선도 규칙을 반환하라.
- tests/composite-model-v2.test.mjs를 작성해 전 도메인 READY 시 CM-R1 수치 일치, lead/lag 분리, 결측·신선도 처리, trend 앵커 일관성을 검증하고 커밋·푸시하라.

2단계 (35%) — 기존 저장 12개 도메인 이력 실데이터 Shadow 비교:
- worker/composite-history.mjs 및 scripts/pc-writer/composite-observed-archive-r1.mjs, worker/market-score-r1.mjs의 실제 저장 스키마를 읽어 scripts/pc-writer/composite-v2-shadow-compare.mjs를 구현하라.
- 기존 저장된 12개 도메인 최종 점수 이력으로 CM-R1 vs CM-V2(lead, lag, score, 결측일수, 국면 전환 영향)를 비교하고, 실제 paired > 0 결과를 #2731 이슈 댓글에 공식 등록하라.

3단계 (30%) — 오너 승인 후 운영 반영:
- 2단계 비교 결과를 #2731에 보고하고 오너 승인을 받아라. 승인 이후에만 운영 배선·CI(scripts/check-candidate-writer-scheduled-r3.mjs)·Native Core B 설치·Cloudflare 배포·라이브 확인을 진행하라.
```

## 8. 1단계 완료 증거
- 검증 HEAD: `7e211c2db6c6376ddeca8cec9f1ce42af0752a44` (PR #2757).
- CI 3/3 PASS; Node.js CI run 51797223952; regression job 160131929402: 지정 시험 6/6 PASS; job 160131929540: #5197 가드 PASS.
- 2단계 실제 paired 결과 미확보. 운영 승격 승인 없음.

## 9. 2단계 완료 증거
- Controller #8719 PASS / RESEARCH_COMPLETED, privateDelivery DELIVERED. 실행 SHA `cc67d8a6bb45c6e979ae088735932361dabb5d8b`, CI 3/3 및 지정 회귀 6/6, #5197 가드 PASS.
- 원본 SHA256 독립 일치 `7a043e3ad204987914ce27cecfddb33cf9521e4a842705524cd2512e85c251ef`; 실제 paired > 0 양쪽 이력 확인. 상세 수치는 비공개 결과에 보존.
- 두 이력 lookAheadSafe=false, 결측 제약 존재. 운영 쓰기·공급자 호출 0, 게시 false.
- 공식 댓글 https://github.com/ansqhd5774-Choi/zgmini/issues/2731#issuecomment-8068923877. 70% 완료, 오너 승인 대기. 운영 반영 금지.
