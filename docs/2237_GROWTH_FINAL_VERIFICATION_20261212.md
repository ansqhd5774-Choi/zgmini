# #2237 미국 경기 과거 점수 이력 — 최종 완료 기록

상태: **완료 · 100%**
완료 기준일: 2026-12-12
기존 산식·가중치·24개 지표·운영 Writer·D1 스키마 변경: **없음**

## 1. 최종 판정

#2237의 핵심 목표인 Growth R2 점수·과거 이력의 저장 신뢰성 및 공개 전달을 검증했다. 최종 A급 읽기 전용 결과에서 SQLite current/day, D1 current/day, 공개 API 본문이 모두 정확히 일치했다. 실제 사용자 브라우저 화면에서도 대시보드 카드와 상세 차트 표시를 확인했다.

**최종 운영 증거**
- PC Control 요청: [#6995](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6995)
- 실행: `runId=48973571959`, `requestId=22370000-1212-4123-8123-202612120003`
- 관측: `2026-12-12T12:22:05.180Z`, 기존 운영 PC `zgmini-pc-01`
- 판정: `PASS / GROWTH_D1_API_LOCAL_PUBLIC_PROJECTION_MATCHED`
- [JSON 영수증](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/main/results/pc-process-inventory-48973571959-1-operating.json)
- [TXT 영수증](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/main/results/pc-process-inventory-48973571959-1-operating.txt)

## 2. 원문·공개 투영 대조 결과

다음 17개 A급 조건이 모두 `true`였다.

- 로컬 SQLite: current/day 행 존재, Growth 점수 계약 유효, 실제 저장 이력 유효, current/day 원문 바이트 및 stored_at 일치.
- D1: current/day 행 존재, Growth 계약 유효, current/day 원문 바이트 및 stored_at 일치.
- 로컬↔D1: current 원문 일치, day 원문 일치, 공개 Growth 투영 일치.
- 공개 API: Growth 계약 유효, D1 current 공개 투영과 일치, `x-market-snapshot-at`와 D1 current 저장 시각 일치.
- 공개 스냅샷 8일 freshness 계약 통과, 조회 중 로컬 저장 세대 변경 없음.

별도 원문 바이트 대조도 전부 `true`:
- `localCurrentEqualsD1Current=true`
- `localDayEqualsD1Day=true`
- `apiBytesEqualD1Current=true`

## 3. 검증된 데이터

| 항목 | 결과 |
|---|---:|
| 기준일 | 2026-12-12 |
| Growth R2 점수 | 52.256758764111694 |
| 구성 지표 | 24/24 READY |
| 실제 저장 평가 이력 | 52일 |
| 현재 빈티지 비PIT 참조 이력 | 365/365일 |
| 표시 기간 | 366일 |
| 기간 비교 | 5/5 |
| PIT | 아님 — 현재 빈티지 관측기간 재계산 |

기간 비교: 1주 +0.9, 1개월 -1.2, 3개월 -9.8, 6개월 -9.2, 1년 +7.3. 사용자가 제공한 12월 12일 실제 대시보드·상세 화면에서 점수 52/52.3 및 5개 기간 값이 이 결과와 일치했다.

## 4. 코드·PR 및 운영 범위

- 성장 계산·표시 기존 PR [#2243](https://github.com/ansqhd5774-Choi/zgmini/pull/2243), [#2252](https://github.com/ansqhd5774-Choi/zgmini/pull/2252): Main 병합 완료.
- Growth 전용 읽기 전용 A probe 초기 구현 [PC-Control #6969](https://github.com/ansqhd5774-Choi/zgmini-pc-control/pull/6969): 병합 완료.
- local-only 실제 이력과 공개 투영을 분리한 검증 수정 [PC-Control #6993](https://github.com/ansqhd5774-Choi/zgmini-pc-control/pull/6993): CI 통과 후 병합 완료.
- 최종 실제 A 요청 [PC-Control #6995](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6995): PASS 확인 후 종료.
- 이전 검증기 계약 오류를 드러낸 #6984는 진단 이력으로 보존하고 수정본 결과 #6995로 대체했다.

최종 읽기 전용 실행의 부작용 계수:
- `operationalWrites=0`
- `providerCalls=0`
- `d1Writes=0`
- `automaticRetries=0`

새 수집, 재계산, Writer 실행, 게시, 운영 데이터 쓰기, 배포는 수행하지 않았다. 기존 등록 Runner와 고정 A-grade process-inventory 경로만 사용했다. W01 및 다른 도메인의 전용 probe는 변경하거나 Growth 판정에 전용하지 않았다.

## 5. 종료

기존 완료 목표의 최종 종단 조건(SQLite/D1/API 원문 일치, 실제 화면 표시, 24개 지표, 실제·참조 이력 구분, 5개 기간 비교, 운영 무쓰기)을 모두 확인했다.

**#2237 최종 진행률: 100% · 완료.**
