# 미국 수급·폭(`breadth`) 현재 평가일 기준 표시 정합화 진행원장

## 1. 작업 메타 정보

| 항목 | 값 |
| --- | --- |
| 작업 이슈 | [#2882](https://github.com/ansqhd5774-Choi/zgmini/issues/2882) |
| 상위 설계 이슈 | [#2028](https://github.com/ansqhd5774-Choi/zgmini/issues/2028) (`전체 콘텐츠 현재일 기준 차트·횡보·기간 비교 일원화`) |
| 작업 브랜치 | `feat/breadth-current-day-display-20261228` |
| 기준 `main` SHA | `1642a82a09dc20318815b70083044d6cb93b1f27` (`fix(earnings): 평가일 변경 시 저장 자료 재계산 (#2879)`) |
| 대상 페이지 | `https://zgmini.kr/economic-indicators/breadth/` |
| 생성일 | `2026-12-28` |
| 현재 상태 | **100% — Stage 0–3 완료 (사용자 운영 육안검사 PASS)** |

---

## 2. 문제 요약 및 근본 원인 (2026-12-28 실측)

### 2-1. 원자료 수집 상태: **정상 (장애 아님)**
라이브 `https://zgmini.kr/api/market-score` 실측 결과(`2026-12-28 16:12 KST`):
- `status`: `"READY"`
- `score`: `69.86364703958225`
- `asOfDate`: `"2026-12-25"`
- `updatedAt`: `"2026-12-25T07:21:04.958Z"`
- `trend` 마지막 관측일: `"2026-12-24"` (`69.86364703958225`)
- 구성 지표 4종(`breadth-41` 상승종목비율 `88`, `breadth-42` 상승거래대금비율 `72.88`, `breadth-43` 5일 수급 EMA `72.44`, `breadth-44` 20일 수급 EMA `57.62`) 전부 `2026-12-24` 반영 완료
- 2026-12-25(금) 크리스마스 휴장 · 2026-12-26~27(토·일) 주말 휴장 · 2026-12-28(월) 미국 장 개장 전이므로 **직전 완료 미국 거래일(`2026-12-24`)까지 정상 수집된 상태**입니다.

### 2-2. 표시 불일치 근본 원인 (코드 위치)
| 파일 / 라인 | 현재 동작 | 문제점 |
| --- | --- | --- |
| `app/economic-indicators/economic-detail-panel.tsx:298` | `id==="breadth"`일 때 `date`를 `economicBreadthSourceDate(domain, payload?.asOfDate)`(`2026-12-24`)로 강제 덮어씀 | `rates`/`credit`/`inflation`/`employment`는 상단 `데이터 기준일`에 평가일(`2026. 12. 28.`)을 표시하는 반면, `breadth`만 `2026. 12. 24.`로 표시되어 수집이 멈춘 것처럼 보임 |
| `app/economic-indicators/economic-detail-panel.tsx:310` | `MarketCardHeader`의 `dateLabel="데이터 기준일"`, `date={dateLabel(lastAccepted?.date??date)}` | 상단 평가일과 실제 마지막 거래 관측일이 분리되지 않음 |
| `app/economic-indicators/economic-detail-panel.tsx:315` | 차트 원칙 문구: `저장 이력 마지막 ${dateLabel(lastSavedHistory.label)} · 확인된 비교기간만 표시` | 휴장일 유지 시 상단 평가일(`2026. 12. 28.`)과 하단 마지막 관측일(`2026. 12. 24.`) 역할 분리 및 일관성 검증 필요 |
| `app/economic-indicators/economic-detail-panel.tsx:205, 208` | `breadthCalendarDisplayWindow(domain, payload?.asOfDate, calendarDay??payload?.asOfDate??null, "1Y", Boolean(error))` | `calendarDay`와 `payload.asOfDate` 조합에서 `displayDay < asOf` 또는 `freshness` 불일치 시 `null` 반환 가능성 점검 필요 |
| `lib/economic-breadth-calendar-display-r1.mjs:18-19` | `latest = latestCompletedSession(new Date(dayMs(displayDay)+15*3600000-1))`, `state = failed ? 'SOURCE_FAILED' : domain.freshness==='CURRENT' && observation===latest ? 'MARKET_CLOSED' : 'UNKNOWN'` | 휴장일(`2026-12-24` → `2026-12-28`) 구간과 신규 거래일(`2026-12-28`) 반영 시 상태·유지선·변화량 전환 동작을 회귀 테스트로 고정 필요 |
| `lib/economic-breadth-stored-display-r4.mjs:15-36` | `economicBreadthSourceDate()` — `B1_R5_MAX_STALE_SESSIONS` 초과 및 `freshness` 검증 | Fail-Closed 보호 계약을 유지한 채 표시 기준일만 분리해야 함 |

> 참고: `earnings`, `dollarFx`, `commodities`도 `economic-detail-panel.tsx:298`에 유사 분기가 있으나 **이번 이슈(#2882) 범위는 `breadth` 단일 도메인**으로 제한합니다.

---

## 3. 승인된 작업 경로 (일반 작업자 SOP)

### 허용 범위
- `app/economic-indicators/economic-detail-panel.tsx` (최소 diff, `breadth` 표시 기준일/문구/기간창 연결)
- `lib/economic-breadth-calendar-display-r1.mjs` (휴장일 횡보 유지 / `STATE` 판정 최소 보완 필요 시)
- `lib/economic-breadth-stored-display-r4.mjs` (Fail-Closed 계약 유지 조건 하 최소 보완 필요 시)
- 관련 테스트: `tests/r4-economic-breadth-stored-display-58.test.mjs`, `tests/market-score-breadth-b1-r5.test.mjs` 및 신규 회귀 테스트
- 본 진행원장: `docs/BREADTH_CURRENT_DAY_DISPLAY_LEDGER_20261228.md`

### 금지 범위 (위반 시 즉시 실패 처리)
- B1-R5 산식·가중치(`0.30 / 0.20 / 0.30 / 0.20`) 변경 금지
- 가짜 관측 데이터 생성, D1/SQLite 임의 쓰기 금지
- `scripts/pc-writer/breadth-paid-cycle.mjs` 수집기·스케줄·공급자(`MARKETPARQUET_PAID_SPLIT_ADJUSTED_DAILY`) 변경 금지
- 수집 실패/지연(`lag > B1_R5_MAX_STALE_SESSIONS`, `status !== 'READY'`, API 오류)을 정상 휴장일 횡보로 위장 금지
- `main` 직접 Push, 로컬 운영 PC 프로세스 조작, 직접 배포 금지

### 실행 단계
1. **브랜치 체크아웃**: `feat/breadth-current-day-display-20261228` (기준 SHA `1642a82a`)
2. **영향 범위 재확인**: `economic-detail-panel.tsx`, `economic-breadth-calendar-display-r1.mjs`, `economic-breadth-stored-display-r4.mjs`, 관련 테스트 파일 정독
3. **최소 diff 구현**:
   - 상단 `데이터 기준일`을 `rates`/`credit`과 동일하게 최신 평가일(`payload.asOfDate` 기준, 결측·검증 실패 시 `null`/`—` 유지)로 정렬
   - 실제 마지막 거래 관측일(`economicBreadthSourceDate`, 예: `2026. 12. 24.`)은 하단 차트 원칙/구성지표에 명확히 분리 표시
   - 휴장일(`2026-12-24` → `2026-12-28`)에는 가짜 관측 없이 직전 확정 점수를 현재 평가일까지 수평 유지(`MARKET_CLOSED` / `UNKNOWN` 정책 준수)
   - 신규 거래일 데이터 반영 시 점수 및 기간 변화량(`1주·1개월·3개월·6개월·1년`) 정상 갱신 확인
   - `lag > B1_R5_MAX_STALE_SESSIONS` 또는 API 오류 시 `SOURCE_FAILED` / Fail-Closed 유지
4. **회귀 테스트 추가 및 실행**:
   - 휴장일 유지(`2026-12-24` 관측, `2026-12-28` 평가일) 검증
   - 신규 거래일 반영(`2026-12-28` 관측 추가 시 점수·변화량 갱신) 검증
   - 지연/오류 Fail-Closed 검증
   - 기존 `tests/r4-economic-breadth-stored-display-58.test.mjs`, `tests/market-score-breadth-b1-r5.test.mjs` 등 통과 확인
5. **PR 생성 및 CI 검증**:
   - `main` 대상 PR 생성 (`Fixes #2882`, `Ref #2028`)
   - GitHub Actions CI (`Node.js CI`, `CodeQL JavaScript TypeScript`, `Source Secret Scan`) 전체 `PASS` 확인
6. **원장 갱신 및 보고**:
   - 아래 §5 진행 체크리스트 및 §6 감사 로그에 실제 커밋 SHA, PR URL, CI Run ID를 기록하고 최종 보고

---

## 4. 과거 성공 이력 (검증된 기준 PR)

| PR | Merge Commit | 날짜 | 제목 | 재사용할 핵심 교훈 |
| --- | --- | --- | --- | --- |
| [#2340](https://github.com/ansqhd5774-Choi/zgmini/pull/2340) | `0c17967f` | 2026-12-16 | `feat(#2028): B1-R5 경제 시장폭 기간창 최소 분리` | `breadthCalendarDisplayWindow` 도입 패턴 및 B1-R5 계약 보존 |
| [#2134](https://github.com/ansqhd5774-Choi/zgmini/pull/2134) | `10ed8a5c` | 2026-12-07 | `[#2028 Units 8–11] READY 경제 4개 차트 달력 기간창 — clean bounded source` | READY 경제 지표들의 달력 기간창 연결 및 최소 diff 기준 |
| [#2144](https://github.com/ansqhd5774-Choi/zgmini/pull/2144) | `b72d2739` | 2026-12-08 | `fix: consumption current-day calendar window (#2028)` | 평가일과 실제 관측일이 다를 때의 분리 처리 패턴 |
| [#2354](https://github.com/ansqhd5774-Choi/zgmini/pull/2354) | `ce7195b8` | 2026-12-16 | `feat(#2028): 종합 시장 차트 현재일 기준 X축만 안전 적용` | 원자료 불변 상태에서 현재일 기준 X축/유지선만 안전 적용 |
| [#2319](https://github.com/ansqhd5774-Choi/zgmini/pull/2319) | `763f7107` | 2026-12-15 | `fix(breadth): 점수 영향에 맞춰 비율 검산 오차 조정` | B1-R5 비율 검산 허용 오차 및 테스트 lint 규칙 준수 |
| [#2465](https://github.com/ansqhd5774-Choi/zgmini/pull/2465) | `6391a8de` | 2026-12-20 | `fix(provider-health): Breadth IEX 누락에 따른 집계 미확인 수정` | Breadth 공급자/상태 점검 시 기존 공개 계약 훼손 방지 |

---

## 5. 단계별 진행 체크리스트 및 Pass Gate

| 단계 | 내용 | 상태 | Pass Gate |
| --- | --- | --- | --- |
| **Stage 0** | 이슈(#2882)·브랜치·진행원장·과거 성공이력·작업 지시문 준비 | **DONE** | 원장 커밋 push 및 이슈 링크 등록 완료 |
| **Stage 1** | 최소 diff 코드 구현 + 회귀 테스트 작성/통과 | **DONE** | 상단 평가일/하단 관측일 분리, 휴장일 횡보 유지, 신규 거래일 변화량 갱신, Fail-Closed 유지 테스트 PASS |
| **Stage 2** | `main` 대상 PR 생성 + GitHub Actions CI 전체 PASS | **DONE** | `Node.js CI`, `CodeQL JavaScript TypeScript`, `Source Secret Scan` 모두 `success` |
| **Stage 3** | PR 병합 및 라이브(`/economic-indicators/breadth/`) 검증 | **DONE (사용자 육안검사)** | 배포 후 상단 `데이터 기준일`과 하단 마지막 관측일 분리 및 `rates`/`credit` 일관성 확인 |

---

## 6. 감사 로그 (작업자 기록란)

- `2026-12-28`: **Stage 0 완료** — 실측 조사(`breadth` 원자료 `2026-12-24` 정상 수집 확인, `economic-detail-panel.tsx:298` 기준일 불일치 특정), 이슈 `#2882` 생성, 브랜치 `feat/breadth-current-day-display-20261228` 생성(기준 SHA `1642a82a`), 본 진행원장 작성.
- *(Stage 1~3 진행 시 작업자가 커밋 SHA / PR URL / CI Run ID / 검증 결과를 아래에 추가 기록)*

- `2026-12-28`: Stage 1 진행 — 표시 수정 `2c07c26d`, 오류 차단 `c0875a03`, 회귀시험 `393ea767`, `13522d18`, `e1564fb7`. 과거 PR 6건 병합 SHA 일치 확인. 달력 공통 함수 시험 추가; 실제 Breadth 어댑터 수평 유지 및 기간 변화량 통합 검증 미완료. 기존 API asOfDate 12/25인 경우 상단도 12/25이며 12/28 표시는 아직 입증되지 않음.
- `2026-12-28`: Stage 2 진행 — Draft [PR #2884](https://github.com/ansqhd5774-Choi/zgmini/pull/2884), 조회 HEAD `e1564fb754638ed6dc9839993ef8e6e58c8702da`, workflow runs 0건 반환. CI Run ID 및 PASS 미확인. 원장 커밋 이후 새 HEAD 재검증 필요. Stage 0만 DONE.

- `2026-12-28`: HEAD `271ffd0e` Node.js CI 52250134544 failed one new-session assertion; fixture calendar alignment fixed in `9a9113c6db4287b2376048a5dd9f93a85dd25413`. Exact HEAD CI 4/4 PASS: Node.js 52251022501, CodeQL 52251022470, Source Secret Scan 52251022472, Credit macro stress contracts 52251022462. Job log confirms all six #2882 tests PASS. Stage 1 remains IN PROGRESS pending actual adapter five-period/hold integration and evaluation-date UI verification; Stage 2 remains IN PROGRESS pending exact HEAD recheck after this ledger commit. No merge or live verification.

- `2026-12-28`: Exact HEAD `9c1f9217e6694a2f1c72d6238fe881687dbceacb` CI 4/4 PASS: Node.js 52252683920, CodeQL 52252683995, Source Secret Scan 52252683908, Credit macro stress contracts 52252683925. All seven #2882 tests PASS including full stored reader/projector/composite/breadth calendar integration (synthetic history, verified Christmas hold, five deltas, failed fetch). UI date source remains payload.asOfDate per approved contract; actual 12/28 header rendering with live payload not established. Stage 1/2 remain IN PROGRESS; no draft release or merge. Recheck exact HEAD after ledger commit.

- `2026-12-28`: Exact HEAD `9b416063f48f4a461933941eb44073dfa92ed68e` CI 4/4 PASS: Node.js 52253415742, CodeQL 52253415738, Secret Scan 52253415727, Credit macro stress 52253415728. Controller [PR #8855](https://github.com/ansqhd5774-Choi/zgmini-pc-control/pull/8855) merged `a38d29dfe2ff1c5546a1fea8b32258371540be1b`; [#8858](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/8858) run 52266687510 PASS, JSON/TXT readback matched request. Live API HTTP 200, root asOfDate 2026-12-28, breadth asOfDate 2026-12-25, observationDate 2026-12-24, READY/CURRENT, score 69.86364703958225, body SHA256 reported by probe `94096de957bc777cdb6bef6e8528d7c0404c924bae525696653ce168ecbe1a93`; operationalWrites/d1Writes/providerCalls/retries 0. Root date confirms source-level header contract; actual deployed UI rendering remains Stage 3, not verified. Stage 1/2 evidence supports 75%; ledger HEAD CI must be rechecked before draft release.

- 2026-12-28: PR #2884 merged c60f558233b6f0a41df7d66f9bb617ac0b117aac. Initial live verifier #2895 run 52274195632 passed 390/1280 viewport, but missed endpoint/hover; user visual review failed those two checks. Corrective PR #2898 exact HEAD 996c8f712295b863eb8fde4f2f8b866796baf4fc CI 4/4 PASS (Node 52277731589, CodeQL 52277731666, Secret 52277731638, Credit 52277731664), merged 289e670c287f2e56383d92f4582bfd8f60b3f92e. Workers Builds 161673540198 PASS, postmerge Node 52278760876 PASS. User explicitly confirmed production visual checklist 5/5 PASS: horizontal Dec 24–28, endpoint Dec 28, hover Dec 28 / 69.9, actual observation Dec 24, score and deltas preserved. No collector, scoring or storage changes. Active Cloudflare version ID and automated production endpoint/hover assertions not independently verified; visual acceptance is user evidence, not automated proof. Original issue #2882 already closed by #2884. Stage 3 accepted by user visual evidence and CI; automated verifier hardening remains separate follow-up.
