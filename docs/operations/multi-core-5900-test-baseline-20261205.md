# #5900 시험 증거 확정 기준선 — 2026-12-05 KST

상태: **DESIGN_TEST_BASELINE_CONFIRMED / PRODUCTION_UNVERIFIED**. 이 문서의 확정은 시험 데이터 및 소스 식별자에 한정한다. 실제 PC 운영 승인, 설치, 병합, 전환, 전체 기능 완료를 의미하지 않는다. 이전 시험 및 결함 재현 기록을 보존하고 후속 구현에서 재사용한다.

## 1. 기준 소스와 재시험 결과

제어/기능 저장소 전용 브랜치: `codex/multi-core-architecture-5900`. 제어 시험 코드 기준 commit `9abc7271f2a202168539393e92d4d46bed61ecb2`, 기능 승인 후보 기준 commit `fa3bf135457dff9f49971dcbad26cea06c0cea00`. 아래는 이번 확정 작업에서 GitHub 파일을 조회하여 정확한 blob SHA를 대조한 후 JS 환경에서 동기 시험 함수 및 동등한 assert harness를 직접 실행한 결과다. Node CLI/CI 재실행이나 Windows 실증으로 표현하지 않는다. 시험간 중복이 있으므로 세대별 수치를 합산해 신규 독립 시험 수로 표시하지 않는다.

| 단계 | 모델 Git blob SHA | 시험 Git blob SHA | 확정 결과 |
|---|---|---|---|
| V1 | debabb9a09fc3485caa952b84007e314f62e7f95 | ebd7815097888bae09fa31a20a609b0583624762 | 1개 test 내부 24 assertions PASS |
| V1 장애 | debabb9a09fc3485caa952b84007e314f62e7f95 | c08aec8907079f76f5329b36dfaf4d60817474c0 | 17/17 기대값 일치: 보호 9, 결함 재현 8 |
| V2 | 72d79a820a07420e0d9d8da707085ffbd6663627 | c077dab4edb89fe6ec7cd70a27a1ec885057ea96 | 22/22 |
| V2 병목 | 72d79a820a07420e0d9d8da707085ffbd6663627 | ff921b597256e1a039569b9820c5a436927971e0 | 12조건 기대값 일치, 정상 3/필수보호 2/병목 3/위험 2/조건부 2 |
| 초기 V3 (ec2013e4bde0931ef1e9eb576f61e95953044a5c) | 4019f67e1b43eae25b08aadc8ac21aa75a36dc3f | 8a66f2d0dc872cf1bbecda4b4484d17d29439c72 | 23/23 |
| 최종 V3 (계보 개선) | 0fe38b4905086d52435154e9a7edcd6189c3c61b | 0e8386d2d293905697107b959b1314df397995c4 | 27/27 |
| 기능 저장소 실행별 승인 후보 | f6ce8c8c9edbfea89e41cc5f01b612e506f31968 | 47be1db1bdd4d27c5126c3eeef3ebca4ef0883d2 | 19/19 |

**최종 후보 조합: 46/46 시험 PASS(27+19), 실패 0.** V1의 8개 GAP 및 V2 병목 재현 시험 PASS는 장애가 발생한 것을 확인했다는 뜻이다. 역사적 결함 판정을 삭제하지 않는다.

시험 원본: [제어 연구 디렉터리](https://github.com/ansqhd5774-Choi/zgmini-pc-control/tree/codex/multi-core-architecture-5900/research/multi-core-5900/), [기능 승인 모듈](https://github.com/ansqhd5774-Choi/zgmini/blob/codex/multi-core-architecture-5900/scripts/pc-writer/core-release-approval.mjs), [승인 시험](https://github.com/ansqhd5774-Choi/zgmini/blob/codex/multi-core-architecture-5900/scripts/pc-writer/core-release-approval.test.mjs).

## 2. V1 장애 재현 및 V2 대응

| 번호 | V1 재현 | 후속 방어 범위 |
|---|---|---|
| 1 | Controller 재생성 시 원장 유실 | 공유 store fixture의 원장/중복 방어 |
| 2 | 독립 Controller 동일 writer 허용 | 공유 transaction/fence fixture |
| 3 | 동일 물리 DB alias 우회 | fixture 자원 정규화 |
| 4 | 종료된 UNKNOWN의 슬롯 고갈 | 실제 종료 proof 이후 슬롯 반환, 충돌 자원 유지 |
| 5 | 삭제 release ID 재사용 | source/closure/config/manifest/compatibility 복합 ID |
| 6 | 입력 없는 게시 | 입력 세대, 이후 V3 전이 계보 |
| 7 | 미인증 SHA 형식 통과 | 신뢰 proof port 필요 |
| 8 | 효과 증거 없는 완료 | exit 및 effect proof, CAS |

보호 9개: 동시 activator, 기존 실행 pin/rollback, 동일 키 충돌, UNKNOWN 범위, 완료 중복/late completion, 비호환, 변조/삭제, ABA, 시작·전환 6순서. V2의 22개 회귀는 원본 시험 파일을 정본으로 한다. 최초 시험 19/20에서 fixture의 undefined 직렬화 결함을 발견해 수정한 기록도 보존한다([이슈 기록](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5900#issuecomment-7427703058)).

## 3. 병목·간섭·충돌 데이터

| V2 조건 | 실제 모델 관측 | 최종 후보 판정 |
|---|---|---|
| 동일 물리 DB writer | RESOURCE_BUSY | 필수 보호 유지 |
| 독립 DB와 sealed snapshot | 3개 동시 진입 | 유지 |
| 동일 lane 독립 읽기 | RESOURCE_BUSY | 명시적 병렬 계약에서 개선 |
| 다른 lane 같은 snapshot read | 허용 | 유지 |
| 종료 입증 UNKNOWN + 독립 lane | 독립 허용/관련 차단 | 유지 |
| 종료 미확인 | CAPACITY | 필수 보호 유지 |
| 동일 lane 다른 partition + UNKNOWN | RESOURCE_BUSY | 명시적 물리 범위에서 개선 |
| 동일 버전 선택 | epoch 0→1, START_CAS | 동일 버전 no-op, stale CAS 유지 |
| Controller별 다른 cap | cap 1인데 2개 진입 | 공통 policy fixture |
| live SQLite read/write | RESOURCE_BUSY | 실제 WAL 계약 미검증, 기존 보호 유지 |
| sealed 입력 갱신 중 계산 | INPUT_DRIFT/UNKNOWN | historical-only 저장 및 계보 보호, 실제 adapter 미연결 |
| claim 후 spawn 전 장애 | CAPACITY 유지 | positive no-spawn reconciliation fixture |

### 가상 작업량

가정: 작업 6개 duration [60,40,30,30,20,20] 가상초, 동일 DB writer 직렬화, 독립 읽기/쓰기 혼합. 실제 PC 시간 아님.

| 동시 실행 상한 | 전체 가상초 | 최대 동시 실행 | 차단 검사 횟수 |
|---:|---:|---:|---:|
| 1 | 200 | 1 | 15 |
| 2 | 120 | 2 | 9 |
| 3 | 120 | 3 | 8 |
| 4 | 120 | 4 | 7 |
| 3, 두 read 동일 lane | 120 | 3 | 9 |

전체 가상 시간 40% 단축(1.67배 속도). 해당 workload의 동일 lane 두 번째 read 시작 0→30 가상초 지연. 실제 최적 Core 수 확정 아님.

| 완료 이력 | V2 신규 claim 최소 행 탐색(코드 분석) | V3 indexed fixture get | held visit |
|---:|---:|---:|---:|
| 100 | 200 | 4 | 1 |
| 1,000 | 2,000 | 4 | 1 |
| 10,000 | 20,000 | 4 | 1 |
| 100,000 | 200,000 | 4 | 1 |

실제 디스크 I/O, 메모리, 처리시간 비교가 아님. V3의 조회 비용은 활성 작업/검증된 자원·계보 수에 의존한다.

## 4. 최종 V3 계보 및 승인 시험

V3 27개:
- 같은 lane 독립 읽기, 별도 partition, 같은 partition 충돌, 기본 lane 독점, alias DB 충돌.
- 동일 버전 no-op, stale CAS 거부, 공통 cap.
- 미실행 단순 추정 거부, positive no-spawn 회수와 late launch 거부, 모호한 spawn 보호, 실행 중 no-spawn 거부, 종료 불명 슬롯 보호.
- live DB 보호, sealed historical-only 성공, 미검증 historical UNKNOWN, 입력 없는 게시 거부, stale output CAS 보호.
- claim 전 실패, claim 후 응답 유실, 이전 release pin/삭제 보호, 미인증/비호환 거부, 원장 조회 복잡도.
- 신규 4개: historical proof만으로 current 승격 불가, 정상 current 전이 계보, 원자료 변경 뒤 stale 게시 진입 거부, 게시 중 upstream 변경 시 UNKNOWN.

초기 V3에서 raw r1→계산 시작→raw r2→score s1→publish COMMITTED 재현([기록](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5900#issuecomment-7428292214)). 수정 후 historical-only는 current index를 갱신하지 않으며 최신 계보를 검사한다. 게시 중 변경을 감지해 UNKNOWN으로 기록하는 것이 이미 수행된 외부 D1 효과를 취소·차단한다는 의미는 아니다. 외부 효과 전 자원/세대/게시 CAS 연결 필요.

실행별 승인 후보 19개: legacy 승인 유지, 이전/신규 실행 독립 승인, live disabled/non-PC/missing approval, verifier 누락/철회/scope 불명 거부, owner/lane/runId/fence/source/root/closure/config digest 8개 불일치 거부, 승인 source 불일치, invalid mode. synthetic verifier이며 운영 권한·출처 인증 자체의 실증 아님.

실제 기존 publicationCompatibility 함수 Git 임시 저장소 5조건 시험은 [이전 보고](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5900#issuecomment-7428254107)에 보존: 승인 유지 및 main 변경, UI 변경, 공유 config.source 전환 시 기존 게시 차단, 신규 승인 일치, 승인 누락. 이번 확정 작업에서는 해당 Node/Git 시험을 재실행하지 않았으므로 이전 보고로 구분한다.

## 5. 운영 증거 및 완료 범위

- #5923 이전 실제 Writer B 5파일 설치 성공: coordinator 38.223초, natural idle 16.838초, confirmed lock interval 23.745초. #5871 기존 개선 결과(별도 업무)이며 다중 Core 성능 증거 아님.
- #5920 이전 정상 수집·게시 readback은 기존 기능 증거. #5949 조회 PASS는 RESULT_REDACTED라 운영 상세 source/경로/물리 식별을 확정하지 못함.
- 실행 모델 및 승인 후보는 생산 entrypoint에 미연결. 실제 Windows 원자적 포인터·영속 transaction/프로세스 간 lease/실행 fence 및 recovery, 불변 source/import/child/config/credential/라이브 권한, SQLite 물리 ID·WAL·공급자 quota·checkpoint, 최신 D1 외부 효과 CAS/readback, 실제 자원 성능/회귀/rollback 모두 미검증.
- 기존 단일 Core lock, Task/Runner/DB/D1/승인 보호를 변경하지 않는다. 새 전역 lock/예약/인프라를 만들지 않는다. 원본 작업 5단계 0/5 유지: 운영 의존성 상세 조사 미완료. 참조 설계 기준선만 확정. 실제 통합 전 최신 main 및 현재 운영 상태와 변경분을 대조한다.
- 다음 작업: 기존 실제 실행 경로/세부 증거 확보 → 최초 승인된 bootstrap 및 불변 release launcher/실행별 승인·origin 연결 → 기존 자원/원장/게시 전 fencing 및 계보 보호 → 실제 Windows·데이터·성능 검증. 동일 시험을 무변경 상태로 반복하지 않는다.

이 기록은 해당 시점의 코드 및 시험 조건에 귀속된다. 후속 변경은 변경 범위만 재검증하고 새로운 증거를 추가한다.

정본 제어 기록: https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/c2fa2de3931bbdf29acf374b17b81333d771deb6/research/multi-core-5900/TEST_BASELINE_20261205.md
