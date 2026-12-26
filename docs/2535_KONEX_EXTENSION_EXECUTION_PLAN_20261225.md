# #2535 확장 실행 계획 및 작업 지침 — KONEX(코넥스) 추가

- **연관 이슈**: `https://github.com/ansqhd5774-Choi/zgmini/issues/2535` (KOSPI·KOSDAQ 완료 기반 확장)
- **저장소**: `ansqhd5774-Choi/zgmini`
- **작업 브랜치**: `feat/2535-konex-sample-20261225`
- **기준 커밋**: `43fdc21bf31cfc539a3d02fabe3a79989ef3903d` (`Add KONEX sample field coverage to FSC equity probe (#2535)`)
- **작성일**: 2026-12-25

---

## 1. 배경 및 목표
`#2535`에서 완료된 **KOSPI · KOSDAQ** 상업용 데이터 전환(`kr-fg-kofia-r7-1.0.0`, Native Core `7557450c`, KOFIA `955/955` · KOSPI `53.57` / KOSDAQ `53.38`)을 손상시키지 않고, **KONEX(코넥스)** 시장의 표본 실측 → 수집·저장 → 산출 가능성 확정 → 개별 지표 투영·UI 연동까지 안전하게 확장합니다.

---

## 2. 핵심 설계·안전 원칙
1. **기존 KOSPI·KOSDAQ 회귀 0건 보장**
   - 기존 `KOSPI`, `KOSDAQ` 산식, 점수, D1 스냅샷, UI 토글(`#2725`), 호버 게이지(`#2653`/`#2657`)를 절대 변조하지 않습니다.
2. **실표본 검증 선행 (추측·임의 대체 금지)**
   - KONEX는 **저유동성 · 무거래(거래량 0) 종목 다수 · 지수/파생(PCR)/KOFIA 커버리지 부재 또는 차이**가 있을 수 있습니다.
   - 반드시 **M1 FSC 실표본 프로브 검증**으로 실제 제공 필드, 결측률, 거래량 0 비율, 과거 시작일을 먼저 확정한 뒤 산식·결측 방어 계약을 고정합니다.
3. **상업용(AdSense) 허용 원천 & DB 스키마 무변경**
   - FSC · ECOS · KOFIA 등 이미 승인된 공식 상업용 허용 원천만 사용합니다.
   - 기존 SQLite / D1 테이블 구조를 재사용합니다(스키마 변경 금지).
4. **결측 방어 (Fail-Closed)**
   - 무거래·표본 부족 시 `0점`이나 KOSPI/KOSDAQ 대리값으로 채우지 말고, `NOT_READY` / `null` / `표본 부족`으로 정직하게 구분합니다.

---

## 3. 작업 경로 (파일 목록)

| 영역 | 경로 | 역할 |
| --- | --- | --- |
| 표본 검증 | `scripts/pc-writer/fsc-2535-probe.mjs` | KONEX 표본 필드 커버리지 검증 (기반: `43fdc21b`) |
| 표본 테스트 | `tests/fsc-2535-probe.test.mjs` | KONEX 표본 필드·결측·무거래 회귀 테스트 |
| 수집·저장 | `worker/korea-rev7-fsc.mjs` | FSC API 호출 및 KONEX 시장 필터/파싱 |
| 수집·저장 | `worker/korea-rev7-fsc-store.mjs` | FSC 원자료 저장·조회 (기존 테이블 재사용) |
| 수집·저장 | `worker/korea-rev7-provider.mjs` | FSC + ECOS 통합 제공자 |
| 수집·저장 | `worker/korea-rev7-refresh.mjs` | 정기 수집·증분 갱신 및 `FSC_API_KEY`/`BOK_API_KEY` 확인 |
| 수집·저장 | `worker/korea-rev7-d1.mjs` | D1/SQLite 스냅샷 및 체크포인트 저장 |
| 수집·저장 | `worker/korea-rev7-kofia.mjs` | KOFIA 신용·자금 커버리지 (KONEX 제공 여부 확인) |
| 산출·투영 | `worker/korea-rev7-market-engine.mjs` | 시장별 공포·탐욕 지수 산출 (KOSPI/KOSDAQ 보존) |
| 산출·투영 | `worker/korea-rev7-public-projection.mjs` | 공개 JSON 투영 및 결측 방어 |
| 산출·투영 | `worker/projection-builders/koreaFearGreed.mjs` | 공개 스냅샷 빌더 |
| UI | `app/fear-greed/korea/data-panel.tsx` | 한국 공포·탐욕 상세 패널 (표준 레이아웃 유지) |
| UI | `app/fear-greed/korea/page.tsx` | 상세 페이지 메타·구성 |
| UI | `app/korea-composite-view.tsx` | 한국 지수 비교/토글 뷰 |
| 빌드 게이트 | `scripts/check-candidate-writer-scheduled-r3.mjs` | Cloudflare 빌드 게이트 fixture 키 호환성 확인 |

---

## 4. 단계별 작업 계획 (M0 ~ M8)

| 단계 | 내용 | 완료 기준 |
| --- | --- | --- |
| **M0** | `feat/2535-konex-sample-20261225`를 최신 `origin/main`과 동기화 및 기준선 확인 | 커밋 `43fdc21b` 보존, 충돌 0건 |
| **M1** | FSC KONEX 실표본 검증 (종목 수, 필수 필드, 거래량 0 비율, 일간 연속성, KOFIA/지수/파생 제공 여부) | 실측 증거 확보 및 결측·제외 기준 문서화 |
| **M2** | KONEX 산식/표본 기준 및 저장 계약 확정 (KOSPI·KOSDAQ과 동일 산식 적용 가능 여부 vs 전용 팩터/결측 처리) | 기존 스키마 무변경 계약 확정 |
| **M3** | 수집·저장 계층 KONEX 지원 추가 (저유동성/무거래 방어, `quotaFetch` 준수) + 단위 테스트 | 신규·기존 KR 테스트 100% PASS |
| **M4** | 계산·공개 투영 계층 KONEX 확장 (표본 부족 시 Fail-Closed, 기존 KOSPI·KOSDAQ 값 변동 0건) | 회귀 테스트 PASS |
| **M5** | 한국 공포·탐욕 UI 연동 (기존 레이아웃·토글·호버 게이지 회귀 0건, 모바일 `390px`·데스크톱 `1280px` 확인) | 로컬/브라우저 검증 PASS |
| **M6** | 전체 회귀 테스트 + `lint_typecheck` + `build_bundle` + `check-candidate-writer-scheduled-r3.mjs` 확인 | PR exact-HEAD CI 전체 PASS |
| **M7** | `main` 병합 → Native Core B 설치(변경 파일·상대 import/named export 누락 0건 확인) → `#8074` 확인 | `publicationExit=0`, `marketStatus=VERIFIED` |
| **M8** | Cloudflare 배포 및 운영 API/실제 UI(`390px`/`1280px`) 검증 → `#2535` 댓글에 최종 결과 기록 | 미검증 항목 0건, 완료 확정 |

---

## 5. `#8074` 상용화 운영 지침 (필수 준수)
1. **`#8074` 상시 운영 원장 우선 조회**
   - 운영 Core/Controller SHA, 무결성, `publicationExit`, `marketStatus`, `marketValidationIssues`, `marketFailures` 확인 시 `ansqhd5774-Choi/zgmini-pc-control#8074`를 **먼저 조회**하고 중복 Controller 진단 요청을 금지합니다.
2. **라벨·제목 접수 계약 준수 (`#8564` 가드)**
   - `pc-maintenance` / `pc-job` / `pc-writer-b-install` 이슈 제출 시 라벨과 정식 제목을 정확히 일치시킵니다(`pc-job`, `pc-writer-source-install`, `pc-controller-update`).
   - Preimage(`pc-job`) → Effect PR → Install(`pc-writer-source-install`) 순서를 따릅니다.
3. **Native Core B 설치 의존성 전수 확인**
   - Manifest/Effect 작성 전 변경된 모든 파일의 상대 `import` 경로 및 named `export` 존재 여부를 전수 검증합니다(과거 `korea-publication.mjs` 누락으로 발생한 `pubExit=1` 재발 방지).
   - `config.json` 수동 수정 절대 금지.
4. **Cloudflare 빌드 게이트 점검**
   - 필수 환경변수나 스케줄러 계약을 변경할 때 `scripts/check-candidate-writer-scheduled-r3.mjs`의 로컬 더미 fixture 키(`FSC_API_KEY`, `BOK_API_KEY` 등)도 반드시 함께 점검·갱신합니다.
5. **구버전 한국 스케줄 작업 보호 규칙**
   - `ZGMINI-PC-Local-Korea`(`72e78ff9`)는 **`Disabled` 상태를 절대 해제하지 않습니다**. (과거 구버전 `market-score` 덮어쓰기 사고 방지)
   - `ZGMINI-PC-Local-Core` `PT3H` 주기(`collect-local.mjs` 1회당 최대 6개 Job 다중 수집)를 유지합니다.
6. **정직한 진행 보고**
   - 커밋·CI·Native Core 설치·Cloudflare 배포·운영 API·라이브 UI 증거를 구분하여 기록하며, 미검증 항목은 절대 완료 처리하지 않습니다.

---

## 6. 작업자 지시문 (복사·전달용)
```text
#2535 확장 작업 지시문 — KONEX(코넥스) 추가

1. 작업 대상
- 저장소: ansqhd5774-Choi/zgmini
- 연관 이슈: #2535 (KOSPI·KOSDAQ 완료 기반 확장)
- 작업 브랜치: feat/2535-konex-sample-20261225 (기준 커밋: 43fdc21b)
- 계획·지침 문서: docs/2535_KONEX_EXTENSION_EXECUTION_PLAN_20261225.md

2. 착수 순서 (M0 → M1부터 즉시 실행)
- 먼저 계획 문서를 읽고 최신 origin/main과 동기화하십시오. (43fdc21b 보존)
- M1: scripts/pc-writer/fsc-2535-probe.mjs로 KONEX 실제 표본(종목 수, 필수 필드, 거래량 0 비율, 일간 연속성, KOFIA/지수/파생 제공 여부)을 실측 검증해 결측·산출 계약을 확정하십시오.
- 이후 M2 → M8 순서대로 수집·저장 → 산출/투영 → UI → 테스트/CI → main 병합 → Native Core B 설치 → Cloudflare 배포 → 운영 API/UI(390px/1280px) 검증까지 진행하십시오.

3. 필수 안전·운영 원칙 (#8074 상용화 규칙)
- 기존 KOSPI·KOSDAQ 산식·점수·스냅샷·UI 토글/호버 게이지 회귀 0건 보장.
- 저유동성/무거래/표본 부족 시 0점이나 타 시장 값 대체 금지(Fail-Closed).
- DB 스키마 변경 금지(기존 SQLite/D1 테이블 재사용).
- 운영 상태/SHA/publicationExit/marketStatus 확인은 zgmini-pc-control#8074 우선 조회(중복 진단 요청 금지).
- #8564 라벨·제목 접수 계약 준수 및 Native Core B 설치 전 상대 import/named export 누락 0건 전수 확인.
- 환경변수 변경 시 scripts/check-candidate-writer-scheduled-r3.mjs fixture 키 동시 점검.
- 구버전 ZGMINI-PC-Local-Korea(72e78ff9, Disabled) 재활성화 절대 금지. ZGMINI-PC-Local-Core PT3H 유지.

4. 보고 방식
- 매 단계 실제 커밋 SHA, 테스트/CI 결과, 실표본/API/UI 증거를 #2535 댓글에 기록하고 미검증 항목을 완료 처리하지 마십시오.
```
