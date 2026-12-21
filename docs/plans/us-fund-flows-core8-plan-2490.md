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
4. **Treasury TIC (`home.treasury.gov`)**
   - 월간 릴리스 ZIP 아카이브: `https://home.treasury.gov/archives-of-tic-monthly-data-releases` (`slt_table#`, `mfhhis`)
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
| 해외 자금 유입 (20%) | `C6_TIC_TOTAL_FLOW` | TIC ZIP `slt_table#` | 12% | 0% | 재정규화 |
| 해외 자금 유입 (20%) | `C7_TIC_MFH` | TIC ZIP `mfhhis` | 8% | 0% | 재정규화 |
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
- **M4**: Treasury TIC 월간 ZIP 파서(`slt_table#`, `mfhhis`) 추가 → Core 8 100% 완성 + 4개 스트레스 구간 백테스트
- **M5**: PR/CI 병합 → 정규 Native Core B 설치 → `shared-ops-pc-watcher.mjs` Idle 1회 자동 실행 확인(`zgmini#2482`) → `/economic-indicators/fund-flows/` 라이브 API/화면 Readback
