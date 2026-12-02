# W06 진행 원장 — 현행 증거 요약
2026-12-03 KST

**실행 지시는 오직 [W06 현행 실행계획](W06_EXECUTION_PLAN.md)에서 읽는다.** 아래는 증거의 시점·범위 기록이며 추가 선행조건이 아니다. 이전 원장에 포함된 모든 과거 다음 작업 지시, 진행표, 대기 조건은 현행 계획에서 폐기됐다.

## 마지막 유효 완료 증거
| 범위 | 증거 및 판정 |
| --- | --- |
| 기존 #1521 장애 복구 | [원본 이슈](https://github.com/ansqhd5774-Choi/zgmini/issues/1521) CLOSED; 기존 성공 보존 |
| 기존 실제 설치 | [#3985](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/3985), 60초 Task 및 자연 HTTP #3998/#4129 |
| 동일 원본 종단 읽기 성공 이력 | [#4270 실제 운영 결과](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/4270#issuecomment-7228413877): SQLite·D1 139 관측/1 체크, 1D/1W MATCHED. 과거 해당 날짜 범위의 성공 |
| 60초 운영 실측 | [#5348 Run 46771891493](https://github.com/ansqhd5774-Choi/zgmini-pc-control/actions/runs/46771891493), 2026-12-02 08:40 KST: 활성 60초, 2760 중 2755 VERIFIED(99.82%), 중앙값 61초, 최신 HTTP 200/VERIFIED. 같은 진단 반복 불필요 |
| Observer | #5342/#5343/#5346 및 [Run 46771929955](https://github.com/ansqhd5774-Choi/zgmini-pc-control/actions/runs/46771929955) SUCCESS |
| UI | [#1789 Run 46698826619](https://github.com/ansqhd5774-Choi/zgmini/actions/runs/46698826619) PC1440/모바일390 자동 표시 2/2 PASS; #1790 최적화 완료. 동일 신규 원본 연결은 별도 |
| 소스 | #1797/#1798 정밀 대조기 및 #1799~1807 발행 보호 Main 병합·CI PASS; 운영 설치/실제 장애와 구분 |
| 공통 복구 | #5259 복구 완료, #5194/#5218 실제 원본 영수증 회수 [#5383 Run 46923162824](https://github.com/ansqhd5774-Choi/zgmini-pc-control/actions/runs/46923162824): ledger 2/2, receipts 3/3, CNN_SOURCE_UNVERIFIED. 과거 실패 범위이며 현재 데이터 장애 증거는 아님 |
| 최근 조회 | [#5375](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5375): 두 공개 STATE_UNKNOWN/REDACTED, 실행 SHA 2c667d7a. 정확 원인 미확인. [#5381](https://github.com/ansqhd5774-Choi/zgmini-pc-control/pull/5381)은 과거 영수증 분류용 소스 후보, 현행 목표의 필수조건 아님 |

## 현행 진행
관리 65% 유지, 실제 신규 자연 관측 E2E 0/1. 현재 운영 데이터의 동일 원본 정합성과 화면 연결 미입증. 실제 수집·게시 장애 여부는 새로운 증거로 판단한다. 다음 실행은 단일 계획의 1단계이며, 과거 CI·복구·설치 대기를 선행조건으로 가져오지 않는다.

## 원문 증거 보존 (실행 지시 아님)
- [전용 브랜치 이전 전체 진행 원장 1,252행](https://github.com/ansqhd5774-Choi/zgmini/blob/3ca8eee1a353a90f55bc12e0786943caa9c98e4c/docs/W06_CNN_1MIN_INTRADAY_PROGRESS_LEDGER_20261124.md)
- [Main 이전 원장](https://github.com/ansqhd5774-Choi/zgmini/blob/42f8bdd33a0e985c4258cc0454c0a64b5c455844/docs/W06_CNN_1MIN_INTRADAY_PROGRESS_LEDGER_20261124.md)
- [폐기된 계획 원문 R1 — 역사 기록](https://github.com/ansqhd5774-Choi/zgmini/blob/3ca8eee1a353a90f55bc12e0786943caa9c98e4c/docs/W06_CNN_1MIN_INTRADAY_EXECUTION_PLAN_R1_20261124.md)
- [폐기된 계획 원문 R2 — 역사 기록](https://github.com/ansqhd5774-Choi/zgmini/blob/3ca8eee1a353a90f55bc12e0786943caa9c98e4c/docs/W06_REMAINING_EXECUTION_PLAN_R2_20261127.md)
- [폐기된 계획 원문 R3 — 역사 기록](https://github.com/ansqhd5774-Choi/zgmini/blob/3ca8eee1a353a90f55bc12e0786943caa9c98e4c/docs/W06_REMAINING_EXECUTION_PLAN_R3_20261202.md)
- [폐기된 계획 원문 별도 지시문 — 역사 기록](https://github.com/ansqhd5774-Choi/zgmini/blob/3ca8eee1a353a90f55bc12e0786943caa9c98e4c/docs/W06_REMAINING_WORK_DIRECTIVE_20261128.md)
- [Main 이전 R1 원문](https://github.com/ansqhd5774-Choi/zgmini/blob/42f8bdd33a0e985c4258cc0454c0a64b5c455844/docs/W06_CNN_1MIN_INTRADAY_EXECUTION_PLAN_R1_20261124.md)

원문·승인·실행 증거는 불변 Git 커밋 및 기존 Issue/Run에서 확인 가능하다. 기존 역사 내용의 삭제/재작성이나 승인 무효화가 아니다.
