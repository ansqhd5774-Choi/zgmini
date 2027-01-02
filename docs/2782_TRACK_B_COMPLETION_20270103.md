# #2782 Track B 완료 기록 — 2027-01-03 KST

## 완료 범위

기존 7축 엔진·산식·가중치와 v4.3 화면을 유지한 채 실자료 검증, Native 선택 설치, D1 공개 스냅샷 적재 및 실제 API/화면 확인을 완료했다. 연구 결과의 `publicationAllowed=false`를 실행 승인으로 간주하지 않았으며, 별도로 공식 거래소 식별 대조와 공개 투영 검증을 수행한 뒤 사용자 지시 범위에서 공개했다. 현재 없는 입력은 MISSING/null로 보존한다.

최종 구현 main: `3c0afd9ff054fda3ccd9aaa6235237f80cbd0061`.
구현 브랜치: `codex/2782-track-b-resume-20270102`.
이 문서는 과거 작업 지시문의 Track B 대기·미실행 표기를 대체한다. 기존 설계서의 산식과 보호 계약은 변경하지 않는다.

## 구현·CI·설치 증거

- [PR #3004](https://github.com/ansqhd5774-Choi/zgmini/pull/3004): 저장 Form 4 XML 소비 경로를 연결했다. CIK/accession/file 및 SHA256, 변경 중 읽기·중복 파일·링크 보호를 검증한다. 기존 집계기와 공개 직렬화기를 재사용했다.
- 관련 회귀 69/69, PR 검사 9/9 PASS. [병합 후 Node.js CI](https://github.com/ansqhd5774-Choi/zgmini/actions/runs/53352090030) 성공. 이번 문서 작업에서 같은 테스트를 재실행한 것으로 표시하지 않는다.
- [A #9006](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/9006), [Native B #9008 성공 영수증](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/9008#issuecomment-8315831843): M4/A1, 5개 파일 선택 설치. 전체 덮어쓰기·다른 개선 취소·Core 강제 종료 없음. 운영 파일 5/5 SHA256 일치 확인.
- Native source: `f1d91d12e8417f7cb053d6d46fb63f02c0cab250`.
- 보호 manifest SHA256: `8ddf3a77a5c06f4b5108e41fe91c54f8ec05c51898d92daa136576097ad46871`.
- 첫 자동 Core cycle: `dc7b6ae7-ae90-46a6-8fc8-312a4080d29c`, 완료 `2027-01-02T20:29:48.331Z`. 같은 cycle의 Writer source 일치, `VERIFIED`, publicationExit=0. Core 전체 상태는 `COMPLETE_WITH_COLLECTION_GAPS`; 모든 업무 데이터 정상이라는 뜻은 아니다.
- B 영수증의 protectedStateUnchanged/workflowEnabled=UNVERIFIED는 그대로 유지하며, 위 파일 일치 및 실행 검증으로 해당 필드까지 PASS였다고 소급하지 않는다.

## 실자료·식별·공개 검증

- [30개 연구 #9004](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/9004#issuecomment-8315528549): 30개 표본, 유효 총점 28개, READY 11개, C축 12개 산출. 기존 표본과 공통 기업은 10개이므로 전체를 동일 표본 개선율로 표현하지 않는다.
- [RGTI 저장자료 연구 #9009](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/9009#issuecomment-8315942319): PARTIAL, 점수 32.530682043924834, 목표가 USD 0.30, 점수·목표가 8분기, 검증 가능한 재무 7Q/1Y. 미확보 기간은 생성하지 않았다.
- 위 보호 결과 SHA256: #9004 `da7d51c135bce412efb3187867bddac88782f3c9444cebd4fc274164c3cf56e3`; #9009 `414876ff9962bdb566e69475146c641182f8b0ffe7beffba0d96d90393080858`. 비공개 저장소에서 회수 후 독립 검증했다.
- 공식 거래소 목록 기준일 2026-12-31: [Nasdaq](https://www.nasdaqtrader.com/dynamic/SymDir/nasdaqlisted.txt), [기타 거래소](https://www.nasdaqtrader.com/dynamic/SymDir/otherlisted.txt). 테스트·ETF 제외, ticker/exchange와 저장 SEC mapping·submissions의 CIK/종목 쌍 대조: 표본 30개 및 RGTI, 31/31 일치. 현재 시각 실시간 거래 가능 여부까지 증명하는 결과는 아니다.
- 공식 목록 원문 해시와 관측 시각, 저장 SEC 해시 및 종목별 대조 결과는 로컬 증거 원장에 보존했다. SEC 재호출 및 유료 원천 추가 호출 없음.

## D1 실제 적재·반환

기존 D1 client 및 기존 6개 테이블만 사용했다. 스키마 변경·삭제·원본 가격 공개·기존 키 덮어쓰기 없음. 기존 키는 보존하고 신규 키만 삽입했다. 쓰기 전 원본, 고정 실행 계획, 배치별 영수증 및 쓰기 후 값을 보존했다. 쓰기를 자동 재시도하지 않았다.

- 149개 INSERT 문, 4개 bounded batch 완료 및 전 필드 readback 일치.
- 실행 계획 SHA256: `74e9008d27c3244f2a3964e64b71a5dc8d3a6b5892be3b3a82fba688d4a032e2`.
- 적재 완료 시각: `2027-01-02T20:39:55.262Z`.
- 대상 31 CIK 범위 readback: universe 31, scores 39, peer_axes 31, target_prices 39, financial_periods 8, form4 1행. D1의 rows_written=298은 인덱스 등을 포함하는 엔진 통계이며 298개 기업이나 298개 INSERT를 뜻하지 않는다.
- 실제 공개 API 31/31 HTTP 200, 결과 점수·상태 원문 대조 PASS: READY 11, PARTIAL 18, MISSING 2. MISSING 2개는 유효 점수가 없는 상태로 공개했으며 0이나 임의 숫자로 채우지 않았다.
- [RGTI API](https://zgmini.kr/api/company-analysis-v4?symbol=RGTI): 이전 404에서 200/PARTIAL로 전환, score 32.53 및 목표가 0.30, 8분기 목표가 이력 확인.
- [IONQ API](https://zgmini.kr/api/company-analysis-v4?symbol=IONQ): 기존 score 46.00815170105418 및 목표가 22.79 보존.
- 공개 API 검증에서 원본 가격·거래량·시총·EV·원시 배수·내부 가중치/metricScores/rawValues 등 금지 필드 검출 0.

## 실제 Browser 검증

[RGTI 상세](https://zgmini.kr/companies/nasdaq-rgti-0001838359/)에서 1280×900 및 390×900으로 종합 요약 / 실적·수익성 / 현금·자본배분 / 재무·공시 4개 탭을 직접 전환했다. 모든 탭에서 선택 상태·서로 다른 본문·차트/공시·목표가를 확인했다.

- 문서 폭 1265/375px로 두 viewport에서 가로 넘침 없음.
- 요약: 7축 표와 부분 축 미제공 표시, 8분기 점수·목표가 차트.
- 실적·현금: 확보된 실제 7Q/1Y 재무만 차트에 표시.
- 재무·공시: 실제 SEC 공시 링크와 Form 4 자료 미제공 표시.
- 외부 TradingView single-quote 및 advanced-chart 로드 확인. 현재가와 목표가 간 괴리율을 추가 계산하지 않았다.
- [기업 목록](https://zgmini.kr/companies/)에서 실제 점수 정렬 및 상세 링크 반영 확인. IONQ의 기존 목표가 $22.79와 4탭 보존 확인.

## NON_BLOCKING / 유지할 제한

1. Form 4 XML은 기존 KST 18시 이후 수집 정책에 따라 BEFORE_KST_18이었다. 집계 MISSING/null 표시를 검증했으며, 미수집을 거래 0건으로 바꾸지 않았다. 다음 정규 수집 기회에 기존 Core가 수집한다. 이미 성공한 설치·30개 연구를 반복하거나 시간 가드를 우회하지 않는다.
2. RGTI 7Q/1Y 및 일부 축 결측, 표본 2개 MISSING은 현재 자료 범위다. 전체 기업이 READY이거나 모든 8Q/4Y 자료가 확보됐다는 완료 선언은 아니다.
3. 실제 첫 페이지 로딩에서 React hydration error #418 1건이 관측됐다. 원인 및 기존 회귀 여부는 미확정이다. 이후 8회 탭 전환·공개 자료·responsive 검증은 성공했다. 콘솔 오류 0건으로 보고하지 않으며, 현재 MVP 공개 기능을 막는 장애로 확대하지 않는다.
4. Core의 다른 수집 gaps와 B 영수증의 UNVERIFIED 필드는 이 작업으로 해결됐다고 주장하지 않는다.

완료 판정은 #2782의 엔진·공개 연결·실제 화면 MVP 범위에 한한다. 신규 모델 확장·모든 기업 완전 재무자료 확보·전역 사이트 오류 제거를 새 완료조건으로 만들지 않는다.

## 증거 보관

로컬 작업 증거: `C:\Users\c06\.codex\exports\issue-2782-resume-20270102\`.
`listing-preflight.json`, `d1-publication-receipt.json`, `live-api-verification.json` 및 보호된 before/plan/after·research 결과를 보존했다. 인증정보·유료 원본·내부 산식 결과는 저장소에 커밋하지 않는다. 쓰기 영수증이 존재하므로 같은 실행 스크립트를 재실행하지 않는다.
