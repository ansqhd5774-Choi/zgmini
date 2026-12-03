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

## 역사 기록 (읽기 전용, 실행 계획 아님)
- [개편 전 담당 계획서 원문](https://github.com/ansqhd5774-Choi/zgmini/blob/ea8389b4bfcb70e2f5b6e731ef4bdb0a3283b9ce/docs/W01_INFLATION30_FORMULA_APPLICATION_PLAN_20261203.md) — 당시 V1/V2 계획, 산식 표, 기존 실행 이력 및 완료·실패 증거 전체를 불변 보존.
- [#1832 이슈](https://github.com/ansqhd5774-Choi/zgmini/issues/1832)의 과거 기록 및 댓글은 증거 전용. 11월 기존 완료 5/5와 71단계 원장은 별도 역사 업무이며 현행 1/5와 합산하지 않는다.
- 이번 변경은 계획과 원장 정정뿐이며 운영 파일/산식/DB/게시 변경 또는 신규 CI 실행·설치를 수행한 것이 아니다.
