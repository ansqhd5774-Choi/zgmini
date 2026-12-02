# ZGMINI 통합 프로젝트 진행 원장
기준일: 2026-12-03 KST. 소유자: 프로세스 총괄. 본 문서는 읽기 전용 상태 집계의 관리 기록이며 신규 실행/승인/CI Gate가 아니다.

## 역할 및 범위
[최초 통합계획](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/44e82bfe9fefb2cb51701cae81e0254399ce71c1/docs/ZGMINI_ALL_WORKSTREAMS_EXECUTION_PLAN_20261113.md), [사용자 확정 목표](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/44e82bfe9fefb2cb51701cae81e0254399ce71c1/docs/ZGMINI_USER_CONFIRMED_FUNCTION_OBJECTIVES_20261114.md), [현재 역할 정본](https://github.com/ansqhd5774-Choi/zgmini/blob/main/docs/REPOSITORY_ROLES.md). 초기 실제 기능 6개(W01~W06), 독립 지원 W07 및 COORD = 8개 역할. W08 별도 기능 배정은 미확인. 현재 별도 본체/PC-control 이슈 관리자와 자동화 담당자는 공통 지원 역할로 별도 관리한다.

## 통합 상태
| ID | 기능 / 역할 | 원담당 브랜치 | 관리 판정 | 운영 증거 / 잔여 |
|---|---|---|---|---|
| W01 | 물가지표 | fix/economic12-inflation-legacy4-r35-20261021 | DONE, 5/5 (11/23) | [최종 원장](https://github.com/ansqhd5774-Choi/zgmini/blob/fix/economic12-inflation-legacy4-r35-20261021/docs/INFLATION_5_STAGE_PROGRESS_LOG_R1_20261121.md), [실제 UI Run](https://github.com/ansqhd5774-Choi/zgmini/actions/runs/45142308760); 승인된 5단계 범위. 재실행 없음. |
| W02 | 시장 캘린더 | codex/zgmini-gpt-workspace-20261025 | 종료 여부 미확정 (사용자 기억상 종료) | [상위 범위](https://github.com/ansqhd5774-Choi/zgmini/blob/codex/zgmini-gpt-workspace-20261025/docs/MARKET_CALENDAR_PROJECT_SCOPE_AND_HANDOFF_20261027.md), [Treasury 감사](https://github.com/ansqhd5774-Choi/zgmini/blob/codex/zgmini-gpt-workspace-20261025/docs/MARKET_CALENDAR_TREASURY_TAWS_AUDIT_R44_20261114.md): 과거 95/100은 Treasury 부분 기능만. 최종 종료 기록만 추가 확보. |
| W03 | 테마 공포·탐욕 | codex/theme-fear-greed-integration-20261025 | DONE, 승인 범위 5/5 (11/22~23) | [최종 원장](https://github.com/ansqhd5774-Choi/zgmini/blob/codex/theme-fear-greed-integration-20261025/docs/THEME_FEAR_GREED_INTEGRATION_HANDOFF_20261025.md), [#1009](https://github.com/ansqhd5774-Choi/zgmini/issues/1009). 기존 공개10/비공개 AI1 및 공통 확장 경로; 163테마 전량 출시 완료 아님. 별도 지시 없는 재개 금지. |
| W04 | 고용지표 | codex/employment-1y-reader-r1 | DONE, 5/5 (11/26) | [최종 원장 §280~281](https://github.com/ansqhd5774-Choi/zgmini/blob/codex/employment-1y-reader-r1/docs/EMPLOYMENT_R6_PROGRESS_LOG_20261116.md), [D1 #3703](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/3703), [UI Run](https://github.com/ansqhd5774-Choi/zgmini/actions/runs/45669018159). 역사 PIT 최초 가용시각 0/2880 별도 미입증; 정상 PARTIAL 보존. |
| W05 | API–사이트 연결 | codex/api-site-integration-r1-20261026 | 사용자 완료 확정 및 Issue/PR 종료 기록 확보 | [11/25 종결 원장](https://github.com/ansqhd5774-Choi/zgmini/blob/codex/issues-lifecycle-manager-20261123/docs/W01_W03_W05_ISSUE_PR_CLOSEOUT_20261125.md). 운영 5키 최종 동치 영수증은 이번 조회 미확보; 관리상 종료 유지, 운영 완료 독립 인증 보류. 과거 R1~R6 부분 원장과 구분. |
| W06 | UIUX 전문가 | codex/ui-improvements | 전체 UIUX 완료율 미산정 | 현재 미국 CNN 세부 작업은 codex/w06-cnn-1min-intraday-20261124, [현행 계획](https://github.com/ansqhd5774-Choi/zgmini/blob/codex/w06-cnn-1min-intraday-20261124/docs/W06_EXECUTION_PLAN.md), [원장](https://github.com/ansqhd5774-Choi/zgmini/blob/codex/w06-cnn-1min-intraday-20261124/docs/W06_CNN_1MIN_INTRADAY_PROGRESS_LEDGER_20261124.md): 관리 65%, 신규 자연 관측 E2E 0/1. 동일 observedAt/score SQLite→D1→current/1D/1W→PC/모바일 검증만 남음; 실제 실패 때만 최소 수정. 65%를 전체 UIUX에 전파하지 않음. |
| W07 | 독립 지원 | 고정 브랜치 없음 | 과제별 집계 | [기존 지원 결과](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/68#issuecomment-6867573427). 현행 배정 미확인. 기능 완료율 분모 제외. |
| W08 | 미확인 | 미확인 | UNASSIGNED_UNKNOWN | 공식 원본에서 별도 W08 미확인. 임의 배정 금지. |
| COORD | 프로세스 총괄 | codex/controller-ops-lessons-20261105 | 지속 관리 | 공통 병목/역할 조정. 기능 완료율 분모 제외. |

## 집계 규칙
- 확인된 최초 기능 분모 6. 관리상 종료 기록 4/6 (W01,W03,W04,W05); 운영 완료 원장 확인 3/6 (W01,W03,W04); W02 종료 미확정, W06 전체 미산정. 이 값은 프로젝트 수 기준이며 작업량 가중 전체 진척이 아니다. 사용자 기억 W01~W05 종료 가정은 5/6이지만 확정 수치와 분리.
- 각 행에 원담당, 원본 계획/원장, 종료 범위, 원본 Issue/PR/Run, 마지막 완료점, 다음 미완료 행동, 관측 날짜를 유지. 원담당 진행률은 동일 분모일 때만 표시. 자료 부족은 UNKNOWN, 정상 무변경은 실패 아님.
- 완료 기록은 신규 상충 증거나 새 지시 없이 재조사/재실행하지 않는다. 종결과 운영 성공을 구분하고 공유 원장 및 다른 담당자의 Claim 보존. 기존 보안/CAS/인증/복귀 유지.
- 변경 발생 시 기존 원장/Issue/PR/결과를 읽어 해당 행만 갱신. 별도 필수 CI, 신규 예약, Runner, 운영 설치, 자동 Issue 종료 없음. 문서만으로 운영 진행률 증가 금지.
- 향후 읽기 자동화는 기존 Queue Board 및 결과 영수증/원장 경로의 재사용 가능성부터 확인. 자동 집계는 현재 미구현이며 본 문서가 새 실행 시스템을 만들지 않는다.

## 다음 작업
1. W02 최종 종결 기록과 W05 운영 5키 최종 증거만 확보하고 원장에 연결. 이미 종료된 범위 재실행 금지.
2. W06 원담당 현행 계획의 신규 자연 관측 E2E 결과만 추적. 총괄은 공통 병목만 지원하며 중복 요청 금지.
3. W07 현행 할당 또는 후속 W08 공식 분장 발견 때만 갱신.
4. 기존 읽기 전용 집계 코드로 원장 갱신을 자동화할 수 있는지 영향 분석. 새 전역 Gate 금지.

이번 작업은 총괄 관리 기록만 추가한다. 운영/소스/CI/예약/Issue 상태 변경 없음.
