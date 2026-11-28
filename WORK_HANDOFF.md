# ZGMINI 프로세스 총괄 — 작업 시작점

## 현재 소속

- 저장소: `ansqhd5774-Choi/zgmini` (메인)
- 전용 브랜치: `codex/controller-ops-lessons-20261105`
- 사용자 소속 지정: 2026-11-23

[저장소·담당 정본](docs/REPOSITORY_ROLES.md)과 [총괄 권한 및 실행 책임](docs/PROCESS_GENERAL_AUTHORITY_AND_EXECUTION_STANDARD_20261122.md)을 적용한다. 프로젝트 전체 조정은 여기서, PC 실행 구현은 보조 저장소에서 수행한다.

## 이어서 작업하기

현재 사용자가 요청한 업무의 원본 Issue·전용 기능 브랜치·마지막 유효 완료 증거와 다음 미완료 행동에서 이어간다. 소속 정리 자체를 기능 진척이나 운영 복구로 계산하지 않는다. 독립 업무마다 총괄의 추가 승인을 요구하지 않는다.

보조의 이슈 담당자는 `codex/issues-lifecycle-manager-20261118`, 자동화 담당자는 `codex/pc-automation-process-improvement-20261119`를 유지한다. 실제 적용 대상 파일에 따라 각 저장소의 Issue/PR을 연결한다.


## 2026-11-29 총괄 진행 상태

- CI 실패 원장: [2026-11-29 CI 실패 원장](docs/PROCESS_GENERAL_CI_FAILURE_LEDGER_20261129.md) 생성. 최신 main `a08d0ea15b864a0abece81f61fc5e571ff7a70bc`과 최근 5개 병합 PR exact-head의 회수 가능한 PR-triggered CI를 기록했다. 이 표본에는 실패가 없으나 전체 Actions 전수 집계로 해석하지 않는다.
- PC 제어 PR #4663: exact HEAD `f92c0544...`의 hosted Source/Secret/C996 모두 PASS. 독립 COMMENT 리뷰 제출. 실제 isolated Runner group membership/호스트 신원 및 물리 adapter 실행은 증명되지 않아 Draft 유지.
- PC 제어 PR #4655: 58개 matrix baseline exact blob SHA 및 Source 6/6, C996, Secret Scan PASS 확인. 독립 COMMENT 리뷰 제출. 현재 main 기준 Private-only Source CI는 7개이며 사용자가 전달한 잔여 5개와 2개 차이를 해소해야 한다.
- #4135: 활성 Scope `1e103373...`과 successor builder의 historical PREV `270193a4...` 결합 문제를 원본 Issue 댓글 7244739351에 기록. 과거 PREV 체인은 보존하며 next-generation descriptor/builder 분리 필요.
- 안전 경계: 소비된 request/effect 재실행·재발행 금지. Runner/운영 PC·ACL·Writer/Core/Task/Config 변경 없음.

### 다음 행동
1. #4663 isolated Runner group의 실제 구성·저권한 격리 호스트를 기존 안전한 증거 경로에서 확인하고, 증명 전까지 Draft/미병합 유지.
2. Private-only Source CI 7개 중 “잔여 5개”에서 제외되는 2개를 이전 변경·main 반영 여부로 특정한 뒤, 각 테스트 fixture 의존성을 검토해 Public-hosted로 옮길 순수 source test만 분리.
3. #4135 historical predecessor verifier를 보존하면서 활성 세대 전용 read-only validation과 후속 세대 builder/finalizer의 별도 descriptor를 설계·회귀 검증. 새 B 효과는 별도 명시 승인과 host CAS/ACL/backup/claim proof 전까지 발행하지 않는다.
4. 새 main merge/PR exact-head CI 결과를 동일 원장 형식으로 갱신하되, PR-triggered 표본과 전체 Actions 전수 집계를 구분한다.

## 기존 기록

이전 [보조 총괄 WORK_HANDOFF](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/44e82bfe9fefb2cb51701cae81e0254399ce71c1/WORK_HANDOFF.md), [전체 통합계획](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/44e82bfe9fefb2cb51701cae81e0254399ce71c1/docs/ZGMINI_ALL_WORKSTREAMS_EXECUTION_PLAN_20261113.md), [기능별 목표 기록](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/44e82bfe9fefb2cb51701cae81e0254399ce71c1/docs/ZGMINI_USER_CONFIRMED_FUNCTION_OBJECTIVES_20261114.md)은 역사 증거로 보존한다. 당시 진행률·설치 상태를 현재값으로 재사용하지 않는다. 새 통합 상태와 총괄 지시는 메인 저장소의 이 브랜치에서 관리한다.
