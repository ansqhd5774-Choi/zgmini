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

- CI 실패 원장: [2026-11-29 CI 실패 원장](docs/PROCESS_GENERAL_CI_FAILURE_LEDGER_20261129.md). 최신 main `a08d0ea15b864a0abece81f61fc5e571ff7a70bc`의 최근 5개 병합 PR exact-head, PC 제어 저장소의 PR #4663/#4655/#4672 결과를 구분해 기록한다. 최근 main PR 표본은 21/21 PASS이며 전체 Actions 전수 집계는 아니다.
- PR #4663 CNN Sidecar: hosted Source 100/100, Secret Scan, C996 PASS. 독립 COMMENT 리뷰 제출. 별도 Queue Board Run `46182654093` 로그에서 Runner `zgmini-handoff-ci-spare-01`, Machine `DESKTOP-N62L0NG`를 확인했으나 Runner group은 `Default`; 전체 그룹/라벨 배타성은 미확인. 물리 adapter label 실행은 보류, PR Draft 유지.
- PR #4655 공개 전환 인벤토리: 58개 baseline blob SHA 및 Source 6/6, C996, Secret Scan PASS. 독립 COMMENT 리뷰 제출. Draft/미병합.
- PR #4665 Automation Status hosted split: exact HEAD `b043f621...`의 54/54 + 별도 audit contracts 11/11 PASS가 이슈에 기록됨. Draft/미병합.
- PR #4672 Controller D05 hosted split: exact HEAD `2683caaad4bc5adbdb142bb54ecade053ff1b29d`. Source Run `46183067748` 47/47 PASS, C996 `46183067788` PASS, Secret Scan `46183067758` PASS. 두 차례 CRLF static test 실패도 원인·수정 이력으로 보존. Draft/미병합.
- PR #4677 W06 Task Create B hosted split: exact HEAD `cc665964b11ba59fce7462333f79f2444aee98df`. Source Run `46183229365` 39/39 PASS, C996 `46183229239` PASS, Secret Scan `46183229385` PASS. 기존 Private-only Task workflow 및 Task Scheduler 실행 경로는 변경하지 않았다. Draft/미병합.
- PR #4678 W05 Publication hosted split: exact HEAD `39199681e46823c7b14df98c9d47706b0039bfc2`. Source Run `46183379230` 52/52 PASS, C996 `46183379227` PASS, Secret Scan `46183379188` PASS. R304 upload contract used injected fakeFetch only; no actual publication or API write. Draft/미병합.
- PR #4679 Core092 Writer B hosted split: exact HEAD `b36ba9d966b19073a6d55b0be66fbfcf23495fef`. Source Run `46183537150` 59/59 PASS, C996 `46183537040` PASS, Secret Scan `46183537056` PASS. Writer installer tests used injected I/O only; no real Core Task/Writer effect. Draft/미병합.
- PR #4680 W04 R6 DOL hosted split: exact HEAD `0a38fd4deb2b28d584c518ecd17d341c9b6c7805`. C996 `46183638723` PASS; Secret Scan `46183638774` PASS. Source Run `46183638771` was still in progress at last readback; syntax check passed and fixture-backed suite was running. Draft/미병합.
- 수량: 현재 main에는 7개 Private-only Source CI가 남아 있다. Automation Status/CNN Sidecar/D05/W06/W05/Core092/W04 모두 별도 Hosted migration PR이 진행 중이다. 6개 exact-head Source/C996/Secret 검증 PASS, W04 Source는 확인 대기. 모든 PR이 Draft/미병합이며 main의 기존 Private-only workflow 및 guard는 변경하지 않았다.
- #4135: 이전 successor request `310c8035...`와 effect는 소비됐으며 Receiver preflight에서 실패했다. 검토 후 `270193a4...` predecessor pin이 현재 활성 Scope `1e103...`의 올바른 역사적 predecessor임을 확인했다. 앞선 결함 가설을 [정정 댓글 7244798422](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/4135#issuecomment-7244798422)에 기록했다. 현재는 새 B 효과 별도 명시 승인 및 정규 Owner host CAS/ACL/backup/claim 증거 대기이며 기존 코드를 덮어쓰지 않았다.
- 운영 경계: 소비된 request/effect 재실행·재발행 금지. 운영 PC/격리 PC의 Writer/Core/Task/Config/ACL/Secret/Actions 변수 변경은 수행하지 않았다.

### 다음 행동
1. #4663 Runner group의 실제 구성원/허용 저장소를 관리자 설정 readback으로 확인한다. 현재 증거는 spare-01의 물리 머신 식별 1회와 `Default` group 표시뿐이다. 전체 구성 배타성이 확인되기 전 physical adapter label을 발행하지 않는다.
2. PR #4663/#4665/#4672는 각각 독립 리뷰 및 병합 절차를 진행하되, 병합 전 exact-head CI와 변경 scope를 재확인한다.
3. 남은 3개 Source CI 후보(Core092/W04/W05)는 fixture 공개 적합성 및 side-effect-free 여부를 세부 검토한 뒤 별도 GitHub-hosted source lane으로 분리한다. 기존 Private-only gate는 유지한다.
4. #4135는 다음 B 효과를 별도 명시 승인 없이 준비/발행하지 않는다. 승인 후에만 versioned builder/finalizer의 설계 및 현재 활성 predecessor proof에 맞는 검증 범위를 확정한다.
5. 새 main merge/PR exact-head CI 결과를 원장에 기록하고 PR-triggered 표본과 전체 Actions 전수 집계를 혼동하지 않는다.

## 기존 기록

이전 [보조 총괄 WORK_HANDOFF](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/44e82bfe9fefb2cb51701cae81e0254399ce71c1/WORK_HANDOFF.md), [전체 통합계획](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/44e82bfe9fefb2cb51701cae81e0254399ce71c1/docs/ZGMINI_ALL_WORKSTREAMS_EXECUTION_PLAN_20261113.md), [기능별 목표 기록](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/44e82bfe9fefb2cb51701cae81e0254399ce71c1/docs/ZGMINI_USER_CONFIRMED_FUNCTION_OBJECTIVES_20261114.md)은 역사 증거로 보존한다. 당시 진행률·설치 상태를 현재값으로 재사용하지 않는다. 새 통합 상태와 총괄 지시는 메인 저장소의 이 브랜치에서 관리한다.
