# 소비 R6.5 공식결측 대응 — 확정 산식 및 실측 검증 원장 (2026-12-09 KST)

상태: FORMULA_CONFIRMED_BY_OWNER / CALCULATOR_IMPLEMENTED. 사용자 최신 지시에 따라 확정 R6.5로 기존 운영 산식을 교체한다. 아래 현행 실행 계획이 이전 표시 전용/연구 전용 범위를 대체한다. 관련 #1947, #2028, #1832. 기존 브랜치 fix/1947-consumption-missing-chart-20261204, 착수 HEAD 20f92e6219fa057201df5b57c2f071e67862b892, 조회 main 1c4fcd9f0375a99ffbecae1b290c59a49398a4a2.

## 목적 및 산식
현재 실측값이 존재하는데 과거 공식 미발표 월 때문에 현재 점수가 소실되는 문제를 해결한다. 원자료 null 보존, 날짜 위장·전월 점수 이월·신규 수집 없음. 정상 비교는 R5 그대로. 13개 가중치(%): pce3 12, pce12 10.5, perCapita 7.5, income3 15, income12 10, employment 7.5, payroll 7.5, saving 5, debt 7, delinquency 8, diffusion 5, goods 2.5, services 2.5.
- 양수 수준의 연율 증가율 G(t,k)=100*((X_t/X_(t-k))^(12/k)-1). 정상 3/12개월 비교 유지.
- 고용 E(t,k)=(E_t-E_(t-k))*12/k (%p); 실질 총급여는 기존 실질화 정의 유지.
- 정상 기준점이 공식결측이며 현재 실측값이 유효하면 인접 양쪽 G(t,k-1),G(t,k+1) 평균. 고용도 같은 방식. 두 값이 없으면 허용 범위(3개월: 2~5, 12개월: 10~14)의 유효 비교 기간 평균 또는 단독 비교 후보. 기존 설계 범위를 유지하며 현재 대상 월 산출과 무관한 추가 검증은 수행하지 않는다.
- 대체 산식은 실제 YoY가 아니라 별도 추정 변환이다. 역사 참조에도 동일 기간 조합 적용, 현재 관측 제외, 월 120/분기 40 슬롯 중 최소 108/36 유효값. 중간순위 100*(less+0.5*equal)/valid; debt/delinquency 역방향, diffusion 기존 증가 비중, 분기 실제 발표일 및 6개월 한도 유지.
- 종합 산식 C=sum(w*s)/sum(valid w). 현재 원자료 결측은 해당 지표 미산출; 다른 정상 항목까지 결측화하지 않는다. 유효 원가중치와 대체 적용 가중치를 따로 기록. 낮은 커버리지 및 수집 실패 상태의 게시 허용 여부는 미확정. 공식결측 근거는 단순 null과 구분. 정상 경로의 참조 표본이 동일할 때 정상 점수 동일; 과거 참조 결측에 따른 미세한 순위 변화 가능.
- 관측되지 않은 과거 충격의 정확한 복원은 불가능. 실제 현재값을 활용하되 대체 산식임을 구분.

## 사용자 제공 실제 PC 읽기 전용 백테스트 결과
source=EXISTING_SQLITE_READONLY; batch_key=consumption-r5-pending:2026-12-08; stored_at=1796737863140; payload_sha256=2d189a6b0e756fddccd9d1525be491208ab44f252b4729bb4ac3da582e931608. 원자료 자체는 Git에 저장하지 않는다. 실행은 사용자 PC 보고이며 이 대화에서 독립 재실행하지 않았다.
history_mode=CURRENT_VINTAGE_ONLY, look_ahead_safe=false. 고용/실질 총급여 과거 비교 월 동시 인위적 마스킹. tested=42 (2023-01~2026-09), skipped=124, full recovery=39/42=92.85714285714286%. 2023-01~03 고용/급여 미복구, weight=85. 정확한 원인은 미확인이나 과거 실패 조사 자체는 현행 작업에서 제외한다.
| metric | exclude | r65 |
|---|---:|---:|
| n |42|42|
| MAE |3.586174673248882|1.0242534403582155|
| p95 |6.294646962034506|4.083366854384558|
| max |7.0279844290657465|6.294646962034506|
| direction_match_pct |83.33333333333334|97.61904761904762|
| next_month_extra_change_mae |3.471024800584387|1.0800837285956677|

MAE 약 71.44% 감소, 50점 상하 일치 35/42→41/42. 경기 예측 성능을 의미하지 않음. 실제 2025-10 공식결측의 2026-10 자동 복구는 아직 검증하지 않음. 과거 합성 결과 중 재현 기록 없는 수치는 채택 증거에서 제외. 실제 운영 반영/배포/DB 쓰기 없음.

## 현행 실행 계획 — #2168 (2026-12-09, 이전 계획 전부 대체)

목표: 확정 R6.5로 운영 R5 교체, 최신 실제 관측·발표 자료로 현재 점수 산출, SQLite→D1→API→홈페이지→다음 정규 Core 실행까지 검증하고 종료. 2026-09는 과거 백테스트 끝, 2026-10은 공식결측 회귀 사례일 뿐 종료 기준이 아니다. 실제 관측월과 평가일(KST 업무일 및 실행 계약상 asOf)을 구분한다. 산식 확정/실측 백테스트/교체 대상 조사 및 01 계산 모듈 구현 완료(4/14); 아래 02~11 잔여 10단계. 각 단계 실제 증거 1회 확보 후 재사용한다.

### 01. 확정 산식 구현 [DONE]
- 최신 main과 기존 브랜치 HEAD 및 해당 파일 blob을 대조. 마지막 관측된 분기 상태(main c033d528373d167f2ecd34c86cd3c2a721dc01b9 대비 191 behind/12 ahead)는 역사 증거이며 착수 시 갱신. 기존 브랜치 유지, 다른 작업 diff 보존, 선별 변경만 통합.
- lib/market-score/consumption-r65.mjs (새 모듈; 기존 R5 호환 보존): 기존 정상 3/12개월 계산 유지; 공식결측 증거가 있는 과거 기준점만 인접 기간 대체, 동일 조합의 참조 분포, 고용 %p·실질 급여 연율, 108/120·36/40, 13개 원가중치. 현재 원자료 null은 보존하고 유효 가중치 기준 계산 및 대체 메타데이터 기록. 실제 수집 실패를 정상 게시로 변환하지 않음. 기존 승인 게시 조건은 임의 완화 금지.
- 완료: 코드 diff, 명시적 산식 버전/호환 계약, 정상 경로 보존. 기존 R5 역사 자료와 원자료 미변경.

**01 완료 증거 (2026-12-09):** [구현 커밋 7f673bb](https://github.com/ansqhd5774-Choi/zgmini/commit/7f673bb6fd1b584496faf3e8c42fc3f5eac39496), [R6.5 계산 모듈](https://github.com/ansqhd5774-Choi/zgmini/blob/7f673bb6fd1b584496faf3e8c42fc3f5eac39496/lib/market-score/consumption-r65.mjs), blob 0aadbc2a7589b1689668f67e25a6bfa986215744. 최신 main c033d528373d167f2ecd34c86cd3c2a721dc01b9 및 착수 branch 4bf369394651eafc0101ea6cbaa38f24cc87f66e 대조. 기존 R5 파일의 branch/main 내용 차이를 보존하기 위해 새 R65 모듈로 격리하고 기존 R5의 weights/percentile 공유. 정상·공식결측·인접 비교·동일 참조·가중치·현재 결측·일반 null·미발표·복귀·빈 입력 등 동일 구현 함수의 JS 격리 assertion 16/16 PASS(첫 실행은 도구 structuredClone 미지원으로 중단, JSON 복제로 수정 후 전체 재실행). 합성 fixture에서 정상 coverage=100, 공식결측 coverage=100/alternative=15, 현재 결측 coverage=92.5/PARTIAL, 원본 불변. 실제 Node import/저장소 CI는 03에서 실행; 실운영 원자료 결과가 아님. 공식 결측은 기존 증거가 있는 2025-10 CPS/CPI registry 및 저장 null/관련 실측값 확인으로 한정; 향후 신규 공식결측은 검증된 증거 등록 필요, 미확인 null은 자동 공식결측 처리하지 않음. 부분 점수 계산과 공개 READY 분리, 공개 연결은 02에서 수행. Main/PC/DB/배포 변경 0.

### 02. 기존 Writer/Reader/게시 연결 [CODE_COMMITTED / INTEGRATION_UNVERIFIED]
- scripts/pc-writer/consumption-r5.mjs, worker/consumption-r5-reader.mjs, lib/economic-consumption-stored-display-r4.mjs, worker/market-publication-validation.mjs 및 실제 참조하는 worker/market-score-r1.mjs, lib/market-score/detail-catalog.mjs 등 호출 계약만 필요한 범위 수정. 기존 sourceVersion(입력 해시)과 새 methodologyVersion(산식)을 구분. 새 결과를 R5로 위장하지 않으며 기존 보관 R5 읽기 호환 유지.
- 기존 저장 배치의 freshness/무결성/발표일, stage/accepted promotion 경로 유지. 대체 계산의 actualAvailableAt는 실제 사용한 관측 lag에 대응. 기존 official gap 표시 경로는 legacy용으로 보존하거나 신규 산식에서 정확히 분기. 부분 산출과 공개 READY 판정 구분. 관련 코드가 실제 소비 경로에 연결되는지 확인; 수집기 재설계/DB 스키마/TTL/UI 디자인 변경 없음.
- 완료: Writer→저장→Reader→검산→공개 결과에 동일 산식 및 정확한 관측/발표 provenance 사용.

02 연결 코드 8개 파일 반영 및 원격 blob 재조회 완료. 최신 main c033d528373d167f2ecd34c86cd3c2a721dc01b9의 관련 파일을 기준으로 변경; 기존 브랜치의 다른 경로는 변경하지 않음. Writer/Reader 신규 계산 호출, 기존 입력 sourceVersion/저장키/TTL 유지, 실제 lag 발표일, coverage/alternativeWeight 전달, R65 표시/게시 검산, 대표지표/차트 키/공급자 증거 연결. 8개 마지막 코드 HEAD 0136f2bd821c9f34e8808db77c517fdb12eac172. 첫 일괄 호출의 도구 호출 한도로 4개 반영 후 중단, 원격 재조회 후 나머지 4개만 적용. 코드 반영 완료이나 Node/CI 및 최신 main 기반 통합 diff 검증 전이므로 02 검증 완료로 확대하지 않음. 오래된 브랜치의 의존성 및 무관 diff 격리는 03~04에서 확인. 현재 부분 점수는 내부 계산만, 기존 공개 READY 보호 유지. 운영 변경 0.

### 03. 최소 회귀시험 및 저장 입력 검산 [PENDING]
- 기존 tests/consumption-r5.test.mjs, tests/consumption-r5-public-minis-1347.test.mjs, tests/w01-official-consumption-gap-publication.test.mjs, tests/r4-economic-consumption-stored-display-54.test.mjs, tests/functional-provider-stored-proofs.test.mjs의 영향 사례를 실제 수정 계약에 맞춰 검사. 명령 예: node --test 위 파일 목록. 정상 13개/공식결측/현재 결측·실제 수집 실패/참조 부족·미발표/정밀 가중합. 기존 assertion 삭제·완화로 PASS 금지.
- 기존 저장 입력의 읽기 전용 검산은 허용된 PC 경로 사용. 현재 환경에서 불가능하면 07에서 통합 실측하고 선행 코드/CI를 전역 차단하지 않는다. 42개월 백테스트 반복, 과거 전수조사, 추가 후보 연구 없음.
- 완료: 실행한 시험의 정확 SHA·건수·결과; 실측 미실시 항목은 명시.

### 04. PR 및 기존 CI [PR_OPEN / CI_UNOBSERVED]
- GitHub 연결 도구의 PR 생성/검사 조회 우선. 기존 브랜치 전체 diff에 무관 변경이 있으면 그대로 병합하지 말고 기존 인증 Git/CLI에서 최신 main 기반 선별 통합으로 범위를 격리(기존 담당 브랜치 원장 유지, 필요시 통합 ref를 명시, 강제 이동 금지).
- 기존 PR trigger/필요한 검사만 재사용. package.json의 npm run typecheck, npm run lint, npm run build, node --test 관련 파일 및 실제 필수 CI. 정확 PR HEAD·Run URL·check conclusion 확인. 새 workflow/runner 금지. 연결 기능 부재는 기존 인증 CLI 확인; W06 고정 Issue는 CNN 전용이므로 소비 시험에 사용 금지.
- 완료: 범위 일치 PR, 해당 HEAD 필수 CI PASS, 리뷰/충돌 없음.

2026-12-09: 신규 회귀시험 6개 작성 [d51d42c](https://github.com/ansqhd5774-Choi/zgmini/commit/d51d42c9f76ed83b6ef8f1cbe768a0780e401a6c). 기존 담당 브랜치 보존, Main c033d528373d167f2ecd34c86cd3c2a721dc01b9 기반 선별 통합 ref `fix/2168-consumption-r65-integration-20261209`, HEAD 158416d471fac6a25f71b8f467a8d6857192c69c. 비교 결과 10개 소비 관련 파일, 242 additions/19 deletions, behind=0; 무관 변경 제외. [PR #2171](https://github.com/ansqhd5774-Choi/zgmini/pull/2171) OPEN, 최초 exact HEAD pull_request Run 조회 0건. CI 미관측, mergeable=false 최초 응답(충돌 원인 미확정), 시험/병합/운영 적용 PASS 아님. 다음 기존 PR check/Run 재조회 및 실제 시험 결과 검증. 동일 PR 유지, 중복 실행 금지.

### 05. Main 반영 및 Cloudflare 자동 배포 [PENDING]
- 승인 범위의 PR만 병합. merge SHA와 대상 파일 readback, 개발 main/운영 release SHA 분리. Cloudflare Git integration(main) 기존 자동 빌드/배포 재사용, exact deployment ID/상태/로그 확인. 수동 Wrangler/별도 Sites/DNS 변경 금지.
- 완료: main 반영 SHA, 변경 경로, 배포 상태 증거. 미확인 배포를 PASS로 보고하지 않으며 PC 적용은 별도.

### 06. 운영 PC 적용 — 기존 Native Core A/B [PENDING]
- 정본 immutable-core-release.md의 일반챗 검증 경로 사용. 최신 main 대상 SHA·실제 변경 M/A 파일 범위로 approvals/writer-preimage/<name>.json을 제어 저장소 main에 기록(기존 schema ZGMINI_WRITER_PREIMAGE_SCOPE_APPROVAL_V1, allowOtherPaths:false, 실제 sourceRoot 확인). 제목 pc-job, 라벨 pc-job 동시 생성, ZGMINI_PC_JOB_V1 operation writer-install-preimage-readonly, sourceRepository/sourceBranch/sourceSha, 새 requestId/chatId, preimageManifestPath/Sha256. #6031의 성공 형식 참고(원본 재제출 금지).
- A 영수증의 실제 preimageExecutionSha 및 scope를 사용해 같은 이름 approvals/writer-effects/<name>.json을 main에 기록. ZGMINI_WRITER_NATIVE_CORE_EFFECT_V1, mode ACTIVATE, sourceRepository/candidateSourceSha/preimageIssueNumber/preimageRequestId/preimageManifestPath/preimageManifestSha256/preimageExecutionSha/files[{path,change,afterSha256}]. 승인 M/A 1~32개 정확 Git Blob 바이트 SHA256. 실제 후보 해시, 원본 scope, manifest 바이트 검증; 임의 값을 넣지 않음.
- 제목 pc-writer-source-install, 라벨 pc-maintenance + pc-independent + pc-writer-b-install 동시 생성, 정확 7필드 JSON: schema ZGMINI_PC_WRITER_INDEPENDENT_B_REQUEST_V1, requestId, chatId, operation pc-writer-source-install, controlRepository, preimageIssueNumber, effectSha256(정확 effect Git Blob SHA256). 기존 독립 B ACTIVATE만 사용, 새 승인/Runner/Task 없음. 동일 request 댓글 및 results/maintenance-<requestId>.json/.txt readback. UNKNOWN은 journal/Claim/원본 결과 대조, 자동 재전송 금지.
- 완료: 실제 overlay release SHA, 등록/선택 영수증 및 보호 범위 검증. config.source Legacy/Korea/CNN 유지, coreRelease 다음 선택, coreReleaseInstall 진입점, 실행별 lock pin 구분. 실행 중 Core는 중지하지 않는다. 등록 성공은 계산 성공이 아니다.

### 07. 최신 저장 원자료 계산 [PENDING]
- 기존 ZGMINI-PC-Local-Core → archive/R38 VBS → E:\ZGmini\data\pc-writer\core-release-entry.mjs --publish → config.coreRelease → E:\ZGmini\projects\core-releases\<release SHA>\scripts\pc-writer\local-cycle.mjs --publish. 기존 계산/게시 실행에서 최신 실제 저장 입력 사용. core.sqlite/market_input_batches_v1의 accepted/pending과 sourceStoredAt/availableDate/asOf를 대조. 신규 수집을 검증 선행조건으로 만들지 않음; 정상 수집 일정 유지.
- 실제 운영 source/PID/cycle ID와 13개 지표 정밀 점수, 원가중치/유효 가중치/대체 가중치, 참조 개수, 최종 종합점수 및 관측일 확인. 2026-10은 알려진 결측 회귀 사례만; 최신 월이 다르면 최신 사용. 미발표/현재 결측을 미래값이나 전월값으로 위장 금지.
- 완료: 최신 실제 입력과 R6.5 계산 결과 일치, 산출 가능한 현재 점수 확인. 실제 실패만 해당 원인 조사.

### 08. SQLite·D1 저장 대조 [PENDING]
- 기존 Writer publication ledger / local-writer-last-run.json 및 실제 동일 실행의 SQLite current, D1 readback 결과로 source/관측월/정밀 점수/methodologyVersion/저장 시각 대조. 기존 계약을 통한 게시만 허용; 별도 임의 D1 쓰기 금지. SUBMITTING/UNKNOWN이면 원장·D1 재조회 먼저.
- 완료: 동일 실행에서 local 저장·D1 게시/재조회 MATCHED. 다른 lane 결과나 HTTP 200을 D1 성공으로 대신하지 않음.

### 09. API·홈페이지 검증 [PENDING]
- 기존 무료 Web/공식 API 경로: https://zgmini.kr/api/market-score 및 https://zgmini.kr/economic-indicators/consumption/ 와 홈 https://zgmini.kr/. 공개 점수/관측월/상태/방법 버전을 단계08의 동일 결과와 대조. 차트 현재 평가 기간과 관측일 구분, 원자료 null 보존, 다른 도메인 정상 결과 훼손 없음. UI 디자인 변경 없음. 실제 화면 증거가 필요하면 지침상 허용된 기존 무료 환경의 검사를 사용; CNN W06을 소비 검증으로 전용하지 않음.
- 완료: 실제 Production 배포 및 공개 API/UI 수치 일치. 화면 미검증이면 별도 표기.

### 10. 다음 정규 자동 실행 [PENDING]
- 기존 독립 A 제목 pc-independent-job, 라벨 pc-independent 동시 생성, ZGMINI_PC_JOB_V1 operation core-status, sourceRepository/sourceBranch/sourceSha, 새 requestId/chatId. #6067 검증 경로 재사용; 이전 성공 요청 재제출 금지. executionRoute=INDEPENDENT_WATCHDOG, actualExecutionSha(Controller)와 selected/active/completed.sourceSha(Core) 구분. JSON/TXT 원격 결과 readback. 필요한 업무 결과만 기존 등록 진단으로 조회; 지원 안 되는 임의 명령/원자료 외부 전송 금지.
- local-core-completed-last-run.json, local-cycle-last-run.json, local-writer-last-run.json, publication-events.jsonl 등 같은 source/PID/cycleId/시각 대조. 기존 5분 정규 Task의 다음 실제 완료에서 새 산식 유지 및 게시 상태 확인. 관측값 불변은 UNCHANGED로 인정(강제 수집 금지). 기존 Core 잠금/예약 변경 없음.
- 완료: 새 release의 정규 실행과 해당 소비 계산/저장/게시 실제 증거. lineageVerified만으로 업무 데이터 전체 PASS 판정 금지.

### 11. 종결 [PENDING]
- #2168에 각 단계 정확 커밋/PR/CI/배포/PC request·result/실행 release/SQLite·D1/API/UI/정규 실행 직접 링크를 기록. 연결된 PR/이슈 중 실제 해결 범위만 정리, #1947/#2028/#1832의 독립 미완료 업무 임의 종료 금지. 최신 실제 관측월 및 asOf를 명시. 완료 증거 확보 후 #2168 종료.
- 전체 14단계(완료 3, 잔여 11) 동일 비중. 운영 증거가 없으면 해당 단계 미완료 유지. 실제 막힌 효과만 BLOCKED, 독립 작업 계속.

## 확인한 작업 경로 정본 및 성공 증거
- 본체 [AGENTS.md](https://github.com/ansqhd5774-Choi/zgmini/blob/main/AGENTS.md) (조회 blob c0c3574c3ce8455a3a5fc83e97a198259a48b3e3): 최신 Native Core 지침 및 기존 CI/Cloudflare/Owner 승인 면제.
- [불변 Core 적용 정본](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/main/docs/operations/immutable-core-release.md) (518e6d3c3cfbbe2500eee7aee1167f1ffa559e5b): #6033 등록, #6036 전환, #6038 복원 실제 성공. 과거 #6036 요청 schema는 scoped local B였으며 현재 요청은 정본의 independent B 계약 사용.
- [Native 원격 조회 정본](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/main/docs/operations/native-source-compatibility.md): [#6067](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6067) 독립 원격 결과 회수 성공. 이전 092 Legacy 조회 사용 금지.
- [Core 5분 충돌·검증](https://github.com/ansqhd5774-Choi/zgmini/blob/main/docs/PC_CORE_5MIN_CONFLICT_RUNBOOK.md) (d645ba041ac12455d39ddb6b79951cb7af575bfa): SQLite→D1→API/UI→다음 정규 실행; #893 기존 Writer 후속 lane, #759 UNKNOWN 재조회.
- [GitHub 실행 대체 경로](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/main/docs/operations/github-capability-fallback.md): 기존 연결→인증 CLI→등록된 고정 Issue(해당 기능만). #1813 W06 CNN 성공을 소비 실행 권한으로 확대 금지.
- [Owner 승인 면제](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/main/docs/operations/owner-approval-policy.md), [본체 이슈·PR 종결](https://github.com/ansqhd5774-Choi/zgmini/blob/main/docs/ISSUE_LIFECYCLE_MANAGEMENT_STANDARD_20261123.md), [PC E: 저장 경로](https://github.com/ansqhd5774-Choi/zgmini/blob/main/docs/PC_STORAGE_E_DRIVE.md).
- 지침 및 역사 성공 경로 확인과 #2168 계산 모듈 구현 완료. 실제 운영 연결·설치·계산·배포는 미실행. 실제 실행 시 등록된 경로와 정확한 SHA만 갱신한다.

제외: 산식 재확정·재설계, 과거 실패/124개월 조사, 기존 백테스트 반복, 별도 PIT 연구, 신규 수집기·Task·Runner·DB 스키마·TTL·UI 디자인 변경. 운영 산식 교체와 그 필수 연결/검증/배포는 사용자 최신 명시 범위에 포함.
