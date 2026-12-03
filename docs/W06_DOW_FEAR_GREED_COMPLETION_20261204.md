# W06 다우 공포·탐욕 실제 공개 적용 원장 — 2026-12-04 KST

## 2026-12-04 사용자 지시 — 현행 완료 기준 정정 (이 절 우선)

나스닥 완료 원장과 동일하게 **공개 기능 완료와 내부 증거 회수를 분리**한다. 아래 기존 계획/진행률 5/10·대기 순서는 역사 기록이며 현행 필수 단계가 아니다.

- 공개 기능 개발·운영 적용: COMPLETE. #1886 Main 병합 및 CI 4/4, #5651 6파일 실제 설치, #1895 Run 47174493998 HTTP200 READY 24.2/250 및 390/1440 화면 70관측 성공을 재사용한다. 공개 기능 완료율 100%.
- 추가 Controller 갱신(#68/#5657), 판독기 운영 해시, 보호 원장 재조회, 별도 753일 원자료 재검증·경험적 민감도·최초 D1 CAS 직접 영수증·정확 deployment ID 확보는 #1884 공개 기능 종료의 선행조건에서 제외한다. 기존 #5543에 미확인 증거를 남긴다. 원자료/이용권·직접 D1 검증을 PASS로 변경하지 않는다.
- 기존 승인된 데이터 이용권, 산식, runtime 저장 검증·CAS/readback, 보안 및 공개 계약은 변경하지 않는다. 실제 원자료 재검증, 계산·설치·게시 재실행, 새 전용 검증기/Workflow/DB/수집기, 공용 갱신 반복 조회 금지. 실제 새 오류나 상충 증거가 발생하면 해당 범위만 별도로 해결한다.
- 남은 기능 담당 작업은 이 정정의 원격 반영과 #1884 종료뿐이다. 공통 진단의 실제 인수/완료는 추정하지 않는다. 러셀도 동일한 성공 경로와 완료 범위만 재사용한다.


## 판정
PUBLIC_READY / INTERNAL_EVIDENCE_PENDING. #1884 유지. 10단계 중 1,4,5,6,7 완료, 8/9 운영 설치·공개 검증 부분 완료, 2/3 직접 실자료·경험적 검증 미완료, 10 부분 기록. 보수적 단계 완료율 5/10(50%) 유지. 사용자 기능 공개 성공과 전체 증거 완료를 구분한다. 정상 설치·계산·게시를 증거 회수만을 위해 반복하지 않는다.

## 소스 및 실행
- 개발 [#1884](https://github.com/ansqhd5774-Choi/zgmini/issues/1884), [#1886](https://github.com/ansqhd5774-Choi/zgmini/pull/1886), 개발 branch codex/w06-dow-fear-greed-20261204. 정확 HEAD b173a7508076e44df19a6da6aa5ce9d4bda294bd CI 4/4, merge 67434c62b48a8a2acccf135b3508489c713109ad, Main CI 5/5. [계획 및 성공 경로](https://github.com/ansqhd5774-Choi/zgmini/blob/67434c62b48a8a2acccf135b3508489c713109ad/docs/W06_DOW_FEAR_GREED_PLAN_20261204.md).
- 산식 DOW_ETF_FG_R1, DIA/EDOW/DJD/IEF, 7요인 20/15/15/15/15/10/10, 753세션/250점. 실제 source 및 read-only GET 계약은 merge SHA 참조. DIA/DJD는 배당성향 대비 위험선호 대리값, 실제 성장주 breadth가 아니다. 기존 Nasdaq 그대로.
- A 명세 [#5643](https://github.com/ansqhd5774-Choi/zgmini-pc-control/pull/5643) merge d6aaa3a0c39fd2c399b0c71253e424ff6b3c2915; [#5644](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5644) PASS/SUMMARY_ONLY, 동일 requestId 두 자동 Run 47170121413/47170122220, actualExecutionSha f26d3c07ee4db79270659e4b048592904bbf6537. 원본 파일별 목록은 보호 상태, 원본 요청 재실행 없음.
- B 효과 [#5645](https://github.com/ansqhd5774-Choi/zgmini-pc-control/pull/5645), merge 0d5a870f43b845a29a911307127c52bb18cfdc09, effect 14e55309aea16409ba74a6dc6eab41f3d732cc4e91b0297899e5712d16883b4a. 5개 파일 정확 교체 및 local-cycle insert-only 4 anchors, 실제 나스닥 #5600 재사용.
- [#5646](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5646) BLOCKED WRITER_B_SINGLE_PC_MAIN_SOURCE_STOP, operationalWrites=0. 임시 checkout 대 live control Main 경합 가능, 정확 시점 SHA 미확인. 기존 독립 B 자체 검증 사용. 실패 기록 보존, 준비 원본 반복 없음.
- [#5651 실제 성공](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5651#issuecomment-7388099137) SUCCEEDED / WRITER_B_INSTALLED_VERIFIED, actual Writer 791472fbc942d420fb5d6ed4c6015e2b5703ab61, candidate 67434c62b48a8a2acccf135b3508489c713109ad, 6 files, manifest 310c4a2e92fd02863eb0e09702ffc3c0971f87043967ef9c6a061e6e1e5acd47. [JSON](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/main/results/maintenance-b5644000-1884-4e1f-9a60-202612040002.json), TXT와 원본 댓글 일치. REPORT_UPLOAD VERIFIED; PROTECTED_STATE_UNCHANGED/WORKFLOW_ENABLED UNVERIFIED 유지. 초기 공용 admission 거절은 독립 실제 설치 성공과 구분. 이슈 종료.

## 실제 운영 공개 검증
- [#1895](https://github.com/ansqhd5774-Choi/zgmini/issues/1895#issuecomment-7388301061), requestId 18845651-2026-4fd0-8a10-202612040001, [Run 47174493998](https://github.com/ansqhd5774-Choi/zgmini/actions/runs/47174493998), admit-issue/cnn-live-ui/report-issue 3/3 SUCCESS. 실제 observer checkout 82aee5a17e327f3b8f050d7de66ca6856dfebcd5 (job checkout log). Job 144496730617, [artifact 15761025750](https://github.com/ansqhd5774-Choi/zgmini/actions/runs/47174493998/artifacts/15761025750), 5,694,851 bytes. 화면 캡처 생성은 로그 확인, 개별 이미지 원문 육안 검사는 미수행.
- 2026-12-04 03:32 KST 두 viewport 실제 GET HTTP200 READY DOW_ETF_FG_R1, 2026-12-02, 24.2점 극단적 공포, 250/250 유효 점수. Nasdaq 22.5점/250점, USA 48.5점. 다우 실제 selector enabled.
- 7개 조합 × 5기간 × 2 viewport = 70개 관측. 단일 30개 최고·최저 2개, 복수 40개 extrema=0, 모든 복수 선별 실제 SVG path 수 = 선택 시장 수, 각 M=1. 1D 버튼 USA-only 활성, ETF 포함 비활성. 단일 card 390px 352×256, plot 162×54; 1440px 683×273, plot 357×124, 세 시장 동일. 1W 모든 복수 시작 X 모바일 8, PC 28 동일. 1M/3M/6M 시작 차이 0; 1Y USA+ETF 포함 3개 조합에서 모바일 0.643px/PC 1.417px 차이, Nasdaq+Dow 0. 날짜 차이에 부합하는 관측이지만 1Y 실제 최초 날짜 별도 로그 없음. 임의 좌표 보정/가짜 값 추가 금지. 기존 사용자 지침대로 실제 날짜 유지.
- 공개 서비스: https://zgmini.kr/fear-greed/usa/ ; https://zgmini.kr/api/fear-greed/dow . 실제 저장 GET은 D1 readOutput + 공용 projection만 사용. 따라서 공개 저장 결과 존재는 실증. 정확 private 계산 영수증/직접 D1 row 및 CAS/readback 로그는 이 공개 관측에서 확인 불가.
- 새 공급자 호출, 새 PC 실행/재설치, 신규 Workflow, D1 쓰기 요청 없음. 운영 관측 요청 자체는 읽기 전용.

## 잔여 증거
1. 기존 보호 결과 인계 [#5543](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5543#issuecomment-7387069760) 재사용. 운영 753일 원본 receipt/4종별 유효 수, 구매 기간·민감도, private derived SHA 검증 및 최초 D1 CAS/readback 영수증 직접 회수 미완료. 기존 reader는 WINDOW=251 metadata-only 및 Nasdaq 전용. 새 일반 A나 동일 B 반복 금지. 실제 API 250/250와 원본 753/753 증거를 혼동하지 않는다.
2. 정확 Cloudflare deployment ID 미확인; 실제 배포 기능은 위 GET/UI로 확인. 직접 D1/PC 원장 증거를 공개 응답으로 대체하지 않는다.
3. #1895 운영 관측 요청은 완료 처리. #1884는 남은 보호 증거 및 실자료 분석까지 유지. #5646 기존 준비 실패는 실제 B 성공과 연결하여 별도 보존. 다음은 이미 생성된 실제 Core `report.dow` / `dow-last-run.json` 및 최초 게시 receipt의 승인된 집계 조회. 재설치/게시 없이 원본 증거만 회수한다.

## 2026-12-04 04:24 KST — 보호 판독기 공용 반영 점검
- [제어 #5657](https://github.com/ansqhd5774-Choi/zgmini-pc-control/pull/5657) merged f863feaac5f8610c289b380b33647e86b165aaf0, CI 3/3 (기존 영수증). 변경 파일 2개 중 실제 설치 대상은 controller/us-breadth-r2-private-readonly.mjs 1개, 테스트는 제외. 이번 Main 직접 재조회 Git blob ca11a8bc431312bb2ea67f9b6d748f485a9bc941 일치. Git blob과 운영 파일 SHA256은 구분.
- [공용 #68 등록](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/68#issuecomment-7389114374) 및 [#5559](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5559#issuecomment-7387374102), [#5543](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5543#issuecomment-7388823552) 재조회. #5638 갱신 성공은 #5657 병합 이전; 이후 등록된 #5658은 별도 W01 읽기 요청이다. #5657 포함 신규 공용 갱신/운영 파일 SHA256/실제 Dow 반환 영수증 미확인. 설치 접수, 원본 재실행, 신규 공급자 호출, D1 쓰기 없음.
- 새 판독기는 hash-bound derived의 753 receipt records/250 points와 저장 CAS 기록을 구분한다. rawSourceReadbackVerified/calendarContinuityVerified/livePublicationVerified/sameRunVerified는 이 판독기만으로 PASS 불가. preserved-date checkpoint에서 fingerprint 소실 시 최초 CAS를 추정하지 않는다. 753일 실자료 구매 범위·민감도도 별도 기존 보호 증거 필요.
- 다음: 공용 적용의 실제 파일 포함/운영 해시 증거를 확인하고 기존 승인 보호 반환에서 dowLastRun/dowCoreOutcome를 회수. 원자료 및 D1 검증 잔여를 실제 증거로 충족한 뒤 최종 종료. 공개 READY 유지, 5/10(50%), #1884 OPEN. 이 기록은 중간 점검이며 최종 완료 원장이 아니다.
