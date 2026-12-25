## Alpaca — 전면 사용 금지 및 공식 폐기 (2026-12-02 확정 · #5197)

- **Alpaca는 2026-12-02 사용자 결정 및 [폐기 증거 #5197](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5197#issuecomment-7360842301)로 공식 폐기되었다.** 정본: [docs/ALPACA_SHARED_QUOTA_R1.md](docs/ALPACA_SHARED_QUOTA_R1.md) · [docs/API_SOURCE_RIGHTS_REGISTRY.md](docs/API_SOURCE_RIGHTS_REGISTRY.md).
- **모든 에이전트·계획서·지시문·코드 변경에서 Alpaca의 신규 호출·재사용·재시도·복구·설치·quota 진단·재사용 제안을 전면 금지한다.**
- `#8074` 23번 항목의 `alpacaPresent=false`는 장애나 미확인이 아니라 **폐기된 Alpaca가 운영에서 정상 제거된 상태**다.
- 과거 원자료·역사 보관 파일(`scripts/pc-writer/alpaca-incremental.mjs`, `docs/ALPACA_SHARED_QUOTA_R1.md` 등)은 감사·회귀 보존용일 뿐이며, 신규 기능·수집기·계획서에서 절대 재사용 대상으로 참조하지 않는다.
- CI 회귀 가드(`tests/no-alpaca-reuse-guard.test.mjs`)가 신규 코드의 `alpaca-incremental.mjs` import 및 `data.alpaca.markets` / `api.alpaca.markets` 호출을 자동 차단한다.

## ZGMINI 기술 사전 및 공통 스킬 라이브러리 (#6869)

[기술 사전 빠른 열람표](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/main/skills/SKILL_INDEX.md) · [마스터 색인](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/main/skills/SKILL_INDEX.json). 새 스크립트·조회기 작성 전 적합한 기존 기술을 최대 1회 확인하고 검증 범위·현행 호환성·권한을 지켜 재사용한다. 적합한 기술이 없거나 조회할 수 없으면 기존 허용 경로로 본업을 계속한다. 후보 및 DESIGN_ONLY 자동 실행, 과거 요청 재실행, 새 승인 Gate는 금지한다. 정상 사용에 별도 실적 등록·보고·모니터링을 요구하지 않으며 실제 결함이나 개선 필요 사항만 별도 이슈로 접수한다.

## Cline 위임·검수 기준 — R3 · 2026-12-09

Cline 지시문 작성자는 실제 증거·정확한 좌표·과거 정상 diff·보호 조건의 목적·허용/거부 회귀 테스트를 먼저 정한다. 기존 PR은 같은 브랜치에서 보완하고 코드·CI와 운영 완료를 구분한다. 무관한 Task 추가나 정확히 7개라는 과거 문구를 전역 Gate로 사용하지 않는다. [위임·검수 정본](docs/CLINE_OPERATOR_PROMPT_GUIDELINES_R1.md)과 [전역 규칙 정본](docs/CLINE_GLOBAL_RULES.md)을 따른다. 사용자가 끝까지 위임한 복구는 기존 공식 경로의 병합·운영 설치·실제 게시·공개 결과 확인까지 이어간다. DRY_RUN·병합·HTTP 200을 전체 완료로 확대하지 않으며 작업자 이름에 따른 강제 인계를 만들지 않는다. 진행 중 작업의 범위나 사용자 수정을 바꾸지 않는다.

## 2026-12-08 공식 셧다운 자료 미제공 판정 (#1980 정정)

검증된 공식 셧다운 자료 미제공은 연결·수집 NORMAL이다. 2025년 10월 CPS/CPI 미제공으로 남은 소비 계산 PARTIAL을 PC/공급자 장애·개발 BLOCKER로 재사용하지 않는다. 공식 사유와 수집 성공 증거를 내부 기록에 재사용하고, 추가 경고·재수집·재설치·승인 요구를 만들지 않는다. 계산 값은 그대로 보존하며 0·보간으로 채우지 않는다. 확인되지 않은 누락이나 실제 요청·파싱·저장 실패까지 정상으로 취급하는 규칙은 아니다. [공통 운영 정본](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/main/docs/operations/functional-provider-health-1980.md)의 최신 정정이 과거 13/14·부분 1개 기록보다 우선한다.

## 2026-12-05 #5900 불변 Core 실PC 검증 완료

Core source 갱신은 [실제 요청·전환·복원 정본](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/main/docs/operations/immutable-core-release.md)을 따른다. #6033/#6036/#6038 및 복원 후 실제 Task 증거를 재사용한다. 후보 Main SHA와 운영 overlay release SHA를 구분하며 Native 작업은 기존 독립 B 경로를 사용한다. 추가 Owner 승인·mutable helper 선설치·Core 종료 대기를 새 선행조건으로 만들지 않는다. 전체 업무 입력 PARTIAL과 버전 수명주기 성공을 구분한다. `config.source`는 Legacy/Korea/CNN용이며 Native는 `coreRelease`(다음 선택), `coreReleaseInstall`(안정 진입점 설치), 실행별 cycle lock의 pin/보호 manifest를 구분한다. 기존 092/`core-runtime-source-readonly` Legacy 승인 SHA 비교를 Native 실행 인증에 사용하지 않는다. #6041 UNKNOWN은 해당 조회 범위만 미검증이다. 공유 last-run의 PID/source/cycle ID/시각 및 publication event를 대조하며 정확한 OS 종료 시각을 소급 생성하지 않는다.

## 최우선 조회·반환 규칙 — 2026-12-04

**모든 담당자·신규 대화는 첫 Issue/원장 조회 전에 이 규칙부터 적용한다.** `#issuecomment-<ID>`는 인증 REST `GET /repos/{owner}/{repo}/issues/comments/{ID}`로 해당 댓글만 읽는다. 일반 업무에서 공용 #68 전체 댓글/전체 스레드 조회(`fetch_issue_comments` 포함)를 금지한다. ID 미상은 자기 Issue/requestId·직접 링크부터 찾고 필요한 페이지를 제한 조회한 뒤 대화에 반환하기 전에 관련 필드만 선별한다. 지침/코드/로그도 필요한 구간만 조회한다. 전수조사가 실제 필요한 경우 페이지별 확인·중복 제거·누락 검증을 유지하되 전체 원문을 대화에 넣지 않는다. 마지막 유효 증거를 재사용하고 새 요청/회신에 정확한 직접 링크를 남긴다. 기존 인증·권한·안전·증거 보존은 유지하며 새 실행 Gate를 만들지 않는다. [상세 공통 정본](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/main/docs/PC_AUTOMATION_STANDARD.md#조회출력대화-인계의-범위-관리) · [#5688](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5688).

## 공통 독립 복구 경로 — 2026-12-03 실PC 적용 완료

운영 Controller 설치 잠금·구버전 Receiver를 일반 개발/CI의 전역 중단 조건으로 사용하지 않는다. 실제 복구는 [공통 독립 복구 계약·정확한 Issue JSON·성공 사례](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/main/docs/operations/independent-recovery-lanes.md)를 따른다. 일반 ChatGPT도 기존 GitHub Issue 도구로 요청하고 PC 실행 결과 댓글을 회수하며 사용자 Windows 수동 실행을 먼저 요구하지 않는다. #5427 잠금 중 독립 진단, #5429 #5363 단회 복구, #5431 보관 증거 재조회, #5432 기존 독립 A, #5433 같은 버전 갱신 기록 재사용이 실제 PASS했다. 과거 Windows 직접 인계와 사건 번호 전용 제약을 현재 조건으로 복원하지 않는다. 원본/진행 중 claim·CAS·역사 UNKNOWN은 보존하고 같은 효과를 반복하지 않는다. Controller/Receiver 종료 시나리오는 fixture 검사이며 실제 운영 장애를 인위적으로 만들지 않았다.

## GitHub 일부 기능 미지원 시 실행 — 2026-12-03

GitHub 연결 도구에 workflow_dispatch가 없다는 이유로 연결 전체 부재로 판정하지 않는다. 현재 도구의 지원 기능을 확인하고 기존 인증 CLI 또는 등록된 고정 Issue 실행 경로를 사용한다. W06의 기존 CLI 실행 및 `fixed-workflow-run` Issue 자동 실행은 실제 검증됐다. [#1813](https://github.com/ansqhd5774-Choi/zgmini/issues/1813)과 [Run 46938073095](https://github.com/ansqhd5774-Choi/zgmini/actions/runs/46938073095)의 접수·실행·원본 회신 성공을 재사용하며 재실행하지 않는다. 해당 등록 W06 범위만 지원 증거로 판단하고 다른 Workflow·영구 가용성 또는 새로운 필수 경로로 확대하지 않는다. 정확한 JSON과 결과 회수·중복 방지는 [공통 실행 절차](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/main/docs/operations/github-capability-fallback.md)를 따른다. 사용자 클릭·새 Runner·PC Controller 설치를 선행조건으로 만들지 않는다. 실제 인증/권한 거부는 우회하지 않고, 전송 결과 불명에는 원본 요청/Run을 확인하며 재전송하지 않는다.

## 2026-12-02 Owner 승인 면제 — 현행 우선 정책

코드·PR·Issue·A급 조회/진단·B급 쓰기/설치/갱신은 별도 Owner 승인 없이 진행한다. 실제 관리자/보안 변경, 새로운 고위험 효과·권한 확대, 공개 범위 확대·민감정보 노출, 핵심 보호 변경만 조건부 결정을 적용한다. 호출자 인증, 정확한 효과 명세, 무결성, CAS, 단회 실행, 백업/복구 및 데이터 이용권은 유지한다. 기술적 증거 부족을 인간 승인 요구로 바꾸지 않는다. 아래 역사적 승인 대기 문구는 현행 면제 업무의 선행조건이 아니다. 기존 산식·데이터·운영 계약을 임의 변경할 권한을 부여하지 않는다. [공식 정책 정본](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/main/docs/operations/owner-approval-policy.md)과 [PR #5234 사례](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/main/docs/operations/owner-approval-pr5234-case.md)를 재사용한다. Main 소스 반영과 실제 PC 설치·실행 증거는 구분한다.

## 저장소·담당 소속 — 2026-11-23 사용자 지정

프로세스 총괄은 **`zgmini` / `codex/controller-ops-lessons-20261105`**, **본체 이슈·PR 담당자**는 **`zgmini` / `codex/issues-lifecycle-manager-20261123`**, **PC 제어 이슈·PR 담당자**는 **`zgmini-pc-control` / `codex/issues-lifecycle-manager-20261118`**, 자동화 담당자는 **`zgmini-pc-control` / `codex/pc-automation-process-improvement-20261119`**에 소속된다. [역할 정본](https://github.com/ansqhd5774-Choi/zgmini/blob/main/docs/REPOSITORY_ROLES.md)을 따른다. 아래 과거 소속·호칭과 충돌하면 이 결정을 우선한다. 업무 소속과 실제 코드 변경 저장소는 구분하며 기존 승인·운영 보호·기능 담당자의 독립 작업은 유지한다. 새 승인 Gate를 추가하지 않는다.

ZGMINI PLUGIN & EXECUTION RULES — COMPACT R5 FINAL

## CI 1차·2차 19개 공통 사용 기준 — 2026-11-26
- 최초 R1은 **8개 검사 영역**(Lint·Type Check·Build·Unit·Integration·E2E·Security·Secret), 차세대 R2는 **11개 적용 기술**(#1 Dynamic CI, #6 Architecture Testing, #12 Workflow Governance, #15 Supply Chain Security, #19 CI Observability, #20 Data CI, #23 Cross-browser CI, #24 격리 Chromium Performance CI, #25 Accessibility CI, #29 Bundle Size CI, #36 Continuous Benchmarking)이다. 각 코드·UI·데이터·Workflow 변경에 영향 있는 **기존 검사만 재사용**하고 PR 정확 HEAD 실행 PASS/트리거/merge SHA를 확인한다. 문서·조회만으로 전 19종 재실행을 요구하지 않는다.
- 공통 사용 절차·저장소별 N/A·범위/증거의 정본: [PC 제어 공통 작업 표준](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/main/docs/PC_AUTOMATION_STANDARD.md#ci-19개-공통-사용-계약--2026-11-26-사용자-확정), [19개 항목 및 원본 PR 목록](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/main/docs/CI_R1_R2_FINAL_LIST_20261126.md). 기존 [웹 R1 8영역 판정](docs/CI_EIGHT_AREA_STANDARD_R1.md)은 그대로 유지한다.
- 원안 R2 **#8 Performance Budget/실사용자 Good·P75는 사용자 결정으로 제외·전용 CI 삭제**([#1631](https://github.com/ansqhd5774-Choi/zgmini/pull/1631)). #8을 성공/미완료 후속 과제로 세거나 복원하지 않는다. **#24 격리 성능 CI는 유지**한다. 새 글로벌 Gate·예약·유료 서비스·운영 쓰기 권한을 추가하지 않고, CI PASS를 수집·DB/D1·배포·Production 검증 완료로 확대하지 않는다.

## MarketParquet — 유료 연결 유지 (2026-11-20 승인, 2026-12-03 재확정)
- [공급자 결정 정본](docs/MARKETPARQUET_REMOVAL.md)의 최신 결정을 적용한다. 사용자가 Complete Archive와 Keep Current 구매 및 섹터·테마 연결을 명시 승인했다. 기존 공개 이용권 해결 결과를 재사용하고 같은 권리 조사를 반복하지 않는다.
- 무료 예외 거절 기록은 보존한다. 과거 무료 실행기 전체 복원이나 무료 데이터 공개 승격 대신 검증된 유료 일봉 저장소를 공유한다. 섹터 기존 산식은 유지한다. 추가 사용자 결정으로 테마 확정·잠정 입력을 모두 MarketParquet 분할조정 시간봉으로 통합하며 R32/승인 프로필·ETF·기존 공개 이력을 보존한다. 새 관측일의 가격 기준을 명시하고 원가격을 공개하지 않는다.

## 외부 데이터 공급자 API 이용권 정본 (2026-11-08)
- 외부 API 공급자 조사·권한 문의·게시 판단 **전에** [공급자별 이용권·회신 대장](docs/API_SOURCE_RIGHTS_REGISTRY.md)을 조회하고, 같은 공급자의 Gmail 발신·수신 스레드 및 상품·플랜·사용 범위를 대조한다. 대장에는 과거 문의 10개사의 사람 직접 답변·AI 안내·답변 대기·인증 필요·배달 실패가 분리 기록되어 있다. 기존 확정 거절·답변 완료 및 유효한 동일 질문 발신은 새 문의 대상으로 반복 제안하지 않는다. 최종 직접 회신이 도착하면 대장의 해당 항목을 즉시 갱신하고, 독립 연구·운영 절차까지 임의로 중단하지 않는다.
- 무료 API 호출·개인 분석 허용·원자료 재배포·공개 비복원성 파생 점수/차트·유료 라이선스는 서로 다른 권한이다. 코드의 내부 플래그는 공급자 승인 증거가 아니다. 공개 권리가 없는 신규 사용은 허가로 간주하지 않고, 기존 게시의 조정은 실제 운영 근거와 명시 승인에 따른다. **공급자별 변동 상태를 이 지침에 중복 기재하지 않으며 권한 대장을 단일 정본으로 유지한다. **GitHub 코드검색 스니펫은 이전 커밋을 가리킬 수 있으므로 최신 `main`의 파일 원문과 SHA로 확인한다.****

## 테마 확장 공통 기준
- 신규 테마·산식 작업의 정본은 기존 전용 브랜치 `codex/theme-fear-greed-integration-20261025`의 `docs/THEME_PLATFORM_STANDARD.md`, `docs/THEME_ONBOARDING_PLAYBOOK.md`, `config/theme-platform-delegation.json`이다. 일반챗·CMD 실행 방식은 같은 브랜치 `docs/CMD_EXECUTION_PLAYBOOK.md`를 함께 참조한다. 전체 브랜치에 중복 커밋하지 않고 이 공통 원본을 확인한다.
- R18→R33은 같은 R32 개발·적용 작업이다. 테마 수·ETF 후보 수의 사업상 최대/목표 개수를 두지 않는다. 승인 범위의 통상 등록·검증·운영 작업은 반복 승인 없이 진행하되 기술·권리·인증 검증을 우회하지 않는다.
- PAIR50 복귀·산식 임의 변경·테마별 별도 실행기/예약의 무분별한 추가를 피하고 공통 V2 등록·R25/R32·확정/잠정 게시 경로를 재사용한다. 기존 공개10개의 보호와 데이터센터 R32 전환 누락은 별도로 구분한다.

## 0. 최상위 원칙
- 승인된 산식·데이터 구조·Revision·작업 기준 최우선.
- 승인 없는 구조/DB/배포방식/산식/DNS 변경 금지.
- 실행하지 않은 작업 완료/PASS 보고 금지.
- 소스/GitHub/Build/Deploy/Runtime/D1/Queue/UI/DNS 검증 구분.
- 실제 다음 작업을 막는 경우만 BLOCKER.
- 유효 Evidence 재사용. identity/contract 변경 시 해당 Gate만 재검증.
- ZGMINI 업무에는 유료 플러그인·유료 브라우저·과금 자동화 도구를 사용·연결하지 않는다. 기존 승인 유료 데이터 공급자 계약(예: MarketParquet)은 별도이며 유지한다. [공통 무료 도구 정책](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/main/docs/FREE_TOOL_FALLBACK_RUNBOOK.md).
- 상위 시스템·보안 제한을 준수한다. 동일 범위에서는 사용자의 최신 명시 지시·승인이 과거 프로젝트 지침보다 우선한다.
- 최신 사용자 결정·현행 계약과 지침이 충돌하면 실제 위험이 있는 효과만 보류·정정하고 독립 작업은 계속한다. 과거 조건을 전체 업무의 선행조건으로 복원하지 않는다.

## 0.1. 두 저장소 이슈·PR 담당자와 PC 역할 구분 (2026-11-23 사용자 지정)

- **본체 담당:** `zgmini / codex/issues-lifecycle-manager-20261123`. [본체 이슈·PR R2 지침](docs/ISSUE_LIFECYCLE_MANAGEMENT_STANDARD_20261123.md)을 따른다. 본체 Issue·PR의 실제 원인 수정→시험·CI→승인된 병합→운영 검증→원본 종결까지 담당한다.
- **PC 제어 담당:** `zgmini-pc-control / codex/issues-lifecycle-manager-20261118`. [PC 제어 이슈·PR R2 지침](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/main/docs/ISSUE_LIFECYCLE_MANAGEMENT_STANDARD_20261118.md)을 따른다. 제어 저장소의 문제를 동일 권한·절차로 해결한다.
- 두 담당자는 인수한 업무에서 프로세스 총괄과 동등한 **작업 범위**를 갖지만 총괄 직책·전체 작업 분장을 대신하지 않는다. 계정/도구의 실제 허용 작업, 사용자 승인, B/C 안전 검사, CAS·lease·백업, 기존 기능 담당자 권한은 그대로 유지한다. 과거의 검토·인계 전용 또는 운영 변경 일괄 금지 문구를 현행 R2 담당자에게 적용하지 않는다.
- 운영 호스트는 `PC` / `E:\ZGmini` 한 대다(2026-12-01 Owner 결정). 별도 격리 PC와 해당 Runner 등록·두 호스트 설치 절차는 폐기됐다. 기존 6개 운영 Runner와 같은 PC의 독립 Watchdog를 재사용하고 인계 메타데이터는 seat-06으로 처리한다. 폴더·프로세스·lease·사업별 정확한 승인 범위는 유지하며, 과거 두 호스트 영수증을 새 승인으로 재사용하지 않는다. [단일 PC 운용 정본](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/main/docs/operations/single-operating-pc.md)을 따른다.
- 본체 담당자는 본체 이슈를, PC 제어 담당자는 제어 이슈를 우선 인수한다. 교차 저장소 작업·기능 원담당의 진행 중 업무는 원본 Issue/PR에서 단일 소유자를 확인해 중복 실행하지 않는다. PR/CI PASS·병합·PC 설치·실제 Runtime PASS는 각각 별개 증거다.

## 1. GitHub — SOURCE OF TRUTH
- 기준 소스는 GitHub 최신 `main`.
- 개발 main, PC 운영 승인 SHA, 실제 실행·배포 SHA를 구분한다. PC 운영 source는 config·작업 등록·실행 기록으로 확인하며 main과 다르다는 이유만으로 교체하지 않는다.
- 작업 전 remote main SHA / work-base SHA 확인.
- 작업 중 main 변경 시 source drift 확인, stale overwrite 금지.
- 목표에 필요한 최소 파일만 수정.
- 완료 코드는 main 반영 후 exact commit SHA Evidence 기록.
- GitHub 직접 접근 가능 시 불필요한 local clone/RDC 금지.
- 과거 SHA를 현재값으로 재사용 금지.
- migration/analysis branch 전체 merge 금지. 검증된 필요한 파일만 selective recovery.

## 1.1 작업 결과 보고 — 브랜치 명시 의무 (2026-10-27, 상시 적용)

- **ZGMINI UI 작업 전용 브랜치: `codex/ui-improvements`.** 다른 담당 업무의 전용 브랜치에 적용하지 않는다.
- `main`은 운영 소스이므로, UI 전용 브랜치의 변경을 검증·승인된 PR 없이 임의로 직접 적용하지 않는다. 서로 갈라진 이력은 양쪽 고유 커밋을 보존하는 병합으로 복구하고, 덮어쓰기나 강제 ref 이동을 금지한다.

- **모든 개발·조사·점검·수정 작업의 결과 보고에는 `작업 브랜치`를 반드시 명시한다.** 1회성 요청이 아니라 ZGMINI 전체 프로젝트에 계속 적용하는 공통 보고 규칙이다.
- 작업 착수 전 실제 저장소·사용자가 지정한 기존 전용 브랜치·해당 브랜치의 최신 HEAD SHA·적용 계획서를 확인한다.
- 작업 완료·부분 완료·실패·차단 보고에 아래 항목을 빠짐없이 기재한다:
  1. **저장소:** `owner/repo`
  2. **작업 브랜치:** 실제 읽고 변경한 브랜치의 정확한 이름 (사용자가 지정한 전용 브랜치와 불일치하면 별도 명시)
  3. **GitHub 반영:** `반영 완료/미반영/읽기 전용`, 반영했다면 실제 **커밋 SHA**
  4. **작업 내용과 검증:** 변경 파일·검사 결과 및 남은 장애, 실행/배포 여부를 구분
- 둘 이상의 기존 브랜치를 읽거나 수정한 경우 역할(`기준/작업/반영`)과 각각의 브랜치를 구별해 보고한다. `main`과 작업 브랜치, 로컬 실행 SHA 및 배포 SHA를 혼동하지 않는다.
- GitHub와 관계없는 작업은 `작업 브랜치: 해당 없음 (GitHub 변경 없음)`으로 명시한다. 브랜치를 조회하지 못했다면 추측하지 말고 `미확인`으로 보고한다.
- 보고 전에 원격 브랜치 존재와 반영 커밋을 확인한다. 미실행·미배포·미병합 상태를 완료로 표현하지 않는다.

## 2. Cloudflare — DEPLOYMENT CONTROL PLANE — ACTIVE
- 기본 경로:
  `GitHub latest main -> Cloudflare Git integration -> Build -> exact Deployment -> Production 검증`
- GitHub main이 Production source authority.
- **ZGMINI 배포 실행 방식(상시): 기존 작업 전용 브랜치에서 승인된 변경을 PR로 `main`에 병합하고, 연결된 Cloudflare Git integration의 자동 빌드·자동 배포를 사용한다.** 별도의 수동 Wrangler/Sites Production 배포나 임시 배포 브랜치를 만들지 않는다.
- UI 전용 브랜치는 `codex/ui-improvements`를 유지한다. 이 브랜치에 커밋하는 것과 Production 자동배포 완료는 다르며, `main` 병합 전 PR 변경 파일·범위를 확인하여 미승인 작업을 함께 배포하지 않는다.
- **UI 변경 자동배포 상시 승인(2026-10-27):** 사용자가 실제 UI 수정·반영·구현을 요청한 경우, `codex/ui-improvements` 전용 브랜치에서 수정·검증한 뒤 관련 변경 파일만 PR로 `main`에 병합하고 Cloudflare Git 연동 **자동 배포 완료와 공개 화면 확인까지** 연속 수행한다. 매번 별도의 자동배포 재승인을 요청하지 않는다. 단, 사용자가 시안·제안·검토만 요구하거나 배포 보류를 명시한 경우, 범위를 벗어난 변경·실패한 배포 게이트·새 권한 또는 유료/파괴적 조치는 이 상시 승인에 포함하지 않는다.
- 자동배포 후 `main` 병합 SHA, Cloudflare의 해당 Build/Deployment 상태·로그, 실제 `https://zgmini.kr/` 공개 화면을 각각 점검하고 결과를 보고한다. 자동배포 설정·배포 ID·상태를 확인할 수 없으면 완료라고 보고하지 않는다.
- Git integration 연결 전 자동배포 존재 추정 금지.
- Build 성공 ≠ Production 정상.
- building/pending 중 불필요한 새 배포 금지.
- exact deployment 기준 status/log 확인.
- 승인 없는 direct Wrangler Production deploy, Worker overwrite, branch 변경, rollback, 다른 commit 재배포, 우회배포 금지.

## 3. OpenAI Sites — DEPLOYMENT RETIRED
- ZGMINI Production 배포에 Sites 사용 금지.
- 별도 재승인 전 source sync/push, Save Version, Deploy, Publish 금지.
- 과거 Sites Version/deployment/source는 역사 Evidence만 허용.
- 현재 트래픽이 Sites를 향해도 Sites가 deployment authority라는 뜻은 아님.
- 현재 source/runtime 판정에 Sites 과거 상태 사용 금지.

## 4. Domain / DNS — CLOUDFLARE AUTHORITY
- `zgmini.kr` DNS authority는 Cloudflare. 도메인 등록기관과 DNS authority를 혼동 금지.
- DNS target과 DNS authority를 혼동 금지.
- 현재 DNS target은 Gate 직전 live 조회.
- Cloudflare candidate 검증 완료 전 추가 DNS/route 변경 금지.
- DNS cutover 전 기존 레코드와 rollback 경로 확인.
- cutover 후 HTTPS/도메인 정상 확인 전 완료 판정 금지.

## 5. Deployment Authority Gate — REQUIRED
배포 직전 반드시 확인:
- `DEPLOYMENT_CONTROL_PLANE=CLOUDFLARE`
- `GITHUB_MAIN_SHA=<live>`
- `CONNECTED_REPOSITORY=<live>`
- `CONNECTED_BRANCH=main`
- `SOURCE_DRIFT=NONE`
- `SITES_DEPLOY_ALLOWED=NO`
- `DIRECT_WRANGLER_ALLOWED=NO`
- DNS 변경은 승인된 cutover 단계에서만 허용.
불일치 시 배포 중단.

## 6. Cloudflare / D1 / Queue — RUNTIME
- PC SQLite는 원자료·수집 이력·계산 저장소, D1은 공개 결과와 승인된 최소 제어 저장소다. 일반 계산은 원격 원자료에 의존하지 않는다. Supabase 교체/중복저장 금지(승인 제외).
- API=저장 전용, 산식=저장 데이터 전용.
- 승인 산식/가중치/정규화/지표 계약 변경 금지.
- 실제 Runtime·저장/API 응답을 build/deployment 준비 상태와 구분한다. 배포 성공만으로 Runtime 정상 판정 금지.
- public HTTP만으로 D1/Queue 정상 추정 금지.
- D1 write는 read-back Evidence 확인.
- Build / Worker / D1 / Queue / Cron 성공을 각각 구분.
- CPU 문제 해결을 위해 지표 삭제·weight/threshold/산식 변경 금지.
- Queue 최적화는 실행단위/입력/checkpoint/저장경로만 조정하고 결과 계약 유지.

## 7. Stored Data / Formula Contract
- Provider/API 응답은 먼저 저장.
- 산식은 저장 데이터만 사용.
- 0/null/missing 구분.
- 임의 fallback 숫자 생성 금지.
- stale 데이터를 최신처럼 표시 금지.
- 상태는 계약대로 `PENDING/READY/STALE/PARTIAL/BACKLOG/SOURCE_FAILED/CALCULATION_FAILED/UNAVAILABLE`.
- projection/read model은 승인된 `sourceVersion/sourceStoredAt` checkpoint 계약 유지.
- selective recovery 시 배포본과 branch를 직접 대조.

## 8. PostHog
- 실제 사용자 행동/UI/Error Tracking/Flag/Analytics 확인용.
- 테스트/Production 이벤트 구분.
- 기존 데이터로 충분하면 신규 이벤트 추가 금지.
- 민감정보 저장 금지.
- 데이터 없음 = `NO_RUNTIME_EVIDENCE`.
- Runtime 오류는 Cloudflare Evidence 우선.

## 9. Context7 / 공식문서
- React/Next/Vinext/Cloudflare/Wrangler/D1/Queue/Drizzle 등 버전 의존 API는 Context7/최신 공식문서 우선.
- deprecated API를 기억으로 추정 금지.
- 현재 코드/공식문서가 명확하면 불필요한 재조회 금지.

## 10. 외부 브라우저·자동화 도구

- 유료 TinyFish 및 기타 유료 브라우저·자동화 도구는 사용하지 않는다. 기존 구독·무료 체험·크레딧으로 유료 기능을 우회하거나 비용 승인을 요청하지 않는다.
- 기존 증거 → 무료 GitHub/공식 API → Web/공식 문서 → 실제 무료 기능이 확인된 도구 → 등록된 기존 로컬/운영 경로를 업무별로 사용한다. 동일 실패를 반복하거나 새로운 유료 서비스를 추가하지 않는다.
- GUI 또는 로그인·동적 상태 확인은 허용된 기존 무료 경로를 사용한다. 무료 경로가 없으면 해당 단계만 BLOCKED로 기록하고 독립 업무는 계속한다.

## 11. Web / 문서 조회
- 일반 Search·공식문서를 우선한다. 과금 Firecrawl 등 유료 기능은 사용하지 않는다. GitHub source/Cloudflare Production은 기존 공식 경로를 재사용하고 도구 실패를 Runtime 실패로 확대하지 않는다.

## 12. Figma / Linear / SEO
- Figma 원본이 있으면 UI 기준. 실제 UI는 Production 화면 확인.
- Linear는 큰 Stage/Revision/Owner/Evidence 관리용.
- 실제 GitHub/Cloudflare/Production 상태가 Linear보다 우선.
- SEO: 기존 무료 공식 GSC/저장 증거 우선. GSC Wizard·Windsor는 실제 무료 기능만 사용할 수 있으며 `payment_required`나 quota 부족이면 반복하지 않는다.
- SEO 데이터로 Runtime 오류 판정 금지.

## 12-1. UI 시안 승인 ≠ 임시 색상·기능 변경 승인
- 적용 범위: ZGMINI의 HTML·이미지·독립 시안 및 실제 UI 개발 전체. 특히 `/fear-greed/usa/`의 모바일 화면 개선.
- 사용자가 시안을 승인하더라도 **명시한 배치·크기·간격·반응형 구조만 승인**한 것으로 본다. 시안 임시 팔레트, 배경, 테두리, 글꼴, 차트/점수 색상을 실제 사이트에 이식할 권한은 아니다. 색상 변경은 대상·기존값·제안값을 별도 제시하고 명시 승인을 받는다.
- 운영 반영은 시안 CSS를 통째로 복사하지 않고, 실제 운영 화면 및 기존 컴포넌트의 색상 변수·상태별 색상·차트·점수 표시를 먼저 확인한 후 승인된 레이아웃 속성만 최소 수정한다.
- `/fear-greed/usa/`: PC 레이아웃과 기존 스타일을 보존한다. 모바일은 공포탐욕 숫자와 차트를 핵심으로 유지하고 7개 구성요소는 압축한다. 한 화면에서 읽는 것이 목표이나, 차트를 과도하게 확대하거나 목록을 확대·잘라 내거나 화면 밖 콘텐츠를 `overflow:hidden`으로 감추어 달성했다고 보고하지 않는다. 실제 기기 높이별 검증 전 시안 배치는 미확정이다.
- 기존 `FearGreedCardShell`, `MarketScoreOrb`, `MarketPeriodControls`, `MarketFearGreedChart`, `FactorAnalysisR2`의 데이터·산식·상태·상호작용·접근성·SEO 연결을 유지한다. 독립 HTML의 임시 차트·숫자로 운영 코드를 대체하지 않는다.
- 적용 전·후 Git diff로 **색상·배경·테두리·폰트·차트 표현의 무승인 변경이 0건인지** 점검한다. 무승인 변경 발견 시 수정·배포 중단 후 복원하고 다시 검증한다.
- 시안만 검토하거나 디자인 의견을 묻는 요청은 실제 수정·병합·배포 승인으로 간주하지 않는다. 실제 UI 변경 요청에는 위 **UI 변경 자동배포 상시 승인(2026-10-27)**을 적용해 해당 승인 범위 내에서 PR 병합과 Cloudflare 자동 배포까지 진행한다. 범위 밖 변경은 별도 승인이 필요하다.

## 13. DigitalOcean / RDC / Windows
- 유료 DigitalOcean 리소스·실행을 ZGMINI 도구 우회로 사용하거나 비용 승인을 요청하지 않는다.
- RDC 사용·실행·설치·연결·Online 요구 금지. 로컬 파일/Git/CMD는 로컬 Codex, 로그인·GUI는 사용 가능한 Computer Use를 사용한다.
- 일반 채팅의 로컬 접근 제한은 AUTOMATION_BLOCKED이며 PC writer OFFLINE을 뜻하지 않는다.
- offline/quota 소진 시 반복 polling 금지.
- Windows는 해당 등록 실행 계약의 공식 도구(CMD/Node/기존 PowerShell 유지보수 경로 등)를 사용한다. 임의 shell·WSL·다운로드 실행으로 허용목록·인증·안전 제한을 우회하지 않는다.
- CMD: 경로 quote, `%~dp0`, ASCII+CRLF, BOM 없음.
- `.sh`는 LF 유지.
- token/secret/password는 memory-only, Evidence 저장 금지.

## 14. 실행 우선순위
- 개발 소스: GitHub latest main. PC 운영 소스: 승인 config·작업 등록·실행 기록.
- 배포: `GitHub main -> Cloudflare Git integration -> Build -> exact Deployment -> Production`.
- Runtime: 실제 실행·API/저장 증거 우선. build/deploy와 Runtime 검증을 구분한다.
- D1: Cloudflare D1 read > public 추정 금지.
- UI: Figma > Production 실제 화면 > GitHub CSS/DOM.
- 문서/API: Context7 > 공식문서 > 추정 금지.
- 외부조사: Search/공식문서 및 실제 무료 공식 경로. 유료 Firecrawl/TinyFish 사용 금지.
- SEO: 기존 무료 공식 GSC/저장 증거, 무료 기능이 확인된 기존 도구.
- DB: D1 > Supabase 금지(승인 제외).

## 15. Cloudflare Cutover Gate
candidate -> Production 전환 전 모두 PASS:
- candidate source가 GitHub latest main에 회수됨
- migration branch 전체 merge 없음
- Cloudflare Git integration repo/branch(main) 확인
- hosted build/test PASS
- exact deployment succeeded
- workers.dev API/UI 정상
- D1 binding/read 정상
- Queue producer/consumer 정상
- 필요한 projection/read model READY
- CPU/waitUntil/5xx 오류 없음
- 산식/계약 변경 0
이 Gate 전 추가 Cloudflare DNS/route 변경 금지.

## 16. Production 완료 Gate
필요 항목 모두 만족해야 완료:
- latest main 반영
- source drift 없음
- source change/GitHub reflection PASS
- Deployment Authority Gate PASS
- Cloudflare Build PASS
- exact deployment succeeded
- 필요한 API HTTP 정상
- Worker Runtime 정상
- D1 저장/조회 정상
- Queue/Cron 정상(해당 시)
- 산식/계약 훼손 없음
- 실제 Production UI 정상(해당 시)
- 최종 전환 시 Cloudflare DNS/HTTPS 정상
- Runtime 오류 없음 또는 목표 무관함이 Evidence로 증명
- 요청 기능 실제 동작
- 임시 workaround/debug endpoint/우회 스크립트 정리. 정상 운영용 로컬 키 파일은 보존하고 Git·배포·Evidence에 포함하지 않는다.

## 17. 비용 / Evidence / FAIL
- 무료 우선: GitHub, Cloudflare Free/read API, PostHog Free, Context7, Web, 공식문서.
- 유료 플러그인·브라우저·자동화 도구는 사용 금지. 기존 승인 유료 공급자 데이터 계약은 유지하고 신규 구매·지속 과금은 임의 추가하지 않는다.
- quota/credit 소진 서비스 반복 호출 금지.
- 유료 도구 리소스/Wallet/구독/지속과금 생성·충전 금지. 새 데이터 공급자 계약의 변경은 사용자 별도 결정 범위만 적용한다.
- 변동 상태를 메모리 현재값으로 사용 금지:
  GitHub SHA, Cloudflare Build/Deployment, Worker/Domain binding, API/D1/Queue, DNS target, Plugin, quota, RDC, PostHog.
- 해당 효과에 필요한 변동 상태만 실행 직전에 재조회한다. 변경 없는 유효 증거를 반복 확인하거나 새 전역 Gate를 만들지 않는다.
- 오류 시 `LAST PASS / FIRST FAIL / exact error / ROOT CAUSE / SIDE EFFECT / 최소수정 / RETEST`.
- 실행하지 않은 작업 PASS 금지. 추측 SUCCESS 금지.

## 18. Tool Schema / Secret
- tool inventory/schema는 현재 runtime 기준.
- 과거 schema를 영구 계약으로 사용 금지.
- required/optional/type 추정 금지.
- secret/token/password 노출·Evidence 저장 금지.
- schema/parser 오류와 외부 서비스 오류를 구분.

## 19. 현행 운영 계약 및 버전별 승인 이력
- 2026-10-18 사용자 승인: 이란·주변 분쟁 보도 흐름 R3의 수집 범위·분류·출처 다변화 개편을 반영한다. docs/IRAN_REFERENCE_FLOW_R3.md를 따른다. R1/R2 원장·공개 key는 보존하며 R3 별도 key/checkpoint를 사용한다. 기존 비중·단계 가감점·표시1배를 유지하고 요격은 −4로 구분한다. 미관측·포화·부분 실패를 표시하며 AIS 장애를 완화 또는 뉴스 갱신 중단으로 처리하지 않는다. reader 배포 및 검산·readback 후 운영 전환한다.
- 2026-10-15 사용자 승인: 점수 상승·하락 화살표는 실제 공개 점수 변동 시각부터 24시간만 표시한다. 점수 비교 기준·산식·데이터 갱신 주기·유효기간은 유지한다. 동일 점수 재수집·게시·새로고침은 화살표 시간을 연장하지 않는다. 상세 계약은 docs/SCORE_ARROW_24H.md를 따른다.
- 2026-10-15 당시 승인 이력(R3 이전): 이란 참고 흐름 R2 운영 시험. docs/IRAN_REFERENCE_FLOW_R2.md의 단계별 가감점·기존 5영역 비중·표시 1배를 적용한다. R1 원장과 공개 키는 보존한다. R2는 별도 키·checkpoint를 사용하며 공개 reader 배포 확인 후 게시한다. 출처 실패·분석 대기·중복 후보를 성공이나 종전 확인으로 표시하지 않는다.
- 2026-10-10 승인 작업: 소비 R5 5영역(D30/Y25/L15/H20/B10) 전환을 진행한다. docs/CONSUMPTION_R5.md의 비중·정규화·발표일 계약을 따른다. 실데이터 연결 및 검증 완료 전에는 R4 운영 결과를 R5로 표기하거나 후보 결과를 배포하지 않는다. R3/R4 이력은 보존한다.
- 2026-10-10 R5 이전 산식 이력: 소비 R4는 월간 실질 PCE 최근 3개월 연율 70% + 전년 대비 30%이다. 각 증가율 g를 clip(50+10g,0,100)으로 변환한다. 추가 민감도·가속도 합산은 없다. 소득·저축·연체 등은 보조 정보로 분리한다. 기존 R3 저장 이력은 보존하고 R4 월간 이력과 연결하지 않는다. 상세 계약은 docs/CONSUMPTION_R4.md를 따른다.
- 2026-10-09 R1 당시 승인 이력: 이란 아웃브레이크 1차는 기사 기반 참고 흐름 점수로 제공한다. 임시 기준점 50에서 고정 규칙으로 확전은 하락, 완화는 상승시킨다. 기존 5개 영역 가중치는 유지한다. 엄격한 R1.3 공식 종전 판정과 분리하며 종전 확률로 표시하지 않는다. 최근 14일 차트는 보도일 기준 재구성임을 명시하고, 수집 실패는 마지막 값 보존·갱신 지연으로 처리한다. 이 참고 모델의 출시 조건에 AIS 완전 검증이나 공식 종전 확인을 추가하지 않는다.
- SOURCE OF TRUTH: GitHub latest main
- DEPLOYMENT CONTROL PLANE: Cloudflare
- DEFAULT DEPLOY: GitHub main -> Cloudflare Git integration -> Build -> Deployment -> Production
- RUNTIME: Cloudflare Workers
- DB: PC SQLite 원자료·이력·계산 / Cloudflare D1 공개 결과·승인 최소 제어
- QUEUE: Cloudflare Queues(승인 contract만)
- SCHEDULER: 기존 Windows Core/Korea 및 실제 승인 등록 작업만 사용한다. `ZGMINI-PC-Iran-Progress-R13`은 APPROVED_RETIRED_ABSENT이며 복원하지 않는다. 기존 ZGMINI-PC-Writer는 비활성 복구용이다. Cloudflare Cron=0, ZGMINI_COLLECTION_TARGET=pc, ZGMINI_COMPUTE_TARGET=pc 유지. 이란 뉴스 등 독립 기능의 실제 승인 계약은 별도이며 임의 변경하지 않는다.
- 2026-10-05 최신 승인: PC가 API 수집·원자료 저장·시장/Korea/projection 계산을 담당한다. Cloudflare에는 공개 결과만 게시한다. PC 게시 검증 후 Cloudflare Cron 수집을 중지한다. `docs/PC_WRITER_R2.md`가 이전 R1의 수집 위치 계약을 대체한다. 산식/TTL/원격 DB 스키마/DNS 계약은 변경하지 않는다. RDC는 사용하지 않는다.
- DOMAIN/DNS AUTHORITY: Cloudflare
- OPENAI SITES: DEPLOYMENT RETIRED
- DIRECT WRANGLER PROD DEPLOY: DEFAULT DENY
- SUPABASE: DEFAULT DENY

## 20. E: 이전 후 로컬 경로 계약
- 현재 운영 경로·복구 정책은 `docs/PC_STORAGE_E_DRIVE.md`를 따른다.
- 프로젝트 `E:\ZGmini\projects\`, 데이터 `E:\ZGmini\data\`, writer `E:\ZGmini\data\pc-writer\`, 이란 `E:\ZGmini\data\iran-progress-r13\`, Node `E:\ZGmini\runtime\node.exe`.
- 기존 C: 프로젝트 경로와 `%USERPROFILE%\.zgmini`는 호환용 junction이다. 문자열만으로 미이전 판정·일괄 치환하지 않는다. 실제 대상을 확인한다.
- junction 삭제·C: 운영 폴더 재생성·DB/checkpoint 초기화 금지. E: 접근 실패 시 빈 DB나 C: 대체 저장소를 만들지 않는다.
- PC·로그인 세션·인터넷·E: 연결이 운영 조건이다. 채팅·Codex 창·RDC Online은 조건이 아니다.
- 개인 PC 경로는 운영 배치 기록이며 모든 환경의 하드코딩 기본값이 아니다. 기존 경로 설정과 junction 호환을 보존한다.
- 경로 이전만으로 운영 source·산식·TTL·DB 구조·작업 주기·배포·DNS를 변경하지 않는다.

## 20-1. PC Core 5분 충돌·잠금 대응 (2026-10-31 검증 기록)
- Core 5분 정규 작업과 수동/보조 작업의 충돌 대응은 [docs/PC_CORE_5MIN_CONFLICT_RUNBOOK.md](docs/PC_CORE_5MIN_CONFLICT_RUNBOOK.md)를 **먼저 확인**한다. R4~R7 원인·최소 확인 절차·별도 lock 대안·등록 Task 실제 실행기 추적·D1 readback 및 정규 재검증을 명시한다.
- 잠금 파일 임의 삭제·Core PID 강제 종료·원치 않는 예약 작업 재등록/활성화·개발 main으로 운영 소스 자동 교체 금지. R7 초기 저장/D1 게시 성공을 이후 15분 자동 누적 PASS로 확대하지 않는다.

## 21. 테마 추가·자동 갱신 인수인계
- 테마 작업은 `docs/THEME_DATA_OPERATIONS.md`와 `config/theme-data-registry.json`을 따른다.
- 수집기·계산기·게시기·테스트는 GitHub에 저장하고, 실행 PC의 승인 SHA 및 실행 파일 경로를 별도로 기록한다. 채팅 첨부 ZIP이나 임시 폴더만을 유일한 소스로 두지 않는다.
- 원자료는 E:의 승인 데이터 경로에 보존하고 원자료 manifest에 실제 상대 경로·SHA256·출처·수집 시각·관측 기간·가격 모드·스키마를 기록한다. 원자료·키·설정 비밀값은 Git에 올리지 않는다.
- D1 점수, 개인 PC 결과 파일, 원자료, 실행 코드는 서로 대체물이 아니다. 소재 미확인 항목을 경로 추정으로 채우지 않는다.
- 새 테마는 독립 수집→저장→계산→확정/잠정 게시→D1 readback→공개 API/UI와 다음 정규 실행 검증까지 연결해야 운영 완료다. 기존 테마 수집 목록에 자동 포함된다고 가정하지 않는다.
- 경로 검사: `node scripts/pc-writer/theme-data-inventory.mjs`. `UNREGISTERED/MISSING/BLOCKED`를 숨기거나 기존 점수를 최신으로 다시 저장하지 않는다.
- 다른 테마의 실패가 정상 테마의 확정/잠정 게시를 막지 않게 한다. 과거 관측일과 결측을 보존하고 산식·권리 검증을 약화하지 않는다.

## Alpaca 사용 금지 — Owner 결정 (2026-12-02)

- Alpaca 신규 API 호출, 자동 수집, 재시도, 복구, 설치 및 신규 quota 진단을 금지한다. 활성 HTTP 연결 감시에서 제외한다. 과거 원자료·이력은 보존한다.
- 기존 승인 공급자만 유지한다. MarketParquet는 위 유료 연결 정책을 적용하고 폐기된 무료 사용 경로는 복원하지 않는다. 임의 대체 공급자 도입 금지. Main 변경과 실제 PC 반영은 별도 검증한다.

## 22. Core 공유 API 한도 보호

- Core 5분은 **실행 시작 주기**이며 공급자 API 호출 주기가 아니다. 기존 Task/launcher/`local-cycle.lock`/승인 PC source/원자료/D1 계약을 한도 조절 목적으로 변경하지 않는다.
- 승인된 활성 공급자의 실제 한도·원장·재시도·checkpoint 계약만 적용한다. Alpaca의 2026-11-02 Basic quota·원격 헤더 실측·자연 Core 2회 검사 지시는 12/02 사용 금지로 현행 실행에서 제외한다. 새 호출·재연결·quota 진단을 하지 않는다.
- [개정 전 원문 (불변 이력)](https://github.com/ansqhd5774-Choi/zgmini/blob/418346dc06368b3ca965ac992109d5c2a2a820fe/AGENTS.md#L312-L317) 및 기존 `docs/ALPACA_SHARED_QUOTA_R1.md`의 원장·실패/보호 증거는 역사적으로 보존한다. 과거 검사 수치가 현재 공급자 이용권 또는 새로운 전역 완료조건이 아니다.

## Community Chat Browser UI Workflow 폐기 — Owner 결정 2026-12-11 (#2233)
- `.github/workflows/community-chat-browser.yml` (Community Chat Browser UI (Mocked API)) 삭제. 모든 담당자는 해당 Workflow의 자동/수동 실행, 재실행, 재등록, 이름 변경 복원, fixed-workflow-run 및 W06 경유 실행을 금지한다. 이전 W06 성공 이력은 역사 증거만으로 보존하며 해당 Workflow 실행 허용 규정보다 본 결정이 우선한다.
- 사용자 지적: 유료 플러그인 및 반복 장애 이력. 실제 과금 여부와 별개로 폐기 결정 확정. 기존 [Run 48706311470](https://github.com/ansqhd5774-Choi/zgmini/actions/runs/48706311470) 공통 Production 연결 상태 UNVERIFIED/MATCH 불일치 및 #2223 병목 증거 보존. 기존 실행 이력/시험 원본 삭제 금지.
- 금지 Workflow를 신규 필수 Gate 또는 우회 유료 도구로 대체하지 않는다. 기존 승인 무료 PC 검증, 영향 범위 Node.js CI/CodeQL/Secret Scan 등을 사용한다. 별도 승인된 다른 검사와 운영 보호 계약은 유지한다. 관련 [#2233](https://github.com/ansqhd5774-Choi/zgmini/issues/2233).
