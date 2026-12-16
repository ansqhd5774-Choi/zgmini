# #2258 미국 기업실적 E1-R5 — 최종 완료원장 (정본)

> **최종 상태: 완료 · 100% · 필수 제품 잔여 작업 0건**  
> 기준일: 2026-12-16 KST  
> 제품 이슈: [zgmini#2258](https://github.com/ansqhd5774-Choi/zgmini/issues/2258) · QFR 후속: [#2326](https://github.com/ansqhd5774-Choi/zgmini/issues/2326) · 모바일: [#2327](https://github.com/ansqhd5774-Choi/zgmini/issues/2327) · 뷰포트: [#2328](https://github.com/ansqhd5774-Choi/zgmini/issues/2328)

이 문서가 #2258의 **현재 완료 판정과 이슈·PR 감사 상태에 대한 단일 정본**이다. 이전 날짜별 계획·진행률·관측은 실행 이력으로만 읽고, 현재 상태는 본 문서의 최종 판정을 따른다. 미확정 역사 진단과 CI 관측은 제품 잔여 작업으로 합산하지 않는다.

---

## 1. 완료 범위와 수락 기준

목표는 미국 기업실적 E1-R5의 기존 현재 점수·13개 요소 계약을 바꾸지 않고, 검증된 과거 이력과 별도 NOT PIT 참고 이력을 정규 Writer·저장·공개 API·상세/요약/대시보드 화면까지 연결하는 것이었다.

| 수락 기준 | 최종 결과 | 증거 |
|---|---|---|
| 현재 E1-R5 점수 및 13개 요소 보존 | PASS | 실제 운영 API·Writer 증거와 parity 기록 |
| 실제 저장 점수 우선 | PASS | `VERIFIED_STORED_E1_R5_SNAPSHOTS` |
| 참고 이력의 PIT 오표기 방지 | PASS | `OBSERVATION_PERIOD_REFERENCE_NOT_PIT` |
| 365일 참고 이력과 결측 보존 | PASS | 365 points: READY 334 / PARTIAL 31 |
| Writer가 검증된 cache를 읽기 전용 소비 | PASS | Native 설치·정기 Writer 소비 증거 |
| 현재 점수와 API 저장 결과 일치 | PASS | `/api/market-score` 대조 |
| 상세·요약·대시보드 표시 | PASS | 실제 운영 브라우저 증거 |
| 1주·1개월·3개월·6개월·1년 기간 비교 | PASS | 실제 API 포인트와 화면 비교 |
| 모바일 고지 잘림 및 데스크톱 폭 확인 | PASS | 실제 운영 Chromium 10조합 |
| QFR 원천 신선도 후속 | PASS | Census Q3, PC SQLite, D1 readback, 공개 API |

**제외 범위:** E1-R5 산식·가중치·정규화·현재 점수 계산, 타 도메인 점수 방법론, 임의 과거 데이터 생성, PIT 재라벨, 새 Task/스케줄, 불필요한 UI 문구 추가.

## 2. 최종 운영 데이터와 계보

### 2.1 E1-R5 Reference cache

| 항목 | 최종 운영 증거 |
|---|---|
| Native Writer source | `0c1884f9940027eff6f5f318716bacecfa8b13d5` |
| 등록 | [PC-control #7609](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7609), `SUCCEEDED / WRITER_NATIVE_CORE_REGISTERED` |
| Cache run ID | `96a3bcf9-e279-4886-bba5-4a1ee6344c6c` |
| Cache result | `READY / REFERENCE_CACHE_READY` |
| Reference points | 365 |
| READY / PARTIAL | 334 / 31 |
| Period | 2025-12-15 ~ 2026-12-14 |
| Mode | `OBSERVATION_PERIOD_REFERENCE_NOT_PIT` |
| sourceFingerprint | `f1459927d6e562dbab89aba46d98bbb4ef6407cf399ce067012b2b707e4e61cc` |
| Cache size | 142,782 bytes |
| Cache run receipt | `local-earnings-reference-2258-last-run.json` |
| Stored cache | `earnings-reference-2258/earnings-reference-cache-r1.json` |

Cache 생성 receipt에는 `productionWrites=0`, `providerCalls=0`, `d1Writes=0`, `sqliteOpened=false`가 기록되어 있다. 이는 cache 계산이 점수·운영 DB를 직접 변경하지 않았다는 뜻이며, 이후 정기 Writer 소비·게시와는 별도 단계다.

### 2.2 Writer와 공개 시장 점수 API

정기 Writer는 검증된 cache를 소비했고, 실제 저장 E1-R5 이력을 우선했다. 충돌·결측 참조를 임의로 실제 값으로 승격하지 않았다.

공개 endpoint: [https://zgmini.kr/api/market-score](https://zgmini.kr/api/market-score)

| 필드 | 관측값 |
|---|---|
| earnings score | 74.33184713375796 |
| status | READY |
| updatedAt | 2026-12-15T10:21:43.503Z |
| actualHistoryMode | `VERIFIED_STORED_E1_R5_SNAPSHOTS` |
| reference mode | `OBSERVATION_PERIOD_REFERENCE_NOT_PIT` |
| sourceFingerprint | `f1459927d6e562dbab89aba46d98bbb4ef6407cf399ce067012b2b707e4e61cc` |
| points | 366 |
| valid / null | 335 / 31 |
| actual points | 60 (`VERIFIED_ACTUAL`) |
| reference points | 306 (`OBSERVATION_PERIOD_REFERENCE_NOT_PIT`; 유효 275, 결측 31) |

결측 구간은 2026-01-01~2026-01-31이며 0점·반복값·선형 보간으로 채우지 않았다.

### 2.3 화면별 기능 검증

| 화면 | URL | 검증 결과 |
|---|---|---|
| 기업실적 상세 | [/economic-indicators/earnings/](https://zgmini.kr/economic-indicators/earnings/) | 점수·5개 기간 비교·1년 차트·결측 공백·NOT PIT 고지 |
| 경제지표 요약 | [/economic-indicators/](https://zgmini.kr/economic-indicators/) | 12개 도메인 중 기업실적 행·확장 상세·저장 추이 |
| 대시보드 | [/](https://zgmini.kr/) | 기업실적 카드 미니차트·마지막 관측일·NOT PIT 접근성 라벨 |

상세 화면 비교값은 1주 0.0, 1개월 -1.7, 3개월 +2.3, 6개월 +2.2, 1년 +5.1이다. 기준일은 각 실제 관측 포인트에 연결되며, 비교 기준일과 차트의 마지막 관측일을 혼동하지 않는다.

대시보드에서는 [PR #2322](https://github.com/ansqhd5774-Choi/zgmini/pull/2322)가 누락된 `earningsCalendar` 연결을 추가했다. 기존 `domain.trend` 대신 검증된 `readyEconomicCalendarDisplayWindow`가 실제 저장 이력 우선·NOT PIT 참고 이력을 전달한다.

## 3. QFR 신선도 후속 완료 — #2326

### 3.1 공식 원천·PC SQLite

| 항목 | 값 |
|---|---|
| 공식 원천 | U.S. Census Bureau QFR |
| Observed through | 2026-Q3 |
| Original ZIP SHA-256 | `b2cfcf3c75561c4df5aaf597aa5a3dd736734069fa08189bbf61d76c0ceb9a90` |
| Q3 after-tax manufacturing margin | 18.8920731063226% |
| Revised Q2 margin | 15.296910905034235% |
| PC SQLite sourceVersion / snapshot SHA | `310d555fbd43277cabcba993f69eacfe95829ff2ae30f9c1fe46f291f0a308ee` |
| sourceStoredAt | `1797362659837` |

[PC-control #7680](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7680) 결과는 `PASS / QFR_R2_APPENDED_AND_R3_READBACK_VERIFIED`였다. SQLite commit YES, 새 snapshot/chunk 1/1 추가, 저장 snapshot/chunk 검증 2개, Q3와 수정 Q2 값 확인. 이 단계에서 D1 read/write는 0/0이었다.

### 3.2 D1 단일 키 게시와 정확 readback

| 통제 항목 | 최종 상태 |
|---|---|
| D1 key | `detail:earnings-recession-indicators:census-qfr-mfg-margin:v1` |
| 승인 요청 | [PC-control #7696](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7696) |
| One-shot request | [PC-control #7708](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7708) |
| 실행 | [Workflow #49736872337](https://github.com/ansqhd5774-Choi/zgmini-pc-control/actions/runs/49736872337) |
| Result | `PASS / PUBLICATION_SINGLE_KEY_READBACK_VERIFIED` |
| D1 state | `ALREADY_STORED` |
| Exact sourceVersion readback | `310d555fbd43277cabcba993f69eacfe95829ff2ae30f9c1fe46f291f0a308ee` |
| Exact sourceStoredAt readback | `1797362659837` |

실행 결과 `ALREADY_STORED`는 동일 snapshot이 이미 정확히 존재했다는 의미다. 따라서 최종 실행에서 D1 추가 쓰기 0회, provider call 0회, 자동 재시도 0회였다. 성공 조건은 write 횟수가 아니라 단일 승인 키에 대한 source/body/timestamp의 정확 readback이었다.

공개 QFR endpoint `https://zgmini.kr/api/earnings-recession-census-qfr-margin`는 HTTP 200, `READY`, `FRESH`를 반환했고, 분기·값·source SHA·sourceVersion·sourceStoredAt가 PC/D1 결과와 일치했다.

실행 receipt: [publication result JSON](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/main/results/publication-pc-publication-1f60e2bb-37f9-4b45-93fc-a4d12c8c89e7.json)

### 3.3 QFR 실패·재개 이력

- [#7705](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7705): 첫 manifest의 Publisher SHA-256 한 항목이 63자리로 잘못 고정돼 `PUBLICATION_SOURCE_DIGEST_INVALID`로 preflight에서 중단. Publisher checkout/D1 실행은 SKIPPED, D1 쓰기 0. 실패 요청은 재사용하지 않고 종결.
- [PC-control PR #7707](https://github.com/ansqhd5774-Choi/zgmini-pc-control/pull/7707): 빠진 문자 1개를 수정한 새 content-addressed manifest를 병합. 새 manifest SHA-256 `9c24b229b412fc2a6e0c4ac31dffa129ff98809a5147a02357a949d7f2dbbbe0`.
- 새 단회 요청 [#7708](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7708)은 수정 manifest와 별도 승인 표식으로 접수해 PASS.
- 기존 Q2 승인 #2089/#2768은 Q3 게시에 재사용하지 않았다.

## 4. 모바일·실제 뷰포트 후속 완료 — #2327·#2328

### 4.1 모바일 고지 수정

기존 PR #2330은 다른 페이지 `/earnings-recession/`를 대상으로 했으므로 병합하지 않았다. 실제 #2258 대상은 `/economic-indicators/earnings/`의 `economic-earnings-hero` / `.economic-target-card`다.

[PR #2347](https://github.com/ansqhd5774-Choi/zgmini/pull/2347)에서 기업실적 상세 도메인에만 footer auto-height와 고지 줄바꿈을 적용했다. 다른 경제지표나 공통 카드 UI·점수/API에는 영향을 주지 않는다.

- Cloudflare Git Integration exact commit check: PASS
- Production SEO health: 36/36 public URLs PASS
- Canonical/edge redirect checks: 8개 PASS
- CSS fixture Chromium: 320/375/390/1280/1440px PASS

### 4.2 실제 운영 페이지 Chromium

[PR #2350](https://github.com/ansqhd5774-Choi/zgmini/pull/2350), [실행 #49726898613](https://github.com/ansqhd5774-Choi/zgmini/actions/runs/49726898613)

| 실제 운영 경로 | 320 | 375 | 390 | 1280 | 1440 |
|---|---:|---:|---:|---:|---:|
| `/economic-indicators/earnings/` | PASS | PASS | PASS | PASS | PASS |
| `/economic-indicators/` | PASS | PASS | PASS | PASS | PASS |

총 10개 실제 route/viewport 조합에서 `window.innerWidth`, document width, horizontal overflow, page errors를 확인했다. 기업실적 상세 모바일 3개 폭에서 NOT PIT 고지 전문·줄바꿈·가로/세로 clipping도 검증했다.

[실제 화면 screenshot artifact](https://github.com/ansqhd5774-Choi/zgmini/actions/runs/49726898613/artifacts/16966920788)

## 5. 직접 연관 PR 전체 원장

집계 기준: #2258 구현·검증 및 그 완료를 위한 직접 후속 PR, #2326~#2328 후속 PR, PC-control의 관련 Native/QFR 경로 PR. 숫자 문자열만 우연히 포함된 다른 프로젝트 PR은 제외했다.

### 5.1 제품 저장소 — `ansqhd5774-Choi/zgmini`

**제품 구현·운영 검증 PR 총 27건: 병합 23건, 병합 없이 대체·종결 4건.** 완료원장 자체를 갱신한 문서 전용 PR #2355와 본 정본 원장 개정 PR은 제품 구현 PR 수에서 제외하고 5.3절에 별도 기록한다.

| PR | 최종 상태 | 요약 / 병합 SHA |
|---|---|---|
| [#2275](https://github.com/ansqhd5774-Choi/zgmini/pull/2275) | MERGED | Writer read-only reference consumer · `2c56446ff442f05af2e29486bcb7bd70b8281d5d` |
| [#2279](https://github.com/ansqhd5774-Choi/zgmini/pull/2279) | MERGED | 저장 Writer runtime evidence export · `6526a5e0b0b06fa2f8e3f422c9ec15933328196b` |
| [#2281](https://github.com/ansqhd5774-Choi/zgmini/pull/2281) | MERGED | 저장 Writer display observer · `366d2f5f55968f805460d2304a97ae615c04bcc6` |
| [#2284](https://github.com/ansqhd5774-Choi/zgmini/pull/2284) | CLOSED / UNMERGED | stale-base/file-only scope 수정안, #2331이 current Main에 대체 |
| [#2286](https://github.com/ansqhd5774-Choi/zgmini/pull/2286) | MERGED | cache read-scope failure를 PARTIAL evidence로 보존 · `199672ddfbbea61f1546dca9361859e29bcfb0d8` |
| [#2287](https://github.com/ansqhd5774-Choi/zgmini/pull/2287) | MERGED | evidence export child-process 의존성 제거 · `9a6ea0f1e7d0ca0764a6432414260e836ccf77ba` |
| [#2288](https://github.com/ansqhd5774-Choi/zgmini/pull/2288) | MERGED | 저장 Writer evidence 실패 유형 분리 · `35b260fba1a92d8bad4edf8c40312f9add8bbca9` |
| [#2289](https://github.com/ansqhd5774-Choi/zgmini/pull/2289) | MERGED | 승인된 정확 파일 경로만 읽는 observer · `e6533807ff0c8d6f53197bf49655cfe7a995359f` |
| [#2291](https://github.com/ansqhd5774-Choi/zgmini/pull/2291) | MERGED | 검증된 cache hit에서 corpus 전체 재검사 축소 · `2b65ad82bbbca82aea490c7844f91ab747e3c186` |
| [#2293](https://github.com/ansqhd5774-Choi/zgmini/pull/2293) | CLOSED / UNMERGED | 구형 supervisor 실험, #2312~#2318 및 #7609 실제 운영 경로로 대체 |
| [#2310](https://github.com/ansqhd5774-Choi/zgmini/pull/2310) | MERGED | strict literal approval guard 시험 · `c5a5b0379172cb50866b0ca8d17e0773d153787a` |
| [#2312](https://github.com/ansqhd5774-Choi/zgmini/pull/2312) | MERGED | 현재 Main에 Native reference cycle 연결 · `0fd30f4ce306120af51bb6f4d3b33b1785dc63d7` |
| [#2313](https://github.com/ansqhd5774-Choi/zgmini/pull/2313) | MERGED | 검증된 partial publication 후 reference admission · `03b0430140ba17d2b7fa7a66f33b26f1578d0c53` |
| [#2314](https://github.com/ansqhd5774-Choi/zgmini/pull/2314) | MERGED | 실제 Native Launcher reference 후속 호출 · `93f96e248220ef419ef8918cbeb4356e80896d78` |
| [#2315](https://github.com/ansqhd5774-Choi/zgmini/pull/2315) | MERGED | 정상 cadence의 저장 입력 재사용 · `2682644b0b0da0cf24405f2ddb90699fb29f407e` |
| [#2316](https://github.com/ansqhd5774-Choi/zgmini/pull/2316) | MERGED | producer/Writer cache fingerprint 계약 정합화 · `741b36a62d6e869971e42803aea9d0ed2db2c244` |
| [#2317](https://github.com/ansqhd5774-Choi/zgmini/pull/2317) | MERGED | Reference 준비 판정을 E1-R5 자체 입력으로 분리 · `5c69bafdadb077ceafa99e80b4117f9a8d9ecf89` |
| [#2318](https://github.com/ansqhd5774-Choi/zgmini/pull/2318) | MERGED | Reference 원본 반복 읽기 33회→17회 · `8a66b8ab133f9124dd2a787ea9a95dffaaf7c0f7` |
| [#2319](https://github.com/ansqhd5774-Choi/zgmini/pull/2319) | MERGED | Breadth 비율 검산의 수치 오차 허용 조정 · `763f71076aa8c18c466cfa7758a61fbbfee019f7` |
| [#2321](https://github.com/ansqhd5774-Choi/zgmini/pull/2321) | MERGED | 운영 guidance R2 parser와 Reference parser 정합화 · `ce1a060fcc519a94dab27cb0f0c3815a5f501bf8` |
| [#2322](https://github.com/ansqhd5774-Choi/zgmini/pull/2322) | MERGED | 대시보드 earnings mini-chart 연결 · `f9bc5245b2cbeb535c4c20456b1ce454e4db0e4b` |
| [#2324](https://github.com/ansqhd5774-Choi/zgmini/pull/2324) | MERGED | 실행 계획·완료 원장 초안 갱신 · `90af0591103f5bd3456aa19f7f0949b9dcb5825b` |
| [#2330](https://github.com/ansqhd5774-Choi/zgmini/pull/2330) | CLOSED / UNMERGED | 다른 `/earnings-recession/` 페이지를 수정한 오대상 PR, #2347로 대체 |
| [#2331](https://github.com/ansqhd5774-Choi/zgmini/pull/2331) | MERGED | #2284의 file-only grant 수정안을 최신 Main에 반영 · `05f71e125904e10d9e35663d56f108c1ff98f83b` |
| [#2334](https://github.com/ansqhd5774-Choi/zgmini/pull/2334) | CLOSED / UNMERGED | 실제 페이지에 없는 hero selector를 사용한 검증 초안, #2350으로 대체 |
| [#2347](https://github.com/ansqhd5774-Choi/zgmini/pull/2347) | MERGED | 실제 기업실적 상세 페이지 mobile note wrap · `96d0c5f2a7e8197dd3276fa1d84def98518a5c2b` |
| [#2350](https://github.com/ansqhd5774-Choi/zgmini/pull/2350) | MERGED | 실제 상세/요약 live viewport proof · `fc8d93e5e2eda448c0915318ca533a18685cc0ef` |

### 5.2 PC Controller 저장소 — `ansqhd5774-Choi/zgmini-pc-control`

**총 12건: Git 병합 11건, 병합 없이 대체·종결 1건.** 병합 PR #7671은 실행 불가능한 private-only 경로였고 #7674에서 되돌렸으므로 활성 구현 수로 중복 계산하지 않는다.

| PR | 최종 상태 | 요약 / 병합 SHA |
|---|---|---|
| [#7592](https://github.com/ansqhd5774-Choi/zgmini-pc-control/pull/7592) | MERGED | Native Writer reference 입력 격리·소비 설치 명세 · `43bdae3c9a5a062edd330513e7c8c7aca12f630a` |
| [#7604](https://github.com/ansqhd5774-Choi/zgmini-pc-control/pull/7604) | MERGED | guidance-r2 정렬용 read-only preimage 범위 승인 · `c9c32d97bd3112eaf8feedcb2fa086d2bbdd8842` |
| [#7608](https://github.com/ansqhd5774-Choi/zgmini-pc-control/pull/7608) | MERGED | guidance-r2 운영 효과 승인 · `18fceb9887e9b3e0764289fb8261f39d6ae4b7be` |
| [#7635](https://github.com/ansqhd5774-Choi/zgmini-pc-control/pull/7635) | MERGED | QFR local/D1 freshness read-only 증거 · `1dbfa934a294f3d7b6b3af95962a7ea9e6d9f337` |
| [#7671](https://github.com/ansqhd5774-Choi/zgmini-pc-control/pull/7671) | MERGED → REVERTED | 기존 private-only Writer B 재사용 시도. 공개 저장소에서 workflow가 SKIPPED되어 #7674로 비활성 경로 제거 · `81bea2659ee6d0851525bb629aead1a4b5715e1d` |
| [#7674](https://github.com/ansqhd5774-Choi/zgmini-pc-control/pull/7674) | MERGED | private-only 보호를 유지하고 불가능한 Writer B 경로 제거 · `4520b79e5fc99f4a9544c98078e72e4ab6b7b89b` |
| [#7675](https://github.com/ansqhd5774-Choi/zgmini-pc-control/pull/7675) | MERGED | 고정 Public QFR R2 SQLite append/R3 readback 경로 · `e8e6cadef2b527ed4684940e82cc25a2f887c2a4` |
| [#7691](https://github.com/ansqhd5774-Choi/zgmini-pc-control/pull/7691) | MERGED | R4 Publisher full-history checkout · `23860952caec8d1a3b22d1cf38c9119f4f1841d7` |
| [#7693](https://github.com/ansqhd5774-Choi/zgmini-pc-control/pull/7693) | CLOSED / UNMERGED | #7694가 동일 Publisher SHA 전달을 보완해 대체 |
| [#7694](https://github.com/ansqhd5774-Choi/zgmini-pc-control/pull/7694) | MERGED | approved Publisher SHA를 R4 read-only gate에 전달 · `f8ad0303242b999fe65d04320a33813a498b030c` |
| [#7697](https://github.com/ansqhd5774-Choi/zgmini-pc-control/pull/7697) | MERGED | QFR 전용 단일키·one-shot·0 retry·exact readback workflow · `3db80e998e411edfbf90cfd7d23e8f0e39328615` |
| [#7707](https://github.com/ansqhd5774-Choi/zgmini-pc-control/pull/7707) | MERGED | QFR manifest의 잘못된 63자리 SHA-256을 64자리로 수정 · `c99c230660cd3aac3d1c7b77adfcea6325fd4da2` |

### 5.3 감사 문서 전용 PR (제품 구현 PR 집계 제외)

| PR | 최종 상태 | 범위 |
|---|---|---|
| [#2355](https://github.com/ansqhd5774-Choi/zgmini/pull/2355) | MERGED | 이전 전수조사 부록. 병합 SHA `bd38e91a5ff17b7d61a7dee4c549353c1f645dbf` |
| [#2358](https://github.com/ansqhd5774-Choi/zgmini/pull/2358) | MERGED | 최종 검증 원장·실행 계획서 갱신. 병합 SHA `effd66b2cebfead408ede1d438ece1c52988a9c3` |

## 6. 이슈·실행 요청 원장

### 6.1 제품 및 UI 이슈

| 이슈 | 저장소 | 상태 | 최종 처리 |
|---|---|---|---|
| [#2258](https://github.com/ansqhd5774-Choi/zgmini/issues/2258) | zgmini | CLOSED | 핵심 E1-R5 완료 |
| [#2326](https://github.com/ansqhd5774-Choi/zgmini/issues/2326) | zgmini | CLOSED | QFR Q3 원천·SQLite/D1/API 확인 완료 |
| [#2327](https://github.com/ansqhd5774-Choi/zgmini/issues/2327) | zgmini | CLOSED | mobile detail 고지 수정 완료 |
| [#2328](https://github.com/ansqhd5774-Choi/zgmini/issues/2328) | zgmini | CLOSED | 실제 운영 viewport 10조합 완료 |
| [#2323](https://github.com/ansqhd5774-Choi/zgmini/issues/2323) | zgmini | CLOSED | PR #2322의 초기 회귀 단언 실패를 수정 후 종료 |

### 6.2 Native·QFR 준비·실행 이슈

아래는 운영 결과의 단계별 기록이다. 중간 요청은 최종 성공 요청과 구별해 상태를 표시한다.

| 이슈 | 저장소 | 상태 | 단계·결과 |
|---|---|---|---|
| [#7147](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7147) | PC-control | CLOSED | Native manifest exact preimage read-only |
| [#7603](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7603) | PC-control | CLOSED | Native Writer source install 요청 |
| [#7606](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7606) | PC-control | CLOSED | writer preimage read-only 검증 |
| [#7609](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7609) | PC-control | CLOSED | Native Writer 등록 성공 |
| [#7654](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7654) | PC-control | CLOSED | R2 사전검사 준비 요청 |
| [#7659](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7659) | PC-control | CLOSED | 실제 PC SQLite read-only R2 preflight PASS |
| [#7673](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7673) | PC-control | CLOSED | private-only Writer B가 public repo에서 SKIPPED; 쓰기 미실행 |
| [#7680](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7680) | PC-control | CLOSED | `PASS / QFR_R2_APPENDED_AND_R3_READBACK_VERIFIED`; Q3 snapshot/chunk 추가 |
| [#7690](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7690) | PC-control | CLOSED | R4 dual-source read-only preflight 중간 시도 |
| [#7692](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7692) | PC-control | CLOSED | Publisher SHA gate 입력 보완 전 중간 시도 |
| [#7695](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7695) | PC-control | CLOSED | R4 read-only dual-source preflight PASS |
| [#7696](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7696) | PC-control | CLOSED | Q3 전용 정확한 Owner B 승인·manifest |
| [#7705](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7705) | PC-control | CLOSED | 63자리 manifest pin으로 preflight 실패, D1 단계 SKIPPED |
| [#7708](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7708) | PC-control | CLOSED | 최종 수정 manifest 단회 요청·D1 exact readback PASS |

과거 Q2 승인 [#2089](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/2089) / [#2768](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/2768)은 Q3에 재사용하지 않았다.

## 7. CI·배포·문서 병합 증거

| 대상 | 검증 | 결과 |
|---|---|---|
| PR #2347 exact production commit | Cloudflare Git Integration | PASS |
| PR #2347 production SEO | 공개 URL 36개 | 36/36 PASS |
| PR #2347 canonical/edge | redirect 8개 | 8/8 PASS |
| PR #2347 CSS fixture | 320/375/390/1280/1440px | 5/5 PASS |
| PR #2350 live viewport | 실제 페이지 2개 × 5폭 | 10/10 PASS |
| PR #2350 Node.js CI | Regression 포함 exact HEAD | PASS |
| PR #2350 CodeQL | exact HEAD | PASS |
| PR #2350 Source Secret Scan | exact HEAD | PASS |
| PR #2355 audit document | Node.js CI | PASS |
| PR #2355 audit document | Source Secret Scan | PASS |

PR #2355는 전수조사 문서의 이전판을 Main에 병합한 commit `bd38e91a5ff17b7d61a7dee4c549353c1f645dbf`이다. 본 문서의 이번 정본 개정은 그 후속 문서 전용 PR에서 병합 확인 후 완료 처리한다.

## 8. 범위에서 분리해 유지하는 OPEN 기록

아래 이슈들은 실제 OPEN으로 남겨 둔다. 모두 원인 미확정 역사 진단 또는 일반 운영 프로세스/CI 관측이며, 현재 #2258 기능의 장애나 필수 잔여 작업이라는 근거는 없다.

| 이슈 | 분류 | 유지 사유 |
|---|---|---|
| [PC #7266](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7266) | 2026-12-14 과거 Native publication failure-stage 진단 | 과거 cycle의 세부 실패 단계 미확정. 새 정상 cache/Writer/API 결과와 혼합하지 않음 |
| [PC #7084](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7084) | 작업 지시·실행 프로세스 개선 | 제품 코드 완료와 별도 운영 개선 |
| [PC #7678](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7678) | QFR R2 계약 CI 실패 관측 | 근본 원인 미확정. 후속 exact CI PASS와 같은 실패로 단정하지 않음 |
| [zgmini #2295](https://github.com/ansqhd5774-Choi/zgmini/issues/2295) | 과거 Node Regression CI 관측 | 로그 archive unavailable, 근본 원인 미확정 |

이 기록들은 정본에서 숨기거나 임의로 완료·종결 처리하지 않는다. 별도 책임자·작업 흐름에서 원인이 확정될 때만 갱신한다.

## 9. 비변경·보호 확인

이번 완료의 제품 범위에서 확인된 비변경:
- E1-R5 산식·가중치·13개 요소 계산 계약 변경 없음.
- 다른 도메인의 점수·차트 방법론 변경 없음.
- Reference cache는 별도 NOT PIT로 표시, actual-first 유지.
- QFR D1 게시 시 다른 D1 key 변경 없음.
- mobile fix는 earnings 상세 도메인에만 한정.
- 새로운 Task cadence·예약·Worker/site 배포 명령·불필요한 페이지 문구 추가 없음.
- QFR 최종 게시 실행은 `ALREADY_STORED`; 추가 D1 write 0, provider call 0, retry 0.

## 10. 최종 계수 및 완료 판정

| 구분 | 전체 | 병합 | 병합 없이 대체·종결 |
|---|---:|---:|---:|
| zgmini 제품 구현·운영 검증 PR | 27 | 23 | 4 |
| PC-control 직접 연관 PR | 12 | 11 | 1 |
| **제품·운영 PR 합계** | **39** | **34** | **5** |
| 감사 문서 전용 PR | 2 | 2 merged (#2355, #2358) |

주의: PC PR #7671은 병합 이력에는 포함되지만 private-only 보호조건 때문에 사용할 수 없었던 경로이며 #7674로 되돌렸다. 따라서 “병합 34건”은 제품·운영 PR의 Git 병합 건수이고, 현재 운영 활성 기능 32개를 의미하지 않는다.

- 제품 이슈: #2258, #2326, #2327, #2328 — 모두 CLOSED.
- 필수 제품 잔여 작업: **0건**.
- 역사 진단·미확정 CI·운영 개선 OPEN: 위 4건, 별도 추적.
- 현재 완료율: **100%**.

**종결 판정:** E1-R5 이력·기간 비교, 실제 Writer/API/화면 반영, QFR Q3 source/storage/readback/API, 모바일 고지 및 실제 desktop/mobile viewport 검증을 완료했다. 직접 연관 PR의 병합·대체 관계와 실행 증거를 모두 기록했다. 남은 OPEN 역사 기록은 제품 완료 범위와 분리했다.
---

## 11. PC 운영 실행 요청 전수 원장 — 개별 issue ID와 실행 범위

검색 범위는 zgmini-pc-control의 #2258 parent link, pc-2258-* requestId, #2258 제목/본문 참조, #2326 QFR requestId 및 해당 결과 영수증을 기준으로 확정했다. 숫자 2258 또는 QFR 문자열만 우연히 포함한 unrelated 프로젝트는 제외했다.

**집계:** 아래 PC operational/read-only request 65건은 모두 CLOSED 상태다. CLOSED는 요청 이슈가 종결됐다는 뜻이지 전부 성공했다는 뜻은 아니다. 각 그룹에서 실패·SKIPPED·PASS 결과를 구분한다.

### 11.1 E1-R5 cache·Writer·saved evidence read-only 조사 (20건)

| 목적 | 요청 issue |
|---|---|
| Core 상태/초기 runtime readback | [#7005](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7005), [#7008](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7008), [#7009](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7009), [#7010](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7010) |
| 저장 파일·candidate·cache read-scope 분리 | [#7012](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7012), [#7013](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7013), [#7014](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7014), [#7015](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7015), [#7016](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7016), [#7017](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7017), [#7018](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7018) |
| Reference main readback·saved display 진단 | [#7019](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7019), [#7020](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7020), [#7021](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7021), [#7022](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7022), [#7023](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7023), [#7024](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7024) |
| Exact-file read observer/cache verification | [#7027](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7027), [#7028](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7028), [#7032](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7032) |

판정·교정 이력:
- #7008의 첫 9-path runtime evidence research는 RESEARCH_PREPARATION_FAILED로 child 실행 전에 중단됐다. 이는 실제 cache miss나 데이터 손상 증거가 아니다.
- #7009/#7010 및 #7014~#7018은 승인 read scope를 경로별로 분리해 막힌 경로를 확인했다. 특히 reference cache directory 단독 scope는 실패했으나, 나머지 Writer report·market result·candidate·SEC/CFO/mapping·SQLite 경로는 분리 검증됐다.
- PR #2286은 cache read-scope failure를 점수 실패와 혼합하지 않고 PARTIAL / EARNINGS_REFERENCE_CACHE_READ_UNVERIFIED로 유지했다.
- PR #2287은 read-only export module graph에서 차단된 child-process 의존성을 제거했다. #2288은 saved evidence 파일별 실패 상태를 분리했다. #2289 및 #2331은 승인된 두 파일만 정확히 읽도록 realpath/parent directory 접근을 제거했다.
- #7027/#7028/#7032는 exact file input 경로·저장 Writer 표시·cache 파일 검사 후속 기록이다. 이 단계의 read-only PASS는 실제 cache 계산/게시 완료를 대신하지 않는다.

### 11.2 Native Core·리소스·설치 전후 증거 (23건)

| 목적 | 요청 issue |
|---|---|
| 초기 Reference cycle 및 Native runtime 조사 | [#7051](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7051), [#7070](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7070), [#7072](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7072) |
| 실행 자원·Core status·Native source·manifest preimage | [#7143](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7143), [#7145](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7145), [#7146](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7146), [#7147](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7147) |
| Native release/read-only preimage | [#7550](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7550), [#7551](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7551), [#7554](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7554), [#7556](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7556), [#7557](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7557), [#7561](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7561) |
| Bootstrap/cadence/consumer/batch preimage | [#7579](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7579), [#7583](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7583), [#7587](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7587), [#7591](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7591), [#7594](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7594), [#7597](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7597), [#7601](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7601) |
| Final guidance-r2 Native writer install | [#7603](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7603), [#7606](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7606), [#7609](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7609) |

결정적 증거 및 제한:
- #7143의 당시 free RAM·Native 상태 관측과 #7145/#7146은 과거 cycle 진입 조건의 read-only 증거였다. 진행 중인 Core/Writer를 재시작하는 근거로 사용하지 않았다.
- #7147은 Native Core가 idle인 상태에서도 정확한 release manifest preimage를 허용하는 고정 read-only 증거 요구였다.
- #7550~#7561은 Native release identity, install preimage와 post-install source lineage를 분리해 확인한 증거다.
- #7579~#7601은 bootstrap·cadence·consumer·batch·Breadth 관련 파일별 설치 사전 증거다.
- PR #7604는 guidance-r2 preimage read-only 범위를 승인했고, #7608은 해당 exact source의 Native Core ACTIVATE 효과를 승인했다. #7609에서 SUCCEEDED / WRITER_NATIVE_CORE_REGISTERED가 확인됐다.
- #7592는 Native Writer에 Reference 입력 격리/소비 기능을 연결하는 설치 명세였으며, 설치 전 상태와 실제 cache/Writer 성공을 구분했다. 실제 cache 생성·정기 Writer 소비는 §2의 운영 receipt 및 API evidence에서 별도로 확인했다.

### 11.3 Writer evidence 및 QFR freshness 준비 (6건)

| 목적 | 요청 issue |
|---|---|
| Writer/publication saved evidence read-only | [#7549](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7549), [#7564](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7564), [#7572](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7572), [#7576](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7576) |
| QFR source/Writer evidence | [#7633](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7633), [#7645](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7645) |

이 요청들은 Writer publication 결과·QFR freshness에 필요한 저장 증거를 읽기 전용으로 관측했다. 이 요청의 CLOSED 상태 자체를 QFR D1 update 완료로 해석하지 않는다. QFR의 실제 저장·게시 수락은 §3 및 11.4의 #7680/#7708 결과에 의해 판정한다.

### 11.4 QFR R1–R4 원천·SQLite·D1 단계별 요청 (16건)

| 단계 | 요청 issue | 결과 |
|---|---|---|
| Controller preimage 및 source inventory | [#7637](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7637), [#7638](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7638), [#7639](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7639), [#7643](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7643) | CLOSED — 운영 Controller·source preflight·inventory 확인 |
| QFR SQLite local preflight 반복 | [#7654](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7654), [#7656](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7656), [#7657](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7657), [#7659](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7659) | #7659 PASS — 기존 SQLite Q2 snapshot/chunk 및 새 Q3 source lineage 부재를 확인하는 read-only preflight |
| Private-only B route 시도 | [#7673](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7673) | CLOSED/not_planned — public repository에서 private-only workflow SKIPPED, SQLite write 없음 |
| Public R2 SQLite append + R3 readback | [#7680](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7680) | PASS — Q3 snapshot/chunk 각각 1개 추가, Q2/Q3 source lineage·값 검증, D1 read/write 0 |
| R4 publisher dual-source read-only preflight | [#7690](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7690), [#7692](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7692), [#7695](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7695) | 초기 요청은 publisher checkout/승인 SHA 전달 조건에서 실패; #7695 최종 PASS |
| Exact Q3 B approval | [#7696](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7696) | 단일 D1 key·one-shot·0 retries의 새 exact manifest 승인 |
| 첫 잘못된 manifest 요청 | [#7705](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7705) | PUBLICATION_SOURCE_DIGEST_INVALID; Publisher checkout 및 D1 step SKIPPED, effect 0 |
| 수정 manifest 최종 단회 요청 | [#7708](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7708) | PASS / PUBLICATION_SINGLE_KEY_READBACK_VERIFIED; D1 ALREADY_STORED, exact readback |

QFR 결과 판정: #7680은 실제 PC SQLite append 및 R3 readback 실행이다. 이후 #7708은 별도 승인된 QFR D1 단일 키 게시 경로의 exact readback이다. #7708의 ALREADY_STORED는 동일 snapshot이 이미 있어 추가 D1 write가 없었다는 뜻이지 #7680의 SQLite append가 없었다는 의미가 아니다. 두 실행은 서로 다른 계층·효과이며 중복 게시가 아니다.

### 11.5 별도 운영 인시던트 및 작업 절차

| 이슈 | 상태 | 경계 |
|---|---|---|
| [PC #6846](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6846) | CLOSED | 12/11 운영 이상징후 통합조사. #2258 직접 기능 이슈와 별도 |
| [PC #6889](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6889) | CLOSED | VS Code ptyHost 유휴 PowerShell 누적 정리. #2258 연구 시 자원 관련 운영 부수 인시던트 |
| [PC #7084](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7084) | OPEN | 반복 작업 지시/실행 누락을 다루는 운영 프로세스 이슈. #2258 제품 미완료로 계산하지 않음 |

---

## 12. CI 자동 생성 이슈 및 미확정 실패 관측

제품 코드 PR과 자동 CI 실패 추적 이슈를 따로 집계한다.

| CI 관측 이슈 | 원 실행 | 현재 상태 | 처리 원칙 |
|---|---|---|---|
| [#2276](https://github.com/ansqhd5774-Choi/zgmini/issues/2276) | Node.js CI / Run 48977759353 | CLOSED | 실행별 CI failure tracking |
| [#2282](https://github.com/ansqhd5774-Choi/zgmini/issues/2282) | Node.js CI / Run 48982895639 | CLOSED | 실행별 CI failure tracking |
| [#2290](https://github.com/ansqhd5774-Choi/zgmini/issues/2290) | Node.js CI / Run 48988539555 | CLOSED | 실행별 CI failure tracking |
| [#2294](https://github.com/ansqhd5774-Choi/zgmini/issues/2294) | Node.js CI / Run 49106398736 | CLOSED | 실행별 CI failure tracking |
| [#2295](https://github.com/ansqhd5774-Choi/zgmini/issues/2295) | Node.js CI / Run 49113533817 | OPEN | Log archive unavailable; root cause unconfirmed |
| [#2323](https://github.com/ansqhd5774-Choi/zgmini/issues/2323) | PR #2322 / Run 49572831016 | CLOSED | 초기 dashboard regression assertion 수정으로 종결 |
| [PC #7678](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/7678) | QFR R2/R3 contract Run 49624406469 | OPEN | 실행·Job·Step failure만 알려졌고 root cause 미확정 |

미확정 CI issue는 제품 완료율에 포함하지 않으며 자동 재실행·자동 종결하지 않았다. 후속 PR의 exact-head CI PASS와 과거 실패의 근본 원인이 같다고 추정하지 않는다.

## 13. PR 수량 재검산 및 유효 병합 해석

| 분류 | 전체 PR | Git 병합 | CLOSED / UNMERGED |
|---|---:|---:|---:|
| zgmini 직접 제품·운영 PR | 27 | 23 | 4 |
| PC-control 직접 연계 PR | 12 | 11 | 1 |
| **제품·운영 PR 합계** | **39** | **34** | **5** |

추가 해석:
- PC-control PR #7671은 Git 병합 기록에는 포함되나 public repository에서 private-only workflow를 실행할 수 없는 경로였고 #7674가 이를 되돌렸다. 실제 활성 운영 기능으로 중복 계산하지 않는다.
- PR #2284→#2331, #2293→#2312~#2318/#7609, #2330→#2347, #2334→#2350, PC PR #7693→#7694 대체 관계를 보존했다.
- #7693은 CLOSED/UNMERGED이며 #7694는 MERGED다.
- 문서 전용 PR #2355는 이전 감사 부록으로 병합됐다. 현재 정본 문서 개정은 제품·운영 PR 39건 집계에서 제외한다.

## 14. 최종 CI·병합 이력 재확인

PR #2355 merge commit bd38e91a5ff17b7d61a7dee4c549353c1f645dbf의 post-merge Main Workflow:
- Node.js CI: [#49738953785](https://github.com/ansqhd5774-Choi/zgmini/actions/runs/49738953785) — SUCCESS.
- Source Secret Scan: [#49738953736](https://github.com/ansqhd5774-Choi/zgmini/actions/runs/49738953736) — SUCCESS.
- Production SEO Health: [#49738953857](https://github.com/ansqhd5774-Choi/zgmini/actions/runs/49738953857) — SUCCESS.
- IndexNow notify: [#49738953768](https://github.com/ansqhd5774-Choi/zgmini/actions/runs/49738953768) — SUCCESS.

#2355 PR exact-head validation도 Node.js CI와 Source Secret Scan이 PASS였다. PR #2347/#2350의 UI·live viewport 결과는 §4에 명시된 해당 exact run과 별도로 판정한다.

## 15. 정본·계획서·상태 갱신 계약

- 이 문서 2258_EARNINGS_FINAL_VERIFICATION_20261216.md는 최종 운영 결과, 정확한 source/receipt/merge SHA, PR/issue 계보를 기록하는 단일 정본이다.
- 2258_EARNINGS_CHART_PARITY_EXECUTION_PLAN_20261211.md는 계획 당시 의사결정·역사 진행을 보존하는 실행 이력이다. 12월 16일 최종 상태는 본 정본을 따른다.
- 과거 계획의 83%, 당시 QFR stale, 모바일 잘림, desktop 1440 미검증 등 날짜가 명시된 상태는 과거 관측으로 보존하고 현재 상태처럼 인용하지 않는다.
- OPEN 역사 진단/CI 이슈를 모두 종료해 숫자를 맞추지 않는다. 현재 제품 잔여 작업 0건과 별도 OPEN 이슈 4건은 별도 지표다.
- 새 운영 변경이 없는 한 E1-R5 산식·가중치·cache·UI 또는 Task를 다시 변경하지 않는다.

**현재 최종 판정:** #2258 E1-R5 제품 및 #2326/#2327/#2328 검증 완료. 제품 잔여 0건. 직접 PC operational/read-only request 65건 CLOSED(결과별 성공·실패·SKIPPED 구분), 직접 연계 제품/운영 PR 39건(34 Git merged, 5 unmerged closed; #7671 후속 revert 표시), 별도 OPEN 역사/운영/CI 기록은 §8·§12에 명시했다. 총괄 완료율 100%.
