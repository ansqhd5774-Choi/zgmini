# #2258 미국 기업실적 E1-R5 과거 점수 이력·기간 비교 — 최종 완료 원장 및 남은 작업

상태: **완료 · 100%**  
완료 기준일: 2026-12-16 KST (`2026-12-15T15:08:43Z` 이슈 종결, `2026-12-15T15:21:39Z` 대시보드 보완 병합)  
실행 계획서: [2258_EARNINGS_CHART_PARITY_EXECUTION_PLAN_20261211.md](2258_EARNINGS_CHART_PARITY_EXECUTION_PLAN_20261211.md)

## 1. 최종 판정 및 운영 증거

[#2258](https://github.com/ansqhd5774-Choi/zgmini/issues/2258)의 목표인 E1-R5 현재 점수·실제 저장 이력 우선·별도 `NOT PIT` 과거 참조 이력·5개 기간 비교(1주/1개월/3개월/6개월/1년)·실제 PC 캐시 생성·정기 Writer D1 반영·공개 API 및 실제 브라우저 화면(상세·요약·대시보드) 연결을 모두 검증하고 종결했다.

**운영 Native Core 설치 및 Reference 캐시 생성 증거**
- 원인 수정 PR: [PR #2321](https://github.com/ansqhd5774-Choi/zgmini/pull/2321) (`ce1a060fcc519a94dab27cb0f0c3815a5f501bf8`) — Reference 2258 파서를 운영 `earnings-e1-r5-guidance-r2.mjs`와 일치시켜 `CURRENT_PARITY_FAILED` 해소.
- 공식 Native Core 등록: [PC-Control #7609](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7609) (`SUCCEEDED / WRITER_NATIVE_CORE_REGISTERED`, `WRITER_SOURCE_SHA: 0c1884f9940027eff6f5f318716bacecfa8b13d5`, `WRITER_CANDIDATE_SHA: ce1a060fcc519a94dab27cb0f0c3815a5f501bf8`).
- Reference 실행 영수증 (`E:\ZGmini\data\pc-writer\local-earnings-reference-2258-last-run.json`, `2026-12-15T14:45:51.669Z` / `23:45:51 KST`):
  - `status: READY`, `code: REFERENCE_CACHE_READY`, `referencePoints: 365`
  - `productionWrites: 0`, `providerCalls: 0`, `d1Writes: 0`, `sqliteOpened: false`
  - `source: 0c1884f9940027eff6f5f318716bacecfa8b13d5`, `runId: 96a3bcf9-e279-4886-bba5-4a1ee6344c6c`
- 캐시 파일 (`E:\ZGmini\data\pc-writer\earnings-reference-2258\earnings-reference-cache-r1.json`, `142,782 bytes`):
  - `version: E1-R5-REFERENCE-CACHE-R1`, `mode: OBSERVATION_PERIOD_REFERENCE_NOT_PIT`
  - `sourceFingerprint: f1459927d6e562dbab89aba46d98bbb4ef6407cf399ce067012b2b707e4e61cc`
  - `365`개 포인트(`2025-12-15` ~ `2026-12-14`): 유효(`READY`) `334`개 / 정당 결측(`PARTIAL`) `31`개
- 정기 Writer 소비 (`E:\ZGmini\data\pc-writer\local-writer-last-run.json`): `2026-12-15 23:59:44 KST` 갱신(`source: 0c1884f9940027eff6f5f318716bacecfa8b13d5`).

## 2. 공개 API 대조 결과 (`/api/market-score`)

`https://zgmini.kr/api/market-score` 내 `domains[id === "earnings"]` 검증 결과:

| 항목 | 검증 결과 |
|---|---|
| 현재 점수 / 상태 | `74.33184713375796` / `READY` |
| 갱신 시각 (`updatedAt`) | `2026-12-15T10:21:43.503Z` (`2026-12-15`) |
| `earningsReferenceHistory.mode` | `OBSERVATION_PERIOD_REFERENCE_NOT_PIT` |
| `earningsReferenceHistory.actualHistoryMode` | `VERIFIED_STORED_E1_R5_SNAPSHOTS` |
| `earningsReferenceHistory.sourceFingerprint` | `f1459927d6e562dbab89aba46d98bbb4ef6407cf399ce067012b2b707e4e61cc` |
| `points` 전체 / 기간 | `366`개 (`2025-12-15` ~ `2026-12-15`) |
| 유효 / 결측 개수 | 유효 `335`개 / 결측(`null`) `31`개 (`2026-01-01` ~ `2026-01-31`) |
| 실제 / 참고 구성 | `VERIFIED_ACTUAL` `60`개(`2026-10-15` ~ `2026-12-15`, 결측 `0`) + `OBSERVATION_PERIOD_REFERENCE_NOT_PIT` `306`개(유효 `275`, 결측 `31`) |

## 3. 실제 브라우저 화면 검증 (`https://zgmini.kr`)

1. **상세 화면 (`https://zgmini.kr/economic-indicators/earnings/`)**:
   - 현재 점수 `74.3`(`양호`), `데이터 기준일 2026. 12. 15.` API 일치 확인.
   - 5개 기간 비교: `1주 0.0`(`2026-12-08` `74.33`), `1개월 -1.7`(`2026-11-15` `76.05`), `3개월 +2.3`(`2026-09-16`/`15` `71.99`), `6개월 +2.2`(180일 기준 `2026-06-18` `72.13`), `1년 +5.1`(`2025-12-16`/`15` `69.21`) 모두 API 포인트와 일치.
   - 1년 Recharts 차트: 실제 플롯 범위 `2025-12-15`(`69.2`) ~ `2026-12-15`(`74.3`). `2026-01-01` ~ `2026-01-31` 결측 구간이 0·보간·반복값 없이 분리된 2개 SVG subpath(`mCount=2`) 및 빈 툴팁 공백으로 렌더링됨.
   - 차트 원칙 고지: `실제 저장 E1-R5 점수 우선 · 과거 참조 이력은 현재 빈티지 관측기간 재구성(NOT PIT)`.
2. **요약 화면 (`https://zgmini.kr/economic-indicators/`)**:
   - `12 기업실적 74.3` 행 및 확장 상세(`기업실적 안정 점수 · 저장 추이`, `domain.trend` 기반 `1M/3M/6M/1Y`, `2026-03-05` ~ `2026-12-15` `45`개 스냅샷) 동작 확인.
3. **대시보드 (`https://zgmini.kr/`, [PR #2322](https://github.com/ansqhd5774-Choi/zgmini/pull/2322) 반영 후 `1Y` 활성)**:
   - 누락돼 있던 `app/dashboard-ui.tsx`의 `earningsCalendar` 연결 보완 완료.
   - `기업실적` 카드: 점수 `74`(`양호`), `직전 관측일 2026-12-14 대비 +0.0점`, `.zg-r55-mini-chart`의 `aria-label`(`기업실적 · 과거 재계산(PIT 아님) 관측 추이 · 마지막 차트점 2026-12-15, 74.33점`), `title`(`선택 기간 과거 재계산(PIT 아님) · 마지막 차트점: 2026-12-15, 74.33점`), `data-last-chart-point-at="2026-12-15"`, `data-last-chart-point-score="74.33184713375796"` 확인.
   - 미니차트 SVG: 2026년 1월 결측 구간(`x=14.548` ~ `x=32.784`)이 보간·직선 연결 없이 분리된 2개 subpath로 렌더링되며 5월 최저 약 `63.17`점 ~ 11월 최고 약 `77.01`점 ~ `2026-12-15` `74.33`점 변동 추이 확인.
   - 모바일(`390x844`, 실폭 `375px`): 카드(`164.5x100`)·숫자·SVG 미니차트 잘림 및 가로 오버플로우 없음 확인.

## 4. 남은 작업 · 분리 항목 · 관측 한계

`#2258` 핵심 범위(E1-R5 캐시·Writer·API·상세/요약/대시보드 표시)의 남은 작업은 **0건(완료)** 이며, 아래 항목은 별도 분리 및 사실 기록으로 남긴다.

1. **`QFR_D1_SOURCE_STALE` (별도 잔여 항목)**: 현재 시장 게시 및 `#2258` Reference 검증과 분리된 별도 원천 신선도(165일) 이슈로 후속 유지.
2. **모바일 상세 화면 `.cnn-panel-note` 공통 CSS 잘림 (선택적 UI 후속)**: `390x844` 상세 화면에서 페이지 가로 오버플로우는 없으나, 하단 공통 `.cnn-panel-note` 한 줄 고지(`white-space: nowrap`)는 모바일 `341px` 폭 양끝에서 일부 잘림(`(NOT P`)이 관측됨(공통 레이아웃 변경 금지 계약에 따라 `#2258`에서 임의 수정하지 않음).
3. **구형 대기 PR 정리 (참고)**: [#2284](https://github.com/ansqhd5774-Choi/zgmini/pull/2284), [#2293](https://github.com/ansqhd5774-Choi/zgmini/pull/2293)은 후속 PR [#2318](https://github.com/ansqhd5774-Choi/zgmini/pull/2318), [#2321](https://github.com/ansqhd5774-Choi/zgmini/pull/2321), [#2322](https://github.com/ansqhd5774-Choi/zgmini/pull/2322)로 실질 대체된 과거 작업 브랜치 PR이다(임의 폐기 대신 이 원장에 사실 기록).
4. **데스크톱 와이드 뷰포트 관측 한계**: 내장 브라우저 패널 폭 제약(`559px`)으로 상세/요약 화면 `1440px` 다단 레이아웃은 직접 확장 관측되지 않았고, 대시보드는 `1280x1080`과 `390x844`에서 확인했다.

## 5. 이슈 · PR 완료 원장

### `ansqhd5774-Choi/zgmini` 저장소
- [#2258](https://github.com/ansqhd5774-Choi/zgmini/issues/2258): **CLOSED (`completed`, `2026-12-15T15:08:43Z`)** — 완료 증거 코멘트([#7739516471](https://github.com/ansqhd5774-Choi/zgmini/issues/2258#issuecomment-7739516471), [#7740140365](https://github.com/ansqhd5774-Choi/zgmini/issues/2258#issuecomment-7740140365)).
- [PR #2318](https://github.com/ansqhd5774-Choi/zgmini/pull/2318): **MERGED** (`8a66b8ab133f9124dd2a787ea9a95dffaaf7c0f7`) — Reference 원본 반복 읽기 축소(33→17회).
- [PR #2319](https://github.com/ansqhd5774-Choi/zgmini/pull/2319): **MERGED** (`763f71076aa8c18c466cfa7758a61fbbfee019f7`) — Breadth 거래대금 비율 검산 허용 오차 `1e-8` 조정.
- [PR #2321](https://github.com/ansqhd5774-Choi/zgmini/pull/2321): **MERGED** (`ce1a060fcc519a94dab27cb0f0c3815a5f501bf8`) — Reference 2258 guidance 파서를 운영 `earnings-e1-r5-guidance-r2.mjs`와 일치.
- [PR #2322](https://github.com/ansqhd5774-Choi/zgmini/pull/2322): **MERGED** (`f9bc5245b2cbeb535c4c20456b1ce454e4db0e4b`) — 대시보드(`app/dashboard-ui.tsx`) `earningsReferenceHistory` 미니차트 연결 및 회귀 시험 보완.
- [#2323](https://github.com/ansqhd5774-Choi/zgmini/issues/2323): `PR #2322` 초기 CI(`Run 49572831016`, `consumption-r65.test.mjs` 분기 단언 1건) 자동 생성 이슈 — `PR #2322`(`1947cd5`/`f9bc5245`)로 해결 및 정리.

### `ansqhd5774-Choi/zgmini-pc-control` 저장소
- [#7603](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7603): 이전 Native Core(`f9cc9ac4`) 등록 (`SUCCEEDED / WRITER_NATIVE_CORE_REGISTERED`).
- [PR #7604](https://github.com/ansqhd5774-Choi/zgmini-pc-control/pull/7604): **MERGED** (`c9c32d97bd3112eaf8feedcb2fa086d2bbdd8842`) — preimage 조회 범위 승인.
- [#7606](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7606): 읽기 전용 A preimage 검증 (`PASS / WRITER_APPROVED_PREIMAGE_READONLY`).
- [PR #7608](https://github.com/ansqhd5774-Choi/zgmini-pc-control/pull/7608): **MERGED** (`18fceb9887e9b3e0764289fb8261f39d6ae4b7be`) — 운영 효과 승인.
- [#7609](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7609): 최종 Native Core(`0c1884f9940027eff6f5f318716bacecfa8b13d5`) 등록 완료 (`SUCCEEDED / WRITER_NATIVE_CORE_REGISTERED`).

---

## 6. 2026-12-16 — 관련 이슈·PR 전수 대조 및 최종 정리

조사 기준: `zgmini`와 `zgmini-pc-control`의 #2258, #2326~#2328 및 명시적 상호 참조, PR 본문·상태·병합 SHA, PC 실행 이슈/최종 결과 영수증. 제목이나 검색 본문에 우연히 숫자 `2258`/문자열 `QFR`가 포함된 무관한 프로젝트 이슈는 제외했다.

### 6.1 현재 제품 범위 및 후속 이슈

| 이슈 | 저장소 | 최종 상태 | 결론 |
|---|---|---|---|
| [#2258](https://github.com/ansqhd5774-Choi/zgmini/issues/2258) | zgmini | CLOSED | E1-R5 과거 점수·실제 저장 우선·NOT PIT 이력·5개 기간 비교·Writer/API/UI 완료 |
| [#2326](https://github.com/ansqhd5774-Choi/zgmini/issues/2326) | zgmini | CLOSED | QFR Q3 원천·R4 dual-source·D1 exact readback·공개 API READY/FRESH 완료 |
| [#2327](https://github.com/ansqhd5774-Choi/zgmini/issues/2327) | zgmini | CLOSED | 실제 기업실적 상세 화면의 모바일 고지 잘림 수정·검증 완료 |
| [#2328](https://github.com/ansqhd5774-Choi/zgmini/issues/2328) | zgmini | CLOSED | 상세/요약 실제 운영 화면 5개 폭씩, 총 10조합 검증 완료 |

### 6.2 zgmini 제품 PR 원장

**병합된 구현·검증 PR**

| PR | 최종 효과 | Main 병합 SHA |
|---|---|---|
| [#2275](https://github.com/ansqhd5774-Choi/zgmini/pull/2275) | 검증된 reference cache의 Writer 읽기 전용 연결 | `2c56446ff442f05af2e29486bcb7bd70b8281d5d` |
| [#2279](https://github.com/ansqhd5774-Choi/zgmini/pull/2279) | 읽기 전용 Writer runtime evidence export | `6526a5e0b0b06fa2f8e3f422c9ec15933328196b` |
| [#2281](https://github.com/ansqhd5774-Choi/zgmini/pull/2281) | 저장 Writer display observer | `366d2f5f55968f805460d2304a97ae615c04bcc6` |
| [#2286](https://github.com/ansqhd5774-Choi/zgmini/pull/2286) | cache read-scope 오류를 점수 실패와 분리해 PARTIAL로 보존 | `199672ddfbbea61f1546dca9361859e29bcfb0d8` |
| [#2287](https://github.com/ansqhd5774-Choi/zgmini/pull/2287) | evidence export에서 child-process 의존성 제거 | `9a6ea0f1e7d0ca0764a6432414260e836ccf77ba` |
| [#2288](https://github.com/ansqhd5774-Choi/zgmini/pull/2288) | 저장 Writer 증거 실패 유형 구분 | `35b260fba1a92d8bad4edf8c40312f9add8bbca9` |
| [#2289](https://github.com/ansqhd5774-Choi/zgmini/pull/2289) | 승인된 정확한 파일 경로만 읽는 observer | `e6533807ff0c8d6f53197bf49655cfe7a995359f` |
| [#2291](https://github.com/ansqhd5774-Choi/zgmini/pull/2291) | 검증된 cache hit에서 반복 전체 SEC corpus scan 축소 | `2b65ad82bbbca82aea490c7844f91ab747e3c186` |
| [#2310](https://github.com/ansqhd5774-Choi/zgmini/pull/2310) | reference refresh literal approval guard 회귀시험 | `c5a5b0379172cb50866b0ca8d17e0773d153787a` |
| [#2312](https://github.com/ansqhd5774-Choi/zgmini/pull/2312) | 현재 Main에 Native 후속 supervisor/Writer 결과 연결 | `0fd30f4ce306120af51bb6f4d3b33b1785dc63d7` |
| [#2313](https://github.com/ansqhd5774-Choi/zgmini/pull/2313) | 검증된 partial publication 후 reference 진입 조건 수정 | `03b0430140ba17d2b7fa7a66f33b26f1578d0c53` |
| [#2314](https://github.com/ansqhd5774-Choi/zgmini/pull/2314) | 실제 Native Launcher reference 후속 실행 연결 | `93f96e248220ef419ef8918cbeb4356e80896d78` |
| [#2315](https://github.com/ansqhd5774-Choi/zgmini/pull/2315) | 정상 수집 cadence의 저장 입력 재사용 허용 | `2682644b0b0da0cf24405f2ddb90699fb29f407e` |
| [#2316](https://github.com/ansqhd5774-Choi/zgmini/pull/2316) | producer/Writer cache fingerprint 계약 일치 | `741b36a62d6e869971e42803aea9d0ed2db2c244` |
| [#2317](https://github.com/ansqhd5774-Choi/zgmini/pull/2317) | reference 입력 적격성을 E1-R5 자체에 한정 | `5c69bafdadb077ceafa99e80b4117f9a8d9ecf89` |
| [#2318](https://github.com/ansqhd5774-Choi/zgmini/pull/2318) | reference 반복 원본 읽기 33회→17회 구조 개선 | `8a66b8ab133f9124dd2a787ea9a95dffaaf7c0f7` |
| [#2319](https://github.com/ansqhd5774-Choi/zgmini/pull/2319) | 기존 공개 게시를 막던 Breadth 비율 검산 수치오차 조정(범위 분리 지원) | `763f71076aa8c18c466cfa7758a61fbbfee019f7` |
| [#2321](https://github.com/ansqhd5774-Choi/zgmini/pull/2321) | Reference guidance parser를 운영 R2와 일치 | `ce1a060fcc519a94dab27cb0f0c3815a5f501bf8` |
| [#2322](https://github.com/ansqhd5774-Choi/zgmini/pull/2322) | 대시보드 earnings 미니차트 연결 | `f9bc5245b2cbeb535c4c20456b1ce454e4db0e4b` |
| [#2324](https://github.com/ansqhd5774-Choi/zgmini/pull/2324) | 실행 계획·완료 원장 문서화 | `90af0591103f5bd3456aa19f7f0949b9dcb5825b` |
| [#2331](https://github.com/ansqhd5774-Choi/zgmini/pull/2331) | 파일-only grant 위반을 제거한 saved evidence reader | `05f71e125904e10d9e35663d56f108c1ff98f83b` |
| [#2347](https://github.com/ansqhd5774-Choi/zgmini/pull/2347) | 실제 기업실적 상세 페이지 전용 모바일 고지 wrap 수정 | `96d0c5f2a7e8197dd3276fa1d84def98518a5c2b` |
| [#2350](https://github.com/ansqhd5774-Choi/zgmini/pull/2350) | 실제 상세/요약 운영 화면 viewport 검증과 캡처 | `fc8d93e5e2eda448c0915318ca533a18685cc0ef` |

**종결됐으나 병합되지 않은 대체·폐기 PR**

| PR | 상태·대체 관계 |
|---|---|
| [#2284](https://github.com/ansqhd5774-Choi/zgmini/pull/2284) | stale-base로 CLOSED/unmerged. 동일 변경을 현재 Main에 반영한 #2331이 대체 |
| [#2293](https://github.com/ansqhd5774-Choi/zgmini/pull/2293) | 구형 supervisor 실험으로 CLOSED/unmerged. 실제 Native 경로 #2312~#2318, 등록 #7609, 최종 운영 영수증이 대체 |
| [#2330](https://github.com/ansqhd5774-Choi/zgmini/pull/2330) | 별도 `/earnings-recession/` 페이지를 대상으로 한 잘못된 UI 수정. CLOSED/unmerged, 실제 #2258 페이지 대상 #2347로 대체 |
| [#2334](https://github.com/ansqhd5774-Choi/zgmini/pull/2334) | 존재하지 않는 detail hero 선택자를 기다린 검증 초안. CLOSED/unmerged, 정확한 운영 선택자와 live viewport 검사 #2350으로 대체 |

### 6.3 PC Controller 연계 PR 및 실행 이슈

**PC-control PR**

| PR | 처리 |
|---|---|
| [#7592](https://github.com/ansqhd5774-Choi/zgmini-pc-control/pull/7592) | Native Writer 입력 격리/소비 설치 명세 병합 |
| [#7635](https://github.com/ansqhd5774-Choi/zgmini-pc-control/pull/7635) | QFR local/D1 freshness 증거 읽기 구현 병합 |
| [#7671](https://github.com/ansqhd5774-Choi/zgmini-pc-control/pull/7671) | public 저장소에서 사용 불가한 Private-only Writer B 재사용 시도. 이어진 #7674에서 해당 비활성 경로 제거 |
| [#7674](https://github.com/ansqhd5774-Choi/zgmini-pc-control/pull/7674) | private-only 보호를 보존하고 사용 불가 경로 되돌림 병합 |
| [#7675](https://github.com/ansqhd5774-Choi/zgmini-pc-control/pull/7675) | 고정 Public R2 SQLite append + R3 stored verification 경로 병합 |
| [#7691](https://github.com/ansqhd5774-Choi/zgmini-pc-control/pull/7691) | R4 dual-source 검증용 Publisher full-history checkout 보완 병합 |
| [#7694](https://github.com/ansqhd5774-Choi/zgmini-pc-control/pull/7694) | 요청에 고정된 Publisher SHA를 R4 read-only gate에 전달하도록 보완 병합 |
| [#7697](https://github.com/ansqhd5774-Choi/zgmini-pc-control/pull/7697) | QFR 전용 1개 D1 key, one-shot, 0 retry, exact readback workflow 병합 |
| [#7707](https://github.com/ansqhd5774-Choi/zgmini-pc-control/pull/7707) | 63자리로 잘못 적힌 R1 publisher SHA-256 한 글자 수정. 수정 manifest 병합 |
| [#7693](https://github.com/ansqhd5774-Choi/zgmini-pc-control/pull/7693) | #7694에 의해 대체되어 2026-12-16 CLOSED/unmerged |

**QFR 실행/증거 이슈**

| 이슈 | 최종 상태 및 결과 |
|---|---|
| [#7147](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7147) | CLOSED — Native release manifest preimage 읽기 전용 증거 |
| [#7609](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7609) | CLOSED — 운영 Native Writer 등록 성공 |
| [#7654](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7654), [#7659](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7659) | CLOSED — 실제 PC SQLite 저장본 read-only 사전검사, 기존 Q2 lineage 확인 |
| [#7673](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7673) | CLOSED/not_planned — private-only Writer B가 공개 저장소에서 SKIPPED된 구형 요청 |
| [#7680](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7680) | CLOSED — source-pinned QFR Q3 SQLite append/R3 저장본 검증 이력 |
| [#7690](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7690), [#7692](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7692) | CLOSED — R4 publisher lineage 인자/checkout 조건을 발견한 중간 사전검사 요청 |
| [#7695](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7695) | CLOSED — R4 read-only dual-source 사전검사 PASS |
| [#7696](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7696) | CLOSED — Q3 전용 단일 키 B 승인 기록 및 exact manifest 표식 |
| [#7705](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7705) | CLOSED/not_planned — manifest SHA가 63자리여서 preflight가 거부. Publisher checkout/D1 실행은 SKIPPED |
| [#7708](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7708) | CLOSED — 최종 수정 manifest로 QFR 단일 키 게시·D1 exact readback 결과 PASS |

### 6.4 최종 운영 사실 — QFR

- Census 원본 ZIP SHA-256: `b2cfcf3c75561c4df5aaf597aa5a3dd736734069fa08189bbf61d76c0ceb9a90`.
- 관측 분기: `2026-Q3`; Q3 세후 제조업 이익률 `18.8920731063226%`; 수정 Q2 `15.296910905034235%`.
- D1 key: `detail:earnings-recession-indicators:census-qfr-mfg-margin:v1`.
- PC-control 실행 #7708 / run [#49736872337](https://github.com/ansqhd5774-Choi/zgmini-pc-control/actions/runs/49736872337): `PASS / PUBLICATION_SINGLE_KEY_READBACK_VERIFIED`.
- D1 결과는 `ALREADY_STORED`, sourceVersion `310d555fbd43277cabcba993f69eacfe95829ff2ae30f9c1fe46f291f0a308ee`, sourceStoredAt `1797362659837`의 exact readback 확인. 따라서 실제 중복 D1 쓰기 0회, Provider 호출 0회.
- 공개 QFR API: HTTP 200, `READY`, `FRESH`; sourceVersion/sourceSha256/sourceStoredAt/observedThrough 및 값이 실행 영수증과 일치.
- 최종 비민감 영수증: [publication result](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/main/results/publication-pc-publication-1f60e2bb-37f9-4b45-93fc-a4d12c8c89e7.json).

### 6.5 실제 운영 viewport 증거

- PR #2347의 CSS 전용 Chromium fixture: 320/375/390/1280/1440px PASS.
- PR #2350의 실제 공개 페이지 검사: `/economic-indicators/earnings/` 및 `/economic-indicators/` 각각 320/375/390/1280/1440px, 총 10개 조합 PASS.
- 모바일 상세 고지 전문, 줄바꿈, 가로/세로 잘림, document overflow 및 page error를 검사했다.
- [실행 #49726898613 및 screenshot artifact](https://github.com/ansqhd5774-Choi/zgmini/actions/runs/49726898613/artifacts/16966920788).
- PR #2347 Cloudflare Git Integration check 및 Production SEO 36/36, canonical/edge redirect 8개 검증도 통과했다.

### 6.6 남아 있는 열린 기록 — 완료 범위와 분리

다음은 실제로 OPEN 상태인 기록이므로 완료된 것으로 표시하지 않는다. 다만 현재 #2258 제품 산출물 완료를 막는 이슈로 판정하지 않는다.

| 열린 기록 | 성격 | 처리 |
|---|---|---|
| [PC #7266](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7266) | 2026-12-14 과거 Native Core publication exit=1의 세부 failure-stage 진단. 이후 Native 등록/새 cache/정기 Writer/API 정상 증거와 별개의 역사적 cycle 진단 | 원인 미확정 기록을 보존. 제품 완료를 되돌리거나 과거 cycle을 재실행하지 않음 |
| [PC #7084](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7084) | #2258 직접 작업 지시 후 반복 보고/미실행 문제를 다루는 개발 운영 프로세스 개선 | 제품 PR 원장과 분리된 운영 개선 이슈로 유지 |
| [PC #7678](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7678) | 구형 QFR R2 계약 회귀 Run의 근본 원인 미확정 CI 관측 | 이후 QFR PR CI 및 최종 실행 PASS와 구분. 원인 증거 없이 자동 종결하지 않음 |
| [zgmini #2295](https://github.com/ansqhd5774-Choi/zgmini/issues/2295) | 다른 Node.js Regression run의 로그 archive 미확정 CI 관측 | 동일 근본 원인 입증 전 본 업무와 병합/자동 종결하지 않음 |

검색 중 제목 또는 본문에 숫자 2258/QFR 문자열만 포함한 무관한 프로젝트(#2269 R38, #2292 D247, 공용 #68 등)는 #2258 작업 범위로 계산하지 않는다.

### 6.7 최종 상태

- #2258 핵심 제품 완료: **100%**.
- #2326 QFR follow-up: **완료/종결**.
- #2327 mobile UI follow-up: **완료/종결**.
- #2328 live viewport follow-up: **완료/종결**.
- 제품 변경/검증 PR 중 실제 필요 변경은 Main 병합했고, stale-base·오대상·오선택자 PR은 병합 없이 대체 관계를 기록하고 종결했다.
- 별도 역사 진단/미확정 CI/운영 프로세스 이슈는 열린 상태를 보존하며 핵심 제품 완료 개수와 혼합하지 않는다.

과거 섹션의 날짜별 진행률과 원문 체크리스트는 감사 이력을 위해 보존한다. 현재 판정은 본 2026-12-16 부록의 완료·분리 상태가 기준이다.
