# #2727 실행 계획 및 작업 지침 — 미국 유가원자재 v1.1 산식 개편 & 물가 기준 차트·상세 UI 최신화

- **이슈**: `https://github.com/ansqhd5774-Choi/zgmini/issues/2727`
- **저장소**: `ansqhd5774-Choi/zgmini`
- **작업 브랜치**: `feat/2727-commodities-v11-redesign-20261225`
- **작성일**: 2026-12-25
- **참고 기준 페이지**: `/economic-indicators/inflation/` (`미국 물가` 상세페이지)

---

## 1. 목표
1. **산식 개편 (v1.1)**: 기존 4개 월간 지표(`WTI`, `Brent`, `구리`, `휘발유`) 중심의 구버전 산식을 **5대 섹터·25개 대표 원자재 모듈형 아키텍처**로 개편합니다.
2. **차트·상세 UI 최신화 (`미국 물가` 기준)**: 월간 포인트 출렁임·`1주 —` 결측을 해소하고, **일간 1Y 차트 · 1주~1년 변동폭 · 5대 섹터 개별 타일 · 25개 구성 지표 표 · 최신 안내 문구**로 전면 개선합니다.

---

## 2. 최종 산식 명세 (v1.1)

### Step 1. 개별 품목 점수화 (25개 공통, 정방향 — 가격 수준/과열도)
```text
S_i = clip((count(x < x_t) + 0.5 * count(x = x_t)) / N * 100, 0, 100)
```
- **윈도우 기준**: 결측(`"."`, `null`, `NaN`)을 제외한 **유효 관측치 기준**
  - 일간 지표 5개(`E1~E3`, `P1~P2`): 최근 `N = 756` 유효 거래일
  - 월간 지표 20개(`E4`, `I1~I7`, `F1~F9`, `R1~R3`): 최근 `N = 36` 유효 월간 관측치
- **Clamping**: 모든 점수는 `min(100, max(0, score))`로 `[0, 100]` 고정.
- **참고**: Mid-rank 공식상 중복 없을 때 이론 범위는 월간(`N=36`) `1.39 ~ 98.61`, 일간(`N=756`) `0.07 ~ 99.93`.

### Step 2. 5대 섹터 소계 점수 (원유 중복 가중 보정)
| 섹터 코드 | 섹터명 | 종합 가중치 | 소계 산식 | 구성 |
| --- | --- | ---: | --- | --- |
| `SEC_E` | 에너지 | 25% | `((S_E1 + S_E2) / 2 + S_E3 + S_E4) / 3` | 원유:가스:석탄 = `1:1:1` |
| `SEC_I` | 산업금속 | 25% | `mean(S_I1 ~ S_I7)` | 동일 가중 `1/7` |
| `SEC_P` | 귀금속 | 10% | `(S_P1 + S_P2) / 2` | 동일 가중 `1/2` |
| `SEC_F` | 식량·농축산 | 30% | `mean(S_F1 ~ S_F9)` | 동일 가중 `1/9` |
| `SEC_R` | 비식용 원료 | 10% | `mean(S_R1 ~ S_R3)` | 동일 가중 `1/3` |

### Step 3. 최종 종합 점수 및 방향성 계약
```text
Overheat Score = 0.25*SEC_E + 0.25*SEC_I + 0.10*SEC_P + 0.30*SEC_F + 0.10*SEC_R
```
- **가중치 합계**: `1.00` (100%)
- **DB 저장 정밀도**: 소수점 둘째 자리 (`0.00`)
- **UI 표시 정밀도**: 소수점 첫째 자리 (`0.0`, `미국 물가` 등 기존 상세페이지와 통일)
- **방향성 분리 (기존 사이트 일관성 유지)**:
  - **DB 원본 (25개 품목 · 5대 섹터)**: v1.1 그대로 **가격 수준/과열도**(높을수록 비쌈·원가 부담) 저장 → 타 대시보드 모듈형 재활용.
  - **메인 게이지 표시**: `시장 우호 점수 = 100 - Overheat Score` (높을수록 시장 우호/초록, 낮을수록 부담/빨강 — `미국 물가` 등 12개 경제지표 통일).
  - **하단 5대 섹터 타일**: 가격 과열도(`0~100`)와 구간 상태 병기(`80~100 과열 경보`, `60~79 강세`, `40~59 중립·균형`, `20~39 약세·안정`, `0~19 극단적 저점`).

### 4대 경제 시나리오 검산 기준 (단위 테스트 필수 고정값, 과열도 기준)
| 시나리오 | 에너지 | 금속 | 귀금속 | 식량 | 원료 | 종합(과열도) | 시장 우호(`100-S`) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| A. 공급발 스태그플레이션 | 92 | 78 | 70 | 90 | 65 | **83.0** | 17.0 |
| B. 경기 침체·디플레 | 12 | 18 | 62 | 28 | 15 | **23.6** | 76.4 |
| C. AI·인프라 붐 | 45 | 88 | 75 | 40 | 60 | **58.8** | 41.2 |
| D. 기후·작황 쇼크 | 40 | 30 | 55 | 92 | 50 | **55.6** | 44.4 |

---

## 3. 25개 지표 전체 마스터 리스트

| 섹터 | 코드 | 품목명 | 출처 | Series ID / Ticker | 주기 |
| --- | --- | --- | --- | --- | --- |
| 에너지 (25%) | `E1` | WTI 원유 | FRED | `DCOILWTICO` | 일간 |
| 에너지 (25%) | `E2` | 브렌트 원유 | FRED | `DCOILBRENTEU` | 일간 |
| 에너지 (25%) | `E3` | 천연가스 (헨리허브) | FRED | `DHHNGSP` | 일간 |
| 에너지 (25%) | `E4` | 석탄 (호주산) | FRED | `PCOALAUUSDM` | 월간 |
| 산업금속 (25%) | `I1` | 구리 | FRED | `PCOPPUSDM` | 월간 |
| 산업금속 (25%) | `I2` | 알루미늄 | FRED | `PALUMUSDM` | 월간 |
| 산업금속 (25%) | `I3` | 철광석 | FRED | `PIORECRUSDM` | 월간 |
| 산업금속 (25%) | `I4` | 아연 | FRED | `PZINCUSDM` | 월간 |
| 산업금속 (25%) | `I5` | 니켈 | FRED | `PNICKUSDM` | 월간 |
| 산업금속 (25%) | `I6` | 주석 | FRED | `PTINUSDM` | 월간 |
| 산업금속 (25%) | `I7` | 납 | FRED | `PLEADUSDM` | 월간 |
| 귀금속 (10%) | `P1` | 금 (Gold) | ETF | `GLD` (대체: `IAU`) | 일간 |
| 귀금속 (10%) | `P2` | 은 (Silver) | ETF | `SLV` | 일간 |
| 식량·농축산 (30%) | `F1` | 밀 | FRED | `PWHEAMTUSDM` | 월간 |
| 식량·농축산 (30%) | `F2` | 옥수수 | FRED | `PMAIZMTUSDM` | 월간 |
| 식량·농축산 (30%) | `F3` | 대두 (콩) | FRED | `PSOYBUSDM` | 월간 |
| 식량·농축산 (30%) | `F4` | 쌀 | FRED | `PRICENPQUSDM` | 월간 |
| 식량·농축산 (30%) | `F5` | 소고기 | FRED | `PBEEFUSDM` | 월간 |
| 식량·농축산 (30%) | `F6` | 돼지고기 | FRED | `PPORKUSDM` | 월간 |
| 식량·농축산 (30%) | `F7` | 닭고기 (가금류) | FRED | `PPOULTUSDM` | 월간 |
| 식량·농축산 (30%) | `F8` | 설탕 | FRED | `PSUGAISAUSDM` | 월간 |
| 식량·농축산 (30%) | `F9` | 커피 | FRED | `PCOFFOTMUSDM` | 월간 |
| 비식용 원료 (10%) | `R1` | 목재 생산자물가지수 (미국 목재·목제품 대체 지표) | FRED | `WPU081` | 월간 |

R1 대체 확정: #8692 실측 59개월, 2022-01~2026-11, 최신성 및 N=36 충족. 글로벌 목재 현물가격과 동일하지 않으며 기존 R1 가중치는 유지한다.
| 비식용 원료 (10%) | `R2` | 면화 | FRED | `PCOTTINDUSDM` | 월간 |
| 비식용 원료 (10%) | `R3` | 천연고무 | FRED | `PRUBBUSDM` | 월간 |

---

## 4. 데이터 수집 및 운영 방어 정책
1. **FRED 호출 규칙**: `observation_start=2022-01-01` 초기 백필, 일일 증분 시 직전 최신일 기준 **최근 90일 Upsert**(IMF 월간 수정치 반영), `value == "."` 결측 제외.
2. **HTTP 200 함정 방어 (M1 필수)**: FRED 중단(Discontinued) 시리즈도 HTTP 200으로 응답하므로 **23개 전수 `observation_date`가 최근 2~3개월 이내인지 실측 검증**하고, 중단 시리즈는 대체 시리즈를 확정해 기록.
3. **귀금속 상업용(AdSense) 라이선스 (Alpaca 전면 금지)**: `Alpaca`는 2026-12-02 사용자 결정 및 `#5197`로 공식 폐기됨(`docs/ALPACA_SHARED_QUOTA_R1.md`). 신규 호출·재사용·재시도·복구·설치·quota 진단·계획서 재언급 전면 금지 (`#8074` 23번 `alpacaPresent=false`는 정상 폐기 상태). `Twelve Data` 무료 플랜·무료 `MarketParquet`도 금지. 귀금속(`P1 금`, `P2 은`) 원천은 `docs/API_SOURCE_RIGHTS_REGISTRY.md` 기준 승인된 무료 공공 원천(FRED 등) 또는 이미 승인된 유료 원천(`MarketParquet` 유료 일봉/시간봉 저장소 등)만 M1에서 검토·확정.
4. **Forward-Fill & `stale_flag`**:
   - 일간 배치 시 월간 20개는 직전 최신 확정 발표값 유지, 일간 5개(`E1~E3`, `P1~P2`)만 매일 새 종가로 갱신.
   - API 실패 또는 임계치 초과(**일간 5영업일 / 월간 60~70일 미갱신**) 시 `0점` 처리 금지 → 직전 유효 점수 유지 + `stale_flag = true`.
   - 섹터 내 **50% 이상 동시 결측** 시에만 직전일 섹터 점수를 보존.
5. **기존 공용 시리즈 절대 보존**: `MCOILWTICO`, `MCOILBRENTEU`, `GASREGCOVM`은 `inflation`, `stagflation`, `supplyShock`에서 공용 사용 중이므로 절대 삭제·변조하지 않음.

---

## 5. 작업 경로 (파일 목록)

### 신규 (예정)
- `lib/market-score/commodities-v11-catalog.mjs` — 25개 지표·5대 섹터 메타데이터 및 가중치 단일 진실 원천
- `lib/market-score/commodities-v11-engine.mjs` — 순수 산식(`mid-rank`, 중복 보정, Forward-Fill, `stale_flag`, 클램핑, `100 - overheat` 변환)
- `scripts/pc-writer/commodities-v11-collector.mjs` — FRED 23개 백필/90일 Upsert + `GLD`/`SLV` 상업용 피드 연동 (`quotaFetch` 준수)
- `scripts/pc-writer/commodities-v11-storage.mjs` — 기존 SQLite(`market_input_batches_v1` / `market_public_snapshots_v1`) 재사용 저장·조회 계층
- `tests/commodities-v11-engine.test.mjs` — 4대 시나리오(83.0 / 23.6 / 58.8 / 55.6), 동률, 결측 `"."`, `stale_flag`, 50% 결측 보존, 반전 계약
- `tests/commodities-v11-collector.test.mjs` — 90일 Upsert, HTTP 200 중단 감지, `stale_flag` 방어, 기존 공용 시리즈 보존

### 수정 대상
- `lib/economic-commodity-stored-display-r4.mjs` — v1.1 검증·표시 어댑터(일간 차트, 1주~1년 변동폭, 5대 섹터 타일, 25개 지표 표)
- `worker/market-score-r1.mjs` — `commodities` 도메인에 v1.1 저장 결과 연결 (`MCOILWTICO`/`MCOILBRENTEU`/`GASREGCOVM` 공용 입력 보존)
- `scripts/pc-writer/collect-local.mjs` — `PT3H` 다중 수집 배치(`CORE_MARKET_JOBS_PER_CYCLE`)에 v1.1 수집기 연결 (기존 `runCoreMarketJobBatch` 계약 유지)
- `app/economic-indicators/economic-detail-panel.tsx` — **`미국 물가` 표준 레이아웃 유지** 하에 `commodities` 5대 섹터 타일·25개 지표 표·일간 차트·최신 안내 문구 통합 (**`if (...) return` 가로채기 절대 금지**)
- `app/economic-indicators/commodities/page.tsx` — 메타데이터/SEO 문구를 5대 섹터·25개 지표 기준으로 갱신

### 참조 (수정 전 반드시 확인)
- `app/economic-indicators/inflation/page.tsx` — 최신 상세페이지 UX 기준
- `lib/economic-inflation-stored-display-r4.mjs` — 일간/혼합 주기 차트 및 비교기간 표시 패턴
- `docs/API_SOURCE_RIGHTS_REGISTRY.md` — 상업용 이용권·회신 정본 (귀금속 원천 결정 시 필수 대조)
- `docs/ALPACA_SHARED_QUOTA_R1.md` — Alpaca 전면 폐기(`#5197`) 정본 (재사용 절대 금지)
- `scripts/check-candidate-writer-scheduled-r3.mjs` — Cloudflare 빌드 게이트 호환성 확인

---

## 6. 단계별 작업 계획 (M0 ~ M10)
| 단계 | 내용 | 완료 기준 |
| --- | --- | --- |
| **M0** | 브랜치 최신 `origin/main` 동기화 및 기존 코드/의존성 조사 | 기준선 및 영향 범위 기록 |
| **M1** | FRED 23개 생존 + 최신 `observation_date`(2~3개월 이내) 실측 및 `GLD`/`SLV` 상업용 피드 확정 | 25/25 원천 확정(중단 시리즈 대체 포함) |
| **M2** | SQLite/D1 저장 계약 확정 (기존 테이블 재사용, 스키마 무변경 우선) | 저장·조회 포맷 확정 |
| **M3** | 순수 산식 모듈 구현 + 4대 시나리오·결측·`stale_flag` 단위 테스트 | 테스트 100% PASS |
| **M4** | 수집기 구현(`2022-01-01` 백필, 90일 Upsert, `quotaFetch`) | 단위·모의 수집 테스트 PASS |
| **M5** | `commodities` 계산·게시 경로 연결 및 공용 시리즈 무결성 검증 | 기존 `inflation`/`stagflation`/`supplyShock` 회귀 0건 |
| **M6** | `미국 물가` 기준 차트·상세 UI 최신화 (표준 레이아웃 유지, 5대 섹터 타일·25개 지표 표) | 로컬 렌더링/계약 테스트 PASS |
| **M7** | 전체 회귀 테스트 + `lint_typecheck` + `build_bundle` + `check-candidate-writer-scheduled-r3.mjs` 점검 | 로컬·게이트 PASS |
| **M8** | PR 생성 → exact-HEAD 전체 CI PASS → `main` 병합 | 머지 SHA 확보 |
| **M9** | Native Core B 설치(변경 파일·import/export 전수 포함) → Core 1회 실행(`publicationExit=0`, `marketStatus=VERIFIED`) → Cloudflare 배포 | `#8074` 8번 + Cloudflare `SUCCESS` |
| **M10** | 운영 API(`/api/market-score`, 상세) 및 라이브 UI(`390px`/`1280px`) 검증 | `#2727` 진행 원장 100% 및 종결 |

---

## 7. `#8074` 상용화 운영 지침 (필수 준수)
1. **`#8074` 상시 운영 원장 우선 조회**
   - 운영 Core/Controller SHA, 무결성, `publicationExit`, `marketStatus`, `marketValidationIssues`, `marketFailures` 확인 시 `ansqhd5774-Choi/zgmini-pc-control#8074`를 **먼저 조회**합니다.
   - 불필요한 Controller 중복 진단 요청을 금지합니다.
2. **라벨·제목 접수 계약 준수 (`#8564` 가드)**
   - `pc-maintenance` / `pc-job` / `pc-writer-b-install` 이슈 생성 시 라벨과 정식 제목을 정확히 일치시킵니다(`pc-controller-update`, `pc-writer-source-install`, `pc-job`).
   - Preimage(`pc-job`) → Effect PR → Install(`pc-writer-source-install`) 순서를 따릅니다.
3. **Native Core B 설치 시 의존성 전수 검증**
   - Manifest/Effect 작성 전, 변경·추가된 모든 파일의 상대 `import` 경로 및 named `export` 존재 여부를 전수 확인합니다(과거 `korea-publication.mjs` `verifyKoreaPublication` 누락으로 발생한 `pubExit=1` 재발 방지).
   - `config.json` 수동 수정 절대 금지.
4. **Cloudflare 빌드 게이트 호환성 확인**
   - 필수 환경변수나 스케줄러 계약을 변경할 때 `scripts/check-candidate-writer-scheduled-r3.mjs` 등 빌드 게이트의 더미 fixture 키도 반드시 함께 점검·갱신합니다(과거 `KRX_API_KEY` → `FSC_API_KEY` 누락 재발 방지).
5. **운영 스케줄 및 안전 경계**
   - `ZGMINI-PC-Local-Core` `PT3H` 주기(`collect-local.mjs` 1회당 최대 6개 Job 다중 수집)를 유지합니다.
   - 구버전 `ZGMINI-PC-Local-Korea`(`72e78ff9`)는 `Disabled` 상태를 절대 해제하지 않습니다.
6. **UI 표준 레이아웃 보호**
   - `app/economic-indicators/economic-detail-panel.tsx`에서 `if (...) return`으로 전체 화면을 가로채지 않습니다(과거 `#2493` 자금흐름 페이지 훼손 재발 방지).
7. **정직한 진행 원장 관리**
   - 커밋·CI·Native Core 설치·Cloudflare 배포·운영 API·라이브 UI 증거를 각각 구분하여 기록하며, 미검증 항목은 절대 완료 처리하지 않습니다.

---

## 8. 작업자 지시문 (복사·전달용)
```text
#2727 작업 지시문 — 미국 유가원자재 v1.1 산식 개편 & 물가 기준 일간 차트·상세 UI 최신화

1. 작업 대상
- 저장소: ansqhd5774-Choi/zgmini
- 관리 이슈: #2727
- 작업 브랜치: feat/2727-commodities-v11-redesign-20261225
- 실행 계획·지침 문서: docs/2727_COMMODITIES_V11_REDESIGN_EXECUTION_PLAN_20261225.md

2. 착수 순서 (M0 → M1부터 즉시 실행)
- 먼저 계획 문서를 읽고 최신 origin/main과 동기화하십시오.
- M1: FRED 23개 Series ID의 실제 응답(HTTP 200뿐 아니라 최신 observation_date가 최근 2~3개월 이내인지 필수 확인)을 검증해 중단·결측 대체 시리즈를 확정하고, 귀금속(금·은)은 docs/API_SOURCE_RIGHTS_REGISTRY.md 기준으로 승인된 무료 공공 원천(FRED 등) 또는 승인된 유료 원천(MarketParquet 유료 저장소 등)만 검토·확정하십시오. (Alpaca는 #5197로 공식 폐기됨 — 신규 호출·재사용·검토·진단 전면 금지, #8074 23번 alpacaPresent=false는 정상 폐기 상태)
- 이후 M2 → M10 순서대로 구현·테스트·PR·CI·main 병합·Native Core B 설치·Cloudflare 배포·운영 API/UI(390px/1280px) 검증을 수행하십시오.

3. 핵심 설계·안전 원칙 (절대 위반 금지)
- 산식: v1.1 (N=756 일간 유효 / N=36 월간 유효 mid-rank, 원유 중복 보정 1:1:1, 4대 시나리오 83.0/23.6/58.8/55.6 단위 테스트 고정).
- 방향성: DB 원본(25개 품목·5대 섹터)은 과열도(높을수록 비쌈) 저장, 메인 게이지는 100 - Overheat Score(높을수록 시장 우호/초록, 소수점 첫째 자리)로 기존 미국 물가와 통일하고 하단 5대 섹터 타일에 과열도·상태를 병기하십시오.
- 기존 공용 시리즈(MCOILWTICO, MCOILBRENTEU, GASREGCOVM) 삭제·변조 금지 (inflation/stagflation/supplyShock 공용).
- UI: 미국 물가 상세페이지 기준의 표준 economic-detail-panel.tsx 레이아웃 유지 (if(...) return 가로채기 금지).
- 운영(#8074 상용화 규칙):
  1) 운영 상태/SHA/publicationExit/marketStatus 확인은 zgmini-pc-control#8074 우선 조회(중복 진단 요청 금지).
  2) #8564 라벨·제목 접수 계약 준수.
  3) Native Core B 설치 전 변경 파일·상대 import/named export 누락 0건 확인.
  4) 환경변수 변경 시 scripts/check-candidate-writer-scheduled-r3.mjs 등 Cloudflare 빌드 게이트 fixture 동시 점검.
  5) ZGMINI-PC-Local-Core PT3H 유지 및 구버전 ZGMINI-PC-Local-Korea(Disabled) 재활성화 금지.

4. 보고 방식
- 매 단계 종료 시 실제 커밋 SHA, 테스트/CI 결과, #8074/API/UI 실측 증거를 #2727 진행 원장에 기록하십시오. 미검증 항목을 완료 처리하지 마십시오.
```
