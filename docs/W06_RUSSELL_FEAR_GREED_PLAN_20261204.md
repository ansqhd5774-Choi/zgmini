# W06 러셀 2000 공포·탐욕 — 실행 정본

[작업 이슈 #1903](https://github.com/ansqhd5774-Choi/zgmini/issues/1903). 이 문서와 이슈를 동일 기준으로 관리한다. 계획 등록은 제품 개발 완료가 아니다.

## 목표 및 작업 범위
러셀 2000 ETF 기반 공포·탐욕을 기존 미국시장/나스닥/다우 카드에 연결한다. 사용자 지시: 검증된 성공 경로를 그대로 재사용하고 다우처럼 불필요한 작업을 추가하지 않는다.
- 작업 브랜치 `codex/w06-russell-fear-greed-20261204`, 시작 Main `4ad4ba45fbec44781529296627fd4fb819b74862`.
- 성공 정본: [나스닥 완료 원장](https://github.com/ansqhd5774-Choi/zgmini/blob/codex/w06-nasdaq-fear-greed-completion-20261204/docs/W06_NASDAQ_FEAR_GREED_COMPLETION_20261204.md), [다우 정정 완료 원장](https://github.com/ansqhd5774-Choi/zgmini/blob/codex/w06-dow-fear-greed-completion-20261204/docs/W06_DOW_FEAR_GREED_COMPLETION_20261204.md), [#1884](https://github.com/ansqhd5774-Choi/zgmini/issues/1884).
- [실행 계획 정본](https://github.com/ansqhd5774-Choi/zgmini/blob/codex/w06-russell-fear-greed-20261204/docs/W06_RUSSELL_FEAR_GREED_PLAN_20261204.md)

## 필수 작업 6단계 (완료 6/6, 100%)
- [x] 1. 기존 ETF 모델에 Russell 2000 설정 및 독립 revision 추가. 후보 IWM/IWC/IWO/IWN/IEF, 기존 7요인·가중치·정규화 재사용. IWC/IWM은 초소형주 상대수익률 대리값(실제 종목 breadth 아님), IWO/IWN은 성장/가치 위험선호 대리값. 기존 승인 유료 저장 reader에서 후보의 실제 유효 입력을 확인하는 기존 계약을 그대로 적용. 누락·권리 불충족 시 해당 입력만 해결.
- [x] 2. 기존 stored/Core/publisher/GET/selector에 Russell 연결, 기존 Nasdaq/Dow 결과·실행·UI 보존. 저장 데이터만 사용, 753거래일→250점, 동일 40파일 공용 수집 한도, 시장별 key/revision/checkpoint. 신규 수집기/스케줄/DB/Workflow 없음.
- [x] 3. 영향받는 기존 테스트 확장, 정확 HEAD 기존 CI PASS 및 PR Main 병합. 신규 전역 Gate 금지.
- [x] 4. 기존 Writer A→독립 B 선별 설치 한 번. 다우 #5644→#5645→#5651 성공 계약 재사용. 별도 준비 요청 #5646 반복 금지. 운영 local-cycle 전체 교체 금지, 필요한 최소 삽입만. 기존 Core 자연 계산 및 저장 검증/CAS/readback 유지.
- [x] 5. 기존 W06 fixed-workflow-run full 1회 또는 동일 유효 증거 재사용. Russell HTTP200 READY 및 250점, 390/1440, 15개 비어있지 않은 선택 조합과 5개 일봉 기간, 1D USA-only, 기존 geometry/실선/시작선/극값 계약 확인. 신규 별도 검증 도구 금지.
- [x] 6. 실제 성공 증거 기록, 완료 원장 및 관련 이슈/PR 종료. 공개 기능 완료와 별도 보호 증거를 분리한다.

## 금지
정상 기능을 증거 회수 목적으로 재설치·재계산·재게시하지 않는다. #5543/#5559/#68·#5657 같은 공통 진단/갱신/보호 원장 회수, 별도 원자료 전수 재검증·민감도 연구·직접 최초 CAS 영수증 재회수·추가 배포 ID 확보를 공개 기능 종료의 신규 선행조건으로 만들지 않는다. 실제 오류가 있으면 영향 범위만 처리한다. 기존 이용권·저장 검증·CAS/readback·보안 및 공개 계약은 약화하지 않으며 미확인 증거를 PASS로 표기하지 않는다. 기존 권리 대장 재사용, 새 공급자 구매/권리 재문의 금지.
## 다음 행동
공개 기능 완료. 정상 운영을 유지하며 추가 설치·계산·게시·검증 요청 없음. 실제 결함이 발견될 때만 해당 범위를 수정한다.

## 실제 코드 연결 위치 (기준 Main 4ad4ba45fbec44781529296627fd4fb819b74862)
| 파일 | 최소 변경 |
|---|---|
| lib/etf-market-fear-greed-r2.mjs | ETF_MARKETS 및 marketEtfRevision에 독립 RUSSELL_ETF_FG_R1, 기존 revision/산식 보존 |
| scripts/pc-writer/etf-market-fear-greed-stored-r2.mjs | 기존 paidDates/readPaidEtfSeries/targetDates 공유; 필요 범위만 확장 |
| scripts/pc-writer/etf-market-fear-greed-cycle-r2.mjs | 기존 private immutable 저장 및 CAS/readback에 독립 Russell contract |
| scripts/pc-writer/us-breadth-paid-r2-cycle.mjs | 기존 Core finally에서 독립 실패 격리, 추가 provider 수집 없이 공용 budget |
| scripts/pc-writer/local-cycle.mjs | 필요할 때만 onRussellOutcome/report.russell 최소 삽입 |
| worker/nasdaq-fg-public-r1.mjs 및 app/api/fear-greed/russell/route.ts | 기존 저장 전용 projection 재사용, 독립 key fear-greed:russell:etf-r1 및 schema 후보 ZGMINI_RUSSELL_ETF_FG_PUBLIC_V1 |
| app/fear-greed/usa/market-selector.tsx, cnn-panel.tsx, 기존 공통 chart | Russell READY일 때만 활성, 기존 보라색 #a855f7, 단일/복수 선택과 기간 계약 유지 |
| 기존 ETF/Core/W06 회귀 및 실제 관측 테스트 | 관련 범위만 확장 |

## 산식 후보
IWM 기준 가격/125일 평균(20%), 252일 범위 위치(15%), 최근 20일 거래량 방향(15%), IWC/IWM 상대수익률(15%), 20일 연율화 변동성 역방향(15%), IWO/IWN 상대수익률(10%), IWM/IEF 상대수익률(10%). 기존 직전 252개 원시값 percentile 및 소수 첫째 자리 가중합. 분할조정 종가, 배당 재투자 미반영. IWC는 Russell Microcap으로 Russell 2000 구성종목의 직접 참여율이 아니다. 공식 ETF 정의: https://www.ishares.com/us/products/etf-investments 및 https://www.ishares.com/us/products/239710/ishares-russell-2000-etf , https://www.ishares.com/us/products/239716/IWC . 실제 유료 저장 데이터 적합성은 기존 런타임 계약으로 확인한다. 후보 선택은 계획상 제안이며 기존 Nasdaq/Dow 변경 없음.

## 기존 성공 실행 양식
- [다우 A #5644](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5644): pc-job + pc-job label, ZGMINI_PC_JOB_V1, writer-install-preimage-readonly, 신규 requestId 및 정확 merged source/manifest SHA256.
- [다우 효과 PR #5645](https://github.com/ansqhd5774-Choi/zgmini-pc-control/pull/5645): ZGMINI_WRITER_B_PREPARATION_EFFECT_V1, 실제 A preimage 및 candidate, 필요한 파일만. [B #5651](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5651): pc-writer-source-install, ZGMINI_PC_WRITER_INDEPENDENT_B_REQUEST_V1, 실제 closed A/effect SHA256, 정확 기존 라벨 및 요청 양식 재사용. 신규 실행에는 새 고유 ID/해시 사용, 과거 값 복사 금지. 기존 준비 실패 #5646 별도 재현 금지.
- [다우 공개 #1895](https://github.com/ansqhd5774-Choi/zgmini/issues/1895): 기존 fixed-workflow-run, ZGMINI_FIXED_WORKFLOW_REQUEST_V1, workflow=w06-cnn-production-viewport-readonly, 새 UUID, inputs.mode=full. 기존 Run 47174493998은 성공 선례이지 Russell 실측 아님. 실제 성공 terminal/Run 결과 확인 후 종료. 기존 공용 CI와 관측기 외 신규 경로 금지.

## 완료 판정
기능 개발 6단계만 관리한다. 공개 READY 및 UI 성공 후 내부 보호 증거가 별도 미확인이라는 이유로 50% 판정을 유지하거나 재설치/재게시하지 않는다. 기존 보안·권리·CAS와 결측 차단은 그대로 적용. 계획 등록 이후 바로 구현 단계로 진입하며 다른 시장·공통 담당의 작업 대기를 전역 Gate로 사용하지 않는다.

## 완료 원장 — 2026-12-04 05:24 KST
**PUBLIC_FEATURE_COMPLETE (6/6, 100%).** 내부 보호 원장 직접 회수는 미확인으로 분리하며 정상 기능 완료의 추가 조건으로 삼지 않는다.

| 항목 | 실제 증거 |
|---|---|
| 본체 PR [#1904](https://github.com/ansqhd5774-Choi/zgmini/pull/1904) | HEAD 04953585df85d2903e51ead6c8cea3baac1c63fe, CI 4/4 SUCCESS, Main merge 34d507594c93385efb9409b474b5fddb038b23fb |
| Writer A [#5662](https://github.com/ansqhd5774-Choi/zgmini-pc-control/pull/5662) | CI 3/3 PASS, merge a654bc6257ea6c20ad07cf59216412ca87ec8bc9 |
| [#5663](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5663) | Run 47191477239, PASS/SUMMARY_ONLY, JSON/TXT 일치, closed; execution f26d3c07ee4db79270659e4b048592904bbf6537 |
| Writer B effect [#5664](https://github.com/ansqhd5774-Choi/zgmini-pc-control/pull/5664) | CI 3/3 PASS, merge 635cb558217c040582b54862fbda3d69f45dff5c; effect SHA256 e52167986f1f724110b8808b2583ad6b6aa01cfa974f3920c7e45aad6c313812 |
| [#5666](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5666#issuecomment-7390874792) | SUCCEEDED/WRITER_B_INSTALLED_VERIFIED, 5 files, actual Writer 067bb3b9e080b71e3790f2da807cc03bed5d59fc, candidate 34d507594c93385efb9409b474b5fddb038b23fb, manifest 310384cd0cb99d5b511486d6201fd6356f94688f9e978da162f1288ca5e757c8, JSON/TXT 일치, REPORT_UPLOAD VERIFIED; closed |
| [#1905](https://github.com/ansqhd5774-Choi/zgmini/issues/1905) | Run 47193357412 3/3 SUCCESS; 05:14 KST 503/UNAVAILABLE, 관측 완료; 설치 후 최초 게시 전 상태, 당시 원인 미확정 |
| [#1907](https://github.com/ansqhd5774-Choi/zgmini/issues/1907) | [Run 47195240501](https://github.com/ansqhd5774-Choi/zgmini/actions/runs/47195240501) 3/3 SUCCESS; job 144571486181; HEAD 2c46ac8fe8dd99c78502b795e3d7954d55482c3e, artifact 15770046667; 05:24 KST 두 viewport HTTP200 READY, 25.5점, 2026-12-02, 250/250 |

- API https://zgmini.kr/api/fear-greed/russell, UI https://zgmini.kr/fear-greed/usa/ . 390/1440 각각 15개 조합×5기간(1W/1M/3M/6M/1Y), 총 150개 관측. Russell 포함 80개. 복수 선택 색상별 2~4 paths 및 각 moves=1, 1W 시작점 delta=0, 단일 extrema=2/복수=0, USA 단독만 1D 가능. 1Y USA 포함 시작점 delta 0.643/1.417px 관측(기존 실제 날짜 차이), ETF끼리 0. 단독 카드/gauge/plot geometry 기존 시장과 일치. 390: card 352x256/plot162x54, 1440: card683x273/plot357x124. 로그 검증이며 스크린샷 개별 육안 확인은 하지 않음.
- 기존 미국시장 46.7, Nasdaq 22.5/250, Dow 24.2/250 정상. 기존 paid archive, 7요인, 753세션 계약과 250점, 기존 40파일 한도, 저장 전용 공개 계약 유지. 기존 stored adapter 미변경. A/B 선별 설치 1회, 별도 준비 요청 없음. 공용 접수기 최초 reject 후 독립 B 성공; 원본 기록 보존. 최초 공개 관측 503 이후 추가 자연 실행 기회가 지난 뒤 200 확인. 정확 첫 Core 실행 원장/시각은 미회수. 새 수집기, 스케줄, DB, Workflow, 공용 Controller 갱신 없음.
- 내부 raw 753일 원문, 최초 private checkpoint 및 정확 D1 CAS receipt, 보호 상태/Workflow 활성 사후검사, 정확 Cloudflare deploy ID는 별도 미확인. 공개 READY를 내부 원장 전체의 독립 확인으로 확대하지 않는다. IWC/IWM은 직접 종목 breadth가 아닌 대리값. 별도 보호 조회 개발/요청/재설치 금지. 
- 관련 본체 PR 1개, 제어 PR 2개 병합; 실행 관측 및 설치 이슈 종료 대상 #1905/#1907/#5663/#5666. #1903 최종 종료 후 원장과 동일 상태. 공용 #5543/#5559/#68 등은 별도 담당 범위로 변경하지 않는다.
