# ZGMINI 프로세스 총괄 — 현행 작업 시작점

## 2026-12-11 19:24 KST — #6737 최종 종결

**DONE — 현행 장애 정상화 및 종결 범위 3/3 완료.** 사용자 18:56 화면 API14/14 HTTP22/22 부분정상0 장애0 미확인0. [최종 A #6836](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6836#issuecomment-7617362910) PASS 19:24:47.953 KST, Native selected=active=completed=3fe1cf744da7c2d8a42548c0752ae0f168a56c0c, manifest b303250d3e4f638837fbdccbfa35aecb7d9decf9b6aad4004bee4e9b6e447c8c, cycle 996d4a0d-5372-44a8-b657-4b7342521590, nativeRunId 3fd8800e-e2c1-45a1-b311-0b3c49353627, collection COMPLETE exit0, writer VERIFIED, publicationExit0, cycle COMPLETE, lineageVerified=true, allBusinessDataVerified=true. 최종 보고 19:03:50.344 KST, OS processExitAt 미확인(별도 종료시각 검증 아님). A read-only writes/calls 0. PARTIAL 개선 정상 자연 실행 완료; 운영 PARTIAL 분기 자체의 자연 재발 시험은 하지 않음.

관련 단회 요청 13건 CLOSED: completed #6807 #6809 #6811 #6814 #6816 #6817 #6819 #6825 #6828 #6830 #6834 #6836; not_planned #6815 (기존 BLOCKED 보존, #6817 후속 성공, 재실행 금지). 관련 PR #2256 #2259 #2260 #6833 #6835 MERGED. #2260/#6833/#6835는 소스 병합만 완료, 운영 미적용; Legacy 독립 갱신 및 예방 개선 DEFERRED, 현행 업무 제외. 신규 개발/설치/강제 실행 없음. Archive, 유료 breadth 공개 36/36, 기타 타 담당자 및 역사적 미검증 항목을 완료로 바꾸지 않음. 현재 관측 범위의 종결이지 전 시스템 무결성 보증이 아니다.


## 2026-12-11 — #6737 종결 범위 정정 및 최신 증거

**운영 연결 정상 / 신규 구조 개발 중단 / 최종 완료 계보 확인 대기.** 사용자 18:56 KST 화면: API 14/14, HTTP 22/22, 부분 정상 0, 장애 0, 미확인 0. 이는 표시된 연결 상태의 증거이며 모든 데이터 또는 내부 실행의 완전성 보증은 아니다.

- #2259 Main ba3def91bce095674b5706c96bfeccc5f1a164b5, CI 3/3, A #6825 PASS, B #6828 SUCCEEDED, Native 3fe1cf744da7c2d8a42548c0752ae0f168a56c0c. A #6834 [18:32 관측](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6834#issuecomment-7616150616): selected=active=3fe1cf74, taskOriginVerified=true. 직전 완료 006f51f5, collection COMPLETE exit0, writer VERIFIED, publicationExit0, cycle COMPLETE, allBusinessDataVerified=true. 신규 3fe1cf74 완료 영수증은 미확인. 재설치/강제 실행 금지.
- #2260 Korea 개별 게시 검증 Main 2a0ce3b509641e71f6c81305fa7ff7e90ce380d1, CI 3/3. #6833 Config CAS Main 3e3d8649b2846f30fd98e0353857bad8ea1e4c29, CI 4/4. #6835 Legacy 효과 검증 Main 6a12b2e8cd9328a9d7dbe0ee885787b1ff87cba5, CI 4/4. 모두 소스 병합 완료, 운영 미적용. 신규 Legacy 실행기/권한/Task 변경 없음.
- Korea/CNN Legacy 독립 설치기는 현행 정상화 필수 조건이 아니다. 예방·구조 개선은 DEFERRED / 현 업무 제외; 추가 개발·운영 설치·재현·전역 Gate 금지. 기존 병합 코드는 보존. 별도 재개는 담당 범위 및 실제 필요 확인 후 결정.
- 마지막 3개 종결 항목: (1) 신규 Native 자연 완료 영수증 확인 (2) 이 원장/인수인계/Issue 증거 동기화 (3) 관련 완료 Issue/PR 정리. 전체 #6737은 위 검증·정리 완료 전 OPEN 유지. 이전 Legacy 60%는 폐기된 개발 범위의 단계값이며 현행 완료율 아님. 타 담당자 작업, 폐기 무료 Breadth, Archive 및 공개 36/36 미확인 기록 보존.


## 2026-12-11 17:26 KST 관측 기준 — #6737 최신 진행 원장

**ACTIVE / R4-05: 9/10 (90%, 하위 작업 관리값; 총괄 전체 완료율 아님). 기존 Core 게시 복구 VERIFIED, 신규 영수증 개선 Native 등록·선택 VERIFIED, 신규 실행 및 공개 집계 미검증.**

- 실제 이전 장애: collection SyntaxError / LOCAL_COLLECTION_FAILED, cycle ID 누락, shared prior COMPLETE 오인, market OUTPUT_STAGE_FAILED. #2237 Growth 의존성 복구 PR #2252 Main 70555059ea63405c08d8ddafe1bb29c80e524aba, B #6812 Native a948dd3b85b59f23908a667892cfe08390f767f9. 타 담당자 효과 반복 금지.
- [PR #2256](https://github.com/ansqhd5774-Choi/zgmini/pull/2256) MERGED, branch fix/6737-current-collection-receipt-20261211, HEAD a71d3a33c7b438680f34a317078b5a38ddc26345, Main 3329fbe090affbfd2d75eefe0ceb2ebcaef85867, CI 3/3 PASS (48739243244,48739243254,48739243253). M4/test2. Current child receipt cycle/lane/time binding; failure cycle ID; historical collection events preserved; unknown outcome explicit; no new publication veto, schedule, formula or schema change.
- A #6814 PASS historical fixed checkout. Actual Native 3/4 exact preimage, local-cycle drift due existing CNN dynamic import and other owner changes. User isolated exact 3 edits, reverse parity, protected code 5/5, syntax PASS, AFTER 3e85c94772bd77798a687b7097dcb2ed7fb462c3078cf6d2c1092adb75fd738b. No operational writes.
- B #6815 BLOCKED WRITER_NATIVE_AFTER_PREVIEW_RECEIPT_STOP: original A missing nativeAfter intent; historical failure preserved, no retry or gate bypass.
- [A #6816](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6816#issuecomment-7614403481) PASS NATIVE_AFTER_HASH_DERIVED_READONLY, official AFTER exactly matches user PC; scope 36de33553b8fa63d2e847f53da217276b9f3228f03d82566eaff6c52f97954b0, result 48743601356-1-seat-2.json, native a948dd3b manifest 09790ab090a68a5596522f511c27901e45896284ae18fbe200e319ce61ae8b9e. No provider/DB/operational writes.
- [B #6817](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6817#issuecomment-7614530309) SUCCEEDED WRITER_NATIVE_CORE_REGISTERED, request 67370000-2256-4c11-8216-202612110003, effect 14e24ee8e482e53060377183c1a7de6a6e6988de92814b75f04c0e0c4d6b0da4, Native 1b5e14e3da94ae486a272d85c678ea8243cfcf98, manifest f35e77ece77704d863faaf7af521a03db3921e6f53c641a840ed876b41943700, files 4, nativeRegistrationVerified=true/runtimeVerified=false. JSON/TXT verified. Global protectedStateUnchanged/workflowEnabled UNVERIFIED. No reinstall.
- [A #6819](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6819#issuecomment-7614582070) PASS at 17:26:32.747 KST, selected 1b5e14e3 VERIFIED, active prior a948dd3b VERIFIED PID44992 taskOriginVerified=true, selectedDiffersFromActive=true (normal transition), policyEnabled=true, lock=true. Completed a948dd3b cycle 33245ee9-3a5a-4c4e-8838-365190a06052 at 17:02:04.385 KST: lineage VERIFIED, collection COMPLETE exit0, writer VERIFIED, cycle COMPLETE publicationExit0, allBusinessDataVerified=true. Original result 906819-1-seat-1.json/.txt verified. OS exit time not verified. New selected source has not completed in this evidence.
- Shared collection PARTIAL 17:22:00 KST not attributed to completed cycle; exact cause/lane unverified. Korea legacy independent publication and Archive separate. MarketParquet private output historyComplete, lastDate 2026-12-10, publicD1Verified=false; no public 36/36 assertion. D248 #1883 Main 249a7e4345579fe0a41d028500aa4590c7fab650 changes collect-local separately; preserve ownership.
- Previous R1/R2, retired free Breadth, #2230/#2241/#2246/#2250 evidence below remain valid; no reactivation or replay.

**NEXT:** new natural Native 1b5e14e3 completion/receipt identity; identify current PARTIAL cause, verify actual local/D1/public API 14/14 + HTTP22/22 and PC/mobile via established paths. No repeated successful installs, no forced cycle, no global gate. #6737 OPEN. Receipt improvement 95% (registration complete, natural execution pending), R4-05 90% provisional as above. No other workstream status change.

## 2026-12-11 16:16 KST 관측 기준 — #6737 현행 진행 원장

**ACTIVE / R4-05: 8/10 단계 완료 (80%, 해당 하위 작업 기준; 총괄 전체 완료율 아님). Native 등록 및 선택 VERIFIED, 신규 실행·공개 집계 미검증.**

| 범위 | 현행 판정 및 근거 |
|---|---|
| R1/R2 모니터·인계 개선 | 기존 설치/실제 상태 행 PASS 유지. 당시 전체 종결 철회 유지. 초기 AI Router/Ollama 주의 2→0→0; 이후 실측 없는 현행 상태는 추정하지 않음. |
| 폐기 무료 Breadth 2개 | 정확한 두 Task Disabled/readback PASS, 나머지 Task 14개 drift 0. 과거 LastResult 보존. 재활성화 금지. |
| #2230 Task scope | Main `659a656f6bb000022badde37ac73cd278dc94406`, CI 3/3, A #6758/B #6763 완료; 필수 활성 Task 5개 유지. |
| #2241 FRED·BEA | Main `6de892de8badeeac8c361c8d172c9019b685523a`, CI 3/3, A #6779/B #6781 완료. 기존 7일 reader 보존 계약, 24h batch 조립 검증, 최근 실패 귀속 및 공식 셧다운 예외 유지. |
| #2246 MarketParquet | Main `68f721ddb07730ec93a5fac172884cd7857674ff`, CI 3/3, B #6794 SUCCEEDED (Native `037271b7d80fb6fa0f4ce623d4e3bba8b04ea5ff`). 기존 담당자 효과 재요청 금지. 최신 공개 36/36 미확정. |
| [#2250 R4-05](https://github.com/ansqhd5774-Choi/zgmini/pull/2250) | MERGED; 정확 HEAD `3f83d7f978647562ef8b95a5114d73449fe11a01`, Main `7a9b051be380a484f316f173018ef33082acc2b1`. CI 3/3 PASS: Node 48732563494, CodeQL 48732563408, Secret 48732563810. 운영 코드 4개, 시험 3개. 기존 Job scheduler clock/DB schema/수집·산식·Task 유지, exact jobStartedAt 및 scoped counters 도입, legacy 60초 호환 유지. |
| [A #6807](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6807#issuecomment-7612907532) | PASS, request `pc-67370000-2250-4c11-8216-202612110001`, result `48733547166-1-seat-5.json`, actualExecutionSha `fd0b6ddaefcf3399efc9f6322f699216ad353bee`. Legacy checkout 2 PRESENT/2 ABSENT, runtimeSourceVerified=false, 보호 hash 동일, provider/D1/operational writes 0. |
| [B #6809](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6809#issuecomment-7613044957) | SUCCEEDED / WRITER_NATIVE_CORE_REGISTERED, request `67370000-2250-4c11-8216-202612110002`, effect `f9502070b40f8c67dd93c0b788d89f9c9201859c90071acb3e85dd9db4667c57`, manifest `ec5e97c3d61146d92366b55b45eca8d24d39d753d849c9e2c0497f8e7c981441`, Native `d46d447f2a32919d927e034389aac3fe50acd081`, files 4, nativeRegistrationVerified=true/runtimeVerified=false. No retry. |
| [A #6811](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6811#issuecomment-7613105095) | PASS / CORE_READONLY_DIAGNOSIS; 16:16:20 KST, selected Native/manifest 일치, policyEnabled=true, IDLE, lock=false; completed UNVERIFIED / NATIVE_CORE_COMPLETED_CYCLE_SOURCE_MISMATCH. 보호 hash 동일, writes/calls 0. 설치 성공과 실제 실행 완료 분리. |
| 잔여 Core/Korea | 이전 15:23:45 수집 COMPLETE, 15:57:30 writer VERIFIED_WITH_GAPS, 15:58:08 cycle PUBLICATION_NOT_VERIFIED. #2250 B 요청 이전 기록이므로 신규 코드 원인으로 귀속 금지. 정확 게시 실패 항목/실행 계보 미확정. Korea 및 Archive 별도 미해결 기록 보존. |

**LAST PASS:** #6811 selected Native 및 보호 상태 조회. **FIRST FAIL/UNVERIFIED:** 이전 게시 검증 실패 및 신규 Native 완료 계보 미확인. #2250 R4-05의 80%는 직전 보고의 하위 단계 관리값이며, R4 전체 6개 후보의 완료율이나 전체 #6737 완료율이 아니다. R4-01/02/03/04/06 추가 후보는 미확정 또는 부분 개선; 실제 계약 결함이 확인되지 않으면 신규 구현하지 않는다.

**NEXT:** 기존 게시 실패 영수증의 정확한 항목·담당자 확인 → 자연 Core 실행의 신규 Native 완료 계보/수집·게시 확인 → 로컬 증거·D1·공개 API 14/14·HTTP 22/22 및 기존 PC/모바일 확인 경로로 검증 → 완료 원장 갱신. 동일 요청 재제출/강제 실행/재현/전역 Gate 금지. #6737 OPEN 유지. 타 담당자 진행률·업무 범위 불변. 이 갱신은 문서와 이슈 기록만 변경한다.


## 2026-12-11 KST — 이전 총괄 상태 (역사 증거; 위 현행 원장 우선)

**STATUS: ACTIVE / ACTIVE_ASSIGNMENTS: 1 / ISSUE: [#6737](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6737) / RESIDUAL_WARNINGS_UNVERIFIED.**

[R2 설치 및 상태 행 검증 성공](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6737#issuecomment-7598440515)은 유효. 사용자 지적으로 WARNING 3건 원인 미확인 상태에서 100% 종결한 판단을 철회하고 [기존 이슈 재개](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6737#issuecomment-7598516106). 잔여 주의 원인 확정 0/3. NEXT: 전체 상태 행 반복 읽기 → 각 주의의 실제 원인 및 지속 여부 분석 → 실제 결함만 개선/검증 → 사용자 수락. 완료 PR/설치 영수증/원본 과거 장애 유지, 신규 요청/재실행 없음. 전체 완료율 재산정은 원인 확인 이후.

최신 실측: R2 PID 41344, exact path, mutexBusy=true; AI Router/Ollama 초기 주의 2→0→0, 장애/과거 장애 0. 등록 원장 1325/1325. 예약 결과 3건 Ready/LastResult=1 (Breadth-R10V9-Publication, Breadth-R10V9-Shadow, Local-Korea); 실제 원인 및 담당 범위 미확정. NEXT: 해당 Task action fingerprint/TaskScheduler 이력/로그 경로 읽기 전용 확인. 기존 성공 설치 보존, 재실행·예약 변경 금지. #6737 ACTIVE 유지.

## 이전 종결 판단 (역사 증거; 정정됨)

**STATUS: IDLE / ACTIVE_ASSIGNMENTS: 0 / NEXT: NONE — 신규 사용자 지시 대기.**

[#6737](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6737) 배정 범위 100% 완료. [최종 운영 수락 증거](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6737#issuecomment-7598440515): R2 설치 및 실제 상태 행 검증 PASS, 운영 SHA256 `35f665f3fbc80bc685141b8e92ec2db4139c9419395ffd4f2daf01e35eda8e87`; 장애 0, 과거 장애 표시 0, 주의 3; history unchanged, Controller/Watchdog writes·재시작 0. A급 71/관측 66/과거 PASS 60/현행 PASS 2, 원장 1325/1325. #6739/#6741 closed/completed; #6738/#6740/#6744 merged. 기존 열린 모니터 창의 시각적 갱신, 현행 Cline 버전 및 개별 모듈 전수 검증은 미검증으로 보존. 신규 요청/재실행 없음, #6568 등 타 담당자 범위 유지.

## #6737 최종 수락 직전 기록 (역사 증거)

**STATUS: ACTIVE / ACTIVE_ASSIGNMENTS: 1 / ISSUE: [제어 #6737](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6737) / 진행률: 95%.**

인수인계 현재 상태·모듈 검증 증거의 고착된 경고 개선. [PR #6738](https://github.com/ansqhd5774-Choi/zgmini-pc-control/pull/6738) MERGED, 격리 브랜치 `codex/6737-handoff-health-evidence-20261211`, exact HEAD `d3ff327668b001de9509e470a569787e5eeb5423` (4파일 원격 일치). Windows 29/29·57/57, CI 6/6 PASS. Main `52dfeb6657ea952fcc9b1e847d0eaa637c7a8f46`, 4/4 blob 일치. #6739 preimage PASS, [#6740](https://github.com/ansqhd5774-Choi/zgmini-pc-control/pull/6740) 명세 CI 3/3 및 병합 완료. [#6741](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6741) 공식 설치 단회 접수. #6741 SUCCEEDED / HEALTHY_AFTER_RELEASE, JSON/TXT 원본 일치. #6677 Public A Cline 기존 실제 inference PASS (1회; 역사적 실행 SHA), 재실행 금지. 운영 Watchdog hash 일치, HEALTHY/standby 2/2, HANDOFF_NO_NEW_INTENT; 과거 기록 보존, R1 모니터 설치 확인. [R2 #6744](https://github.com/ansqhd5774-Choi/zgmini-pc-control/pull/6744) Windows 84/84 PASS, 원장 1325/1325 (6349ms), A급 71/관측 66/과거 포함 PASS 60/현행 PASS 2, CI 3/3 PASS; Main `030ecb6ac240986bf4d1162e64ab612f7190ef99`, blob 2/2 일치. NEXT: 검증된 R2 모니터 파일 CAS 설치 → 새 세션 실제 표시 확인 → #6737 종결. #6568 기존 Cline 담당권 유지. Controller/Watchdog 추가 설치 없음. 아래 IDLE 기록은 신규 배정 직전의 종료 증거로 보존한다. 과거 종료 임무 재개 금지.


## 2026-12-11 KST — 신규 배정 직전 종결 기록 (역사 증거)

**STATUS: IDLE / ACTIVE_ASSIGNMENTS: 0 / NEXT: NONE — 신규 사용자 지시 대기.**

사용자 지시에 따라 기존 임무의 종결 증거와 과거 원장을 대조했다. 현재 확인된 독립 잔여 임무는 0건이다. 신규 대화 시작 자체는 업무 배정이 아니며 인수 조사·과거 검증·새 계획·감시·CI·설치의 자동 개시 조건이 아니다.

- [#526 R1](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/526), [#622 R2](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/622): 완료 100%.
- [#434](https://github.com/ansqhd5774-Choi/zgmini-pc-control/pull/434#issuecomment-6721166628): 2026-11-08 사용자 지시로 E: 신규 보고서 부재 검증 폐기(REMOVED_BY_USER). 실측 PASS를 소급 주장하지 않으며 재실행/감시 재개 금지.
- [#4533](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/4533#issuecomment-7287055175): 31/31 실패 분류 및 실제 Main OBSERVED_ONLY 영수증, 완료.
- [#5248](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5248#issuecomment-7359669871): #5429 실제 복구 및 관련 Issue/PR 종결; #5363/#5365 원본 UNKNOWN 보존.
- [#1837](https://github.com/ansqhd5774-Choi/zgmini/issues/1837): 2026-12-03 KST completed, 양대 Main 55/55 문서 readback 및 CI 4/4·3/3 완료.
- [#350](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/350), [#1004](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/1004), [#5363](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5363): closed/not_planned, 성공으로 소급 변경 금지. [#835](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/835), [#4135](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/4135): closed/completed.

[제어 #68](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/68)은 공용 운영 대기열이며 총괄 개인의 미완료 임무가 아니다. [본체 #2028](https://github.com/ansqhd5774-Choi/zgmini/issues/2028)은 별도 `codex/controller-ops-chart-time-window-2028` 담당 경로의 Open 업무로 유지한다. W01~W08 원담당 상태·기능 완료율은 이 정정으로 변경하지 않는다. 과거 자동 집계/예방 개선 후보는 UNASSIGNED, 신규 지시 없이 착수하지 않는다. 역사상 진행률·미입증 사항·폐기된 실행 지시는 보존하되 현행 NEXT로 사용하지 않는다. 이 정정은 문서 상태만 변경하며 운영 효과나 새 기능 완료를 선언하지 않는다.


2026-12-03 KST. 소속 `ansqhd5774-Choi/zgmini / codex/controller-ops-lessons-20261105`. [역할 정본](https://github.com/ansqhd5774-Choi/zgmini/blob/main/docs/REPOSITORY_ROLES.md).

## 역사 기록 — 2026-12-03 인수 업무 (종결됨)
- [#1837 양대 Main 지침 충돌·폐기 실행 지시 정리](https://github.com/ansqhd5774-Choi/zgmini/issues/1837): 7단계 문서 작업과 Main 검증 완료, 최종 Issue 종결 완료(2026-12-03 KST, closed/completed). [본체 #1839](https://github.com/ansqhd5774-Choi/zgmini/pull/1839) `dc3867a0a57e5e3ca268b88472f0c30804d11e87`, [제어 #5478](https://github.com/ansqhd5774-Choi/zgmini-pc-control/pull/5478) `59292131bdcc39b46a906e5f1183b2d18e89bdbf` 병합 및 55개 문서 Main readback 검증 완료(54개 PR blob 일치, 제어 AGENTS 최신 추가분과 PR 변경 모두 보존). 문서 시나리오 12/12, 본체 최종 CI 4/4, 제어 3/3. 기존 운영·공급자·PC·예약·보안·DB 변경 없음. 같은 작업을 다시 시작하지 않는다.
- [통합 프로젝트 진행 원장](docs/PROJECT_PORTFOLIO_PROGRESS_LEDGER.md): 관리용 집계. 원담당의 현행 계획 및 실제 결과가 정본이며 집계 자체는 실행 명령이 아니다.

## 현재 적용하는 공통 정본
- [본체 AGENTS](https://github.com/ansqhd5774-Choi/zgmini/blob/main/AGENTS.md), [제어 AGENTS](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/main/AGENTS.md), [공통 작업 표준](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/main/docs/PC_AUTOMATION_STANDARD.md). 실제 효과별 필요한 범위만 확인.
- [단일 운영 PC](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/main/docs/operations/single-operating-pc.md), [Owner 승인 면제·조건부 승인](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/main/docs/operations/owner-approval-policy.md), [독립 복구 경로](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/main/docs/operations/independent-recovery-lanes.md), [기능별 GitHub 대체 경로](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/main/docs/operations/github-capability-fallback.md).
- 신규 대화 최초 진입 및 실제 변경·상충 증거가 있는 경우에만 관련 지침/원본을 확인한다. 이미 유효한 증거·원래 requestId/Claim/checkpoint를 재사용하며 #1837에서 정리한 현행 문서를 사용하고 새 실제 상충 증거가 있을 때만 해당 범위를 정정한다.

## 폐기 또는 완료된 실행 지시 (재실행 금지)
| 과거 작업 지시 | 현행 증거 및 범위 |
| --- | --- |
| 두 물리 PC 정책/격리 Runner/Native Publisher 재구축 | [#4135 단일 PC 전환](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/4135#issuecomment-7285807177), 두 호스트 패킷/#4865 철회. 기존 보안·논리 격리 유지. |
| #4135 Writer B 설치 미완료 | [#4871 실PC 설치 완료](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/4135#issuecomment-7286155279). 설치 범위 4파일에 한정; 공급자 수집·DB·게시 완료로 확대하지 않음. |
| 과거 CI Publisher pin 재조정, Candidate/Standing Policy 추가 승인 | [#4751 폐기·운영 적용](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/4751), [Owner 승인 정책](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/main/docs/operations/owner-approval-policy.md). 실제 GitHub 보호 규칙과 조건부 시스템 효과는 유지. |
| #5248 / #5363 Windows 인계 및 원격 복구 대기 | [#5248 종결](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5248#issuecomment-7359669871), #5429 실제 독립 복구; 동일 요청/과거 UNKNOWN 변경 금지. |
| Alpaca quota 신규 실측/재연결 | [#5197 폐기·설치·복구 완료](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5197#issuecomment-7360842301). 과거 데이터 보존. |
| W06 CNN 신규 자연 관측 E2E 검증 | [Main 종료 정본](https://github.com/ansqhd5774-Choi/zgmini/blob/main/docs/W06_EXECUTION_PLAN.md) 3단계 DONE, E2E 1/1. 전체 UIUX 완료를 뜻하지 않음. |
| W01 구 5단계 재실행 | 기존 5/5 완료 유지; [신규 30개 산식 계획](https://github.com/ansqhd5774-Choi/zgmini/blob/main/docs/W01_INFLATION30_FORMULA_APPLICATION_PLAN_20261203.md)은 별도 원담당 작업. |

## 별도 과거 과제의 처리
2026-11-29 당시 Wide Scout/Deep Inventory, migration PR, Ruleset 및 Schedule 관련 내용은 당시 증거다. 해당 업무의 현행 원담당 계획/원본 Issue/PR에서 실제 미완료·승인 범위를 확인하기 전에는 현재 총괄의 NEXT로 실행하지 않는다. 11/23 종료된 15분 예약 장애 조사나 전체 Schedule 확인을 공통 선행조건으로 재개하지 않는다. 다른 유효한 현행 기능/승인 작업을 이 문서로 취소하지 않는다. W02 전체 종료는 미확정으로 유지한다.

## 역사 기록
[개정 전 WORK_HANDOFF 원문 (불변 commit)](https://github.com/ansqhd5774-Choi/zgmini/blob/7d891fd0448f370181c6dfb78ab7d888a9dc0f03/WORK_HANDOFF.md). 2026-11-29 수치·설치 SHA·과거 NEXT·승인·원본 Run 링크를 그대로 보존한다. 현재 실행계획이 아니다. 기존 상세 CI 실패 원장 `docs/PROCESS_GENERAL_CI_FAILURE_LEDGER_20261129.md` 역시 당시 범위의 증거로 보존한다.
