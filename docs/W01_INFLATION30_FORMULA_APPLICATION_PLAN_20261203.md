<!-- W01-1832-ACTIVE-PLAN-V2-5-STAGES -->
# W01 #1832 — CM_INFLATION_30_V2 현행 5단계 실행 계획
2026-12-03 KST · 사용자 확정 · ACTIVE / 단일 현행 실행 계획

> **구버전 계획 폐기(SUPERSEDED):** #1832의 V1/8단계 및 과거 V2/8단계 체크리스트, 7단계 제안, 11월 기존 5단계/71단계/26종 계획은 이번 신규 산식 업무의 실행 지시가 아니다. 과거 진행률·NEXT·대기·재실행 조건·별도 원자료 검산을 복원하지 않는다. 이전 문서, 이슈 댓글, 과거 commit 및 main에 남은 구버전 사본과 충돌하면 본 담당 브랜치의 현행 계획과 [#1832](https://github.com/ansqhd5774-Choi/zgmini/issues/1832)의 현행 체크리스트만 따른다. 기존 유효한 승인·소스·영수증·완료 증거는 보존한다.

## 목표 및 범위
기존 저장 원자료 30개를 V2로 계산하여 현재·가용 과거 점수 및 기존 기간 비교·차트를 로컬 저장 → D1 → API → [기존 페이지](https://zgmini.kr/economic-indicators/inflation/)에 반영한다. 일별 2/주별 1/월별 25/분기별 2, 가중치 100%, backward as-of/PIT 및 실제 발표·가용 시각, 일간 전년 동일일 이전 최대 7일, 주간 정확 52주, 기존 월/분기·보정·직접 비교 계약을 유지한다. 이전 정상값과 V1 이력의 날짜·버전 보존. UI/문구/레이아웃/차트 표현, 공급자/수집기/예약/DB 구조/Controller/Runner/Watchdog/다른 영역/R2/DNS 변경 금지. 종합 물가 비중 8% 유지.

## 현행 체크리스트 (유일한 진행률 기준)
**2/5 완료(40%) — 3단계 실제 계산·저장 진행 대상.** V2 실제 선택 설치 성공 반영.
- [x] 1. V2 산식 개발 및 기존 Writer·표시 연결, 관련 회귀·정규 CI·Main 병합 완료. 기존 유효 증거 재사용.
- [x] 2. 운영 PC 7개 파일 선택 설치 — #5544 실제 설치 성공 및 원격 영수증 일치.
- [ ] 3. 기존 Writer/정규 실행 경로에서 저장 자료로 현재·가용 과거 V2 점수 실제 계산 및 로컬 저장. 설치 이후 기존 실행·checkpoint를 먼저 회수하고 이미 실행된 효과는 반복하지 않는다.
- [ ] 4. 기존 D1 게시·재조회, 로컬/D1/API/홈페이지 점수·기준일·버전·기간 비교·차트 마지막 값 일치 확인. 기존 UI 유지.
- [ ] 5. 기존 담당 원장 갱신 및 #1832 종료. 실제 계산·저장·게시·표시 증거와 정확한 미입증 구간 기록.

## 불필요한 작업 삭제 및 실패 처리
별도 30개 원자료 사전 검산, 전체 원자료/과거 완전성 사전 조사, 기존 수집기 재검증, 동일 CI·Main 병합·V1 설치·기존 A/Core 진단 반복, 신규 검증기/Runner/Workflow/예약 개발을 완료 조건 또는 선행 Gate로 두지 않는다. 기존 계산 중 실제 missingFactors/reasons 또는 저장·게시 실패가 발생할 때만 해당 지표/단계의 실제 입력·단위·가용일·기준 표본·코드 조건을 확인하고 필요한 최소 수정·관련 회귀·재실행을 수행한다. 정상 발표 지연은 최근 유효값으로 처리한다. 가용 증거 없는 과거 PIT는 null로 유지하고 현재 계산·게시를 차단하지 않는다. 가짜 값·가중치 재분배·현재 빈티지 소급 금지. 원자료·키 비공개. 실제 충돌 자원만 직렬화하며 다른 담당자 업무를 막지 않는다. 현재 원본 변경으로 필요한 CAS는 삭제하지 않는다.

## 마지막 유효 완료점 및 다음 행동
- [본체 PR #1850](https://github.com/ansqhd5774-Choi/zgmini/pull/1850) CI 4/4 PASS, Main d14cc062b4087b5502fa9385a25987838a9b32f3. [제어 PR #5524](https://github.com/ansqhd5774-Choi/zgmini-pc-control/pull/5524) CI 3/3 PASS, Main dea7545db78188011da18ed9070799523ef21758.
- V2 설치 후보 [ea8389b4](https://github.com/ansqhd5774-Choi/zgmini/commit/ea8389b4bfcb70e2f5b6e731ef4bdb0a3283b9ce) 및 7개 파일 after hash를 그대로 사용. 이번 문서 commit HEAD를 설치 후보 SHA로 대체하지 않는다. PC 전용 run-local overlay를 Main에 통째로 병합하지 않는다.
- [#5527](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5527) A PASS, [#5532](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5532) prepare PASS, [#5533](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5533) BLOCKED / WRITER_B_PREIMAGE_BASE_STOP. 준비 후 별도 ETF [#5530](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5530) 실제 설치로 운영 base 변경(파일 교집합 0). 개별 CAS 실패 값은 미확인. 이전 요청·영수증 보존, 같은 요청 반복 금지.
- [#5536](https://github.com/ansqhd5774-Choi/zgmini-pc-control/pull/5536) 정확 HEAD 5b91cfba CI 3/3 SUCCESS, REST clean, Main squash 337df851119af6044e9f3018f24c55fb39365b94, merged=true 재조회. 새 R2 scope blob 00df2db5627b4267815765004cafbad70b98ef1f은 기존 7파일 범위와 동일.
- [#5539](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5539#issuecomment-7367180664) 변경된 운영 원본 A 단회 실행 PASS, requestId `pc-w01-1832-preimage-v2-20261203-02`, [Run 47032035308](https://github.com/ansqhd5774-Choi/zgmini-pc-control/actions/runs/47032035308), JSON/TXT 2/2 원격 일치, actualExecutionSha 17208f2eaf8a5c4b623e47860ab4210325f266d9, SUMMARY_ONLY(파일별 CAS는 보호 원장에 있음). #5539 CLOSED. 기존 #5527 재실행 없음.
- [#5541](https://github.com/ansqhd5774-Choi/zgmini-pc-control/pull/5541) 새 불변 PREPARATION_ONLY 효과 명세 HEAD 9657ae632a0951ac66d9a4c39f8f41e1d6f48e1c, 정확 CI 3/3 SUCCESS, Main squash 5f0cd72c7cd2b064aca6c48bf2869cd9a435f303, Main 효과 blob a24033eb3e424aa6842411045b31e6191dee9bf9 재조회 일치. 후보 ea8389b4 및 7개 after hash 유지, 새 A #5539/R2 scope만 연결.
- [#5542](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5542#issuecomment-7367239699) 실제 PASS / PREPARED_NOT_AUTHORIZED, INDEPENDENT_WATCHDOG, 원본 A #5539, controlSha 5f0cd72c7cd2b064aca6c48bf2869cd9a435f303, 7파일, effectSha256 06f8e2e727f6b0736f473c6f55f9609304b08c18698e775ef700fedc88e56b26, manifestSha256 e1d20912d76c543516a9d57e5cf77893c8beaf9ad4e6d31e9fec229602be3a2b, operationalWrites=0, executionAuthorized=false. 준비 이슈 CLOSED.
- [#5544 실제 설치 영수증](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5544#issuecomment-7367313692) SUCCEEDED / WRITER_B_INSTALLED_VERIFIED, INDEPENDENT_MAINTENANCE_RECEIVER, 7파일, candidate ea8389b4bfcb70e2f5b6e731ef4bdb0a3283b9ce, 실제 overlay 14d046b09b12baa79296e1279a2b702c10e3de62, effect 06f8e2e727f6b0736f473c6f55f9609304b08c18698e775ef700fedc88e56b26, manifest e1d20912d76c543516a9d57e5cf77893c8beaf9ad4e6d31e9fec229602be3a2b, JSON/TXT 2/2 원격 readback 일치. 자동 재시도 금지. protectedStateUnchanged/workflowEnabled null 보존. #5544 CLOSED. 공용 접수 거부 댓글과 별개 독립 실제 설치 성공. V2 재설치 금지. 다음: 기존 정규 Writer 설치 후 실행/checkpoint 및 계산·저장 결과 회수 → 단계 4~5. 설치 성공을 계산/게시 성공으로 확대하지 않는다.
- 기존 공통 [AGENTS](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/main/AGENTS.md), [PC_AUTOMATION_STANDARD](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/main/docs/PC_AUTOMATION_STANDARD.md), [Writer B 실행 계약](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/main/docs/operations/writer-b-execution-routes.md), 기존 Core/Writer 및 저장·게시 경로 재사용. 새 승인 Gate 없음.

- 3단계 결과 회수: 기존 [공통 결과 회수 기록](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/68#issuecomment-7365771719)을 실제 V2 overlay 14d046b0 기준으로 정정, 구 V1/R3 요청 SUPERSEDED, 댓글 원격 readback 일치. 기존 등록 R54/ER1/R2 조회기는 대상 고정으로 V2 결과를 판정하지 못함. 공개 페이지 HTML 접근 성공(초기 로딩 상태), /api/market-score 응답은 현 도구에서 확보 불가. 설치 후 실제 계산/저장/게시 여부 STATE_UNKNOWN이며 산식 또는 원자료 실패로 판정하지 않음. 다음은 기존 인증 운영 환경에서 설치 후 Writer 및 저장 결과의 안전한 요약 회수. 지원 기록 수정은 실제 실행/회신 증거가 아니며 동일 진단·설치 재실행 없음.


## 3단계 결과 회수 병목 — 원인 확정 및 최소 개선 설계 (2026-12-03)

**상태: 기존 보호 조회기 개선 코드 및 관련 회귀·Main 병합 완료. 운영 Controller 적용과 승인된 결과 회수는 미완료. 현행 2/5(40%) 유지.** 실제 V2 설치 #5544 성공은 보존하며 계산·저장 여부는 STATE_UNKNOWN이다. 이번 분석을 산식 실패·원자료 부족·Core 실행 실패로 확대하지 않는다. 아래 작업은 기존 3~4단계 결과 회수의 세부 해결 방향이며 별도 단계·완료 Gate가 아니다.

### 확인된 코드 조건
- 제어 [controller/operations.mjs L284~300](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/main/controller/operations.mjs#L284-L300): readCore는 checkpoint의 존재/수정시각/상태 및 employmentR6만 투영하고 Writer inflation30을 반환하지 않는다.
- 제어 [controller/writer-publication-evidence-readonly.mjs L105~146](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/main/controller/writer-publication-evidence-readonly.mjs#L105-L146): 기존 A급 writer-publication-evidence-readonly는 Writer/ledger 메타데이터 및 ER1/W05 고정 결과만 투영한다. market-r54-d1-api-readback-readonly도 고용 R54에 고정. 이를 W01 성공 판정에 재사용하지 않는다.
- 실제 실행 소스 [controller/common.mjs L130~152](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/17208f2eaf8a5c4b623e47860ab4210325f266d9/controller/common.mjs#L130-L152): publicPcReportProjection은 report.result 전체를 제외하고 code를 PUBLIC_RESULT_CODE_REDACTED로 고정한다. publicJobLogEnvelope도 공개/가시성 불명 저장소에서 원본을 출력하지 않는다. 보안 의도는 유효하다.
- 제어 [tools/independent-cas-watchdog-runtime.mjs L342~368](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/main/tools/independent-cas-watchdog-runtime.mjs#L342-L368): executeIndependentJob에서 raw.report의 status/code/검증된 실행 SHA만 보존하고 independentPublicReceipt는 고정 허용 코드 외 RESULT_REDACTED. terminal receipt도 상세 result를 포함하지 않는다. #5516 실제 PASS/RESULT_REDACTED와 일치하며 해당 요청 반복 금지.
- #68은 협력 기록이지 실행 접수가 아니다. 기존 공용 결과 회수 기록은 V2 기준으로 정정되어 있으나 실제 회신 미확보.

### 기존 실제 운영 경로 (소스 연결 확인, 설치 이후 실행은 미확인)
기존 ZGMINI-PC-Local-Core → [local-cycle.mjs](https://github.com/ansqhd5774-Choi/zgmini/blob/ea8389b4bfcb70e2f5b6e731ef4bdb0a3283b9ce/scripts/pc-writer/local-cycle.mjs#L161-L200) → run-local.mjs --publish → [market.mjs L95~114](https://github.com/ansqhd5774-Choi/zgmini/blob/ea8389b4bfcb70e2f5b6e731ef4bdb0a3283b9ce/scripts/pc-writer/market.mjs#L95-L114) → calculateStoredInflation30 → [run-local.mjs L115~165](https://github.com/ansqhd5774-Choi/zgmini/blob/ea8389b4bfcb70e2f5b6e731ef4bdb0a3283b9ce/scripts/pc-writer/run-local.mjs#L115-L165) → 기존 SQLite current/day 및 local-market-result.json → publishMarket (local-market-ledger.json 및 D1 current readback) → /api/market-score → 기존 페이지. Writer finally는 local-writer-last-run.json에 report.inflation30을 저장한다. 기존 publicationCompatibility, assertCompleteMarket, lease/CAS/readback 및 이전 정상 결과 보존은 유지. 기존 수집 실패는 유효한 저장값의 계산/게시 자체를 일괄 차단하지 않는다. 새 Core/Writer 예약·실행기 불필요. #5544 설치 성공만으로 위 실행을 완료로 처리하지 않는다.

### 개선 설계 — 기존 조회 기능 내 독립 projection
우선 기존 인증 운영 환경과 이미 승인된 결과 회수 경로에서 위 저장 결과를 회수한다. 필요한 경우에만 제어 저장소 최신 main 기준으로 기존 writer-publication-evidence-readonly의 결과 projection을 확장한다. 본체 담당 브랜치는 원장과 업무 상태를 보존하며 공통 소스 변경은 제어 저장소의 관련 작업 범위에서 처리한다. 새로운 operation/검증기/Workflow/Runner/예약·DB·산식·공급자 변경 금지.

```js
// 기존 reader 내부의 보호된 로컬 결과 projection 설계.
// 기존 ER1/W05 처리나 전체 status에 조건을 추가하지 않는다.
const METHODS = new Set(['CM_INFLATION_30_V1', 'CM_INFLATION_30_V2']);
const STATES = new Set(['READY', 'PARTIAL', 'CALCULATION_FAILED']);
function projectInflation30(writer) {
  const d = writer?.inflation30;
  if (!d || typeof d !== 'object' || Array.isArray(d))
    return { status: 'NOT_OBSERVED' };
  return {
    status: STATES.has(d.status) ? d.status : 'UNKNOWN',
    methodologyVersion: METHODS.has(d.selectedMethodology)
      ? d.selectedMethodology : null,
    asOfDate: safeTime(d.selectedAsOfDate)?.slice(0, 10) ?? null,
    // 상세 missingFactors/reasons는 기존 보호 원장에서 확인.
    // 고정 ID/사유 enum 및 길이 제한 후에만 로컬 요약에 포함.
  };
}
// inspectWriterPublicationEvidence 내부에서 writer를 확보한 뒤:
try { result.w01 = projectInflation30(w); }
catch { result.w01 = { status: 'EVIDENCE_UNAVAILABLE' }; }
// 기존 result.status/code, ER1/W05/ledger 및 반환 계약 유지.
```

위 코드는 설계 예시이며 실제 구현에서 Gregorian YYYY-MM-DD 엄격 검증, 원래 계산 시각/Writer source/실제 local current/day 및 동일 회차 저장·readback 일치 여부를 구분한다. READY만으로 신규 V2 저장 성공을 선언하지 않는다. PARTIAL은 이전 정상 V1/V2 fallback일 수 있다. 읽기 실패/없는 기록을 계산 실패로 치환하지 않는다. 기존 원장 상세를 공개하거나 임의 문자열·원자료·해시·경로·인증정보를 전송하지 않는다.

**전송 계약:** publicPcReportProjection/publicJobLogEnvelope/독립 receipt의 기존 공개 제한은 유지. 로컬 projection 추가만으로 공개 회수가 가능해지지 않는다는 점을 명시한다. 기존 승인된 비공개/안전한 결과 반환 경로가 있으면 우선 재사용한다. 고정 상태 코드의 신규 공개 범위가 필요한 경우 별도 보안 범위 판단·필요한 사용자 승인을 거치며, 범용 result 노출이나 공개 보호 완화로 해결하지 않는다. 독립 receipt 또는 일반 A를 반복 제출하여 동일 redaction을 재현하지 않는다. 기존 결과가 실제 확보되면 불필요한 공통 소스 변경은 생략한다.

### 비간섭 회귀 범위 및 다음 실행
- READY V2 + 동일 회차 local 저장 증거, PARTIAL + V1/V2 이전 결과, CALCULATION_FAILED, NOT_OBSERVED, 잘못된 날짜/버전, 읽기 실패 각각 독립 분류.
- W01 누락/오류에도 ER1/W05 결과와 기존 operation status/code·실행/자원 조건은 동일. 타 기능 실패를 W01의 별도 사전 Gate로 추가하지 않는다. 결과 전송 실패는 기존 영수증의 전송만 재개하고 실제 효과 재실행 금지.
- 공개/가시성 불명에서 원본 result/자유 문자열/보호 값 유출 0. 기존 보안·인증·CAS·lease·백업 계약 유지.
- 다음: 기존 인증 경로의 V2 Writer/저장 결과 회수 → 필요할 때 위 최소 projection/기존 반환 계약 개선의 관련 회귀·정규 CI·정규 운영 적용 → 실제 계산/저장 결과 확인 → D1 current/day 및 API/페이지 대조 → 원장 갱신/종료. 기존 실행/설치 성과를 재사용하고 작업을 전역 대기로 확대하지 않는다.



### 실제 구현 및 검증 — 2026-12-03
- 제어 [PR #5554](https://github.com/ansqhd5774-Choi/zgmini-pc-control/pull/5554), 최신 main a69c9ee6 기준 별도 공통 지원 브랜치 fix/w01-writer-evidence-return-20261203 (본체 전담 브랜치 유지), 정확 HEAD 287f99643f076e787c8a47b399353375bd11e299. 기존 reader와 기존 테스트 두 파일만 수정. 기존 Writer checkpoint에서 W01 상태, V1/V2 선택 버전, 엄격한 Gregorian 기준일, 30개 고정 ID/12개 알려진 사유만 보호된 로컬 결과로 투영. W01 예외는 w01에만 EVIDENCE_UNAVAILABLE; 기존 ER1/W05와 전체 status/code 및 실행/보호/공개 전송 계약 변경 없음. 실제 저장/게시 검증으로 과대 해석하지 않음.
- 검증: 정확 소스 기반 순수 JS 8/8, 독립 결측/예외/동료 결과 비교 5/5, 원본 소스 역변환 동일. 격리 Node 22.16.0에서 원격 Git blob 일치 4/4 (reader 76f7e7b1, 시험 909e893e, fixed-readonly-bytes 94927a3f, ER1 reader 67d030eb), 기존 시험 포함 실제 node --test tests/writer-publication-evidence-readonly.test.mjs **17/17 PASS**, 신규 3개 및 기존 14개. SQLite/WAL fixture 사용, 실제 PC·DB·D1 변경 0. 최초 sandbox DNS 실패는 GitHub connector 원문 및 Git blob 검증으로 해결. 정규 CI 3/3 SUCCESS (47035175008,47035174905,47035174904); 이 3개 CI는 위 신규 시험 파일을 직접 실행하지 않았으므로 별도의 실제 격리 결과와 구분. [Main 병합 f73224ab](https://github.com/ansqhd5774-Choi/zgmini-pc-control/commit/f73224abf80961e23b26a252c7e10704d03dec75), Main reader/시험 blob 재조회 일치.
- 남은 실제 장애는 **반환 경로**. publicPcReportProjection 및 독립 receipt는 기존대로 상세 결과를 제거하고 로컬 보호 정보는 원격 조회 불가. 보호 조회기의 개선만 설치하거나 동일 A를 재제출하면 실제 결과를 원격 회수할 수 없으므로 Controller 갱신을 아직 실행하지 않음(다른 업무 중단 없음). 공개 페이지 초기 HTML은 조회되나 API JSON 미회수. 신규 공개 범위/보안 변경은 기존 정책에 따라 필요한 범위만 별도 판단; 기존 승인된 인증 비공개 경로를 우선하거나 사용자 명시 승인으로 W01 고정 상태 enum과 이미 공개 승인된 결과만 안전한 반환 계약에 연결. 원자료/개별 결측 사유/비공개 원장/자유 문자열 공개 금지. 해당 전송 경로가 실제 확보되면 필요한 최소 기존 Controller 적용 및 V2 실제 결과 회수. V2 설치 #5544 재실행 없음. 현재 3단계 계산·저장/4단계 게시 미입증.


### 현행 3~4단계 실행 경로 — 기존 운영 Issue 결과 반환 재사용
- [#5388](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5388) Run 46932657966 및 [#5402](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5402) Run 46938924778의 실제 PASS/JSON/TXT 원격 readback과 기존 인증·고정 probe를 대조했다. 기존 `pc-process-inventory-readonly` Workflow는 Main checkout을 실행하므로 Controller 설치나 공통 공개 redaction 변경 없이 W01의 고정 공개 결과 검증을 연결할 수 있다. 위 W06 성공 사례는 W01 실행 성공이 아니다. 보호 원장 상세는 공개하지 않는다.
- 제어 [PR #5565](https://github.com/ansqhd5774-Choi/zgmini-pc-control/pull/5565) 구현, HEAD 7c924e5caf757df32ec0c75d913fad993c26bde6. #5554 기존 projection 유지, 기존 authenticated D1 client의 고정 current/day SELECT 재사용, 기존 process-inventory 접수·반환에 고정 W01 probe만 추가. 로컬 SQLite current/day 및 결과 파일의 일치는 공개 V2 부재와 독립 검증하며 안전한 불리언만 반환한다. 실제 공개 GET이 검증된 경우에만 해당 API의 점수/기준일/버전/요소수/비교값/마지막 trend 반환; 미게시 점수·개별 사유·원자료·원장·해시·경로·인증정보 출력 없음. 공개 불가를 원자료 부족이나 계산 실패로 치환하지 않는다. W01 출력은 타 probe와 전체 Controller 실행 조건을 바꾸지 않는다.
- 후보 순수 비교 fixture 3/3 PASS (주입된 transport/hash/clone 모사, 실제 PC/Node/SQLite 시험 아님). 기존 대상별 `pc-process-inventory-public-source-ci.yml`가 실행하는 기존 CNN readback 시험 파일에 W01 시험 4개(실제 SQLite fixture 포함)를 연결, 별도 Workflow 및 신규 전역 gate 없음. 최신 HEAD의 정규 CI 5개 접수, 이 기록 시점 진행 중; 결과를 회수한 뒤 판단한다.
- 다음은 #5565 최신 HEAD의 관련 실제 시험 및 CI 결과 확인 → 정상일 때 Main 병합 및 정확한 source 재조회 → 기존 제목 `pc-process-inventory-readonly`, schema `ZGMINI_PC_PROCESS_INVENTORY_REQUEST_V1`, operation `process-inventory-readonly`, role `operating`, probe `w01-public-v2-readonly`, 고유 UUID v4의 기존 고정 Issue 1회 접수(현재 미접수) → 원본 Run 및 JSON/TXT 실제 회수. 로컬 계산/저장·D1/API 각각의 결과만 판정; 문제를 발견하면 해당 원인만 수정, 기존 UI 검증 및 종료로 복귀. 보호된 상세 원인 확인이 실제로 필요한 경우 기존 인증 비공개 경로 사용. 앞선 'Controller 갱신/공개 전송 정책 변경' 방향은 이 경로로 대체하며 재실행 금지. 본체 현행 2/5(40%) 유지.


- **실제 CI/병합/운영 요청 갱신:** #5565 정확 HEAD 7c924e5caf757df32ec0c75d913fad993c26bde6의 [운영 조회 Hosted CI 47040775521](https://github.com/ansqhd5774-Choi/zgmini-pc-control/actions/runs/47040775521) 성공, job 144028267701의 step 4 기존 process-inventory/공유 자원 시험 및 step 9 W01 포함 CNN exact readback·native SQLite 시험 SUCCESS. 전체 정규 CI 5/5 SUCCESS (47040775535, 47040775581, 47040775434, 47040775516, 47040775521). [Main f328e1c7](https://github.com/ansqhd5774-Choi/zgmini-pc-control/commit/f328e1c7f36bdfc23bbf9f488a0897e6f97091b7) 병합, Main reader 9c0a4b04 및 접수기 5915d74e blob 일치. 이전 미완료 CI 상태는 이 증거로 대체. [운영 조회 #5566](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5566) 고유 requestId 18320000-5565-4ba2-9a31-202612030001, 2026-12-03T05:13:30Z, 실제 접수 1회. 최초 댓글 미관측, 실행/원장/게시 결과 미확인. 현재 다음 행동은 동일 원본 #5566의 Run/JSON/TXT/최종 상태 회수, 신규 요청/Controller 설치/기존 계산 재실행 금지. 현행 2/5(40%) 그대로.


- **#5566 실제 결과 회수 완료 (2026-12-03 14:14:17 KST):** [Run 47041009624](https://github.com/ansqhd5774-Choi/zgmini-pc-control/actions/runs/47041009624), [JSON](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/main/results/pc-process-inventory-47041009624-1-operating.json), [TXT](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/main/results/pc-process-inventory-47041009624-1-operating.txt), [원본 봇 결과](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5566#issuecomment-7368524976). 원본 requestId/Run/attempt 일치, PC zgmini-pc-06, STATE_UNKNOWN/W01_PUBLIC_V2_NOT_OBSERVED, publicPoint=null, localV2StoredVerified=false, localV2CalculationLinked=false, stages 전부 false. operationalWrites/providerCalls/d1Writes/automaticRetries=0. Workflow failure는 STATE_UNKNOWN 반환에 따른 exit 2이며 전송 실패가 아님. 기존 결과 회수 경로의 운영 검증 성공. localRead는 실제 반환되었으나 current/day V2 shape/저장시각/결과 파일 해시 중 어떤 조건이 false인지 현재 요약에서 구분되지 않음. 공개 GET 실패/구버전/형식 불일치도 동일 null로 표현됨. 이 결과를 V2 계산 실패나 원자료 결측으로 단정하지 않는다. 다음은 기존 #5565 조회 코드에서 실제 실패 조건을 구분하는 최소 변경만 수행, 기존 공개 범위·인증·다른 probe 유지. #5566 단회 요청은 소모 완료, 동일 소스/조건 재실행 금지. 운영 V2 설치 재실행·새 검증기·새 예약 없음. #1832 현행 2/5(40%) 유지.


- **#5566 실제 불충족 조건 분리:** 제어 [PR #5568](https://github.com/ansqhd5774-Choi/zgmini-pc-control/pull/5568), 최신 main 8b9a78b2 기반 HEAD 0dbbd4cab6a5f2499ac10f6e5e8f5cd8c6c371a3. 기존 reader와 기존 관련 시험 두 파일만 변경. local/current/day의 버전·30요소·점수·날짜·차트·비교값 판정과 row/file 바이트·저장일·시각의 일치를 독립 불리언으로 분리한다. Writer 계산 완료 여부/설정 source 일치/로컬 결과 기록은 게시 완료와 독립, 동일 회차 timestamp가 없으면 exact linkage를 주장하지 않는다. 공개 V2 부재 시에도 실제 로컬 저장일을 내부에서 이용하여 기존 고정 D1 SELECT로 current/day 검증을 수행한다. 공개 결과에는 기존 GET 값 및 검증 조건의 참/거짓만 포함, 원자료·미게시 점수/일자·개별 사유·해시·경로·source 값은 출력하지 않는다. 기존 접수·인증·전송·peer 실행·원장·산식·스케줄 변경 없음. 후보 모의시험 4/4 PASS (주입 transport/hash, native 시험과 구분). 정규 CI 4개 접수, [기존 운영 조회 CI 47042407242](https://github.com/ansqhd5774-Choi/zgmini-pc-control/actions/runs/47042407242) 진행 중. #5566은 완료 종료, 구 요청 반복 금지. 다음은 #5568 정확 HEAD의 실제 CI 성공 확인 후 Main 병합, 변경된 판정의 동일 고정 경로 단회 실행으로 실제 불충족 위치 확인 및 그 원인만 수정. 새로운 조회기/Workflow/Controller 설치 없음. 2/5(40%) 유지, V2 계산 자체 실패 아직 미입증.


- **#5568 실제 CI·병합 및 후속 단회 조회:** 정확 HEAD 0dbbd4cab6a5f2499ac10f6e5e8f5cd8c6c371a3 정규 CI 4/4 SUCCESS (47042407286,47042407317,47042407242,47042407255), [운영 조회 CI](https://github.com/ansqhd5774-Choi/zgmini-pc-control/actions/runs/47042407242)의 기존 process-inventory/shared resource 및 CNN exact readback/native SQLite 단계 SUCCESS. [Main 9c9fb4f7](https://github.com/ansqhd5774-Choi/zgmini-pc-control/commit/9c9fb4f774915ed584dd75d976e0220b6030e437) 병합, Main reader 5f4a3002와 시험 a19243f9 blob 일치. 이전 #5566은 종료되어 중복 요청 없음 확인. 변경된 실패 조건 분리 코드를 사용한 [운영 조회 #5570](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5570) 고유 requestId 18320000-5568-4ba2-9a31-202612030001, 2026-12-03T05:27:54Z 접수 1회. 최초 댓글 미관측, 실제 조회 성공/계산/저장/게시 여부 아직 미확인. 다음은 원본 #5570 실제 Run 및 JSON/TXT 회수 후 확인된 실패 조건만 수정. 신규 요청·설치·검증기·예약 없음. 2/5(40%) 유지.


- **#5570 실제 운영 결과 — 2026-12-03 14:28:31 KST:** [Run 47042768162](https://github.com/ansqhd5774-Choi/zgmini-pc-control/actions/runs/47042768162), [JSON](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/main/results/pc-process-inventory-47042768162-1-operating.json), [TXT](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/main/results/pc-process-inventory-47042768162-1-operating.txt), [봇 결과](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5570#issuecomment-7368780783). 원본 requestId/Run/attempt 일치, PC seat05. localStorage 8개 모두 true; current/day의 저장시각·바이트·결과 파일 일치. Writer checkpointReadable/calculationEvidenceObserved/calculationCompletedWithoutException/configuredSourceReadable/configuredSourceMatches=true, calculationReadyV2/localOutputRecorded/sameSnapshotTimestamp/selectedDateMatches=false. API/local current/day/D1 current/day 모두 snapshotValid/domainPresent/readyScore/comparisonsValid=true, V2 versionMatched/datesValid/factorsValid/trendValid=false. D1 read 자체 성공, localCurrentMatches/localDayMatches는 V2 shape 전제 불충족이므로 실제 기존값 불일치로 해석하지 않는다. V2 계산 완료/저장/게시 미충족, 기존 결과 보존, 계산 중 예외 없음. source code `calculateStoredInflation30`의 PARTIAL 경로(정규화/필수 요소 산출 불충족 시 기존 결과 선택)를 우선 추적한다. Writer의 market localOutputRecorded=false는 별도 기존 시장 결과 보존/게시 상태일 수 있어 W01 단독 원인으로 단정하지 않는다. 조회/반환/SQLite 무결성 진단은 종료한다. 동일 #5570 재실행·새 진단기·설치·DB 초기화 금지.
- **남은 최소 원인 증거:** 기존 [#2716 실제 JSON](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/main/results/45015935303-1-seat-2.json)의 과거 ID28 제조업 재고 21개월(최근 2026-09-01) 확인. 현행 최소 12개 이전 YoY 참조+현재 YoY에는 연속 월간 25개월 이상 필요; 이는 유력 가설이지 현재 결측 입증 아님. 기존 보호 Writer `inflation30.missingFactors/reasons`만 인증 환경에서 확인하면 어떤 요인을 고쳐야 하는지 구분 가능. 추가 source/계산/전송 코드 변경 없이 기존 #68 지원 범위의 상세 원인만 회수하고 해당 원인만 수정. 현재 일반챗으로 보호된 상세 값을 확보하지 못했으므로 이미 공개된 검증 불리언을 넘어 새 공개 범위는 만들지 않는다. #1832 2/5(40%) 유지.


- **ID28 역사 보완의 실제 소스 개선 후보:** #2716 실제 영수증의 21개월/최신 2026-09-01 및 Census LEGACY_PARSER_RECOVERY 확인. 현 `collectCensusM3Inventories`의 [year-1,year] 고정 두 GET은 기존 자료에 없던 2024년 월을 2026년 정규 수집으로 복원할 수 없다. 25개월 연속 참조는 현재 YoY+12 이전 YoY를 충족하는 최소 연속 구간이며 생산/디플레이터 정렬·MAD 등의 별도 산식 조건을 보장하지 않는다. 현재 ID28이 실제 결측인지는 미입증. 기존 정적 XLSX 실제 파싱 417/417 검증 [CI 44330963144](https://github.com/ansqhd5774-Choi/zgmini/actions/runs/44330963144) 재사용. 과거 정적 B #1177은 GET/저장 0, 현재 Workflow 및 contract의 private===true 조건은 공개 저장소에서 불충족이므로 그 요청·변수 변경·보호 우회 금지.
- [본체 PR #1861](https://github.com/ansqhd5774-Choi/zgmini/pull/1861), 최신 main 3c6ae96e 기반 지원 브랜치 fix/w01-census-history-bootstrap-20261203, HEAD 7c263d25ef1bc897343a1ce0ab8ab182b81f4db3. 기존 Census 수집기와 기존 회귀시험 2파일만 변경. 실제 유효한 prior에서 이전 해 12개월이 이미 모두 저장되고 현재 연도 자료가 있으며 직전 25개월 구간의 year-2 관측이 부족할 때만 기존 이전 연도 조회 슬롯을 year-2로 선택. 현재 연도 GET 유지, 공급자/selector/기존 quota 2회/저장·원본 archive·백업/스케줄 변경 없음. 예시 21→33개월, 충분해지면 정상 [year-1,year]로 복귀. 보완 회차에는 직전 해 개정값 조회를 한 회차 생략하는 선택이며 사용자가 별도 지시한 것은 아님; 기존 값/정상 경로 보존. 새 source 함수의 실제 소스 모의시험 6/6 PASS, 실제 수집기 통합시험 추가, 실제 운영 공급자 호출/입고/설치 없음. CI/정확 공급자 적용 범위/필요 시 같은 효과의 정규 Writer B를 확인하기 전 운영 적용 완료로 보지 않음. 이 후보는 알려진 구조 결함의 조건부 개선이며 #5570의 모든 결측 원인 확정이 아니다. 보호 원장의 필요한 원인만 확인하는 기존 #68 요청 유지, 추가 진단기/동일 조회/새 예약 없음. 전체 2/5(40%) 유지.


- **Census 보완 코드 및 운영 명세 진척:** 본체 #1861 HEAD 7c263d25ef1bc897343a1ce0ab8ab182b81f4db3 CI 3/3 SUCCESS (47044197204,47044197066,47044197008), 실제 Node.js CI의 회귀/게시/빌드 SUCCESS. [Main 40f4043d](https://github.com/ansqhd5774-Choi/zgmini/commit/40f4043dfa96e64b316a4e7cc82da4b2c0d873bd) 병합 및 후보 blob 32a9d564 확인. 기존 2회 quota/현재연도 GET 유지. [제어 #5578](https://github.com/ansqhd5774-Choi/zgmini-pc-control/pull/5578) CI 3/3 SUCCESS, Main 972b8bb1, 정확한 1파일 M scope blob 838f74fd, SHA256 f5f9d48b13c4dc4e2a941008012fee9c5b3fb9e9b816b815655cb066f08c0050. 기존 A [#5579](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5579), requestId pc-w01-1832-census-history-preimage-20261203-01, [Run 47045016730](https://github.com/ansqhd5774-Choi/zgmini-pc-control/actions/runs/47045016730), JSON/TXT 원격 2/2 재조회 PASS SUMMARY_ONLY, actualExecutionSha 4b96d79b30e56e3f8afad146bf28ed1243f1fcd8. 다른 Runner 댓글도 동일 요청의 원본임을 확인(신규 요청 없음). 파일별 before 값은 보호 원장에만 존재. [효과 PR #5581](https://github.com/ansqhd5774-Choi/zgmini-pc-control/pull/5581), HEAD ced2ffb1226859fd857d917e599ea7e009a039ee. 정확히 한 파일 M, 원본 A와 scope, 후보 Main 및 core.autocrlf=false checkout LF after SHA256 c779b6c37d78dfadf11a8863c89aa80620460488d7cc376876a1412869cface4를 기존 계약에 결합. 준비 명세는 운영 권한/설치 증거가 아님. #5581 CI·Main 확인 → 기존 독립 준비 → 기존 독립 B 실제 단회 결과 회수. 실제 PC 역사 보완 및 V2 READY는 미확인. 동일 원본 A 반복, V2 7파일 재설치, 신규 공급처·예약·DB 변경 없음. 2/5(40%) 유지.


- **#5581 병합·준비 접수 및 실패 조건 교정:** #5581 HEAD ced2ffb1의 CI 3/3 SUCCESS (47045339288,47045339255,47045339273), Main e9b35ed153fd7f379aa5937543480a40a0715bc0, 효과 blob f6482945130c75877795b3a0fd03262422674eed. [준비 #5582](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5582#issuecomment-7369175817) 실제 BLOCKED/WRITER_PREPARATION_A_IDENTITY_STOP, 운영 쓰기 0. 원인: `tools/independent-recovery-lane.mjs::prepareWriter`의 기존 A 인증 조건 `a.state==='closed'`인데 원담당이 A #5579 PASS 후 종료를 누락함. #5579 실제 Owner ID/이름/제목/라벨 정상, body 변경 없음. 원본 #5579 CLOSED/completed 및 실패 준비 #5582 CLOSED/not_planned 처리. 기존 보호 원장·효과 명세를 그대로 사용, 동일 A 재실행 없이 교정된 조건에서 새 고유 [준비 #5583](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5583) requestId pc-18320000-5579-4c9d-8e21-202612030012, 2026-12-03T05:52:29Z 접수. 기존 인증/보호 검사 수정 0, 새로운 실행기/예약 0. 다음: #5583 실제 결과 확보 → 성공 시 기존 독립 B 한 파일 설치 → 실제 자료 보완·계산·저장·게시. 현재 설치·V2 계산 성공 미확인, 2/5(40%) 유지.


- **실제 준비 PASS 및 한 파일 독립 B 접수:** [#5583](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5583#issuecomment-7369227470) PASS/PREPARED_NOT_AUTHORIZED, executionRoute=INDEPENDENT_WATCHDOG, 원본 A #5579 requestId pc-w01-1832-census-history-preimage-20261203-01, controlSha e9b35ed153fd7f379aa5937543480a40a0715bc0, fileCount=1, effectSha256=2b12159e68d00f6cf56b203e8d3bf990645d7ee0e8a76d8417737d6057e7355a, manifestSha256=3cb26b44d6e224d898031a8f10ab150cb500ff7064ada8616bd19833e6c6bf9e, operationalWrites=0. #5583 CLOSED/completed. 기존 독립 B 성공 #5544와 동일 계약으로 [#5584](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5584) requestId 18320000-5583-4db6-9c31-202612030013, 2026-12-03T05:54:27Z, 원본 A 및 정확 effect 해시, 필수 3라벨 결합 접수 1회. 준비 성공은 설치 성공이 아니다. 현재 독립 설치 최종 영수증·실제 수집·V2 계산/저장/게시 미확인. 다음은 동일 #5584 결과 회수, 성공 시 실제 해당 수집 결과 및 계산 검증. 중복 접수·V2 7파일 재설치·신규 예약 금지. 2/5(40%) 유지.


- **#5584 실제 종료 결과 (2026-12-03):** [최종 Receiver 댓글](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5584#issuecomment-7369313165), [JSON](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/main/results/maintenance-18320000-5583-4db6-9c31-202612030013.json), [TXT](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/main/results/maintenance-18320000-5583-4db6-9c31-202612030013.txt) 원본 request/effect/manifest 3/3 일치. Watchdog 중간 UNKNOWN은 이후 실제 FAILED/WRITER_B_CORE_REENABLE_SOURCE_PAIR_STOP, writerStatus=WRITER_B_INSTALL_STOP_RESTORED, automaticRetryAllowed=false로 해소. 설치 성공 없음. 반환된 보호 상태/Workflow/source/fileCount는 null이며 독립 현시점 실측으로 승격하지 않는다. 기존 `writer-b/installer.mjs`의 해당 RESTORED 반환은 rollback 후 verifyOriginalState()와 공유 Writer lock 정상 release를 완료한 분기이며 복구 미완료 코드와 구분한다. 과거 #1063/#1087 사고 전용 복구나 잠금 삭제 재사용 금지.
- **실패 조건 소스 분석:** `writer-b/windows-adapter.mjs` L599–612 (Main blob 63f4928e) restoreCore: `(head===m.baseHead&&cfg===m.baseHead)||(head===prepared?.sha&&cfg===prepared.sha&&taskQuiet(state))`. 설치기 source/config 목표 검증 직후 이 조건을 평가한다. 실제 HEAD/config drift와 prepared pair 정상이나 Core/Korea 공유 cycle lock/관련 프로세스/Task probe 불충족을 같은 오류로 반환한다. 이전 Core drain PASS 후 정상 독립 실행의 race도 가능한 소스 구조이나 실제 운영 분기 미입증. 원본 journal/guard 직전 관측 없이는 어느 조건이 실패인지 확정 불가. #5584 terminal 결과 보존, 동일 요청/효과 재실행 금지. 기존 공식 보호 원장에서 해당 guard의 HEAD/config 일치 여부, Task state/instance/related/unknown/lock의 제한된 진단과 원본 복원 단계만 확인, 실제 원인에 따라 공통 restoreCore 최소 수정 또는 기존 정규 재적용 판단. 미확정 원인에 근거한 공통 검사 삭제/Controller 재설치 없음. 기존 Census #1861 Main·CI, #5579 preimage와 #5583 준비 증거 보존; 현행 source/base가 변한 경우에만 새 preimage. 기존 7파일 V2 설치 완료는 취소하지 않음. #1832 2/5(40%).


- **공통 재활성화 조건 개선 #5589 / PR #5590:** [공통 이슈](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5589), [PR](https://github.com/ansqhd5774-Choi/zgmini-pc-control/pull/5590), base 4f3ce6e45e3665a381c50b4c0bb6529dafc7ee71, HEAD 28606821801746543f730e441ca7e00134413251. 기존 windows-guards.mjs(8822a1eb), windows-adapter.mjs(28715ddf), windows-guards.test.mjs(562a0733) 세 파일만 변경. 기존 실제 restoreCore/quiet 소스 비교 모의시험 24/24, 기존 합성 실패 6건 정상화; 최종 커밋의 실제 helper 및 27개 fixture 시나리오 27/27 PASS (주입 I/O, native 시험 아님). 새 설치/재시도 없음. 일반 유지보수 prepared pair에서 소스 읽기 후 최신 Task 관측, 일시 nonquiet 최대 2회 1.5초 재관측(총 sleep 예산 3초, 실제 Windows 조회 소요 별도), 기존 reserved hold 추가 대기 0. 원본 복원/이미 활성/실제 pair 불일치/기존 XML·CAS·quiet·lock·rollback·사후검사 계약 유지. 실제 #5584의 세부 실패 조건은 미확정. 기존 CI 5개 접수(47049479819,47049479776,47049479778,47049479790,47049479753). 다음: 정규 CI 확인 및 정확 HEAD 병합, 기존 설치된 Receiver source pin 갱신이 필요한 경우에만 정규 공통 유지보수 적용, 실제 #5584 원인 및 복원 상태 확인 후 Census 수집기 설치 재개 판단. 운영 실패 원인 추측으로 새 설치 요청 제출 금지. #1832 2/5(40%) 유지.

## 역사 기록 (읽기 전용, 실행 계획 아님)
- [개편 전 담당 계획서 원문](https://github.com/ansqhd5774-Choi/zgmini/blob/ea8389b4bfcb70e2f5b6e731ef4bdb0a3283b9ce/docs/W01_INFLATION30_FORMULA_APPLICATION_PLAN_20261203.md) — 당시 V1/V2 계획, 산식 표, 기존 실행 이력 및 완료·실패 증거 전체를 불변 보존.
- [#1832 이슈](https://github.com/ansqhd5774-Choi/zgmini/issues/1832)의 과거 기록 및 댓글은 증거 전용. 11월 기존 완료 5/5와 71단계 원장은 별도 역사 업무이며 현행 2/5와 합산하지 않는다.
- 이번 변경은 계획과 원장 정정뿐이며 운영 파일/산식/DB/게시 변경 또는 신규 CI 실행·설치를 수행한 것이 아니다.
