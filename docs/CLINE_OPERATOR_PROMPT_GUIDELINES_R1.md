# ZGmini VS Code Cline 운영 및 지시문 작성 표준 지침 (R1)

이 문서는 ZGmini 프로젝트의 다른 작업자(GPT · Codex · Antigravity · 사람 작업자)가 **VS Code Cline(무료 경량 모델 포함)에 작업을 안전하고 효율적으로 위임**하기 위한 표준 운영 지침입니다.
로컬 AI 라우터, PowerShell 5.1 함정 회피, 자가 고도화 플레이북([#2184](https://github.com/ansqhd5774-Choi/zgmini/issues/2184)), 그리고 검수 체크리스트를 구체적으로 규정합니다.

---

## 1. 목적 및 적용 대상

- **목적**:
  1. 무료/경량 모델(`gemini-3.5-flash-lite`, `gemini-3.1-flash-lite`, OpenRouter `:free`, Cline `Nemotron 3.5` 등)이 불필요한 파일 탐색·환경 오류로 무료 한도를 낭비하지 않도록 **정확한 좌표와 제약**을 제공합니다.
  2. PC 운영 계약(`ZGMINI*` 스케줄 작업 7개, 읽기 전용 데이터, UTF-8 인코딩)을 훼손하지 않으면서 **머지 가능한 PR 단위**로 작업을 완료하게 합니다.
- **적용 대상**: `ansqhd5774-Choi/zgmini` 저장소에 대해 Cline으로 코드 수정·테스트·PR 생성 또는 읽기 전용 전수 점검을 지시하는 모든 작업자.

---

## 2. VS Code PowerShell vs VS Code Cline 역할 분담

작업 전 **"이 일을 PowerShell에 붙여넣을지, Cline에 시킬지"** 를 명확히 구분해야 무료 한도 낭비·환각·인코딩 사고를 모두 막을 수 있습니다.

### 2.1 한눈에 보는 선택 기준표
| 실행 주체 | 적합한 작업 (언제 쓰나) | 대표적인 작업 예시 | 핵심 장점 |
|---|---|---|---|
| **VS Code PowerShell 직접 실행** | **결정론적·단발성 명령** (AI 추론 불필요) | • `gh pr checks` / `gh pr diff` / `gh issue view` 등 GitHub 조회<br>• Native A / Writer B `pc-job` SHA256 해시 계산·JSON 생성·API 제출<br>• `zg-status.ps1`, `zg-report.ps1`, `zg-pack.ps1`, `zg-learn.ps1` 실행<br>• `core.sqlite` 읽기 전용 `SELECT` 점검, 백테스트 Python 스크립트 실행<br>• `http://127.0.0.1:4141/health` 라우터 상태 확인, 단발 `tsc` / `node --test` | **무료 API RPD 0 소모**, 환각/추정 0%, 즉시 정확한 원문 출력 |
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
   └─ VS Code PowerShell(또는 검수자)에서 `gh pr checks` + `gh pr diff` 직접 확인 후 수동 머지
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
2. **Windows Scheduled Task 명명 제한**: `ZGMINI*` 접두사로 새 스케줄 작업을 등록하거나 기존 7개 기준 작업을 변경하지 않습니다. (`functional-provider-runtime.mjs`가 활성 `ZGMINI*` 작업 개수가 정확히 `7`인지 검증하며, 어기면 `INVENTORY_UNVERIFIED` 장애가 발생합니다.) 보조 작업은 반드시 `VSCode-*` 접두사(예: `VSCode-AI-Router`, `VSCode-Playbook-Sync`)를 사용합니다.
3. **가짜 데이터/추정 보고 금지**: 관측 결측을 임의 수치로 채우거나 보간하지 않습니다. 또한 실행 결과(`exit code 0`)를 직접 확인하지 않고 `PASS`/`SUCCEEDED`/`COMPLETE`를 단정하지 않습니다.
4. **런타임 SEC 직접 HTTP 요청 금지**: SEC 공시 UI/어댑터는 PC가 검증·저장한 로컬 intake 스냅샷만 소비합니다.
5. **시크릿 출력/커밋 금지**: API 키(`AQ.`, `gsk_`, `sk-or-v1-`, `AIza` 등)나 토큰을 터미널 로그, PR 본문, 플레이북에 절대 출력·커밋하지 않습니다.
6. **PR 자동 머지 금지**: Cline은 PR 생성 및 `gh pr checks <번호> --watch` 확인까지만 수행하며, 머지는 검수자 감사 후 수동으로 진행합니다.

---

## 4. 무료 AI 라우터 및 Cline 연결 설정

### 3.1 로컬 무료 자동 폴백 라우터 (`VSCode-AI-Router`)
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

### 3.2 대안 모델 전환 기준
- **Cline 무료 탭 (`Cline Usage-Billing`)**: `Nemotron 3.5 Super VL` / `Nemotron 3.5 Lightning Free` (긴 컨텍스트 작업 시 활용, 단 Hallucination 검수 필수).
- **Google Gemini 네이티브 프로바이더**: `auto-free` 장애 점검이 필요할 때 Cline 설정에서 `API Provider: Google Gemini`, `Model: gemini-3.5-flash-lite`로 전환 가능.

---

## 5. 지시문 작성 7대 필수 원칙

다른 작업자가 Cline에 프롬프트를 전달할 때는 아래 7가지를 반드시 명시합니다.

1. **작업 디렉터리와 브랜치 고정**:
   - 시작 경로(`E:\ZGmini\VScode\zgmini`)와 `git checkout main; git pull origin main; git checkout -b <타입>/<작업명>-<이슈번호>` 를 첫 줄에 지정합니다.
2. **읽고 고칠 정확한 파일·함수 좌표 제공**:
   - 경량 모델이 `search_files`/`Get-ChildItem`으로 10턴씩 헤매지 않도록 대상 파일 경로·함수명·줄 번호(예: `components/dashboard-summary-chart.tsx`의 `timeScaledTrend`, `summaryAxisConfig`)를 직접 적어줍니다.
3. **기존 공용 패턴 파일 참조 명시**:
   - 관련 테스트 파일과 기존 기준 구현(예: `lib/chart-time-window-r1.mjs`)을 지시문에 함께 명시해 임의 재구현을 막습니다.
4. **`replace_in_file` / `write_to_file` 전용 (CP949 깨짐 원천 차단)**:
   - **실제 장애 사례 (PR #2181)**: Cline이 PowerShell `Set-Content`로 `.tsx`/`.test.mjs`를 덮어써 CP949로 인코딩되면서 한글 UI 라벨과 `—` 기호가 `??`·`?`로 깨져 CI가 실패했습니다.
   - 지시문에 **"PowerShell `Set-Content`, `Out-File`, `>`로 소스·테스트 파일을 절대 수정하지 말고 반드시 Cline `replace_in_file` 도구만 사용하라"** 고 못 박습니다.
5. **PowerShell 5.1 호환 문법 강제**:
   - 금지: `&&`, `||`, `dir /s /b`, `curl`, `cat << EOF`, `grep`, `head`, `tail`, `sed`, `python`, `python3`, `python -c`.
   - 대체: `;`, `Get-ChildItem`, `Select-String`, `Invoke-RestMethod`, `& 'E:\ZGmini\runtime\node.exe'`, `gh ... --body-file <UTF8-No-BOM-파일>`.
6. **일괄 검증 명령과 CI 감시 명시**:
   - `tsc --noEmit`, 관련 `node --test ...`, 필요 시 `eslint`를 세미콜론(`;`) 1줄 명령으로 제공하고, 푸시 후 반드시 `gh pr checks <번호> --watch`로 CI 전체 통과를 확인하게 합니다.
7. **1 PR = 1 목적 원칙 및 범위 분리**:
   - 하나의 프롬프트에는 하나의 명확한 목표만 넣고, 관련 없는 리팩터링·문구 변경을 금지합니다.

---

## 6. 표준 지시문 복붙 템플릿

### 템플릿 A: 코드 수정 + 단위 테스트 + PR 생성용

```text
작업 디렉터리: E:\ZGmini\VScode\zgmini

[사전 규칙]
- 작업 시작 전 `E:\ZGmini\VScode\tools\playbooks\INDEX.md`에서 관련 주제 플레이북 1개만 먼저 읽어.
- 소스/테스트 수정은 반드시 Cline `replace_in_file` 또는 `write_to_file`만 사용해. (PowerShell `Set-Content`, `Out-File`, `>` 사용 절대 금지 — UTF-8 한글 깨짐 방지)
- PowerShell 5.1에서는 `;`만 사용하고 `&&`, `dir /s /b`, `curl`, `grep`, `python3 -c`를 쓰지 마.

[목적 — #<이슈번호> <한 줄 요약>]
- 문제: <현재 증상과 원인>
- 해결: <원하는 정확한 동작>

[작업 단계]
1. `git checkout main; git pull origin main; git checkout -b <fix|feat>/<브랜치명>` 실행.
2. 아래 파일만 읽어 기존 계약을 확인해:
   - `<기준 파일 경로 1>`
   - `<수정 대상 파일 경로 2>`
   - `<관련 테스트 파일 경로 3>`
3. 절대 금지:
   - 가짜 관측값/과거 데이터 생성·보간 금지
   - `E:\ZGmini\projects\zgmini-pc-control`, `E:\ZGmini\projects\core-releases\*`, `E:\ZGmini\data\pc-writer\*` 접촉 금지
   - 런타임 SEC 직접 HTTP 요청 추가 금지
   - 범위 외 파일·문구·산식 임의 변경 금지
4. 수정 및 테스트 보완 후 아래 검증을 1줄로 실행해 모두 PASS 확인:
   `& 'E:\ZGmini\runtime\node.exe' ./node_modules/typescript/bin/tsc --noEmit; & 'E:\ZGmini\runtime\node.exe' --test <테스트파일들>; npx eslint <수정파일들>`
5. `git diff`로 한글/특수문자(`—`) 깨짐이 없는지 확인 후 커밋·푸시하고, `gh pr create`로 PR(#<이슈번호> 연결, **자동 머지 금지**)을 생성한 뒤 `gh pr checks <PR번호> --watch` 결과를 보고해.
```

### 템플릿 B: 읽기 전용 조사 / 전수 점검용 (환각 방지)

```text
작업 디렉터리: E:\ZGmini\VScode\zgmini (읽기 전용 조사 — 코드·DB·Task 절대 수정 금지)

[출력 원칙]
- 실제 실행한 명령과 파일/SQLite 조회 결과에 없는 수치·상태·파일명을 절대 추정하거나 채우지 마.
- 확인되지 않은 항목은 반드시 `UNVERIFIED` 또는 `확인 불가`로 표기하고, 실행한 명령어와 원문 출력을 근거로 함께 보고해.

[점검 항목]
1. 원샷 진단 실행:
   `& 'E:\ZGmini\VScode\tools\zg-pack.ps1' -Area <ionq|sec|repo>`
   (또는 필요한 읽기 전용 PowerShell / Node 조회 명령 1줄)
2. 아래 항목만 사실 기반 표로 정리해 보고해:
   - <점검 항목 1>
   - <점검 항목 2>
   - 차단 원인 및 권장 후속 PR 범위 (필요 시)
```

---

## 7. 자가 고도화 플레이북(Procedural Memory) 연동 (`#2184`)

Cline이 과거 성공 사례와 실수 방지 패턴을 학습해 회차가 쌓일수록 정확해지고 턴 소모를 줄이도록 아래 2단 메모리가 구축되어 있습니다.

1. **상시 글로벌 룰 (`~2.7KB` 고정)**: `C:\Users\c06\Documents\Cline\Rules\zgmini-rules.md`
   - 모든 작업에 공통 적용되는 경로, PowerShell 5.1 규칙, `Set-Content` 금지, 환각 금지 및 플레이북 참조 지침 유지.
2. **온디맨드 플레이북**: `E:\ZGmini\VScode\tools\playbooks\`
   - `INDEX.md`: 주제별 1줄 목차 (Cline은 매 작업 시작 시 **해당 주제 파일 단 1개만** 읽어 토큰 폭증을 막음).
   - `chart-calendar-axis.md`, `market-score-formula.md`, `sec-filing-ui.md`, `pc-ops-and-router.md`.
   - **오염·비대화 방지 원칙**: `CI PASS + MERGED` PR만 기록, 실패·추정 경로 기록 금지, 파일당 100줄 이하 압축 유지.
3. **완전 자동 누적 (`VSCode-Playbook-Sync`)**:
   - **머지 게이트 로거**: `E:\ZGmini\VScode\tools\zg-learn.ps1 -Pr <번호> -Topic <주제> -Lesson "<교훈>"` (`OPEN` PR은 `BLOCKED` 거부).
   - **자동 동기화 스케줄러**: `VSCode-Playbook-Sync` (`run-playbook-sync.vbs` → `zg-playbook-sync.ps1`)가 로그온 시 및 **30분 주기 무창 실행**으로 새로 머지된 PR을 감지해 주제별로 자동 누적합니다.

---

## 8. 완료 보고 후 검수자(Audit) 필수 체크리스트

경량 모델은 간혹 성공을 단정하거나 인코딩·회귀 테스트를 빠뜨릴 수 있으므로, **PR 머지 전 검수자는 반드시 아래 5가지를 직접 확인**합니다.

1. **CI 상태 직접 확인**: `gh pr checks <PR번호> -R ansqhd5774-Choi/zgmini` 실행 결과가 모두 `pass`인지 확인 (하나라도 `fail`/`pending`이면 머지 금지).
2. **Diff 직접 열람**: `gh pr diff <PR번호> -R ansqhd5774-Choi/zgmini`에서 의도한 줄만 바뀌었는지 확인.
3. **UTF-8 한글/특수문자 깨짐 검사**: diff 내에 `?`, `??` 같은 CP949 깨짐 흔적이 없는지 확인.
4. **문자열 정규식 회귀 테스트 확인**: 구현 코드를 바꿨을 때 기존 소스 문자열을 정규식으로 검증하는 테스트(`tests/*.test.mjs`)까지 함께 통과했는지 확인.
5. **금지 구역 및 무결성 확인**: `zgmini-pc-control`, `core-releases`, `data\pc-writer` 미접촉 여부, 활성 `ZGMINI*` Windows Scheduled Task가 정확히 7개인지 확인.
