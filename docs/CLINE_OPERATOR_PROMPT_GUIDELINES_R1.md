# ZGmini VS Code Cline 운영 및 지시문 작성 표준 지침 (R3 · 2026-12-09)

이 문서는 ZGmini 프로젝트의 다른 작업자(GPT · Codex · Antigravity · 사람 작업자)가 **VS Code Cline(무료 경량 모델 포함)에 작업을 안전하고 효율적으로 위임**하기 위한 표준 운영 지침입니다.
로컬 AI 라우터, PowerShell 5.1 함정 회피, 자가 고도화 플레이북([#2184](https://github.com/ansqhd5774-Choi/zgmini/issues/2184)), 그리고 검수 체크리스트를 구체적으로 규정합니다.

## 완료 범위와 실제 증거 — R3 우선 규칙

- 사용자가 코드·PR까지만 요청하면 그 범위로 완료한다. 실제 장애 복구 또는 끝까지 수행을 요청하면 병합·설치·게시·공개 결과 확인까지 현재 승인 범위에 포함한다. 지시문에 최종 목표, 남은 단계, 단계별 실행 담당과 기존 경로를 적는다.
- 사용자에게 Cline 전 과정을 위임받은 경우 Cline은 현재 사용 가능한 인증 도구와 기존 공식 실행 계약으로 머지·운영 요청·결과 회수·공개 검증을 계속한다. 작업자 이름을 이유로 재승인이나 검수자 전용 인계를 강제하지 않는다. 도구 사용 권한과 실제 업무 승인은 구분한다.
- 소스·PR 작업의 기본은 Draft PR이다. 끝까지 위임된 작업은 실제 전체 diff와 정확한 HEAD의 필수 CI 통과를 확인한 뒤 병합한다. 승인 범위 밖 변경, 강제 머지 또는 보호 우회는 허용하지 않는다.
- 운영 보호 파일·활성 불변 버전·DB·잠금을 직접 편집하는 것은 금지한다. 승인된 운영 변경은 제어 저장소의 최신 운영 정본과 기존 인증·해시·CAS·단회 Claim·백업/복구 경로로 요청한다. 읽기 전용 관측과 해당 정본의 실행 요청은 Cline에도 허용된다. 신규 인프라·추가 Owner 승인을 만들지 않는다.
- 한 도구가 제한되면 기존 인증 CLI 등 유효한 공식 수단을 확인한다. 실제 지원을 가정하거나 제한을 우회하지 않는다. 모든 유효 경로가 막힌 단계만 AUTOMATION_BLOCKED로 남기고 수행 가능한 나머지는 계속한다.

### 증거를 확대하지 않는 완료 기준

| 단계 | 기록할 실제 근거 | 대신할 수 없는 증거 |
| --- | --- | --- |
| 코드·검사 | source HEAD, 실행한 검사·결과 | 검사 통과는 설치 성공이 아님 |
| 병합 | PR 상태와 merge SHA | MERGED는 운영 반영이 아님 |
| 운영 설치 | 기존 요청 영수증·실제 선택 release·대상 파일 확인 | DRY_RUN_PASS는 운영 쓰기/설치 증거가 아님 |
| 실행·게시 | 실행 식별자·완료 시각·게시 및 원격 readback | 설치 등록은 실행·게시 완료가 아님 |
| 공개 결과 | 조회 시각·실제 API의 목표 필드, 필요 시 실제 화면 증거 | HTTP 200·READY·build/deploy 성공만으로 목표 달성을 증명하지 못함 |

해당 작업에 필요한 단계만 적용한다. 이 표를 모든 문서·PR 작업의 새 운영 Gate로 사용하지 않는다. 유효한 기존 증거는 재사용하고 동일 목적 검사를 반복하지 않는다. Native 후보 SHA와 운영 overlay SHA 차이는 정상일 수 있으므로 보호 manifest와 대상 파일을 대조한다.

최종 목표가 미달이면 일부 단계가 성공해도 전체 완료로 보고하지 않는다. 공개 API가 목표와 불일치하면 실제 실행 버전·로컬 결과·게시/readback 중 끊긴 단계만 확인한다. 재현 당시 점 개수에 맞춰 가짜 이력을 만들지 않는다. 잘못된 완료 보고는 확인 사실과 미검증 항목으로 정정한다.

실행이 진행 중이면 원본 요청·Claim·checkpoint를 추적한다. 같은 효과를 재전송하거나 잠금을 삭제하지 않는다. 관찰 timeout은 실제 실패와 구분한다.

최종 보고는 핵심 결과와 함께 단계별 DONE / RUNNING / UNVERIFIED / AUTOMATION_BLOCKED / RUNTIME_FAILED, 마지막 유효 증거, 남은 필수 실행만 짧게 적는다. 모든 영수증을 새로 만들거나 민감정보·원자료를 공개할 필요는 없다.

아래 기본 템플릿의 역할 분담은 코드 전용 위임의 기본값이다. 사용자가 끝까지 위임한 경우 이 R3 규칙과 실제 위임 범위가 우선한다.

---

## 1. 목적 및 적용 대상

- **목적**:
  1. 무료/경량 모델(`gemini-3.5-flash-lite`, `gemini-3.1-flash-lite`, OpenRouter `:free`, Cline `Nemotron 3.5` 등)이 불필요한 파일 탐색·환경 오류로 무료 한도를 낭비하지 않도록 **정확한 좌표와 제약**을 제공합니다.
  2. PC 운영 계약(`ZGMINI*` 필수 Task의 실행 연결, 읽기 전용 데이터, UTF-8 인코딩)을 훼손하지 않으면서 **머지 가능한 PR 단위**로 작업을 완료하게 합니다.
- **적용 대상**: `ansqhd5774-Choi/zgmini` 저장소에 대해 Cline으로 코드 수정·테스트·PR 생성 또는 읽기 전용 전수 점검을 지시하는 모든 작업자.

---

## 2. VS Code PowerShell vs VS Code Cline 역할 분담

아래는 위임 역할 기준이다. 검수자는 사용자의 기존 승인 범위를 끝까지 수행하며 단발 명령·운영 검증을 사용자에게 떠넘기지 않는다. 새 역할 분리 때문에 이미 승인된 A/B 업무의 인간 재승인을 요구하지 않는다.

작업 전 **"이 일을 PowerShell에 붙여넣을지, Cline에 시킬지"** 를 명확히 구분해야 무료 한도 낭비·환각·인코딩 사고를 모두 막을 수 있습니다.

### 2.1 한눈에 보는 선택 기준표
| 실행 주체 | 적합한 작업 (언제 쓰나) | 대표적인 작업 예시 | 핵심 장점 |
|---|---|---|---|
| **VS Code PowerShell 직접 실행** | **결정론적·단발성 명령** (AI 추론 불필요) | • `gh pr checks` / `gh pr diff` / `gh issue view` 등 GitHub 조회<br>• Native A / Writer B `pc-job` SHA256 해시 계산·JSON 생성·API 제출<br>• `zg-status.ps1`, `zg-report.ps1`, `zg-pack.ps1`, `zg-learn.ps1` 실행<br>• `core.sqlite` 읽기 전용 `SELECT` 점검, 백테스트 Python 스크립트 실행<br>• `http://127.0.0.1:4141/health` 라우터 상태 확인, 단발 `tsc` / `node --test` | 추가 AI 추론 없이 실행 결과 직접 확인 |
| **VS Code Cline 에이전트 위임** | **코드 맥락 이해·편집·수정 루프·PR 생성** | • `.ts`/`.tsx`/`.mjs` 버그 수정 및 UI·차트·산식 기능 구현 (`replace_in_file` / `write_to_file`)<br>• 변경 사항에 맞춘 회귀/단위 테스트 추가 및 기존 테스트 정규식 동기화<br>• `tsc` + `node --test` + `eslint` 실패 시 원인 파악 후 자동 재수정<br>• 브랜치 생성, 커밋·푸시, `gh pr create` + `gh pr checks --watch` | **대용량 코드 문맥 처리** 및 다중 파일 편집/테스트 자동 반복 |

### 2.2 잘못 배정했을 때의 실제 장애 사례 (안티패턴)
1. **PowerShell에 소스 파일 수정을 맡긴 경우 → CP949 깨짐 장애**
   - *사례 (PR `#2181`)*: PowerShell `Set-Content` / `Out-File` / `>`로 `.tsx`/`.test.mjs`를 저장하면서 UTF-8 한글과 `—` 기호가 `??`·`?`로 손상되어 CI가 실패했습니다.
   - *원칙*: **코드·테스트 파일 편집은 무조건 Cline `replace_in_file` / `write_to_file` 전용**으로 처리합니다.
2. **Cline(경량 모델)에 단발 조회·해시·`pc-job` 제출을 맡긴 경우 → 환각·한도 낭비**
   - *사례*: Cline 경량 모델에 SQLite 전수 점검이나 `pc-job` JSON 제출·대기 작업을 맡겼을 때, 실행하지 않은 값을 추정해 표로 만들거나(`UNVERIFIED` 누락) `curl`/PS 문법 오류로 무료 20 RPD를 빠르게 소진했습니다.
   - *원칙*: **정해진 스크립트 실행, SHA256 계산, GitHub API 단발 제출, 읽기 전용 상태 확인은 PowerShell에 그대로 실행**하고 출력만 확인합니다.

### 2.3 표준 3단 분업 흐름
```text
1) 상위 작업자 / 검수자
   └─ 문제 진단, 정확한 파일·함수 좌표 특정, 템플릿으로 지시문 작성
2) VS Code Cline (코드·테스트 담당)        │  VS Code PowerShell (실행·제출·점검 담당)
   └─ replace_in_file로 구현·테스트·PR 생성 │  └─ zg-pack / 백테스트 / pc-job / API 제출
3) 검수자 최종 감사 (머지 직전)
   └─ VS Code PowerShell(또는 검수자)에서 `gh pr checks` + `gh pr diff` 확인 후 기존 승인 범위에서 머지
```

---

## 3. 고정 실행 환경 및 절대 금지 구역

### 3.1 표준 경로 및 바이너리
| 구분 | 정확한 경로 / 값 | 비고 |
|---|---|---|
| 편집 가능 저장소 (유일) | `E:\ZGmini\VScode\zgmini` | 작업 브랜치를 `main` 최신 기준으로 생성 후 편집 |
| Node.js 바이너리 | `E:\ZGmini\runtime\node.exe` | 시스템 PATH(`C:\nvm4w` 등) 대신 명시 경로 사용 권장 |
| GitHub CLI | `C:\Program Files\GitHub CLI\gh.exe` | 대상 레포: `ansqhd5774-Choi/zgmini`, `ansqhd5774-Choi/zgmini-pc-control` |
| SQLite (읽기 전용) | `E:\ZGmini\data\pc-writer\storage\core.sqlite` | `SELECT` 조회만 허용, 쓰기 금지 |
| PC-writer / SEC 스냅샷 (읽기 전용) | `E:\ZGmini\data\pc-writer\config.json`, `sec-shared-reservations.json`, `ionq-submissions-intake\CIK0001824920.json` | 수정 금지 |
| PC-control 영수증 (읽기 전용) | `E:\ZGmini\automation\pc-control\reports\`, `E:\ZGmini\automation\pc-control\ledger\` | 확인 전용 |
| Cline 원샷 헬퍼 | `E:\ZGmini\VScode\tools\zg-pack.ps1`, `zg-status.ps1`, `zg-report.ps1`, `zg-issue.ps1`, `zg-learn.ps1` | 탐색 턴 절약용 |

### 3.2 절대 금지 사항 (위반 시 즉시 중단)
1. **수정 금지 경로**: `E:\ZGmini\projects\zgmini-pc-control`, `E:\ZGmini\projects\core-releases\*`, `E:\ZGmini\data\pc-writer\*` 는 어떠한 경우에도 직접 생성·수정·삭제하지 않습니다.
2. **Task 보호 범위**: Cline은 운영 Task를 생성·변경하지 않는다. 필수 공급자 Task의 누락·실행 설정 변경·중복은 검증하되 무관한 Task 추가나 전체 개수 차이를 전역 장애로 판정하지 않는다. 정확히 7개여야 한다는 과거 설명은 폐기한다. 새 보조 작업의 명명 권고와 공급자 집계의 실행 조건을 혼동하지 않는다. [운영 반영 정본](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/main/docs/operations/functional-provider-health-1980.md) 및 병합된 PR #2175를 따른다.
3. **가짜 데이터/추정 보고 금지**: 관측 결측을 임의 수치로 채우거나 보간하지 않습니다. 또한 실행 결과(`exit code 0`)를 직접 확인하지 않고 `PASS`/`SUCCEEDED`/`COMPLETE`를 단정하지 않습니다.
4. **런타임 SEC 직접 HTTP 요청 금지**: SEC 공시 UI/어댑터는 PC가 검증·저장한 로컬 intake 스냅샷만 소비합니다.
5. **시크릿 출력/커밋 금지**: API 키(`AQ.`, `gsk_`, `sk-or-v1-`, `AIza` 등)나 토큰을 터미널 로그, PR 본문, 플레이북에 절대 출력·커밋하지 않습니다.
6. **병합·운영 범위**: 코드 전용 위임은 Draft PR에서 인계한다. 끝까지 위임된 경우 실제 diff·정확한 HEAD의 CI를 확인하고 기존 승인 범위의 병합·공식 운영 요청·검증까지 수행한다. 무조건 자동 머지하거나 보호를 우회하지 않는다.

---

## 4. 무료 AI 라우터 및 Cline 연결 설정

모델·한도 목록은 설정 시점의 참고값이다. 이번 지침 정정으로 라우터·계정·모델을 재설정하지 않는다. 해당 환경 변경이 실제 작업 범위일 때만 기존 상태 조회로 확인한다.

### 4.1 로컬 무료 자동 폴백 라우터 (`VSCode-AI-Router`)
- **동작 스크립트**: `E:\ZGmini\VScode\tools\zg-ai-router.mjs` (기동: `start-ai-router.vbs`)
- **Cline API 설정**:
  - **API Provider**: `OpenAI Compatible`
  - **Base URL**: `http://127.0.0.1:4141/v1`
  - **API Key**: 임의 문자열 (실제 키는 로컬 YAML/환경변수에서 라우터가 주입)
  - **Model ID**: `auto-free`
- **상태 확인 명령**:
  ```powershell
  Invoke-RestMethod -Uri 'http://127.0.0.1:4141/health' | ConvertTo-Json -Depth 4
  ```
- **모델 폴백 순서 (`POOL=11`)**:
  1. **Gemini (5종)**: `gemini-3.6-flash` → `gemini-3.5-flash` → `gemini-3-flash-preview` → `gemini-3.5-flash-lite` → `gemini-3.1-flash-lite` *(구글 AI 스튜디오 무료 티어, 17:00 KST 리셋)*
  2. **OpenRouter `:free` (3종)**: `nvidia/nemotron-3-ultra-550b-a55b:free` → `google/gemma-4-31b-it:free` → `openrouter/free` *(09:00 KST 리셋)*
  3. **Groq (2종, `<= 24KB` 페이로드)**: `openai/gpt-oss-120b` → `qwen/qwen3.8-27b`
  4. **로컬 Ollama (`<= 48KB` 페이로드)**: `qwen3:8b` (`keep_alive: '3m'`)
- **Gemini 3.x `thought_signature` 자동 복원**:
  - OpenAI 호환 클라이언트가 멀티턴 `tool_calls`에서 `extra_content.google.thought_signature`를 누락해도, 라우터가 응답에서 서명을 최대 500개 캐시·재주입(미보유 시 `skip_thought_signature_validator` 주입)하여 `HTTP 400`을 차단합니다.
  - RPM 초과(`429` 비-일간) 시 18초 쿨다운 후 자동 재시도(최대 3패스)합니다.

### 4.2 대안 모델 전환 기준
- **Cline 무료 탭 (`Cline Usage-Billing`)**: `Nemotron 3.5 Super VL` / `Nemotron 3.5 Lightning Free` (긴 컨텍스트 작업 시 활용, 단 Hallucination 검수 필수).
- **Google Gemini 네이티브 프로바이더**: `auto-free` 장애 점검이 필요할 때 Cline 설정에서 `API Provider: Google Gemini`, `Model: gemini-3.5-flash-lite`로 전환 가능.

---

## 5. 지시문 작성 7대 필수 원칙

이 절은 **지시문 작성자의 책임**이다. 아래 판단을 비워 둔 채 경량 모델에 광범위한 조사를 넘기지 않는다. 실제 필요한 항목만 지정하며 무관한 점검을 새 선행조건으로 만들지 않는다.

1. **작업 모드·경로·브랜치 지정**
   - 새 작업인지 기존 PR 보완인지 먼저 명시한다. 처음에는 git status --short와 현재 브랜치를 확인하고 사용자 변경을 보존한다.
   - 새 작업만 최신 main에서 codex/ 브랜치를 만든다. 기존 PR 보완은 같은 브랜치·PR을 유지하며 main 전환·초기화·재생성을 지시하지 않는다.
   - stash/reset/clean/rebase/강제 push를 지시하지 않는다. 충돌은 해당 파일 범위로 한정한다.
2. **작성자가 증상·실제 증거·정확한 좌표 확인**
   - 화면 증상과 API·저장 자료의 최초/최종 날짜·개수 등 확인한 사실을 분리한다. 미확인은 UNVERIFIED로 남긴다.
   - 파일 경로·함수·확인한 줄 위치·참조 구현·테스트를 제공한다. 최신 source의 줄 위치는 함수명으로 재확인한다.
   - 단발 API/DB 조회·해시·운영 요청 조립은 실제 위임된 실행 담당자가 기존 공식 도구로 수행하고 필요한 결과만 전달한다. 비밀정보·전체 원자료는 넘기지 않는다.
3. **과거 정상 코드·보호 조건의 목적 확인**
   - 기존 성공 PR·커밋과 회귀 도입 diff를 먼저 비교하여 재사용할 부분을 지정한다. 과거 source를 현재 정본으로 취급하거나 커밋 전체를 되돌리지 않는다.
   - 예: 현재 산식의 수치 비교와 과거 게시 곡선 보존은 다른 목적이다. 어떤 자료를 어떤 경로로 허용할지 작성자가 정한다.
   - 판정 기준이 부족하면 작성자가 필요한 증거를 보완한다. Cline에 서로 모순되는 요구를 넘긴 뒤 중단 책임을 전가하지 않는다.
4. **편집·PowerShell 규칙과 실패 확인**
   - Cline은 replace_in_file/write_to_file로 UTF-8 소스·테스트를 편집한다. PowerShell Set-Content/Out-File/>로 덮어쓰지 않는다.
   - PS 5.1 호환 명령을 사용하고 각 외부 명령 직후 $LASTEXITCODE를 확인한다. 세미콜론 연결만으로 전체 명령 성공을 단정하지 않는다.
   - 이미 설치된 Node/TypeScript/ESLint를 사용한다. 단순 검증을 위해 새 패키지를 설치하지 않는다.
5. **수정 전 실패·수정 후 성공을 검증하는 테스트**
   - 필요한 수정 범위에 맞는 결과 기반 회귀 fixture와 기대값을 명시한다. 버그 수정 요청을 기존 테스트 통과·조사만으로 완료 처리하지 않는다.
   - 유효한 긴 이력 보존과 부적격 자료 제외처럼 허용/거부 양쪽을 검사한다. 최신 값 우선순위·입력 불변 등 영향을 받는 계약도 검증한다.
   - 소스 문자열 assertion은 보조다. 문자열만 바꾸거나 테스트에 운영 로직을 복제해서 통과시키지 않는다. 기존 검증을 삭제·완화하여 맞추지 않는다.
   - 분기·fallback·배열 병합을 추가할 때 기존 출처·게시 적격성 검증이 모든 진입 경로에 적용되는지 확인한다. READY나 저장 사실만으로 적격성을 인정하지 않는다.
6. **검증·PR·운영 완료 분리**
   - 영향 있는 테스트·필요 시 tsc/ESLint 및 현재 PR HEAD의 CI를 지정한다. 문서 변경에 소스·운영 검사를 새로 강제하지 않는다.
   - 코드 전용 위임은 Draft PR·CI까지 보고한다. 끝까지 위임된 담당자는 diff·누락 테스트·현재 HEAD를 확인하고 승인된 머지·설치·실제 검증을 이어서 수행한다.
   - 동일 source·의존성·설정·환경의 유효한 증거는 재사용하며 재사용 사실을 밝힌다. 완료된 Production/수동 검증을 도구 제약만으로 취소하지 않는다.
7. **단일 목적·기존 PR 보완·제한된 BLOCKER**
   - 하나의 지시문에 한 목적만 둔다. 검수 지적은 같은 PR에 반영하고 설명은 base 대비 전체 diff로 갱신한다.
   - 실제 목표를 막는 문제만 해당 범위의 BLOCKER다. AUTOMATION_BLOCKED와 RUNTIME_FAILED를 구분하고 수행 가능한 작업은 계속한다.
   - 새 증거·환경 변화 없이 같은 실패 명령이나 소비된 requestId를 재실행하지 않는다. 정정한 새 효과는 기존 계약 검증 후 제출한다.

---

## 6. 표준 지시문 복붙 템플릿

자리표시는 작성자가 실제 좌표·검증 명령으로 채운다. 미확인 원인이나 실행하지 않은 결과를 채워 넣지 않는다.

### 템플릿 A: 신규 코드 수정·회귀 테스트·Draft PR

~~~text
작업 디렉터리: E:\ZGmini\VScode\zgmini
작업 모드: 신규 / 대상 저장소·브랜치: <확인한 값>
완료 범위: <코드·PR 전용 또는 실제 복구까지> / 단계별 담당·기존 운영 정본: <실제 값>

[사전 규칙]
- AGENTS.md 및 INDEX.md에서 관련 플레이북 1개만 읽는다.
- replace_in_file/write_to_file 전용, UTF-8 보존, PS 5.1 명령 사용.
- 사용자 수정·미추적 파일 보존. 보호 파일 직접 편집 금지. 운영 요청·배포는 위임된 완료 범위와 기존 공식 경로를 따른다.

[목표·확인 사실]
- 증상·실제 데이터 범위: <확인한 날짜·개수·상태와 근거>
- 미확인 사항: <있으면 명시>
- 과거 정상 구현 / 회귀 diff: <PR·커밋과 확인한 동작>
- 이번 수정의 허용/거부 기준: <서로 다른 보호 목적과 각 범위>

[정확한 범위]
- 수정: <파일·함수·확인한 줄 위치>
- 재사용 참조: <공용 함수·기존 정상 코드>
- 테스트: <fixture·기대 결과·테스트 경로>
- 금지: <무관한 변경·직접 운영 쓰기·산식 변경 등 해당 범위>

[실행]
1. git status --short / 현재 브랜치와 대상 파일 충돌 확인.
2. 신규 작업에 한해 main 최신화 후 지정 codex/ 브랜치 생성. 명령 실패 시 다음 명령 진행 금지.
3. 최소 수정과 허용/거부 양쪽 결과 기반 회귀 테스트를 구현한다.
4. 아래 검증 명령을 실행하고 실패 원인을 수정한다.
5. git diff로 범위·인코딩 확인, 해당 파일만 git add, 한국어 커밋·push.
6. gh pr create --draft 및 정확 HEAD의 gh pr checks <번호> --watch 결과 확인. 코드 전용이면 인계하고, 실제 복구까지 위임됐으면 R3에 따라 병합·운영 반영·공개 결과 확인을 계속한다.

[검증 — 작성자가 영향 있는 명령만 선택]
& 'E:\ZGmini\runtime\node.exe' ./node_modules/typescript/bin/tsc --noEmit; if ($LASTEXITCODE -ne 0) { throw 'TYPECHECK_FAILED' }; & 'E:\ZGmini\runtime\node.exe' --test <관련 테스트>; if ($LASTEXITCODE -ne 0) { throw 'TEST_FAILED' }; & 'E:\ZGmini\runtime\node.exe' ./node_modules/eslint/bin/eslint.js <수정 소스>; if ($LASTEXITCODE -ne 0) { throw 'LINT_FAILED' }

[보고]
원인·수정 파일·허용/거부 fixture 결과·실제 테스트/CI·PR URL/HEAD만 간결하게 보고한다.
설치·배포·공개 API·실제 화면은 미실행이면 미실행으로 인계한다.
~~~

### 템플릿 B: 기존 PR 검수 지적 보완

~~~text
작업 모드: 기존 PR 보완
경로: E:\ZGmini\VScode\zgmini
PR / 브랜치 / 검수 HEAD: <실제 값>
목표: <실제 diff에서 확인한 결함 한 가지>

- 최신 HEAD와 검수 HEAD 차이를 확인한다. 기존 미커밋 작업을 보존한다.
- 같은 브랜치·PR에 보완한다. main 전환·새 브랜치·PR 재생성·이력 재작성 금지.
- 파일·함수: <정확한 수정·참조·테스트 경로>
- 통과해야 할 사례: <정상 복원·보존 결과>
- 거부해야 할 사례: <부적격 자료·우회 경로>
- 유지할 보호: <계산/출처/게시 조건을 구분해 명시>
- 기존 시험 통과와 문자열 assertion 정정만으로 완료하지 않는다.
- 영향 있는 검증을 실패 확인과 함께 실행하고 같은 브랜치에 일반 push한다.
- PR 설명은 전체 diff에 맞춰 갱신하고 Draft로 유지한다.
- 최신 HEAD의 gh pr checks <번호> --watch를 확인한다. 코드 전용이면 인계하고, 끝까지 위임됐으면 기존 공식 경로로 남은 운영 단계까지 계속한다.
- 보고: 변경·결과 기반 테스트·HEAD/CI·PR 링크·운영 미실행 항목.
~~~

### 템플릿 C: 조사만 요청하는 경우

정해진 API·SQLite 조회·스크립트 실행은 실제 위임된 실행 담당자가 PowerShell/공식 도구로 수행한다. Cline에 소스 해석이 필요할 때만 확인한 출력과 제한된 파일·함수·질문을 전달한다. 조사 완료는 코드 수정·운영 복구 완료와 구분한다. 원문 전체 대신 필요한 비민감 필드와 실행 근거를 전달한다.

---

## 7. 전역 규칙·플레이북 정본

- [짧은 전역 규칙 정본](CLINE_GLOBAL_RULES.md)을 로컬 C:\Users\c06\Documents\Cline\Rules\zgmini-rules.md에 반영한다. 전체 절차를 전역 파일에 중복하지 않는다.
- 관련 플레이북은 E:\ZGmini\VScode\tools\playbooks\INDEX.md에서 1개만 선택한다. 단발 상태 확인·전체 파일 탐색을 매번 강제하지 않는다.
- 성공 사례 자동 누적은 기존 zg-learn.ps1 / VSCode-Playbook-Sync 경로를 유지한다. CI PASS + MERGED는 코드·병합 성공 사례이며 운영 복구 성공으로 확대하지 않는다. 운영 성공은 실제 게시·공개 결과 증거가 있는 범위에서만 기록한다. 기존 자동 누적기는 이번 문서 변경 범위에서 수정하지 않는다. 실패·미확인은 사건 기록에 남긴다.
- 각 플레이북은 100줄 이내로 유지한다. 이번 지침 수정 때문에 라우터·Task·동기화 예약을 재설치하거나 재구성하지 않는다.
- Task 전체가 정확히 7개여야 한다는 과거 문구는 source/운영 정본과 충돌하므로 재사용하지 않는다. 코드·문서·로컬 사본이 다르면 최신 확인 근거를 기록하고 관련 문구만 정정한다.
- 진행 중 작업의 목표·수정 범위를 소급 확대하지 않는다. 지침 수정은 별도 PR로 분리하고 활성 작업 브랜치의 코드·미커밋 변경은 건드리지 않는다.

---

## 8. 검수자 확인 및 종료 기준

1. **현재 diff·HEAD**: 실제 base 대비 전체 변경과 CI HEAD를 확인한다. 보고서의 Draft·파일 수·테스트 수·배포 상태를 그대로 믿지 않는다.
2. **회귀 검증**: 버그가 재현되는 입력과 수정 후 기대 결과가 있는지 확인한다. 기존 테스트 PASS만으로 새 동작·이력 복구를 인정하지 않는다.
3. **우회 경로**: 새 배열·fallback·병합이 기존 출처·게시 검증을 빠져나가지 않는지 확인한다. 산식 비교 보호와 역사 보존을 목적별로 검토한다.
4. **범위·인코딩**: 사용자 변경, 금지 경로, 원자료·산식·시크릿 미변경 및 UTF-8 보존을 확인한다. '?' 글자 자체만으로 손상이라고 단정하지 않는다.
5. **운영 영향**: 소스·문서 작업이면 무관한 Task/DB 전수 점검은 N/A다. 실제 운영 효과가 있으면 기존 인증·CAS·단회 Claim·백업·복구 계약으로 검증하고 승인된 후속 실행을 수행한다.
6. **증거 재사용**: 관련 source·입력·설정·환경이 바뀌지 않은 유효 증거는 재사용한다. 도구 접근 실패를 완료된 Production 결과의 실패로 바꾸지 않는다.
7. **완료 보고**: 원인 조사 / 코드·테스트·PR / 머지 / 설치·배포 / 실제 데이터·화면 확인을 각각 구분한다. 조사나 코드 준비만 끝나면 운영 문제 해결 완료라고 보고하지 않는다.

판단이나 모순된 지시가 원인이라면 지시문 작성자가 보완한다. Cline이 지시대로 수행했으면 작성자의 오류를 Cline 실행 실패로 전가하지 않는다. 새 승인·새 인프라·무관한 전수 검증을 추가해 진행을 막지 않는다.
