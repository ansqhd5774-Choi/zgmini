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

- CI 실패 원장: [2026-11-29 CI 실패 원장](docs/PROCESS_GENERAL_CI_FAILURE_LEDGER_20261129.md). 최신 main `a08d0ea15b864a0abece81f61fc5e571ff7a70bc`의 최근 5개 병합 PR exact-head 표본은 21/21 PASS이며 전체 Actions 전수 집계는 아니다.
- PR #4663 CNN Sidecar: hosted Source 100/100, Secret Scan, C996 PASS. 독립 COMMENT 리뷰 제출. 별도 Queue Board Run `46182654093`의 Runner `zgmini-handoff-ci-spare-01`, Machine `DESKTOP-N62L0NG`를 확인했으나 Runner group은 `Default`; 전체 그룹/라벨 배타성 미확인. 물리 adapter label 실행은 보류.
- PR #4655 공개 전환 인벤토리: 58개 baseline blob SHA 및 Source 6/6, C996, Secret Scan PASS. 독립 COMMENT 리뷰 제출. Draft/미병합.
- PR #4665 Automation Status hosted migration: exact HEAD `b043f621...`, Source/Watchdog 54/54 + Controller audit contracts 11/11, C996, Secret Scan PASS. Draft/미병합.
- PR #4659 consolidated D05 + Core092 migration: exact HEAD `4533f7f263087dfc95a5da7f1c8352e7bb37f949`. D05 tests 32/32 + W05 five-key Controller tests 13/13 (Run `46183617051`); Core092 tests 57/57 (Run `46183617066`); migration boundary 2/2 (Run `46183617063`); C996 `46183617165` PASS; Secret Scan `46183617068` PASS. 독립 COMMENT 리뷰 `6099861589` 제출. Draft/미병합.
- 중복 정리: 기존 D05 단독 PR #4672는 Owner가 #4659에 동일 테스트·추가 helper path를 통합해 superseded close (comment `7244906084`). 별도 Core092 PR #4679도 #4659와 테스트/효과가 중복되어 총괄이 superseded close (comment `7244936322`). 두 PR의 과거 exact-head PASS/실패 이력은 CI 원장에 보존하며 canonical migration으로 합산하지 않는다.
- PR #4677 W06 Task Create B: exact HEAD `cc665964b11ba59fce7462333f79f2444aee98df`, Source 39/39 (Run `46183229365`), C996 `46183229239`, Secret `46183229385` 모두 PASS. Task Scheduler 실행 경로는 사용하지 않음. Draft/미병합.
- PR #4678 W05 Publication: exact HEAD `39199681e46823c7b14df98c9d47706b0039bfc2`, Source 52/52 (Run `46183379230`), C996 `46183379227`, Secret `46183379188` PASS. R304 transport는 injected fakeFetch만 사용, 실제 publication/API write 없음. Draft/미병합.
- PR #4680 W04 R6 DOL: exact HEAD `0a38fd4deb2b28d584c518ecd17d341c9b6c7805`, Source 195/195 (Run `46183638771`), C996 `46183638723`, Secret `46183638774` PASS. Synthetic SQLite/temporary fixtures only. Draft/미병합.
- 수량: main에는 여전히 7개 Private-only Source CI가 남아 있다. 이를 6개 canonical Hosted migration PR로 분리했다(#4665 Automation; #4663 CNN; #4659 D05+Core092; #4677 W06; #4678 W05 Publication; #4680 W04). #4672/#4679는 superseded duplicates로 closed/unmerged. 모든 canonical migration PR은 Draft/open/unmerged이며 main의 원본 private/self-hosted gate는 그대로다.
- #4135: 이전 request `310c8035...`와 Publisher effect는 소비됐고 Receiver preflight에서 실패했다. `270193a4...` predecessor pin은 현재 활성 Scope `1e103...`의 역사적 predecessor로 올바르므로 변경하지 않았다. 소스 결함 미확인, 다음 B 효과는 별도 명시 승인과 Owner host CAS/ACL/backup/claim proof를 기다린다.
- 운영 경계: 소비된 request/effect 재실행·재발행 금지. 운영 PC/격리 PC Writer/Core/Task/Config/ACL/Secret/Actions 변수/Environment/Schedule 변경은 수행하지 않았다.

### 다음 행동
1. #4663 Runner group의 실제 구성원/허용 저장소를 관리자 설정 readback으로 확인한다. 현재 증거는 spare-01의 물리 머신 식별 1회와 `Default` group 표시뿐이다. 전체 구성 배타성이 확인되기 전 physical adapter label을 발행하지 않는다.
2. Canonical migration PR #4663/#4665/#4659/#4677/#4678/#4680의 독립 리뷰와 merge readiness를 점검한다. 병합은 별도 승인/정상 절차로만 진행하며, 병합 전 exact-head CI 및 변경 scope를 재확인한다.
3. #4655 matrix inventory PR은 별도 문서 PR로 유지하고, 7개 workflow baseline SHA/분류 무결성을 보존한다.
4. #4135는 새 B 효과를 별도 명시 승인 없이 준비/발행하지 않는다. 승인 후에만 current active predecessor proof, Owner host CAS/ACL/backup/claim 증거를 확인한다.
5. 새 main merge/PR exact-head CI 결과를 원장에 기록하고 PR-triggered 표본과 전체 Actions 전수 집계를 혼동하지 않는다.

## 기존 기록

이전 [보조 총괄 WORK_HANDOFF](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/44e82bfe9fefb2cb51701cae81e0254399ce71c1/WORK_HANDOFF.md), [전체 통합계획](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/44e82bfe9fefb2cb51701cae81e0254399ce71c1/docs/ZGMINI_ALL_WORKSTREAMS_EXECUTION_PLAN_20261113.md), [기능별 목표 기록](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/44e82bfe9fefb2cb51701cae81e0254399ce71c1/docs/ZGMINI_USER_CONFIRMED_FUNCTION_OBJECTIVES_20261114.md)은 역사 증거로 보존한다. 당시 진행률·설치 상태를 현재값으로 재사용하지 않는다. 새 통합 상태와 총괄 지시는 메인 저장소의 이 브랜치에서 관리한다.
