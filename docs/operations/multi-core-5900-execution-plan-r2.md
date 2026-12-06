# #5900 최소 변경 실행 계획 R2 — 2026-12-05 KST

상태: DONE / Core 불변 버전 수명주기 실PC 검증 5/5. #1929 착수 조건 충족 기록은 [기존 댓글](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5900#issuecomment-7426871611) 참조. 본 계획은 이전 세부 실행 계획을 대체하며 [확정 시험 기준선](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/c2fa2de3931bbdf29acf374b17b81333d771deb6/research/multi-core-5900/TEST_BASELINE_20261205.md)과 기존 성공 영수증을 초기화하지 않는다. 46/46은 후보/모델 시험 결과이지 운영 승인 또는 실제 Windows 검증이 아니다.

## 실제 완료 정본 — 2026-12-05

사용자 직접 구현 지시에 따라 #6033 최초 Native 등록, #6036 진행 중 Core source 유지와 다음 버전 선택, 22:30 새 버전 Task, #6038 기존 독립 B 복원/JSON·TXT 회수, 22:40 복원 버전 Task를 직접 확인했다. SQLite·D1·공개 API projection도 대조했다. 현재 소비 PARTIAL에 따른 종합 기록 미검증은 별도 NON_BLOCKING이며 전체 지표 정상화를 주장하지 않는다.

- [실제 요청·경로·상태 판정 정본](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/main/docs/operations/immutable-core-release.md)
- [실PC 증거 JSON](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/main/results/core-release-5900-live-20261205.json)

아래 표와 원래 계획 링크는 수행 범위/역사다. 이미 완료된 실제 Task/복원 증거를 모델 시험이나 과거 0/5 보고로 되돌리지 않는다. 일반챗은 기존 독립 Writer B 7필드 Native effect 경로를 사용하며 mutable helper 선설치·Core 종료 대기·Windows 수동 실행을 새 필수조건으로 요구하지 않는다. 실제 source·manifest·Claim·CAS는 유지한다.

## 범위
핵심 목표는 기존 Core 실행을 중단하지 않고 호환 릴리스를 준비·검증하고 다음 실행에서 정확한 불변 버전을 선택하는 것이다. 기존 단일 Core 실행 및 정상 독립 lane을 유지한다. 새로운 수집/계산/게시 병렬화는 실제 독립 자원과 승인 계약이 입증된 범위만 적용한다. 동일 효과 이중 실행 금지. Runner 6개, 기존 Task/주기, DB, D1, 공급자 예산, 인증, 원장/lease는 유지한다. 전체 Controller/DB/공급자 조사, 신규 원장/lease/전역 lock, V4·V5 반복 모델, 전 기능 재시험은 제외한다. 새로운 데이터 계약이나 보안 권한 확대는 범위 밖이다.

## 5단계 — 실행 순서 및 완료 증거
| 단계 | 비중 | 필수 행동 | 완료 증거 |
|---|---:|---|---|
| 1. 변경 대상 확정 | 20% | 최신 main과 두 branch의 변경분만 대조. 현재 승인 source/실제 Task 첫 hop 및 Core entrypoint, 관련 child/import/cwd/config 소비자, 실제 변경될 자원만 확인. 기존 source 매핑 및 #5871 실측 재사용. 개발과 독립 조회 병행. | 관련 source 및 운영 경로 연결, 영향 범위 확정. 읽기 결과가 가려지면 해당 검증만 미입증 표시; 공개 자료에 비밀/원본 복사 금지. |
| 2. 최소 실행 버전 구현 | 25% | 안정 launcher 및 호환 릴리스 원자 CAS 선택, 실행별 승인/closure 및 child pin 연결. 현재 live enable/철회/인증/DB/공급자 정책 유지. 최초 bootstrap만 필요한 기존 정규 설치 경로 사용. | 실제 코드 및 정확 SHA, 원래 실행 보호, 신규 선택, stale CAS/복귀, 소유권/출처 관련 변경 회귀. 기존 46개 중 영향 범위만 재사용/검사. |
| 3. Writer B 연결 | 25% | 기존 격리 준비·manifest/hash·CAS/claim/backup/rollback을 재사용. 실행 소스 전환과 이전 실행 종료를 분리하고 기존 보호 변경은 정확한 효과 범위에서만. 비호환 데이터/설정 변경은 기존 유지보수 경로. 기존 저장·게시 책임/ledger를 보존하고 새 간섭 경로에 필요한 최신성·외부 효과 전 CAS만 연결. | 영향 범위 CI/PR, 동일 source·effect manifest, old/new 실행 및 실제 쓰기 경계 회귀, 기존 기능 비차단. |
| 4. 실제 적용 및 전환 | 20% | 현재 원본 preimage 확인, 정규 B 단회 적용. 기존 실행 중 준비·전환과 다음 실행 선택 확인. 기존 요청과 영수증 회수. | 운영 설치 SHA·실제 실행 SHA·Task/child 출처·활성 포인터 readback, 기존 실행 정상 종료, 새 실행 정상 시작, 중복 실행 없음. 실제 보호 증거 전에는 무중단이라고 주장하지 않음. |
| 5. 결과 및 복구 검증 | 10% | 해당 변경의 로컬 저장·D1 CAS/API 읽기·기존 정상 정규 실행, 승인된 rollback 경로, 대기/설치/실행 시간과 CPU/메모리/디스크 영향 비교. | 실제 결과/영수증, 정상 경로의 실측 및 비교, 영향받은 운영 기능 검증, 복구 증거 및 공통 계약 반영. 추가 예약/다음 날 의무 검증 없음. |

단계 완료는 해당 증거로 판정. 이미 완료된 조사·시험은 유효 범위 재사용. 원본의 이전 비중 20/20/25/20/15는 이 R2의 20/25/25/20/10으로 대체한다. 현재 공식 완료 0/5. 다음 필수 실행은 1단계의 현재 실제 진입점/설정 소비자 및 변경 파일 확정이며, 상세 조회 제한을 전체 개발 중단 사유로 사용하지 않는다.

## 공식 검증 경로와 실제 성공 증거
| 목적 | 기존 경로 | 검증된 사례 및 한계 |
|---|---|---|
| Core 실제 출처/상태 | [092 계약](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/main/docs/CORE_RUNTIME_SOURCE_092.md), 기존 A `pc-job` + `pc-job` 라벨, `ZGMINI_PC_JOB_V1`, operation `core-runtime-source-readonly`; 관련 상태는 등록된 `pc-independent-job` + `pc-independent` 라벨의 `core-status` | #4365 실제 A PASS, #5949 독립 A PASS. 현재 공개 결과 SUMMARY_ONLY/RESULT_REDACTED이므로 상세 inventory 확인 증거 아님. 필요한 항목만 기존 보호 경로에서 조회. 실제 설치 허용 operation/정확 source SHA 확인. 동일 요청 반복 금지. |
| Writer A 원본·CAS | [independent-writer-preimage.md](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/main/docs/operations/independent-writer-preimage.md), `pc-independent-cas-readonly` / `ZGMINI_INDEPENDENT_CAS_REQUEST_V1` | #4844 실제 수신·조회·회신 PASS의 승인된 4파일 범위. 다른 manifest 지원까지 확정하지 않음. 새 효과에 적합한 현행 A 지원 범위 확인. |
| Writer 준비 | [writer-b-execution-routes.md](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/main/docs/operations/writer-b-execution-routes.md), 제목 `pc-writer-prepare-readonly`, 라벨 `pc-maintenance`, schema `ZGMINI_WRITER_PREPARATION_REQUEST_V1`, operation `writer-prepare-readonly`, 고유 requestId, controlRepository, preimageIssueNumber | #5490/#5492 실제 독립 수신·CLI 실행·STOP 회신 검증. 해당 사례는 필수 파일 부재로 BLOCKED이며 준비 PASS 아님. 원본 A + Main의 정확한 효과 명세 재사용, 준비 성공은 PREPARED_NOT_AUTHORIZED/operationalWrites=0. |
| Writer B 설치 | 같은 정본, `pc-writer-source-install`, 라벨 `pc-maintenance`·`pc-independent`·`pc-writer-b-install`, schema `ZGMINI_PC_WRITER_INDEPENDENT_B_REQUEST_V1`의 7필드(schema/requestId/chatId/operation/controlRepository/preimageIssueNumber/effectSha256) | [#5923 실제 5파일 설치 성공](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5923#issuecomment-7426852811), #5914 4파일 설치 성공. 기존 mutable source 설치 경로의 실증이지 새 불변 전환의 실증 아님. 기존 Workflow 대체 경로도 정본 범위에서 유지; 결과 불명 재제출 금지. |
| Controller 선택 갱신·복구 | [controller-operation-runbook.md](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/main/docs/operations/controller-operation-runbook.md), [independent-recovery-lanes.md](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/main/docs/operations/independent-recovery-lanes.md), 기존 Maintenance Receiver/Watchdog·정확 manifest | #5427/#5429/#5431/#5432/#5433 실제 독립 조회·복구·영수증 재사용 사례. 필요한 변경만 적용. 실제 새 launcher 설치 효과/범위 적합성은 별도 확인. 일반 Runner가 자신을 교체하지 않음. |
| 저장자료 시험·상세 회수 | [independent-research-execution.md](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/main/docs/operations/independent-research-execution.md), `pc-independent-research` + `pc-independent`, exact sourceSha/entry/export/args/readPaths/packages/timeout/checks; 기존 privateDelivery receipt의 repository/path/hash를 fetch_file로 재조회 | #5718 비공개 상세 회수, #5920 3시장 저장 결과 readback 검증. 제한된 연구 함수만 지원; OS 프로세스/설정/임의 SQL/자식 실행 또는 운영 변경을 이 경로로 우회 금지. 일반 A의 가려진 결과가 자동 privateDelivery된다고 간주하지 않음. |
| CI·호환 | [GENERAL_CHAT_PREWORK.md](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/main/docs/GENERAL_CHAT_PREWORK.md), [writer-compatible-effects.md](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/main/docs/operations/writer-compatible-effects.md) | 정확한 영향 파일 및 import closure/합성 AFTER, 기존 관련 CI 선택. 모든 19개 CI 또는 전체 운영을 새 Gate로 강제하지 않음. |
| 실제 저장·게시·성능 기준 | #5920 기존 750점 readback, #5871/#5923 기존 실제 Writer 설치 영수증 | #5923 coordinator 38.223s / idle 16.838s / lock 23.745s는 과거 단일 사례 비교 기준. 가상 40% 단축은 실측 아님. 새 전환의 D1 CAS·API·저장·복구는 기존 경로로 변경 범위 검증. |

## 실행 규칙
- 기존 requestId/Claim/checkpoint/receipt를 먼저 재사용하고 결과 불명은 조회/전송만 재개. 등록된 요청의 제목/라벨/schema를 유지. 공개 이슈에 보호 설정/원자료/인증/원본 manifest 기록 금지.
- 실제 PC에 연결되지 않은 V3/승인 helper는 참고·회귀 기준이다. 실제 영속/프로세스/자원 adapter를 무조건 새로 만드는 것이 목표가 아니다.
- 과거 결과의 최신 승격 차단과 실행별 승인 분리는 필요한 보호다. 전체 데이터 계보 재설계나 실제 쓰기 전 CAS를 생략하는 방향 모두 금지.
- 기존 #5900 운영 적용은 별도 효과 검증 필요. 계획 수정은 설치·Task·DB·D1·main 변경 승인/실행이 아니다.

제어 계획 정본: https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/856c79133cf4d61336c5f801b1ecb31a1de31339/research/multi-core-5900/EXECUTION_PLAN_R2.md
