# #2335 섹터별 공포·탐욕 호버 기능 완료 원장

- **기록일:** 2026-12-17 KST
- **원본 이슈:** [zgmini #2335](https://github.com/ansqhd5774-Choi/zgmini/issues/2335) — `CLOSED / completed`
- **작업 브랜치:** `codex/sector-hover-parity-20261216` — 원격 존재, 기록된 HEAD `fa243d72d6661c2f3c08b21b2b515bff8376950f`
- **최종 판정:** `FEATURE_SCOPE_COMPLETE / RELATED_SOURCE_ATTESTATION_COMPLETE / REQUIRED_REMAINING_0`
- **확인 범위:** 직접 기능·선행 호버·기존 PC 배포 읽기·후속 #7716 출처 검증. 인접 #2028/#2362 및 저장소 전체 미처리 건수를 포함하지 않는다.
- **역사 지시문:** [#2335 초기 작업지시문](2335_SECTOR_HOVER_PARITY_WORK_ORDER_20261216.md). 해당 파일의 초기 `미실행/0%` 표기는 작성 당시 스냅샷으로, 본 완료 원장과 현재 증거를 덮지 않는다.

## 1. 요청 범위 및 구현 완료

홈 섹터별 공포·탐욕 차트에 기존 미국 공탐의 inspection/hover 기능을 재사용한다. 선택 날짜의 실제 동일 날짜 데이터로 하단 11개 섹터 점수와 색상을 연동하고, 마우스/터치 해제 시 최신값 복원, 기존 기간 전환·선택·정렬·극값·테마 차트 동작을 보존한다. 별도 호버 엔진·불필요한 툴팁/설명·디자인 개편·산식/API/DB 변경은 범위 밖이다.

| 작업 | 증거 | 결과 |
| --- | --- | --- |
| 본 이슈 | [#2335](https://github.com/ansqhd5774-Choi/zgmini/issues/2335) | CLOSED / completed |
| 날짜별 점수·호버 구현 | [PR #2336](https://github.com/ansqhd5774-Choi/zgmini/pull/2336) · 병합 `de5bfda89812d1b75e9112c68e81d23dafa3d9d2` | MERGED |
| 홈 1Y 날짜/축 눈금 겹침 수정 | [PR #2339](https://github.com/ansqhd5774-Choi/zgmini/pull/2339) · 병합 `50511618c76fc1da69ade646e0226ad169bbe025` | MERGED |
| 해당 병합 소스 CI | [Node.js CI](https://github.com/ansqhd5774-Choi/zgmini/actions/runs/49710823949) · [CodeQL](https://github.com/ansqhd5774-Choi/zgmini/actions/runs/49710823926) · [Secret Scan](https://github.com/ansqhd5774-Choi/zgmini/actions/runs/49710823945) · [IndexNow](https://github.com/ansqhd5774-Choi/zgmini/actions/runs/49710823929) · [Production SEO](https://github.com/ansqhd5774-Choi/zgmini/actions/runs/49710823901) | 5/5 SUCCESS (해당 역사 SHA의 CI) |
| 실제 PC 기능 동작 | [#2335 현장 기능 확인](https://github.com/ansqhd5774-Choi/zgmini/issues/2335#issuecomment-7746492396) | 섹터 11개·호버/이탈 복원·기간·선택·기존 UI 검사 |
| PC 1Y 겹침 | [#2335 위치 검증](https://github.com/ansqhd5774-Choi/zgmini/issues/2335#issuecomment-7758379930) | 7/7 샘플, 날짜/축 겹침 없음 |
| 사용자 실제 PC·모바일 | [#2335 사용자 확인 기록](https://github.com/ansqhd5774-Choi/zgmini/issues/2335#issuecomment-7762394765) | `USER_CONFIRMED_PASS` — 독립 자동화 전 좌표 로그와 구별 |

**주의:** 현재 `zgmini/main`을 읽은 시점의 SHA `44cbcfa1447472f6c2e5adf320d78f293465d443`는 위 #2339 완료 기준 SHA와 다르다. 위 CI 5/5를 모든 이후 main 커밋의 신규 CI로 해석하지 않는다.

## 2. 선행·운영 후속 작업 완료

| 구분 | 이슈 / PR | 검증 결과 |
| --- | --- | --- |
| 선행 W06 호버 개선 | [#1981](https://github.com/ansqhd5774-Choi/zgmini/issues/1981), [PR #1982](https://github.com/ansqhd5774-Choi/zgmini/pull/1982), [PR #1993](https://github.com/ansqhd5774-Choi/zgmini/pull/1993) | 이슈 CLOSED, PR 2개 MERGED |
| 선행 W06 CI/운영 | [#1984](https://github.com/ansqhd5774-Choi/zgmini/issues/1984), [#1986](https://github.com/ansqhd5774-Choi/zgmini/issues/1986), [#1988](https://github.com/ansqhd5774-Choi/zgmini/issues/1988), [#1991](https://github.com/ansqhd5774-Choi/zgmini/issues/1991), [#1995](https://github.com/ansqhd5774-Choi/zgmini/issues/1995) | 5/5 CLOSED |
| #2335 전용 W05 이전/최종 조회 | [PC #7670](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7670), [PC #7684](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7684) | 2/2 CLOSED; Cloudflare 활성 배포/도메인 읽기 PASS (출처 SHA 인증은 별개) |
| 분리된 출처 검증 | [PC #7716](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7716), [최종 PR #7879](https://github.com/ansqhd5774-Choi/zgmini-pc-control/pull/7879) | #7716 CLOSED/completed, PR MERGED `b48bb4291034adab20c354ca540f877541a89354` |
| 운영 출처 증빙 | [실측 원본 JSON](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/main/results/7716-live-source-attestation-20261217.json), [재사용 검증 도구](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/main/tools/w05-live-source-attestation.mjs) | `PASS / OFFICIAL_CHECK_AND_STABLE_ACTIVE_VERSION_MATCH`, 관측 당시 Git SHA `44cbcfa1447472f6c2e5adf320d78f293465d443`, traffic 100%, domain true, operating writes 0 |

#7716 성공은 **기존 보호 W05 Cloudflare 활성 조회 → 인증된 GitHub 공식 Cloudflare Check → 활성 Deployment/Version 재조회** 경로에 의한 것이다. 별도 Builds API 401/403 권한 문제 자체를 수정한 결과가 아니다. 출처 검증은 **명시된 관측 시점**에 유효하며 이후 새로운 배포까지 영구 인증하는 근거가 아니다.

## 3. 관련 이슈·PR 검색 정리

### 정확 직접 작업
- #2335 본 이슈 1개 CLOSED.
- 구현 PR #2336·#2339 2개 MERGED.
- 선행 W06: 이슈 6개(#1981 및 연결 CI/운영 5개) CLOSED, PR 2개 MERGED = 8개 종료.
- #2335 전용 Cloudflare PC 작업 #7670·#7684 = 2개 CLOSED.
- 후속 #7716 = CLOSED/completed, 최종 검증 PR #7879 MERGED.
- **직접 필수 미처리: 0건**.

### 넓은 후속 검색의 범위
- `zgmini-pc-control`의 `7716` 내용 검색 결과: **Issue 후보 45건 중 OPEN 0**, **PR 후보 44건 중 OPEN 0** (검색 당시 스냅샷). 공통 Controller/Stage·Backlog/CI 등 **간접 참조도 포함**하므로 전부를 #2335 직접 요구로 세거나 정확 직접 PR 목록과 합산하지 않는다.
- #7716 직접 명칭/기능 관련 PR 20개 개별 `merged` 확인: **19 MERGED / [#7832](https://github.com/ansqhd5774-Choi/zgmini-pc-control/pull/7832) 1 CLOSED·UNMERGED**. 미병합 종결은 미처리 OPEN PR이 아니다. 정확 관련 번호는 #7718, #7725, #7736, #7739, #7803, #7822, #7823, #7824, #7830, #7832, #7839, #7840, #7844, #7845, #7846, #7848, #7856, #7857, #7868, #7879.
- [#2335 관련 전체 교차 점검 댓글](https://github.com/ansqhd5774-Choi/zgmini/issues/2335#issuecomment-7777874581)을 보조 색인으로 사용한다.

## 4. 별도 진행 과제 및 오인 방지

| 별도 이슈 | 상태 | 본 완료 원장과의 경계 |
| --- | --- | --- |
| [#2028 공통 차트 캘린더/기간 일원화](https://github.com/ansqhd5774-Choi/zgmini/issues/2028) | OPEN; [PR #2029](https://github.com/ansqhd5774-Choi/zgmini/pull/2029) OPEN | 여러 화면·차트의 별도 개선. 공통 컴포넌트를 수정할 수 있으나 #2335 미완료의 증거 아님 |
| [#2362 순환매 지수 overlay](https://github.com/ansqhd5774-Choi/zgmini/issues/2362) | OPEN; [PR #2374](https://github.com/ansqhd5774-Choi/zgmini/pull/2374) OPEN | 동일 섹터 차트 영역 신규 기능. 기존 호버/11개 점수 보존을 요구하나 별도 담당 범위 |

독립 Cloudflare Builds API 인증 오류, 과거 CI 실패·진단 이슈, 중간 설치 차단을 근거로 종결된 #2335/#7716을 재개하지 않는다. 새로운 기능/문구·Tooltip·UI/산식/API/DB/D1/Worker/Controller 변경 및 재배포를 이 원장이 승인하지 않는다.

## 5. 최종 진행률과 종료 기준

| 범위 | 완료율 | 필수 잔여 |
| --- | ---: | ---: |
| #2335 사용자 확정 호버 기능·1Y 겹침 해소 | 100% | 0 |
| #2335 직접 이슈·PR 및 선행·전용 운영 조회 | 100% | 0 |
| 분리 #7716 활성 버전–GitHub 커밋 실측 출처 검증 | 100% | 0 |
| 인접 #2028·#2362 별도 기능 | **본 원장 진행률 분모에서 제외** | 별도 OPEN |

**최종 판정: `#2335 COMPLETED / #7716 COMPLETED / REQUIRED_REMAINING=0`.** 기존 완료 증거를 재사용하고 원본 이슈·브랜치·관련 PR을 재개하거나 중복 생성·재설치·재실행하지 않는다.
