# 미국 자금 흐름 Core 8 신규 산식 및 화면 개편 작업 계획서 (#2490)

- **추적 이슈**: [ansqhd5774-Choi/zgmini#2490](https://github.com/ansqhd5774-Choi/zgmini/issues/2490)
- **작업 브랜치**: `feat/2490-us-fund-flows-core8-20261222`
- **대상 화면**: `https://zgmini.kr/economic-indicators/fund-flows/`
- **설계 정본**: [미국 자금 흐름 신규 산식 레시피 (최종)](https://docs.google.com/document/d/1pOMPc8gMs2aBRrxaskPvrM3ihIFMJPRfjlLcPdP8U2w/edit) (2026-12-22)
- **개정일**: 2026-12-22 KST

> **프로젝트 규칙 정합성**: `marketparquet.com` 의존성은 제외한다. Phase 2 선택 확장은 `www.cftc.gov`(COT)까지만 허용한다. 신규 도메인 추가는 0개다.

---

## 0. 현행 코드 대조 및 재사용 범위

| 구분 | 현재 파일 / 상태 | 개편 방향 |
| --- | --- | --- |
| 페이지 | `app/economic-indicators/fund-flows/page.tsx` (`<EconomicDetailPage id="fundFlows"/>`) | 공통 상세 페이지와 연동하여 3상태·날짜 3필드·단위·`previous_raw`·`word-break: keep-all` 표시 |
| 저장 표시 검증기 | `lib/economic-fund-flow-stored-display-r4.mjs` (`METHOD = 'FUND_FLOW_R54_1'`, SEC 4개 팩터 고정) | 기존 R54 회귀를 보존하면서 신규 `FUND_FLOW_CORE8_R1` (12필드 JSON 스키마) 표시 검증 추가 |
| SEC 원자료 수집 | `lib/market-score/sec-fund-flow-r1-provider.mjs` (`Section.3_Flows_Table.3.2`) | 그대로 재사용하여 `C4_FUND_NET_FLOW`, `C5_INDEX_NONINDEX_OUTFLOW`에 연결 |
| FRED 기존 시리즈 | `WALCL`, `WTREGEN`, `RRPONTSYD` (`economic-liquidity` 기존 파이프라인) | SQLite 기존 원자료 재사용(중복 FRED 호출 금지) + `WRMFNS`, `DPSACBW027SBOG`만 신규 수집 |
| 호스트 허용 정책 | `scripts/pc-writer/quota-policy.mjs` | `api.stlouisfed.org`, `markets.newyorkfed.org`, `data.financialresearch.gov`, `home.treasury.gov`, `www.federalreserve.gov`, `www.sec.gov`, `www.cftc.gov` 이미 등록됨 |

---

## 1. 검증된 데이터 소스·엔드포인트·주의사항

1. **FRED (`api.stlouisfed.org`)**
   - `https://api.stlouisfed.org/fred/series/observations?series_id={SERIES_ID}&api_key={FRED_API_KEY}&file_type=json`
   - `WALCL`(주간, 연준 총자산, 백만 달러), `WTREGEN`(주간, TGA, 백만 달러), `RRPONTSYD`(일간, ON RRP, 십억 달러), `WRMFNS`(주간, 리테일 MMF — 중단된 `WRMFSL` 대체), `DPSACBW027SBOG`(주간, 상업은행 예금)
   - 순유동성 `WALCL - WTREGEN - RRPONTSYD`: 반드시 단위 통일 후 차감(`RRPONTSYD * 1000` 또는 전체 `USD_B` 통일) 및 수요일 기준일(휴장 시 직전 영업일) 정렬
2. **NY Fed (`markets.newyorkfed.org`)**
   - SOFR: `https://markets.newyorkfed.org/api/rates/secured/sofr/last/{n}.json`
   - Repo/SRF: `https://markets.newyorkfed.org/api/rp/repo/all/results/last/{n}.json`
   - 무료/무키, 영업일 ~08:00 ET 발표
3. **OFR (`data.financialresearch.gov`)**
   - 단건: `https://data.financialresearch.gov/v1/series/timeseries?mnemonic={MNEMONIC}` (`REPO-DVP_OV_LE30-P`, `REPO-DVP_OV_G30-P`)
   - 카탈로그 1회 덤프(요청마다 호출 금지): `?dataset=repo`, `?dataset=mmf`
   - **금지 경로(403 Missing Authentication Token)**: `/v1/series/search`, `/v1/series/metadata`, `/v1/metadata/series`, `/v1/series/datasets`
4. **Treasury TIC (FRED JSON 우선)**
   - 기본 수집: 기존 FRED JSON API `FORLTEQTYPOS99996`, `FORTREASPOS99990`, `FORTREASPOS99991` (월간, USD_M). ZIP은 자동 수집에서 제외하고 교차검증에만 사용한다.
   - 보조 교차검증 ZIP 아카이브: `https://home.treasury.gov/archives-of-tic-monthly-data-releases` (`slt_table#`, `mfhhis`)
5. **Fed DDP (`www.federalreserve.gov`)**
   - H.4.1(`rel=H41`), H.8(`rel=h8`), Z.1(`rel=Z.1`) 교차검증·백필 보조
6. **SEC (`www.sec.gov`)**
   - `Section.3_Flows_Table.3.2` (`All - Net`, `All - Net MoM`, `Index - Net + Non-Index - Net`, `All - Outflow`)
7. **CFTC COT (`www.cftc.gov`, Phase 2 선택 확장 전용)**
   - 연도별: `https://www.cftc.gov/files/dea/history/fut_fin_txt_{YYYY}.zip`
   - 장기 통합(2006–2016): `https://www.cftc.gov/files/dea/history/fin_fut_txt_2006_2016.zip`

---

## 2. Core 8 / Phase 1 API 폴백 / Phase 2 선택 확장 가중치 표

| 축 | 지표 ID | 소스 | Core 8 | Phase 1 폴백 | Phase 2 (CFTC 선택) |
| --- | --- | --- | --- | --- | --- |
| 유동성·대기자금 (35%) | `C1_NET_LIQ` | FRED `WALCL`, `WTREGEN`, `RRPONTSYD` | 20% | 40% | 재정규화 |
| 유동성·대기자금 (35%) | `C2_RETAIL_MMF` | FRED `WRMFNS` | 8% | 15% | 재정규화 |
| 유동성·대기자금 (35%) | `C3_BANK_DEPOSITS` | FRED `DPSACBW027SBOG` | 7% | 15% | 재정규화 |
| 등록펀드 수급 (30%) | `C4_FUND_NET_FLOW` | SEC `All - Net`, `All - Net MoM` | 18% | 0% | 재정규화 |
| 등록펀드 수급 (30%) | `C5_INDEX_NONINDEX_OUTFLOW` | SEC `Index+Non-Index`, `All - Outflow` | 12% | 0% | 재정규화 |
| 해외 자금 유입 (20%) | `C6_TIC_TOTAL_FLOW` | FRED JSON `FORLTEQTYPOS99996` | 12% | 0% | 재정규화 |
| 해외 자금 유입 (20%) | `C7_TIC_MFH` | FRED JSON `FORTREASPOS99990` · `FORTREASPOS99991` | 8% | 0% | 재정규화 |
| 단기자금 압력 (15%) | `C8_SHORT_FUNDING` | NY Fed SOFR/SRF + OFR `LE30`/`G30` | 15% | 30% | 재정규화 |
| 포지셔닝 (선택) | `E1_CFTC_COT` | CFTC 금융선물 ZIP | 0% | 0% | 10% 기준 재정규화 |
| **합계** | — | — | **100%** | **100%** | **100%** |

---

## 3. 정규화·임계값·지연 감쇠 수식

- **기본 정규화**: Rolling Percentile Rank (일간·주간 3~5년, 월간 5년 60개월), `score = 100 * (count(x < v) + 0.5 * count(x == v)) / N`
- **대체 정규화**: Clipping Z-score (`z_clip = max(-3, min(3, z))`, `score = ((z_clip + 3) / 6) * 100`)
- **역방향 지표**: `C8_SHORT_FUNDING`, `All - Outflow`, `C2_RETAIL_MMF` 급증 경고 → `100 - score`
- **최소 표본**: 일간 250 / 주간 52 / 월간 24 (미달 시 `score = null`, `data_status = "RAW_PRESENT"`, 가중치 0)
- **해석 임계값**: 65~100 긍정 / 35 초과~65 미만 중립 / 0~35 부정
- **지연(Staleness)**: 일간 > 영업일 3일, 주간 > 14일, 월간 > 75일 → `is_stale = true`
- **감쇠·재정규화**: `MISSING`/표본미달 → `0`, `is_stale` → 기본 가중치 `× 0.5`, 2배 초과(주간 28일 / 월간 150일) → `0`. 최종 `sum(weight_effective) === 1.0`.

---

## 4. 12필드 JSON 스키마 및 UI 결함 수정 규칙

필수 12필드: `tier`, `data_status`, `source_url`, `unit`, `raw_value`, `previous_raw`, `score`, `observation_date`, `release_date`, `as_of`, `is_stale`, `weight_effective`

1. **`data_status` 3상태 enum 강제**: `RAW_PRESENT` | `DERIVED_SCORE_ONLY` | `MISSING`
2. **원자료 존재 시 오류 문구 차단**: `RAW_PRESENT`이고 `raw_value != null`이면 오류 문구 전면 차단 (`score == null`일 때만 점수 칸 `"표본 부족"`/`"-"`)
3. **`previous_raw`**: 직전 유효 관측치 저장(없을 때만 `null`, `0` 대체 금지)
4. **날짜 3필드 분리**: `observation_date` / `release_date` / `as_of`
5. **단위 통일**: 금액 지표 `USD_B`(또는 `USD_M`) 통일 및 `unit` 명시
6. **한글 UI 줄바꿈**: 카드 제목·표 헤더·배지·안내 문구에 `word-break: keep-all;` 적용

---

## 5. 과거 4개 스트레스 구간 검증 체크리스트

- [ ] **2020-03 충격**: `C8_SHORT_FUNDING` 급등→점수 급락, `C2_RETAIL_MMF`(`WRMFNS`) 급증, `C1_NET_LIQ` 반등, 펀드 유출(`USD_B`) 일관성
- [ ] **2022 긴축**: `C1_NET_LIQ` 하락, `C3_BANK_DEPOSITS` 둔화
- [ ] **2023-03 SVB**: 예금 이탈 vs 리테일 MMF 유입 분리 노출, `observation_date`/`release_date` 불일치로 인한 `is_stale` 오작동 없음
- [ ] **2025-12 QT 종료 ~ 2026**: 1000배 단위 오차 0건, `WRMFNS` 정상 수집, OFR 403 경로 미호출, Phase 1 ↔ Core 8 전환 시 `weight_effective` 합계 `1.0` 유지

---

## 6. 구현 단계 (Milestones)

- **M1**: 계획서·계약 확정 (본 문서 + `#2490`), `market-score` 공식 종합점수 가중치 무영향 범위 유지 (`FUND_FLOW_CORE8_R1` 독립 버전)
- **M2**: Phase 1 API 수집·계산기 (`WRMFNS`, `DPSACBW027SBOG`, 기존 `WALCL`/`WTREGEN`/`RRPONTSYD` 재사용, NY Fed SOFR/SRF, OFR `LE30`/`G30` 403 가드, SEC 4항목 재사용) + 12필드 JSON + 단위 테스트
- **M3**: UI/표시 검증기 개편 (`data_status` 3상태, `previous_raw`, 날짜 3필드, `unit`, `word-break: keep-all`) + PC/모바일 회귀 테스트
- **M4**: FRED JSON TIC 3종 연동 (ZIP 기본 수집 제외) → Core 8 100% 완성 + 4개 스트레스 구간 백테스트
- **M5**: PR/CI 병합 → 정규 Native Core B 설치 → `shared-ops-pc-watcher.mjs` Idle 1회 자동 실행 확인(`zgmini#2482`) → `/economic-indicators/fund-flows/` 라이브 API/화면 Readback

---

## 7. 검증된 작업 경로 및 운영 경계

### 7.1 개발 저장소·도구 경로
| 구분 | 검증된 경로 / 값 |
| --- | --- |
| 대상 저장소 | `ansqhd5774-Choi/zgmini` |
| 작업 브랜치 | `feat/2490-us-fund-flows-core8-20261222` |
| 로컬 개발 워크스페이스 | `E:\ZGmini\VScode\zgmini` (기존 미커밋 변경 보존 필수, 필요 시 별도 격리 clone/worktree 사용) |
| Node.js 실행기 | `E:\ZGmini\runtime\node.exe` |
| Git 실행기 | `C:\Program Files\Git\cmd\git.exe` |
| GitHub CLI | `C:\Program Files\GitHub CLI\gh.exe` |
| PowerShell 5.1 규칙 | `$ErrorActionPreference = 'Continue'`, 모든 네이티브 명령 후 `$LASTEXITCODE -ne 0` 검사, `gh` 본문은 UTF-8(no-BOM) 임시 파일(`--body-file`) 사용 |

### 7.2 운영 PC 보호 경로 (읽기 전용 조회만 허용 · 직접 수정 금지)
| 경로 | 용도 |
| --- | --- |
| `E:\ZGmini\data\` | SQLite 원자료·로컬 이력 |
| `E:\ZGmini\data\pc-writer\config.json` | 현재 `coreRelease.source` 확인 (읽기 전용) |
| `E:\ZGmini\data\pc-writer\local-core-completed-last-run.json` | 최근 완료 Core SHA 및 `status` 확인 (읽기 전용) |
| `E:\ZGmini\projects\core-releases\<coreRelease.source>\` | 설치된 불변 Native Core 릴리스 확인 (읽기 전용) |
| `E:\ZGmini\automation\pc-control\` | Controller 설치본 (직접 수정 금지) |
| `E:\ZGmini\automation\pc-maintenance\` | Maintenance 수신기 (직접 수정 금지) |
| `E:\ZGmini\automation\pc-watchdog\` | Watchdog 설치본 (직접 수정 금지) |
| `E:\ZGmini\automation\shared-ops-8074\` | `#8074` 단일 게시자 및 실시간 watcher (직접 수정 금지) |

### 7.3 공식 운영 자동화 경로
- **공통 최신 상태 조회**: [zgmini-pc-control#8074](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/8074) (중복 조회 전 우선 참조, 수정 금지)
- **Native Core B 정규 설치**: `zgmini-pc-control`의 `docs/operations/immutable-core-release.md` 절차 준수 (릴리스 등록/preimage PR → `pc-job` 사전검증 → effect PR → `pc-writer-source-install`)
- **설치 직후 1회 자동 실행**: `shared-ops-pc-watcher.mjs`가 새 `coreRelease.source` 감지 + `ZGMINI-PC-Local-Core`가 `Ready(Idle)`일 때 1회 자동 시작 (`zgmini-pc-control#8256`, `zgmini#2482` 반영)
- **해시 규격**: `preimageManifestSha256` / `effectSha256`는 40자 Git blob SHA가 아닌 원본 바이트 **64자 소문자 SHA-256** (`Get-FileHash -Algorithm SHA256`) 사용

### 7.4 검증된 `zgmini` 대상·재사용 파일 경로
| 영역 | 파일 경로 (검증 완료) | 역할 / 주의 |
| --- | --- | --- |
| 페이지·UI | `app/economic-indicators/fund-flows/page.tsx` | 상세 페이지 진입점 (`<EconomicDetailPage id="fundFlows"/>`) |
| 페이지·UI | `app/economic-indicators/economic-detail-page.tsx` | 상세 페이지 레이아웃 및 오류/결측 렌더링 |
| 페이지·UI | `app/economic-indicators/economic-detail-panel.tsx` | 지표 패널 (`RAW_PRESENT` 시 오류 문구 차단, `previous_raw`, 날짜 3필드) |
| 페이지·UI | `app/economic-indicators/economic-detail-side-rails.tsx` | 보조 레일 |
| 페이지·UI | `app/economic-indicators/economic-detail.css` | 한글 줄바꿈(`word-break: keep-all;`) 적용 |
| 카탈로그 | `lib/economic-detail-catalog.ts` | `fundFlows` 메타데이터·출처 설명 |
| 표시 검증기 | `lib/economic-fund-flow-stored-display-r4.mjs` | 현행 `FUND_FLOW_R54_1` 검증기 (회귀 보존 + 신규 `FUND_FLOW_CORE8_R1` 병행) |
| 유동성 표시 | `lib/economic-liquidity-stored-display-r4.mjs` | `WTREGEN`, `RRPONTSYD` 기존 표시 계약 참고 |
| SEC 재사용 | `lib/market-score/sec-fund-flow-r1-provider.mjs` | `Section.3_Flows_Table.3.2` 기존 제공자 |
| SEC 재사용 | `lib/market-score/sec-fund-flow-xlsx-r1.mjs` | SEC XLSX 파서 |
| FRED 재사용 | `lib/diagnostic-layer/input-registry.mjs` | `WALCL`/`WTREGEN`/`RRPONTSYD` 기존 입력 정의 |
| FRED 재사용 | `lib/market-score/liquidity-active-public-domain-r1.mjs` | 유동성 도메인 계산/출력 참고 |
| 매니페스트 | `worker/projection-input-manifest-r60.mjs` | `WALCL`/`WTREGEN`/`RRPONTSYD` 매니페스트 연결 확인 |
| PC Writer | `scripts/pc-writer/local-cycle.mjs` | 정규 사이클 실행 진입점 |
| PC Writer | `scripts/pc-writer/run-local.mjs` | 계산·게시 실행기 |
| 쿼터 정책 | `scripts/pc-writer/quota-policy.mjs` | 기존 7개 호스트 등록 확인 완료 |
| 쿼터 fetch | `scripts/pc-writer/quota-fetch.mjs` | 공통 fetch 래퍼 (Alpaca 차단 유지) |

---

## 8. 검증된 경로 기준 작업 지시문 (M2~M5 실행 가이드)

아래 지시문을 담당자에게 그대로 전달해 단계별로 실행한다.

### 사전 확인 (필수)
1. [zgmini-pc-control#8074](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/8074)에서 현재 운영 `main` SHA 및 설치된 Core SHA를 확인한다.
2. 작업 저장소에서 `git status`와 브랜치(`feat/2490-us-fund-flows-core8-20261222`)를 확인하고 기존 사용자 변경을 보존한다.
3. `marketparquet.com` 제외, OFR 403 경로 4종 호출 금지, 기존 `market-score` 공식 종합점수 가중치 무영향(`FUND_FLOW_CORE8_R1` 독립 버전) 원칙을 유지한다.

### 단계별 실행 지시
- **M2 — Phase 1 API 수집·계산기 구현**
  1. `lib/diagnostic-layer/input-registry.mjs`, `worker/projection-input-manifest-r60.mjs`에서 `WALCL`/`WTREGEN`/`RRPONTSYD` 저장 데이터를 재사용(중복 FRED 호출 금지)하고, `WRMFNS`(`WRMFSL` 대체)·`DPSACBW027SBOG` 수집을 추가한다.
  2. `C1_NET_LIQ = WALCL - WTREGEN - RRPONTSYD`는 수요일 기준일(휴장 시 직전 영업일) 정렬 후 반드시 단위 통일(`USD_B` 또는 `USD_M`)해 계산한다.
  3. NY Fed(`markets.newyorkfed.org`: `/api/rates/secured/sofr/last/{n}.json`, `/api/rp/repo/all/results/last/{n}.json`) 및 OFR(`data.financialresearch.gov`: `?mnemonic=REPO-DVP_OV_LE30-P`, `REPO-DVP_OV_G30-P`) 수집기를 `scripts/pc-writer/quota-fetch.mjs` 경유로 구현한다. **금지 403 경로(`/v1/series/search`, `/v1/series/metadata`, `/v1/metadata/series`, `/v1/series/datasets`) 차단 단위 테스트를 반드시 포함한다.**
  4. `lib/market-score/sec-fund-flow-r1-provider.mjs`를 재사용해 `C4_FUND_NET_FLOW`, `C5_INDEX_NONINDEX_OUTFLOW`에 연결한다.
  5. 섹션 3~4의 정규화·지연 감쇠(`0.5` / `0`)·재정규화(`sum(weight_effective) === 1.0`)·12필드 JSON 생성기를 구현하고, 유효/결측/표본미달/지연/403 경로 차단/단위 변환 단위 테스트를 통과시킨다.

- **M3 — 12필드 스키마 및 UI 결함 수정**
  1. `lib/economic-fund-flow-stored-display-r4.mjs`의 기존 `FUND_FLOW_R54_1` 검증 회귀를 보존하면서 `FUND_FLOW_CORE8_R1` 12필드 검증 경로를 추가한다.
  2. `app/economic-indicators/economic-detail-panel.tsx`, `economic-detail-page.tsx`, `economic-detail.css`, `lib/economic-detail-catalog.ts`에 다음을 반영한다:
     - `data_status` 3상태(`RAW_PRESENT` / `DERIVED_SCORE_ONLY` / `MISSING`)
     - `RAW_PRESENT`이고 `raw_value != null`이면 오류 문구 전면 차단 (`score == null`이면 점수 칸만 `"표본 부족"`/`"-"`)
     - `previous_raw` 표시(없으면 `null`, `0` 대체 금지)
     - `observation_date` / `release_date` / `as_of` 3필드 분리 표시 및 `unit` 명시
     - `word-break: keep-all;` 적용
  3. 기존 `tests/r4-economic-fund-flow-stored-display-57.test.mjs`, `tests/market-score-fund-flow-presentation.test.mjs` 및 신규 UI/스키마 회귀 테스트를 모두 통과시킨다.

- **M4 — FRED JSON TIC 3종 연동(Core 8 완성) + 4개 스트레스 구간 백테스트**
  1. 기존 FRED JSON 수집기로 `FORLTEQTYPOS99996`, `FORTREASPOS99990`, `FORTREASPOS99991`을 수집하고 `C6_TIC_TOTAL_FLOW`, `C7_TIC_MFH`에 연결한다. ZIP은 보조 교차검증 전용이다.
  2. 섹션 5의 4개 구간(**2020-03 충격 / 2022 긴축 / 2023-03 SVB / 2025-12 QT 종료~2026**)에서 방향성·단위(1000배 오차 0)·`is_stale`·Phase 1 ↔ Core 8 가중치 합계 `1.0`을 검증한다.

- **M5 — PR/CI 병합 → 정규 B 설치 → 자동 실행 확인 → 라이브 Readback**
  1. 명시적 변경 파일만 스테이징(`git add .` / `-A` 금지)하고 브랜치 푸시 → PR 생성 → CI 전체 PASS 확인 후 병합한다.
  2. `zgmini-pc-control`의 `docs/operations/immutable-core-release.md` 정규 절차(64자 SHA-256)로 Native Core를 설치한다.
  3. 정기 주기는 변경하지 않는다. `shared-ops-pc-watcher.mjs`의 Idle 1회 자동 실행(`zgmini#2482`) 또는 진행 중인 첫 신규 SHA 회차 완료를 `E:\ZGmini\data\pc-writer\local-core-completed-last-run.json`에서 확인한다.
  4. `https://zgmini.kr/economic-indicators/fund-flows/` 라이브 화면·API에서 12필드, `data_status`, `previous_raw`, 날짜 3필드, 단위, 한글 줄바꿈(PC/모바일)을 최종 대조한다.

### 금지 및 STOP 조건
- 운영 보호 경로(`E:\ZGmini\data\`, `pc-control`, `pc-maintenance`, `pc-watchdog`, `shared-ops-8074`, `core-releases`) 직접 수정 금지
- `ZGMINI-PC-Local-Core` 정기 실행 주기를 5분 등으로 축소 금지
- OFR 403 경로 4종 호출 및 `marketparquet.com` 의존성 도입 금지
- 가짜 값, `previous_raw` 임의 `0` 대체, 테스트 단언문 약화 금지
- `git add .` / `-A` / `reset` / `clean` / `rebase` / `force push` 금지
- **STOP 조건**: `market-score` 공식 종합점수 가중치 변경이 필요해지거나, 기존 `FUND_FLOW_R54_1` 회귀 테스트가 깨지거나, 403/인증 오류가 반복되면 즉시 중단하고 보고한다.

### 보고 형식
- 코드/테스트 결과, PR/CI/병합 SHA, 정규 설치 SHA, 첫 신규 SHA 실행 완료(`local-core-completed-last-run.json`), 라이브 API/화면 검증 결과를 **각각 분리해 한국어로 간결히 보고**한다.


## 9. Phase1 검증 기록 (2026-12-22)
- Head `460213a5aa592de7ec0ce2ef284f43c10ba29a74`: Node CI 50920108017, Secret Scan 50920108060, CodeQL 50920108105 모두 PASS.
- Hosted SEC 원본 요청 Run 50919562918: HTTP 403. 재요청 중단, 임시 Workflow 원복 완료. Table 3.1 USD 배율 실측 미완료; 검증되지 않은 값을 운영에 게시하지 않는다.
- Phase1 가중치 C1/C2/C3/C8=40/15/15/30, C4~C7=0. SEC 원본 검증은 별도 미해결 항목으로 유지한다. M3 표시 검증기 작업 착수 가능; M2 전체 계약 및 운영 Readback 완료를 의미하지 않는다.

### M3 진행 원장 — 2026-12-22
- 5cf8500: CI 4/4 PASS (Node 50923763121, Secret 50923763192, CodeQL 50923763125, Chromium 기존 50923763271). 신규 Core8 표시/API 시험 4/4 PASS. 기존 Chromium 결과는 Core8 실측 증거가 아니다.
- efa7567: 실제 상세 페이지 Core8 API fixture 기반 7개 viewport 회귀시험 추가.
- 89161d6: 기존 Hosted Chromium 로컬 서버 단계 연결 및 artifact 수집 등록.
- M3 80% 유지: 신규 Head CI, Core8 7개 실측 및 스크린샷 검수 미완료. Draft 유지. 운영 API readback 및 M2 잔여 조건은 별도 미완료.

### M3 실측 검수 — 2026-12-22 08:32 KST
- a9fe059 CI 4/4 PASS: 50925085018, 50925084851, 50925085037, 50925084941.
- Chromium job 157203139979: 320/375/390/430/540/1280/1440 모두 PASS, scroll=viewport, keep-all, mobile 1/desktop 2 columns, clipped=false.
- Artifact 17490942167 ZIP 다운로드 및 PNG 7개 육안 검수: 최초 방문 안내 팝업이 상단을 가려 최종 시각 증거 불충분.
- edcb167: 안내 팝업 닫기 및 panel screenshot 추가. 신규 Head 재검증 필요.
- M3 90% (추정), 완료 보류. M2 잔여 및 M4/M5 별도 유지. Draft 유지.

### M3 재검수
- 18fa225 CI 4/4 PASS (50926315760, 50926315783, 50926315766, 50926315794), Core8 7/7 PASS.
- Artifact 17492101450 panel PNG 7개 다운로드 및 육안 검수: 최초 방문 안내 제거 확인. 모바일 고정 내비게이션/채팅 버튼이 패널 일부에 겹치는 현상 관찰. 기존 공통 UI인지 별도 검증 필요.
- M3 90% 유지: 시각적 겹침 및 R54 fallback 브라우저 검증 잔여. M2 장기 변화율 산식 반영 및 SEC USD 실자료 확인 미완료. M4 착수 보류, Draft 유지.

### M3 공식 범위 종결 정정
- #2490 §8 M3 기준으로 공통 고정 메뉴/채팅 버튼 및 별도 R54 Chromium 시험을 완료 차단 조건에서 제외한다.
- 18fa225 Node CI 50926315760 원본 로그: R54 4-factor/CM-R1 allocation, source month, invalid/partial rejection, detail gating, calendar axis 및 fund-flow presentation 회귀 PASS. Core8 JSON/NDJSON PASS. Chromium 50926315794 7/7 PASS, 안내 팝업 제거 PNG 검수 완료.
- M3 개발 및 격리 검증 완료(100%). 운영 readback은 M5. M2는 SEC Table 3.2 재사용 계약 기준으로 잔여 계산 연결을 확인하며 Table 3.1 실자료 확보를 독립 M2 gate로 추가하지 않는다. M4/M5 미완료, Draft 유지.

### M2 완료 및 M4 착수
- Head 4c7e94c CI 5/5 PASS: 50943020125, 50943020123, 50943020166, 50943020126, 50943020136. Node 원본 로그 157263541502 및 157263541642에서 신규 2건과 기존 수정 2건 PASS, 전체 3개 shard 실패 0.
- C2/C3 두 기간 percentile 50:50 (원문 내부 배합 미지정에 따른 구현 선택), 최소 표본 유지. SEC Table 3.2 비율 폴백 단위 보존, Phase1 C4/C5 가중치 0. USD 실자료 미검증은 별도 제한으로 유지.
- M2 개발/격리시험 완료. M4 Treasury TIC ZIP 및 스트레스 백테스트 착수. M5 운영 설치/검증 미완료, Draft 유지.


### M4 개정 계약 — 2026-12-22

- 사용자 수정본에 따라 FRED JSON 우선 수집으로 전환한다. 기존 SQLite 및 quota-fetch 재사용, 신규 도메인 0개.
- C6는 해외 미국 주식 보유액 기반 대리지표이며 순매수액이 아니다. 평가손익 포함 가능성을 UI에 명시한다. C7은 동일 관측월의 공공·민간 국채 보유액 합계로 계산한다. 월간 및 3개월 변화율은 직전 1개월 및 3개월의 유효한 동일 기준월 자료가 있을 때만 산출한다. 분모 0 또는 결측은 null. 점수 배합 및 시리즈 의미는 원자료 검증 후 확정한다.
- C2/C3 두 기간 percentile 50:50 유지. SEC 403 미해결 동안 Phase 1 C4/C5 가중치 0 유지.
- 이번 기록은 계획 개정이며 수집기 구현, CI, 백테스트 완료를 주장하지 않는다.

### M4 구현 및 격리 회귀 검증
- Head 686096244ada045aa1c3b24d180c553e248b3ebe: CI 5/5 PASS (50957890308,50957890436,50957890520,50957890310,50957890327). Node job 157312959517 TIC 신규 시험 4/4 PASS, SQLite 재개방 및 실패 보존 포함. 전체 regression shard 3개 실패 0.
- FRED 공식 공개 메타데이터 3종 확인: 월간, Millions of Dollars, 시장가치 보유액. https://fred.stlouisfed.org/series/FORLTEQTYPOS99996 ; https://fred.stlouisfed.org/series/FORTREASPOS99990 ; https://fred.stlouisfed.org/series/FORTREASPOS99991 .
- 실제 JSON Hosted 백테스트 실행 영수증 미확보. 4개 스트레스 구간 미완료. 최신 개정 자료 기반 소급 검증과 당시 발표자료 기반 PIT 검증을 구분한다. M4 완료 및 Core8 활성화 보류, ZIP 자동 수집 금지 유지.


### M4 — 운영 저장자료 조사 #8291 (2026-12-22)
- Research source `50d94d229d4229acec7341c08fbed2bee478a4fb`; official receipt #8291 PASS / RESEARCH_COMPLETED / INPUTS_MISSING; private delivery DELIVERED; result SHA256 `98fab74cca2baeb36eb5ee48507b36e7e438984c70c372f28854b7d4798ce898`.
- Read-only core.sqlite census inspected 82 macro/TIC batches (limit 100); array-shaped series FORLTEQTYPOS99996, FORTREASPOS99990, FORTREASPOS99991 each absent (count 0); no first/last date. This is scoped to the inspected keys and shape, not a full database census.
- Four stress windows not executed; no synthetic substitution or phase2 activation. Existing Research prohibits network and credential inheritance; current Hosted workflows have no FRED credential reference. Existing Writer candidate uses env.FRED_API_KEY and existing fetch wrapper. Next: verify approved external acquisition contract or separately approved Writer collection path; preserve JSON-only approach. Operational writes 0, publicationAllowed false.

### M4 — TIC 과거 이력 보존·실제 JSON 검산 (2026-12-22 16:19 KST)

- 작업 브랜치 `feat/2490-us-fund-flows-core8-20261222`. 최신 Main `dea67866106f7b19ee39b5cd970ff99cfa6ec1a6`을 병합해 기존 신용 차트·다른 작업을 보존했다.
- 결함 수정 `3d750de1`: TIC 수집 때 공통 FRED 파서의 5년 필터와 월간 `slice(-60)`이 과거 자료를 제거하고 있었다. 원자료는 최대 1,200개월의 엄격한 날짜·중복 검증 후 보존하고, 점수 계산은 기존 5년/60개월 창을 그대로 적용한다. 주간 파서 기본 동작·현재 TIC 점수·가중치는 변경하지 않았다.
- 공식 수집기/쿼터 래퍼를 개발 환경에서 사용해 FRED JSON 3종을 각 1회, 총 3회 읽었다. 기존 provider loader로 인증했고 값·인증 URL을 출력/커밋하지 않았다. 독립 Research 실행기의 네트워크·인증 제한은 변경하지 않았다.
- **실제 자료:** `FORLTEQTYPOS99996`, `FORTREASPOS99990`, `FORTREASPOS99991` 각각 **503개, 1984-12-01~2026-10-01**, `USD_M`. 격리 SQLite에 저장했으며 운영 DB·게시값·Task 변경은 0건이다. #8291의 운영 저장자료 부재 판정은 당시 사실로 보존한다. 이번 자료 확보는 운영 DB 적재 완료를 뜻하지 않는다.
- 획득 코드 `762ea074c63833af25546d8d41244c3e02041545`, 검산 코드 `922eaa2e488b8ae9d65111e57a5425d1f60fa684`. 격리 배치 SHA256 `3067b40bad7d3c4b5a8a6f35e62f405afc1c1144c73d94fc96407bad76fdd95e`.
- TIC 전용 스트레스 검산: 2020-01~06 **6/6**, 2022-01~12 **12/12**, 2023-01~06 **6/6**, 2025-12~2026-12-22 **13/13**, 총 **37개 평가일(C6/C7)**. 원자료 금액·공공/민간 합계·단위·점수 유효성·TIC 내 가중치 합·Phase1 TIC 가중치 0을 확인했다. 현재 공개 자료가 10월까지라 마지막 평가일의 두 TIC 지표는 기존 지연 정책에 따라 stale이다.
- 검산 구분: `TIC_COMPONENTS_ONLY`, `CURRENT_VINTAGE_NOT_PIT`, `fullCore8BacktestComplete=false`, `releaseDatesVerified=false`, `publicationAllowed=false`. 최신 개정 자료로 소급 계산한 결과이며 당시 발표자료 검증이 아니다. **TIC 2개 지표의 검산을 전체 Core8 백테스트 완료로 확대하지 않는다.**
- 로컬 신규·기존 Core8 및 R54 표시 회귀 **86/86 PASS**. 수집 실패/부분 응답 시 마지막 정상 자료 보존, 2020년 이력 접근, 현재 60개월 점수 동치, 과대 이력 거부를 포함한다. CI 최신 상태는 기존 Draft PR #2493에 연결한다.

#### 남은 범위와 역사 계약

- M4 전체 백테스트와 M5 설치·운영 Readback은 미완료다. 현재 저장 경로의 `macro:2026-12-22`에서 WALCL/WRMFNS/DPSACBW027SBOG가 없고 독립 Core8/Funding batch도 아직 없다. 이는 해당 읽기 경로의 상태이며 DB 전체 부재나 운영 서비스 장애 판정이 아니다.
- 현행 C8은 동일 날짜의 SOFR-IORB spread/변동성·SRF·OFR 2종을 모두 요구한다. 현재 SRF 달력 코드는 2024-12-30 이전을 미검증으로 거부한다. 누락 값을 0으로 채우거나 부분 합성을 승인 없이 허용하지 않았다.
- IORB 및 SRF는 2021-07-29 도입이므로 2020년을 현행 전체 C8과 동일하게 검증하는 계약에는 공백이 있다. 2020년은 당시 존재한 구성요소만 검증하고 전체 C8은 지원 시점부터 검증할지, 별도 역사 산식을 확정할지 사용자 결정을 요청했다. 답변 전 해당 산식·완료 기준은 변경하지 않는다.
  - [Fed IORB 공식 FAQ](https://www.federalreserve.gov/monetarypolicy/IORB-faqs.htm)
  - [NY Fed SRF 도입 공지](https://www.newyorkfed.org/markets/opolicy/operating_policy_210728)
- 다음 단계: 역사 검증 기준 확정, 나머지 6개 팩터의 실제 저장 입력/검산 연결, 기존 R54 회귀 유지 및 정확 HEAD CI 확인 후 승인된 정규 설치·공개 검증. 기존 4개 스트레스 체크박스는 전체 검증 전까지 미완료로 유지한다.


### 사용자 확정 인수인계 및 재개 원장 — 2026-12-22 KST

- 출발 원격 HEAD `f3fb3bae11e7bffb0da5942687356c39a6059364` (PR #2493 Draft 확인). 사용자 제공 최신 main 기준 d18aa60d 이상은 동기화 직전 재조회한다.
- M0~M3 완료 및 M4 TIC 3종 각 503개, 37회 검산, 기존 회귀 86/86·CI 13/13 증거 보존; 재작업 금지. 이전 미커밋 WALCL/NY Fed/게시 편집은 원격에 없으므로 재적용한다.
- 역사 계약 확정: 2021-07-29 이전 미도입 IORB/SRF는 MISSING·가중치 0, 임의 0 대체 금지. 당시 존재한 구성요소의 방향성·단위·정규화 합계 1.0 검증. SEC 403 재시도 금지, Phase1 C4/C5=0 또는 검증된 저장 입력만 사용.
- 잔여 실행 순서:
  1. fund-flow-core8-provider.mjs의 assertCore8Url/collectCore8Funding/collectCore8Candidate 및 parser/storage/test에서 NY Fed /last/1300.json HTTP 400을 공식 날짜 구간 조회로 수정. 실제 SOFR/SRF/OFR 2종 저장 검증.
  2. 기존 macro/FRED WALCL/WTREGEN/RRPONTSYD 및 WRMFNS/DPSACBW027SBOG/Funding/TIC 통합 Reader 연결. 2020-03, 2022, 2023-03, 2025-12~2026 전체 실데이터 검산: 방향성, 1000배 단위 오류 0, is_stale, 가중치 합 1.0. PIT와 최신 vintage 구분.
  3. scripts/pc-writer/market.mjs 및 출력/표시 계약의 fundFlowCore8 게시/API/UI 연결, mode 및 회귀 검증. R54 및 공식 종합점수 가중치 불변.
  4. 원장 증거 갱신, 최신 main 동기화, 명시적 파일만 커밋. PR exact HEAD Node.js CI/check, chromium-readonly, CodeQL, Contracts, Source Secret Scan PASS 후 Ready 및 squash merge.
  5. Cloudflare Pages/Worker 배포 확인, immutable-core-release.md 정규 Native Core B 설치(64자 SHA256), SQLite 스키마 불변. 기존 주기 유지, Idle 1회 또는 진행 회차 완료 및 local-core-completed-last-run.json/D1 확인. 라이브 API 및 PC/모바일 12필드·3상태·previous_raw·날짜 3종·단위·keep-all 검증 후 #2490 증거 기록 및 종결.
- 금지: 운영 체크아웃 및 보호 경로 직접 수정, marketparquet.com, OFR 금지 403 경로 4종, 가짜 값·시험 약화·키/토큰 출력/커밋, git add . / -A / reset / clean / rebase / force push. PowerShell 5.1 Continue, LASTEXITCODE 검사, &&/|| 금지, gh --body-file UTF-8 no-BOM 및 절대 경로.
- STOP: R54/종합점수 가중치 변경 필요, SQLite 스키마 변경 불가피로 B 설치 차단, 동일 명령·동일 오류 2회 연속. 코드/시험/CI/병합/배포/설치/자동실행/라이브 API·화면 증거 분리 보고.
- 진행률: M0~M3 완료(4/6 단계), M4 부분 완료(TIC만 완료), M5 미완료. 완료 단계 기준 66.7% (M0~M5 동일 단계 집계, M4 부분 실적 별도; 기존 공식 가중치로 주장하지 않음). 잔여 5개 실행 묶음 완료 0/5. 이번 변경은 문서만이며 신규 코드·시험·운영 실행 없음.


### M4 verification — 2026-12-22
- Tested source HEAD `0bacffc8d0011a0c1586c01d87283edbe7ddee5d`: five observed PR workflows PASS (51044152690, 51044152682, 51044152727, 51044152688, 51044152672).
- Node CI six jobs PASS, including all three regression shards. Job 157599714896 explicitly passed both new NY Fed date-range tests.
- Live SOFR/SRF/OFR collection and isolated SQLite reopen/unit validation remain unverified; no new live evidence or operational writes. M4 remains incomplete; no publication or merge authorization inferred. Cumulative milestone completion unchanged (4/6, 66.7%).

- Live acquisition attempt from current assistant sandbox: Node v22.16.0; direct NY Fed SOFR date-range HTTPS probe failed before HTTP with curl exit 6 (DNS resolution). This is not evidence of a provider outage or of the original development host's availability. No live payload, SQLite write, or integrated backtest obtained. M4 remains incomplete.


### 2026-12-22 23:15 KST — M4 Controller evidence
- Controller PR #8312 merged: a0737103dbbf38cc53a7cca52b33e176b60c3cf7; tested head 9c2016249e36bc69c64c092f933c43320e01d4d9; CI 12/12, dedicated tests 6/6 (run 51056410116, job 157641265424).
- Pinned Source d545a9c6ee4f29d93059d8ac0a372c7b2acd2d3f; bundle 60 files, 298411 bytes, missingImports=0; manifest SHA256 ecd7c32c0df685a88b56f46f582a3a9b404ddd25e556a8c78cbc668709596910. Manifest original bytes not yet registered.
- #8074 observed 2026-12-22T14:10:26.175Z VALID 31/31, controller installed 231819afa831308993ed3d521bf271cec881a669, Main b816e6db66b457a6fd545140982804763e2d1f4a, integrity 153/153. Shared #8309 remains UNKNOWN/DRAIN_WAIT_TIMEOUT, protected state UNVERIFIED; successor eligibility unverified. No duplicate maintenance request submitted.
- M4 remains incomplete; overall 4/6 (66.7%). No live API calls, source registration, controller installation or operational writes in this step. Next: official #8309 settlement and successor eligibility; selected overlay install, manifest original recovery and registration, then isolated funding probe and real backtest.


### 2026-12-22 — M4 scope correction
- Owner direction: #2490 owns only Core8 feature work; common Controller recovery/settlement is outside this workstream.
- Correction to preceding entry: text comment on #8309 is not an automated settlement route (owner-provided clarification). Owner reports prior ledger status/phase RECOVERY_REQUIRED and actualInstalledSha=null; verifiedUntouchedControllerSuccessor requires BLOCKED/BLOCKED and matching installed SHA. Do not retry consumed target 479d4015 or pursue common recovery under #2490. These details are owner-provided, not independently reverified in this update.
- Retain verified #8312 merge and CI evidence above. Controller install, bundle registration and live probe remain externally dependent and incomplete; no operational changes made.
- Continue independent work: recover exact 60-file manifest bytes and verify SHA256; validate integrated liquidity/FRED/TIC reader; implement isolated real-data backtest execution contract; implement Core8 API/publication contracts and regression tests without enabling publication before validation. Preserve official R54 weights and existing operational schema.
- Overall 4/6 milestones (66.7%); M4 incomplete. No new implementation/test execution claimed by this ledger-only update.


### 2026-12-22 — M4 independent development evidence
- Controller PR #8326 Hosted CI 6/6 at 8088a73; run 51082193781 job 157729964208 recovered exact manifest bytes (7275 bytes, 60 files, 298411 source bytes, zero missing imports). Independent SHA256 recomputation matched ecd7c32c0df685a88b56f46f582a3a9b404ddd25e556a8c78cbc668709596910. Manifest file committed on codex/2490-manifest-recovery at 71f04ec43be307d0d4a756aef8f7db9532d5ea4a; not merged or registered on host.
- Integrated reader tests committed 9d7239e664f7f333edd1d655cad0df6db75a4867; source CI 5/5, Node run 51082604811 job 157731418921 confirms both new tests PASS.
- Read-only weekly four-window stress runner committed c08dd70d26f4f3f095553ed22d19a98af34afb8f. Wednesday sampling selected for weekly alignment; current-vintage only, no publication, no live execution or CI confirmation yet. Coverage and historical funding handling require further tests. API publication and R54 isolation tests pending.
- Overall 66.7% (4/6); no operational writes. Next: runner regression tests, API publication guard/R54 isolation, CI and manifest PR verification, actual input coverage and live probe when available.


### 2026-12-22 — M4 ledger reconciliation
- Controller PR #8326 merged after 7/7 CI at 71f04ec43be307d0d4a756aef8f7db9532d5ea4a; squash merge 6276314cf05185653f47b67fc030ebb7037af4dc. Pinned manifest SHA256 ecd7c32c0df685a88b56f46f582a3a9b404ddd25e556a8c78cbc668709596910; host registration and installation remain unverified.
- Four-window missing-input regression 8187c28dc1c31cd374890a6787a7fe0f79bac602: CI 5/5 PASS; run 51084640266 job 157738472214 confirms dedicated test PASS. This is not real-data backtesting.
- Candidate publication projection 3a553d9e1faa764f4ee1bb1d91bc9d9fa5d56fc3 and R54 preservation test 218b9dd995f6891ad98da436c2fc022947412bbe committed. Latest CI and actual market.mjs integration not yet verified. No production publication authorization inferred from these commits.
- M0–M3 complete; M4 open; M5 pending. Overall 4/6 = 66.7%. No new operational writes or live provider evidence in this workstream. Common Controller recovery remains outside #2490 scope.
- Next: connect fail-closed projection to market.mjs without modifying official R54 score; verify latest CI and dedicated tests; follow existing approved host registration contract; verify actual input coverage and run four-window backtest; record evidence before M4 completion.


### 2026-12-23 — M4 status update
- Writer fail-closed publication guard connected in 3920dfc7af2b6014d39cb9c42abbc08f5c5ef598; CI 5/5 PASS (Node run 51089200346). R54 independence test PASS on preceding commit, job 157744885693.
- #8074 observed 2026-12-23T04:30:17.176Z: VALID 31/31, installed Controller be65b0ea2b102f481e461356ba400a07a1483bd4, integrity 156/156, no active install/recovery. Installed config/operations.json did not list core8-2490-isolated-probe. Source bundle B approval contract verified; approval manifest, registration request and receipt remain outstanding. Common Controller installation is outside this workstream.
- M4 remains open, M5 pending, overall 4/6 (66.7%). No new live collection or real-data backtest evidence. Next: B approval and registration, request dedicated Operation deployment through existing maintenance owner, collect actual inputs, run four stress windows and reconcile evidence before M4 completion.


### 2026-12-23 — #8375 installation blocked
- Official result: BLOCKED / UPDATE_EXECUTION_SPEC_INVALID; LAST_PASS NONE. Target 7bd5fd6867d6394395e4f9a25e1d28bf0817d1bf. Actual installed SHA and protected state unverified by receipt.
- M4 remains open; overall 66.7%. No repeat execution or publication. Diagnose installed maintenance contract before new approval.
- Evidence: https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/8375#issuecomment-7982997943


### 2026-12-23 — Core8 Bundle registration and regular PC Job
- #8383 official JSON: SUCCEEDED / BUNDLE_REGISTERED / HOST_CAS_READBACK / FIRST_FAIL NONE; installed Controller `7bd5fd6867d6394395e4f9a25e1d28bf0817d1bf`.
- Approved source `d545a9c6ee4f29d93059d8ac0a372c7b2acd2d3f`; approved source manifest SHA256 `ecd7c32c0df685a88b56f46f582a3a9b404ddd25e556a8c78cbc668709596910`. Receipt does not separately expose source digest or protected-state/workflow attestation.
- Regular pc-job #8385 submitted (request `24900000-2490-4e7c-9a51-202612230005`); actual collection and backtest evidence pending. M4 remains OPEN, overall 66.7%; R54 production independence not yet attested.


### 2026-12-24 KST — Native Core installation preparation ledger
- Overall 4/6 (66.7%); M0–M3 complete, M4 open, M5 pending. Owner direction supersedes earlier additional Controller probe plans: no further Controller probe development/install; use regular Native Core B and normal Core execution.
- PR #2493 merged at `458e4fa10f92c23ac3265c3b074dea5fccbe3f5d`; exact final HEAD `3defe784ce467bf98ff7aa1f95f4e912d8f2d5` observed workflows 5/5 successful. Core8 FRED/TIC/Funding collection wiring and stored SEC reuse confirmed in merged collect-local; no SEC HTTP retry.
- Candidate SHA256 16/16 verified. #8513 fixed-checkout preimage and #8504 Native registration evidence recovered; provisional A11/M5, current Native original identity not verified. Restored originals: 5/5, change hunks applied 7/7, synthesized AFTER SHA256 5/5 calculated; independent recomputation and exact executor validation pending. See #2490 comment 7999688554 for hashes.
- Existing Controller insert-only-patch.mjs at a7d1565cd8284d16a0b8e9607c8919749b929ec4 supports before/after/replace-exact. No new Controller changes or probes.
- Next: construct exact insertion arrays, recompute hashes with executor line semantics, validate A11/M5 Effect, commit approved Effect, submit regular B request with three required labels, verify normal Core run, actual SQLite inputs, four stress windows in Phase1/Core, live API/UI and R54 preservation. Pre-introduction IORB/SRF MISSING with zero weight; SEC 403 no retry. Do not close until verified.
- Ledger-only update: no new implementation, installation, operational writes or real-data verification claimed.
