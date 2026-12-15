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
