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

## 최종 실행 증거 — DONE
- [#5388](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5388), [Run 46932657966](https://github.com/ansqhd5774-Choi/zgmini-pc-control/actions/runs/46932657966): PC 실제 읽기 PASS / CNN_CURRENT_POINT_MATCHED. 원본 requestId 53870000-52cb-4dcf-a2e0-202612030001, result JSON blob c5a8c05d85d76d8935b6f1cbde697a9bf8c8bacc. 원본 observedAt 2026-12-02T17:12:35.000Z (12-03 02:12:35 KST), score 32.3714285714286. localCurrent/localArchive/d1Current/d1Archive/oneDay/oneWeek 모두 true, providerCalls/d1Writes/operationalWrites=0. 단일 공개 최신 포인트 증거이며 전체 archive 검증이 아니다. 요청 종료, 재실행 금지.
- 실행 생성까지 26분 14초, 실제 실행 68초. 댓글·PC 실패가 아니었다. 별도 응답 개선 [#5394](https://github.com/ansqhd5774-Choi/zgmini-pc-control/pull/5394) Main 병합 3800d24ae95342727b8b4f5eaca00605c9fe5ef1; #5402에서 접수·결과 댓글 실제 성공 확인.
- [UI Run 46935286721](https://github.com/ansqhd5774-Choi/zgmini/actions/runs/46935286721): 2026-12-03 03:00 KST 실제 PC1440·모바일390, 1D·1W 4/4 MATCHED, current와 archive observedAt `2026-12-02T17:56:30.000Z` (02:56:30 KST), score `32.7142857142857`, 화면 32.7점, NY 12:56, 가로 넘침 없음, productionWrites=0. Artifact 15637301457. 이 실행 자체의 reference verdict는 UI_MATCHED_REFERENCE_NOT_SUPPLIED였으며 아래 실제 PC 영수증으로 연결함.
- [#5402 Run 46938924778](https://github.com/ansqhd5774-Choi/zgmini-pc-control/actions/runs/46938924778): 실제 PC zgmini-pc-04, 03:22:08 KST, requestId `54010000-52cb-4dcf-a2e0-202612030001`, PASS / CNN_REFERENCE_ARCHIVES_MATCHED. 동일 observedAt·원본 score, localArchive/d1Archive/oneDay/oneWeek 모두 true. JSON blob `8f84be974a478770219b78c4b0d5aa57c345e8a6`, TXT blob `082449fdb73391891f14a1c8bdb4db63eefed76a`. JSON/TXT의 실행·관측점 동일. providerCalls/d1Writes/operationalWrites=0, 자동 재시도 0. 범위는 보존된 관측점 연결이며 과거 current 행이나 전체 이력의 완전성 증명 아님. 접수 댓글 03:21:18, 결과 댓글 03:22:19 KST. PR #5401 Main 46a9f6a143735911bcc9cfd183fa14fd89c89bcb.
- [#1813 Run 46938073095](https://github.com/ansqhd5774-Choi/zgmini/actions/runs/46938073095): 일반 ChatGPT Issue 경로 실제 SUCCESS. admit-issue/cnn-live-ui/report-issue 3/3 PASS, 03:17:39~03:19:27 KST, claim 및 최종 봇 댓글, artifact 15637209989. 별도 자연 관측 03:17:38 KST / 32.6857142857143, PC·모바일 1D/1W 4/4 MATCHED. 이벤트 지연은 있었으나 자동 전달·실행·회수 실증. 이 새 UI 관측점에 추가 PC 검증을 요구하지 않는다.
- 최종 판정: 요청 범위 DONE, 3단계 종료, 화면-저장이력 동일 자연 관측 E2E 1/1. 데이터 수정 불필요. #5388/#5402/#1813 재실행 금지. #5381 과거 진단 후보는 종료/보류, 다른 공통 자동화 과제는 독립. 현행 실행계획의 미완료 지시 없음.

## 원문 증거 보존 (실행 지시 아님)
- [전용 브랜치 이전 전체 진행 원장 1,252행](https://github.com/ansqhd5774-Choi/zgmini/blob/3ca8eee1a353a90f55bc12e0786943caa9c98e4c/docs/W06_CNN_1MIN_INTRADAY_PROGRESS_LEDGER_20261124.md)
- [Main 이전 원장](https://github.com/ansqhd5774-Choi/zgmini/blob/42f8bdd33a0e985c4258cc0454c0a64b5c455844/docs/W06_CNN_1MIN_INTRADAY_PROGRESS_LEDGER_20261124.md)
- [폐기된 계획 원문 R1 — 역사 기록](https://github.com/ansqhd5774-Choi/zgmini/blob/3ca8eee1a353a90f55bc12e0786943caa9c98e4c/docs/W06_CNN_1MIN_INTRADAY_EXECUTION_PLAN_R1_20261124.md)
- [폐기된 계획 원문 R2 — 역사 기록](https://github.com/ansqhd5774-Choi/zgmini/blob/3ca8eee1a353a90f55bc12e0786943caa9c98e4c/docs/W06_REMAINING_EXECUTION_PLAN_R2_20261127.md)
- [폐기된 계획 원문 R3 — 역사 기록](https://github.com/ansqhd5774-Choi/zgmini/blob/3ca8eee1a353a90f55bc12e0786943caa9c98e4c/docs/W06_REMAINING_EXECUTION_PLAN_R3_20261202.md)
- [폐기된 계획 원문 별도 지시문 — 역사 기록](https://github.com/ansqhd5774-Choi/zgmini/blob/3ca8eee1a353a90f55bc12e0786943caa9c98e4c/docs/W06_REMAINING_WORK_DIRECTIVE_20261128.md)
- [Main 이전 R1 원문](https://github.com/ansqhd5774-Choi/zgmini/blob/42f8bdd33a0e985c4258cc0454c0a64b5c455844/docs/W06_CNN_1MIN_INTRADAY_EXECUTION_PLAN_R1_20261124.md)

원문·승인·실행 증거는 불변 Git 커밋 및 기존 Issue/Run에서 확인 가능하다. 기존 역사 내용의 삭제/재작성이나 승인 무효화가 아니다.
