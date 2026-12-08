# 역사 증거 전용 — D218 이후 실행 금지

이 파일은 이전 명세 원문 보존본이다. 모든 과거 작업 계획·진행률·승인 대기 지시는 현행 [D218 명세](../STOCK_PAGE_SPEC.md)로 대체되었다. 사용자 확정 요구와 실제 증거만 참조하며 과거 지시를 재실행하지 않는다.

# ZGMINI 기업 페이지 개발 명세

- 관리 이슈: #1883
- 전용 브랜치: `codex/stock-page-20261204`
- 상태: 아이온큐 1개 카드 및 SEC 12항목 자동 게시 운영 확인; 후속 상세 개발은 D044/D063 우선

## D044 — 현행 우선 작업 계획: 아이온큐(IONQ) 단일 기업 (2026-12-05 KST)

[사용자 범위 정정 및 종료 원장](https://github.com/ansqhd5774-Choi/zgmini/issues/1883#issuecomment-7408268780)이 D008~D014 및 후속 전수 작업의 실행 계획을 대체한다. 아래 역사 기록의 성과·증거는 보존하되 상충하는 실행 지시는 폐기한다.

- 실제 개발·수집·저장·계산·화면 검증 대상은 IONQ 1개(CIK 0001824920). API 범용성은 기존 이용권/공식 지원 범위 및 필요한 대표 기업 표본만 확인한다. 전체 종목의 수집·매칭·커버리지 산출은 향후 별도 범위이며 선행조건이 아니다.
- #5665/#5667/#5675/#5726/#5779 종료(not_planned). 기존 전수 연구 재실행 금지. #5804 공통 운영 복구는 원본 보호 및 별도 복구 범위로 유지하고 IONQ 개발의 전역 차단 조건으로 사용하지 않는다.
- 기존 공용 연구 실행기, SEC 자료·MarketParquet 저장소, 이용권 증거 재사용. 신규 Controller/Watchdog/Runner/Workflow/예약/유료 공급자 금지. SEC 공유 호출 보호 유지; 기존 자료가 없을 때만 허용된 단일 기업 수집 경로 사용. 원가격 공개 금지.
- 현행 작업 순서: (1) 기존 IONQ 카드 유지(10%) (2) API 이용권 및 범용성 검증(10%) (3) IONQ 실제 데이터 확보(20%) (4) 자료 기반 상세 항목 확정(15%) (5) 상세 페이지 구현(25%) (6) 데이터 연결 및 운영 검증(20%). 점수 산식·공개 계약·세부 항목 미확정은 임의 확정하지 않는다.
- 완료 증거: 단일 CIK/티커의 실제 자료 및 날짜·출처·유효성, 확정 항목, 코드/CI 및 실제 화면. 전체 종목 수·매칭률은 진행률에 반영하지 않는다.

## D046 — IONQ 단일 기업 실자료 회수 (2026-12-05 KST)

[#5840 실제 PASS 및 비공개 전달](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5840#issuecomment-7422346992), source a2d6f9059d3c45c088ba24ad71228f1e5bde70e5, resultSha256 ff7fc58ab163838bbd3c74ac8c1e795ec40c36e0f866af70e37bec6e174e815b, private blob 2e1ef1797864b8cd84b6f7527e888fa8345ac9f5 일치. CIK 0001824920 한 기업만 대상으로 재무 10/10 항목 및 174 관측(2023-12-31 이후, 기간/태그별이며 분기 개수 아님), 기존 가격 2026-12-02 IONQ 존재 확인. SEC submissions 단일 추출 파일 없음. 신규 공급자 호출 및 운영 쓰기 0, publicationAllowed=false. 기존 연구 재실행 금지.

[공식 2026 Q3 10-Q](https://www.sec.gov/Archives/edgar/data/1824920/000119312526449829/ionq-20260930.htm)와 [공시 인덱스](https://www.sec.gov/Archives/edgar/data/1824920/000119312526449829/0001193125-26-449829-index.htm)에서 해당 공시일 2026-11-05 및 최신 대표 값 10/10 일치 확인. 기본정보 IonQ, Inc., SIC 7373, 회계연도 말 12/31 등 공식 문서에서 확인. Submissions JSON 직접 조회 실패는 공시 부재가 아님. 전체 공시 목록 자동 연결은 별도 미완료.
 
상세 표시 후보(확정 산식 아님): 개요, 재무상태, 실적, 현금흐름, 발행주식. 귀속 순이익과 연결 순이익, 지배기업 자본과 연결 총자본, 분기와 누적, 결산일과 실제 주식수 기준일을 구분한다. 가격 존재는 가격 공개권이나 기술적 분석 시계열 확보 증거가 아니다. 기존 유료 원가격 미게시. 원자료 재다운로드 및 전체 종목 분석 불필요.

다음: 상세 10대 메뉴 중 확보된 자료와 연결 가능한 항목부터 설계, 미확보 메뉴는 필요한 IONQ 데이터만 추가 확인. 사용자가 확정하지 않은 세부 산식·점수·공개 경로를 임의 확정하지 않는다. 소스/운영 데이터 변경 없음.

## D052 — IONQ 자동 추출 실자료 검증 및 게시 연결 경계 (2026-12-05 KST)

[PR #1968](https://github.com/ansqhd5774-Choi/zgmini/pull/1968) exact HEAD 038e2856eb4a414b7251f56d0cfe8c240ca989ce CI 3/3 PASS; squash Main 46e5a2f30f388f7c4ed68a3c3d0abc3fb7e5d883, 두 변경 파일 blob 일치. [#5852 실제 PASS](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5852#issuecomment-7423364329), resultSha256 875f12d8c67030f04d70d6697a6e7665fe2d439169c941b30336b45fb504f5be, private blob bc6338bb19a9208f517ba86ad754d6717411fe7b 일치. 12/12 available, 기존 공개 10-Q 스냅샷 수치 12/12 정확 일치, 동일 accession 0001193125-26-449829, 결산일 2026-09-30, 공시일 2026-11-05. #5852 completed 종료. 공급자 호출/운영 쓰기/게시 0. 재연구 불필요.

기존 운영 페이지 /companies/ionq/의 날짜 고정 스냅샷은 보존한다. 기존 PC Writer run.mjs와 D1 client 및 market_public_snapshots_v1 테이블 재사용 방향으로, 기업 전용 단일 키/정확한 schema/실제 공시일 비교를 적용하는 최소 연결을 준비한다. 기존 market score key/만료/lease 및 E1-R5 산식·수집 주기를 수정하지 않는다. 신규 공시가 없으면 쓰기 0, 결측/충돌/이전 공시/출처 불일치 시 기존 공개본 유지. 공개 GET은 저장 결과만 조회하고 공급자 호출·계산·쓰기 없음. 공개 payload는 독립 확인된 SEC 공개 사실로 한정하며 보호 연구 wrapper/유료 원가격은 포함 금지. 현재까지 자동 게시/Writer 설치/실제 D1 쓰기 미실행. 새 예약·Controller 등록·전체 종목 매칭 금지.

## D063 — 12개 SEC 항목 자동 게시 운영 완료 및 다음 상세 개발 (2026-12-05 KST)

D052의 미실행 상태를 대체한다. PR #1969 Main 1a4d0a844d5c35e1829b22cde11054ba33905262, exact HEAD CI 3/3, 변경 blob 10/10. [#5869 설치 PASS](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5869#issuecomment-7424960720) installed ff606ad286255b48dca812c22808d7db52f15614, 5파일. [#5880 실행](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5880#issuecomment-7425795521) 동일 source PUBLISH, UNCHANGED_SOURCE. [#5883 게시 원장](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5883#issuecomment-7425835401) VERIFIED, 12/12 값/기간/단위 일치, accession 0001193125-26-449829, storedAt 1796420494001, bodySha256 e2d282c8cb4d8e20eabe47551e1da9e29ca2cb15a2ad885971fb02bb342b2dfd. 사용자 첨부 화면에서 D1 stored 전용 문구 영업현금흐름(누적) 및 12개 표시값 확인. fallback 문구는 영업현금흐름(9개월 누적)으로 다르다. [#5886 Cloudflare 조회](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5886#issuecomment-7425900056) PASS SUMMARY_ONLY; 활성 Version ID 독립 대조는 미확인, 사용자 화면과 소스 분기 비교로 공개 연결 확인. 최초 12개 자동 게시 세부 작업 6/6 완료. 전체 10대 메뉴 미완료로 #1883 유지.

다음 상세 개발: #5840 보존된 174 관측에서 시계열 범위 대조 완료(재수집 0). 매출/영업손익/귀속 순이익/연결 순이익/기본 EPS 각 2024Q1~2026Q3의 Q1~Q3 직접 관측 9개 및 2023~2025 연간 3개. 재무상태 4항목(자산/부채/지배기업자본/현금) 각 12 결산일 관측. 영업현금흐름 12 누적/연간, 발행주식은 공시표지와 결산일 각 12개로 구분. Q4 손익/매출은 동일 회계연도 연간-9개월 누적의 출처/정정공시 정합성 검증 후 파생 가능; EPS는 연간 EPS에서 누적 EPS 차감 금지(가중평균주식수 차이). 현금흐름 단일 분기는 동일 회계연도 누적 차분 검증. 결측을 0으로 대체하지 않는다. 1차 상세 시계열 설계는 기존 자료가 있는 재무/실적 메뉴부터; 신규 공급자 호출, 기존 12항목 게시 경로 반복 설치 및 전체 종목 매칭 금지. 확정하지 않은 점수/산식은 추가하지 않는다.

## D074 — 재무 시계열 게시 완료, 화면 미검증 및 후속 성장성 후보 (2026-12-05 KST)

PR [#1974](https://github.com/ansqhd5774-Choi/zgmini/pull/1974) Main 29b0f1973107c29b5d50b417e832ba2e7491fa12, PR [#1978](https://github.com/ansqhd5774-Choi/zgmini/pull/1978) Main 7cf10288791dd9597f10b1373db4a28270a9f299, exact HEAD CI 3/3 각각 PASS. 자동 원본 변환 #5906은 기존 #5897 시계열 167/167 값/기간/방식/출처 동일. 공개 투영 #5911 동일 167개. 149 직접 공시, 16 파생, 2 누락(2024/2025 Q4 EPS). [#5923 운영 설치](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5923#issuecomment-7426852811) SUCCEEDED, installed 0be9cff201f6ec60abde7ace36d528ca1f684764, 5파일. [#5927 실행](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5927#issuecomment-7426962105) 08:18:16 KST 동일 source PUBLISH, history/filing UNCHANGED_SOURCE, D1 쓰기 0. [#5929 게시 원장](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5929#issuecomment-7427036935) VERIFIED, storedAt 1796426182137, 167/167 exact, SHA256 f5896d5aa1687a944ec92c81dadcbe4f100b7538a32ec613dfab89fd68f3e7d5. 신규 D1 key public:company:ionq:history:v1. 재설치/재수집 금지.

[#5931 Cloudflare 공식 GET](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5931#issuecomment-7427063903) PASS, SUMMARY_ONLY. 활성 Version ID 및 공개 차트 렌더링·조작 미검증. 기본 웹 조회 실패, 과거 직접 HTTPS DNS 실패 재사용. 유료 도구 금지. 운영 연결 4/5(80%), 전체 30% 확인 하한. 공개 화면 증거만 남은 상태에서 다른 승인 범위의 작업은 계속한다.

### 다음 독립 개발 후보: 성장성 및 실적 변화

새 수집 없이 #5911 공개 SEC 시계열(보존 blob 8407b87c41067a468785d315757dbaa085f0d466)에서 동일 분기 2025Q3 → 2026Q3 비교를 실시했다. USD, EPS는 USD/주.

| 항목 | 2025Q3 | 2026Q3 | 절대 변화 | 상대 성장률 후보 |
|---|---:|---:|---:|---:|
| 매출 | 39866000 | 173831000 | 133965000 | 336.038228% |
| 영업손익 | -168813000 | -433075000 | -264262000 | N/A |
| 귀속 순이익 | -1054955000 | 563957000 | 1618912000 | N/A |
| 연결 순이익 | -1055612000 | 563114000 | 1618726000 | N/A |
| 기본 EPS | -3.58 | 1.42 | 5.00 | N/A |
| 영업현금흐름(분기) | -123078000 | -315537000 | -192459000 | N/A |

비교 기준은 동일 기간/단위/태그의 직접 또는 검증된 파생값이며, 상대 성장률 후보는 양의 전기값·비음수 당기값에서만 (당기/전기-1)×100. 음수 기준 또는 부호 전환은 절대 변화와 흑자전환/적자확대 등의 상태를 분리하고 성장률로 오인시키지 않는다. EPS 2개 누락은 그대로 보존. 이는 세부 표시 후보의 검증 자료이며 확정 점수 산식·가중치·게시 계약이 아니다. 다음은 동일 분기 및 연간 비교 가능 범위를 기존 시계열에서 계산하고, 표시 항목 후보를 확정하기 위한 근거를 기록한다. 신규 데이터 공급자, 가격 노출, 전 종목 매칭 없음.

## D076 — 성장성 비교 실자료 및 Main 반영 (2026-12-05 KST)

[#5936 실자료 PASS](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5936#issuecomment-7427261825), source a1f57d02e3b7ba596f5c9719067198ebaf5bce32, resultSha256 70e07640f6120dd28c97bf8aae0e7c9851397662c590b233c4fce630892acdbf, private blob 197fc78ab8b77587538ba670350e8e19d26a4631. 기존 #5911 입력 재사용, 신규 수집 및 쓰기 0. 6항목 분기 41/42, 연간 12/12, 전체 53/54 비교 가능, 일반 백분율 9, 절대 변화/부호 상태 44, EPS 누락 비교 1. 실제 모듈 결과가 D075 독립 계산과 동일. [PR #1985](https://github.com/ansqhd5774-Choi/zgmini/pull/1985) CI3/3 (47447914140,47447914163,47447914189), Main e6d60f39ad30910bd0dce69b290dc7c51f1e9eae, 5파일 blob 동일. Main 타담당 변경 3파일과 겹침 없음, 정상 squash. 기존 시계열 공개 데이터에서 동일 시작/종료일의 전년 기간만 비교, 양수 기준/비음수 당기만 백분율, 그 외 절대 변화와 부호 상태. 누락 유지. 기존 차트 아래 비교값과 전기 SEC 원문 링크, 사용자 확정 점수 아님. Writer/D1/수집기/예약 변경 및 재설치 없음. 성장성 비교 3/4(75%), 공개 화면 미검증. D074의 시계열 게시 VERIFIED 증거 보존. 다음: 기존 Cloudflare Git 자동배포 및 합법적인 공개 화면 증거 확보, 이후 재무 비율 후보(공개 SEC 값만, 동일 기간/기준, 분모 0·음수 처리 명시) 검증. 점수·가중치·가격 공개 임의 확정 금지. 전체 30% 확인 하한 유지.

## D077 — 사용자 제공 화면 증거 및 SEC 재무비율 후보 (2026-12-05 KST)

사용자 첨부 캡처 image(20261204-234327).png (1055×488): 재무·실적 추이, 결산일 2026-09-30/공시일 2026-11-05, 매출 분기 차트 11막대(2024Q1~2026Q3), 2024Q4/2025Q4 사선, 마지막 173.83백만 USD가 #5911 및 #5929와 일치. 실제 화면의 초기 매출 차트 렌더링 확인. 캡처 하단 비교 영역 및 버튼 조작은 미검증, 배포 Version ID attestation 아님. 화면 변경 요청은 없으므로 기존 차트 디자인 유지. 시계열 운영 연결 90% (실제 초기 표시 확인, 조작 미검증); 성장성 비교 75% (비교 영역 미확인).

기존 #5911 시계열에서 5개 재무비율 산출 후보를 검증: 영업손익/매출, 연결순이익/매출, 분기 영업현금흐름/매출, 총부채/(총자산-총부채), (총자산-총부채)/총자산. 2026Q3 -249.135654745126%, 323.9433702849319%, -181.51940678014853%, 56.295100806279066%, 63.98153204043524%. 연결 총자본은 동일 accession의 A-L, 지배기업 귀속 자본과 구분. 3개 과거 결산일의 parentEquity accession은 A/L과 다르므로 섞지 않는다. A/L 12/12 동일 accession, 분기 11·연간 3 매출과 각 손익/현금흐름 anchor 일치. 예상 66/66 후보, 실제 모듈 검증 대기. 양의 매출·양의 총자본(부채비율)·양의 자산 필수, 음수 마진/자본비율 보존, 같은 기간·USD·공시 anchor, 두 파생 입력은 두 원출처 일치. 새 점수·가중치·시장가격 공개 없음.

[PR #1987](https://github.com/ansqhd5774-Choi/zgmini/pull/1987) draft branch codex/stock-ionq-financial-ratios-20261205 head 80e5cf7fbc07a595a6d793fd391cecd7801ac7e3, lib/ionq-financial-ratios.mjs + tests/ionq-financial-ratios.test.mjs(4개). [#5943](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5943) 기존 #5911 보호 결과로 실제 코드 검증 접수. 신규 수집, Writer/D1/예약 변경 0. 다음은 실자료 결과 및 정확 CI 확인, 기존 화면 내 재무비율 표시 후보 연결. 사용자 승인 없는 평가 점수/새 산식 확정 금지. 전체 30% 확인 하한 유지.

## D078 — 재무비율 66/66 실자료 검증 및 기존 차트 연결 (2026-12-05 KST)

[#5943 실제 PASS](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5943#issuecomment-7427471383), source 80e5cf7fbc07a595a6d793fd391cecd7801ac7e3, resultSha256 fbd6577e2f4fb2e26b63b2484e7161eacab137fe5fb5e7eaa9a82c120ea6e212, private blob aab34711f6d6be35d1cfda9d244dbf3ebd7d1700 확인. 3개 마진 각각 분기 11/11·연간 3/3, 두 재무상태 비율 각각 12/12, 총 66/66 유효, 누락 0. 최신값 D077과 일치. #5943 completed 종료. [PR #1987](https://github.com/ansqhd5774-Choi/zgmini/pull/1987) 기존 차트 선택 목록에 검증된 비율 5개만 연결, % 단위·계산값 사선·산식·SEC 출처, 원래 12개 데이터/차트 구조 보존. 비율 시리즈는 기존 공개 SEC 입력의 표시용 계산이며 D1 신규 쓰기/Writer 설치/공급자 호출/점수 없음. 비율의 전년 비교는 현재 추가하지 않음. UI 선택 표시 SSR 회귀 1개 추가. 최신 head 7d668c59f2f34551c77eda89c5db9094c5f24ce8 CI 대기(47449820001,47449820015,47449820020). 이전 head Node CI cancelled, 이전 성공으로 대체하지 않음. 실제 브라우저 조작 미검증, Main 미병합. 재무비율 75% (실자료·계산·UI 구현, CI/운영 미완료). 다음 정확 head CI 및 변경 범위 확인, 병합 후 공개 화면 검증. 전체 30% 확인 하한.

## D079 — 재무비율 Main 병합 완료 (2026-12-05 KST)

[PR #1987](https://github.com/ansqhd5774-Choi/zgmini/pull/1987) exact head 7d668c59f2f34551c77eda89c5db9094c5f24ce8 CI 3/3 PASS (Node 47449820020, CodeQL 47449820015, Secret 47449820001). Main squash 67c35beb04d1ab5a21238b7993f5371c32a989f7, behind=0, 변경 4개 blob 모두 일치. 기존 공개 시계열로 비율 5개 계산·선택 표시, #5943 실자료 66/66 PASS 재사용. 기존 Writer/D1/신규 수집 변경 없음. Main push Production SEO Health 47450469830 등 진행 중; 자동배포 exact Version/비율 선택 화면 미검증. 이전 Cloudflare 조회 #5931은 해당 시점 SUMMARY_ONLY이며 이번 신규 배포 증거로 재사용하지 않는다. 기존 사용자 캡처의 11막대 매출 차트 정상 표시 증거는 유지하되 성장성/비율 화면 및 조작까지 확대하지 않는다. 비율 개발 3/4(75% 이상, 병합 완료·운영 확인 남음), 시계열 90%, 성장성 75%, 전체 30% 확인 하한 유지. 다음 단계: Main push 결과 및 기존 공식 Cloudflare 조회로 실제 배포 확인, 사용자 제공 화면 또는 검증된 무료 경로로 비율 선택 확인. 독립 후속 개요/공시 정보는 #5840 확보 자료 및 기존 SEC 원본 범위만 조사; 전체 종목 매칭, 새 수집, 가격 공개, 평가 점수 임의 확정 금지.

## D080 — 기업 식별 및 재무자료 참조 공시 (2026-12-05 KST)

기존 #5840 실제 보존 결과 blob 2e1ef1797864b8cd84b6f7527e888fa8345ac9f5: CIK 0001824920, submission=null. 전체 공시 목록이 확보된 상태가 아님. #5911 공개 재무 시계열 blob 8407b87c41067a468785d315757dbaa085f0d466의 공시 출처를 중복 제거한 결과 12건(10-Q 9건, 10-K 3건), 날짜/형식 충돌 0, 2024-02-28~2026-11-05. 전수 공시나 8-K feed로 표시하지 않는다. [PR #1989](https://github.com/ansqhd5774-Choi/zgmini/pull/1989) draft codex/stock-ionq-filing-references-20261205 head 802e690d369de9402d99f02756618e6ea6d7ba59: 기존 헤더에 CIK 표시, 기존 차트 하단에 접힌 재무자료 출처 공시 목록, 고정 SEC 원문 index 링크, 날짜 내림차순, 중복/충돌 배제 및 전체 목록 아님 명시. 기존 12 카드와 차트 유지, 새로운 UI 배치는 구현 후보. 새 수집/Writer/D1/예약/점수 없음. [#5951](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5951) 기존 #5911로 실제 모듈 검증 요청, 3개 순수 시험과 화면 회귀 1개 작성, CI/병합/화면 미완료. 재무비율 Main push 47450469868/47450469830/47450469789 진행 중, 자동배포 exact version 미검증. 다음: #5951 실제 12개 결과 대조, 정확 CI, 범위 확인 후 병합 및 실제 화면 확인. 별도 공시 수집은 기존 허용된 단일 IONQ 경로 확인 후 필요한 경우만. 전체 30% 확인 하한.

## D081 — 참조 공시 실자료 및 Main 병합 (2026-12-05 KST)

[#5951 실제 PASS](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5951#issuecomment-7427739978), source 802e690d369de9402d99f02756618e6ea6d7ba59, resultSha256 9a05702e12516e93a86582f6b1715fd65dbe82230183cba5124d916b89a9c533, private blob 8e9522f53fa7e494358dd0017531c5a5b749ad95 검증. 보존 #5911에서 독립 추출한 12개 accession/filed/form/url과 실제 배열 전체 정확 일치(10-Q 9, 10-K 3). #5951 closed completed. [PR #1989](https://github.com/ansqhd5774-Choi/zgmini/pull/1989) CI3/3 PASS (Node 47450991747, CodeQL 47450991858, Secret 47450991803), behind=0, squash Main 28c1a4e2d235cd4a20ebdbe7d5160c9bf714f94e, 5파일 blob 일치. Main push 47451391497/47451391344/47451391386/47451391606 진행 중, IndexNow PASS. 이전 재무비율 Main 67c35beb04d1ab5a21238b7993f5371c32a989f7 push 5/5 PASS, Production SEO Health PASS 47450469830. 이는 정확 Cloudflare Version 및 비율 실제 화면의 증거는 아니다. 참조 공시 75%, 기존 시계열 90%, 성장성/비율 75%, 전체 30% 확인 하한. 전체 SEC submissions 미확보: #5840 submission=null, 기존 earnings-r5-production-cycle-r1.mjs는 저장 submissions를 읽지만 earnings-r5-official-refresh-r1.mjs의 SEC 수집은 companyfacts.zip만 명시. 현재 조사한 코드 및 검색에서 단일 IONQ submissions 수집 성공 경로 미확인; 저장소 전체 부재를 의미하지 않음. 다음: 최신 Main push/공식 Cloudflare GET 및 실제 공개 UI 증거, 별도 단일 IONQ submissions 기존 허용 경로 확인. 신규 수집/Writer/D1/예약/유료 도구 없음.

## D082 — 단일 IONQ submissions 초기 수집 모듈 (2026-12-05 KST)

Main 28c1a4e2d235cd4a20ebdbe7d5160c9bf714f94e push 5/5 PASS, Production SEO Health 47451391497 PASS. [#5954 공식 Cloudflare GET](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5954#issuecomment-7427969052) PASS SUMMARY_ONLY; exact active deployment/version 및 실제 비율/공시 UI 미검증. 동일 요청의 중복 회신은 재실행하지 않음. #5954 closed.

기존 경로 확인: scripts/pc-writer/collect-local.mjs blob 1f8f31c2a45a1266a8780f5f1647f4096887efe4, 기존 globalThis.fetch가 createCompatibleSecQuotaFetch 및 통신 관측을 통과. sec-guard-runtime-config.mjs는 명시 enabled 및 shared root 요구; 독립 research A는 network/운영 쓰기 금지. 기존 company-universe-intake.mjs의 보호 transport 사용법만 재사용, 전수 실행 금지. [PR #1990](https://github.com/ansqhd5774-Choi/zgmini/pull/1990) draft branch codex/stock-ionq-submissions-intake-20261205 head 2eb48cb47cfdd78c2aed5407de6ecbe738b65935: 고정 SEC 단일 CIK URL, shared guard 필수, 20초 timeout·8MiB cap, CIK/ticker/recent 병렬 배열/날짜/중복 검증, 기존 파일 보존, 별도 private ionq-submissions-intake 경로, exclusive 초기 attempt claim, atomic no-overwrite hardlink와 SHA256 readback, 회귀시험 5개. 보호기 자체 허용 재시도는 기존 정책 유지, 신규 자동 재시도/예약 없음. 아직 Core hook 미연결, 실제 HTTP·운영 저장 미실행, CI 대기. 다음: exact CI, 원본 저장/claim 안전성 검토, 기존 Core collect-local의 정상 core lane에 최소 isolated hook 검증(SEC shared guard, 다른 업무 불변), Writer B 절차 및 실제 1개 원본 결과 회수. 이후 submissions의 recent/older-file 범위 구분 및 기업 개요·공시 표시 검증. 전체 공시라고 과장하지 않는다. 신규 유료 도구 없음. 전체 30% 확인 하한.

## D083 — 단일 IONQ 초기 수집 Core 연결 (2026-12-05 KST)

[PR #1990](https://github.com/ansqhd5774-Choi/zgmini/pull/1990) 초기 모듈 head 2eb48cb47cfdd78c2aed5407de6ecbe738b65935 CI 3/3 PASS (Node 47452717749, CodeQL 47452718029, Secret 47452717819). 기존 Core collect-local.mjs의 정상 업무 처리 이후·보고서 작성 이전에 9줄 추가, 기존 globalThis.fetch 및 secGuardOptions.secSharedGuard 전달, Core lane만 실행, import-only/CNN/Korea 경로 제외, 수집 실패는 독립 report.ionqSubmissions 상태로 보존하여 기존 result 변경 없음. 최초 단회 호출의 최대 지연 20초(공유 quota transport 정책 유지), 이후 유효 원본 재조회 또는 기존 시도 확인으로 신규 요청 0. 실제 운영 주기 소요시간은 미측정. 수집 모듈·Core hook·시험 총 3파일, 기존 파일 삭제/변경 없음(삽입만). 최신 head 96b233529685868145744488af2c8b3b81893d43, 6개 시험, exact CI 47454155688/47454155709/47454155731 대기, Main 미병합. Writer B 설치 필요 2파일: collect-local.mjs M(기존 overlay 보존 insertion), ionq-submissions-intake.mjs A. 기존 #5921/#5923 경로와 공식 scope/effect 계약 재사용하되 새 두 파일의 preimage 별도 확인. 기존 설치/수집 경로 반복 금지. 다음: 최신 CI 및 범위 확인→병합→정확 preimage A→Writer B→기존 Core 실행 report 및 ionq-submissions-intake/CIK0001824920.json 읽기 검증. 실제 공급자 호출/운영 파일 저장 아직 0. 원본은 최근 공시 및 older-file 목록만 확보 대상, 추가 파일 다운로드 없음. 초기 수집 3/6(50%), 전체 30% 확인 하한. 신규 예약/Controller/D1/유료 도구 없음.

## D084 — IONQ 초기 수집 Main 및 Writer B 접수 (2026-12-05 KST)

[PR #1990](https://github.com/ansqhd5774-Choi/zgmini/pull/1990) exact head 96b233529685868145744488af2c8b3b81893d43 CI3/3 PASS (Node 47454155688, CodeQL 47454155731, Secret 47454155709), behind=0, squash Main a6eba680de66a50eb39a37db2e8eb1b73495c926, 3/3 변경 blob 동일. 운영 설치는 2파일만: collect-local.mjs M, ionq-submissions-intake.mjs A. Preimage manifest commit 14804350a91340a4014b2a8d40e08e68918b36c1 blob cd2e9d82b5a2fed1ba4886f50f94582fa4551562 SHA256 1e8985fe757cbe70c21a41822a8f447bfd20a15f0d7752ea66876b04189b1fee. [#5956 실제 A PASS](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5956#issuecomment-7428300234), actualExecutionSha f26d3c07ee4db79270659e4b048592904bbf6537, SUMMARY_ONLY(개별 preimage 원격 해시 미확인), closed completed. Effect manifest commit 808ddea40a0e5fbf200f4b8380dddb4697fd1a8a blob c6ddb3f52c56131a9defc4a3a8e88daf95ca69a2 SHA256 ac4a61071379c2d6f93849a3b1fdb8db5d7ce49dcda1630470cdc7425b5a4185. M 3개 고정 anchor 삽입을 이전 Main에 재구성하여 신규 Main과 정확 일치 확인, 기존 운영 overlay 보존; A 파일 exact SHA256 94a395b5dd1de22c3cb630d01755ac03a16869157966c0a93ce0e45828c35a94. [#5957 Writer B 설치 접수](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5957), requestId 18830000-5956-4db6-9c31-202612050002, 기존 독립 설치 경로. 아직 설치 및 실제 공급자 호출/저장 미확인. 다음: #5957 정확 terminal receipt → 기존 Core report.ionqSubmissions 확인 → 저장 원본 단일 CIK 및 SHA256/공시 범위 readback. 초기 수집 4/6(약 67%), 전체 30% 확인 하한. 신규 예약/공급자 우회/전수조사 없음. 기존 claim은 불확실한 시도 자동 재요청을 금지하며 실패 시 실제 원인 검토 후 별도 복구 판단, claim 임의 삭제 금지.

## D085 — 설치 차단 및 효과 명세 삽입 계약 교정 (2026-12-05 KST)

[#5957](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5957#issuecomment-7428353002) BLOCKED / RESULT_REDACTED, prior request/manifest/claim validation PASS. 기존 results/maintenance-18830000-5956-4db6-9c31-202612050002.json/.txt 및 legacy writer-b-source-install JSON 조회 404. 정확한 운영 실패 코드와 실제 source/config/Task 상태는 미확인, 원본 #5957 유지, 재설치 금지. 정적 원인 확정: 원래 effect blob c6ddb3f52c56131a9defc4a3a8e88daf95ca69a2의 after 삽입 2건이 writer-b/insert-only-patch.mjs validateInsertions의 op.text.endsWith('\n') 조건 위반(WRITER_B_INSERT_CONTRACT_STOP). 실제 #5957 최종 오류 코드와 동일하다는 증거는 아직 없음. 앞쪽 개행 제거·끝 개행 추가하여 계약 교정, 실제 line-splice 규칙으로 이전 Main 원본에 적용한 결과 신규 Main a6eba680de66a50eb39a37db2e8eb1b73495c926와 정확 동일. 수정된 effect commit 42eed1765e0a0c9d88b9a5b5548e5f619c275084 blob c64c364bffccfd078680a517c7a33701c1976c26 readback exact. 기존 실패 명세는 원래 commit/hash로 보존. 기능 소스와 범위 변경 없음. [#5959 독립 준비 읽기 전용](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5959) 기존 A #5956 재사용, 실제 PC preimage/anchor/준비 결과만 확인(운영 쓰기 0 기대, 설치 권한 아님). 다음: #5959 실제 코드/결과 및 #5957 원본 최종 상태 대조, 원본 효과 미적용·새 명세 준비 검증 후에만 새 고유 B 실행 판단. 실제 SEC 호출 및 파일 확보 미확인. 초기 수집 67% 유지, 전체 30% 확인 하한. 신규 예약/유료 도구/전체 종목/강제 잠금 해제 없음.

## D086 — 최초 차단 원인 실증 및 교정된 효과 B 접수 (2026-12-05 KST)

[#5957 최종 영수증](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5957#issuecomment-7428364459), results/maintenance-18830000-5956-4db6-9c31-202612050002.json blob 161107131a6f7414bd77f3746baabf9a972edaf3: BLOCKED / WRITER_B_INSERT_CONTRACT_STOP, lastPass REQUEST_MANIFEST_AND_UNIQUE_CLAIM_VALIDATED, writerManifest/source/fileCount null, automaticRetryAllowed=false. D085 정적 결함과 실제 firstFail 일치. [#5959](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5959#issuecomment-7428397731) BLOCKED / WRITER_B_SINGLE_PC_MAIN_SOURCE_STOP, operationalWrites=0, executionAuthorized=false. 실제 조건 single-pc-owner-once.mjs head===api(branches/main).commit.sha; prepareWriter는 먼저 Main SHA 고정 후 두 clone/checkout 후 해당 CLI를 호출하므로 그 사이 제어 Main 전진 시 불일치 가능. 원격 당시 SHA 쌍은 미확인. 독립 B entry는 고정 승인 원문·A 원장·live preimage/CAS·후보를 별도로 검사하여 기존 설치기 호출하며 이 선택적 준비 CLI 성공을 요구하지 않는다. 관련 없는 공통 코드/검사 수정 없음. 수정 효과 commit 42eed1765e0a0c9d88b9a5b5548e5f619c275084 blob c64c364bffccfd078680a517c7a33701c1976c26, 새 SHA256 87d27a018df8d9805b50e4d69c423b546b03011c9b74223c9bb7febb9ab8a02e, 이전 효과와 줄바꿈 2건만 다름 확인. 기존 실패 #5957 및 선택적 준비 #5959 closed not_planned, 원본 영수증 보존. 첫 실패가 manifest 생성/설치 진입 이전임을 확인했으므로 새 고유 교정 효과 [#5962](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5962) 접수, requestId 18830000-5956-4db6-9c31-202612050004, 기존 A #5956 재사용 및 기존 B live CAS 유지. 동일 원본 재실행/잠금 삭제 없음. 설치/공급자 호출/저장 아직 미확인. 다음 #5962 terminal receipt, 성공 시 Core report 및 원본 readback, 실패 시 실제 firstFail만 처리. 초기 수집 67%, 전체 30% 확인 하한.

## D087 — 실제 기준 HEAD 변동에 따른 범위 제한 재관측 (2026-12-05 KST)

[#5962 최종 영수증](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5962#issuecomment-7428686251), results/maintenance-18830000-5956-4db6-9c31-202612050004.json blob 30feb5d49ed307f4d10a8295250037194f70451a: BLOCKED / WRITER_B_PREIMAGE_BASE_STOP / FIRST_FAIL BASE_HEAD_DRIFT. 이전 삽입 계약 오류는 해소되어 기준 검증 단계까지 진입. writerManifest/source/fileCount null, automaticRetryAllowed=false. writer-b/windows-adapter.mjs readScopedWriterBBase는 A의 sourceHead와 실제 PC HEAD가 다르면 동일 tree 및 config digest 등 기존 동등성 검증 후 assertWriterBPreimageBase를 적용한다. 실제 #5962는 해당 비교 통과 불가; 두 HEAD 값 및 변화시킨 업무는 미공개이므로 임의 특정하지 않는다. 기존 코드/보호 조건 변경 없음, 다른 업무의 정상 갱신을 되돌리지 않는다. #5962 closed not_planned, 영수증 보존. 기존 2파일 scope/hash 및 Main a6eba680de66a50eb39a37db2e8eb1b73495c926 그대로 [#5963 새 읽기 전용 A](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5963) 접수, requestId pc-1883-ionq-submissions-preimage-20261205-02. 이는 실제 BASE_HEAD_DRIFT 후 필요한 새 기준 관측이며 이전 A의 반복 재사용/전체 원본 재수집 아님. 다음 #5963 PASS 후 정확 새 A issue/request/execution SHA만 effect에 재결합하고 기존 B live CAS로 검증. 선택적 준비 CLI 반복하지 않음. 실제 설치·SEC 요청·저장 여전히 미확인. 초기 수집 67%, 전체 30% 확인 하한.

## D088 — 최신 기준 A 검증 및 B 재결합 (2026-12-05 KST)

[#5963 실제 A PASS](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5963#issuecomment-7428770685), results/47457886224-1-seat-4.json blob 6597fe390920910b0267a4455b699927f02938f0, request pc-1883-ionq-submissions-preimage-20261205-02, execution f26d3c07ee4db79270659e4b048592904bbf6537, SUMMARY_ONLY(개별 HEAD/파일 해시 원격 미공개), 중복 seat5 회신은 재실행하지 않음. #5963 closed completed. 기존 2파일 후보·삽입 3건·scope/hash 유지, 새 A 번호/요청만 결합한 effect commit 0b21c3133d01515de537d5ae3a3fd992e5750328 blob 990fffdfe32fc086c9eb2b088b29aa9f58fcb66c, SHA256 dc4c6fdeeaba6d9e16ead4fa209cb39ba0bed0a59e9bc42d4534ba08782cfbea. [#5966 새 B 접수](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5966), requestId 18830000-5963-4db6-9c31-202612050005, 기존 보호 CAS 유지. 최초 조회 댓글 없음, 설치 실행/완료 미확인. #5962 BASE_HEAD_DRIFT의 최신 기준 재관측 후 새 효과이며 실패 요청 재실행 아님. 추가 CI/Controller/준비 CLI/예약 없음. 다음 #5966 최종 영수증 → 기존 Core report 및 단일 CIK 원본 SHA256/메타데이터 검증. 초기 수집 67%, 전체 30% 확인 하한 유지.

## D089 — 단일 IONQ 초기 수집 운영 설치 성공 (2026-12-05 KST)

[#5966 실제 SUCCEEDED](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5966#issuecomment-7428926484), results/maintenance-18830000-5963-4db6-9c31-202612050005.json blob 8690e62300a2004cf26b7f35a2cd7cbca59b0e69 exact readback, WRITER_B_INSTALLED_VERIFIED, firstFail NONE, 2파일, candidate a6eba680de66a50eb39a37db2e8eb1b73495c926, installed local source bc267ea9c9b3bcc9dc021709a0085e48ac25662e, manifest ac6046e31207b4bf77e28c964ecc367e929a9bb5c123179303c1567527f9898a, effect dc4c6fdeeaba6d9e16ead4fa209cb39ba0bed0a59e9bc42d4534ba08782cfbea, reportUpload VERIFIED. coordinatorMs 134532, naturalIdleWaitMs 117576, confirmedLockIntervalMs 19171 (각각 실제 설치 영수증 수치; 합산 또는 수집 latency로 해석 금지). protectedStateUnchanged/workflowEnabled null UNVERIFIED, 실제 SEC 호출/원본 저장은 설치 완료와 구분. #5966 closed completed. Readback 전용 branch codex/stock-ionq-submissions-readback-20261205 source c90fa8cd3dc840a4c451867aac950669e7b04ac8, scripts/research/ionq-submissions-runtime-readback.mjs 두 export: observeIonqIntakeReport는 기존 Core report의 시각/lane/ionqSubmissions 안전한 필드만 투영, observeIonqIntakeRaw는 정확 원본 SHA256과 기존 validateIonqSubmissions, 제한된 기업 기본정보·폼 개수 검증. [#5971](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5971) report 조회 요청 pc-1883-ionq-submissions-postinstall-report-20261205-01, readPaths=[pc-writer/local-collection-last-run.json], notBefore 2026-12-05T01:02:41.695Z는 설치 claim 시각(완료시각 아님), 기존 Core report에는 source SHA가 없어 별도 직접 attestation으로 확대하지 않는다. 최초 조회 결과 없음. 다음: #5971 실제 결과의 VERIFIED/ALREADY_STORED 및 SHA 확보 시에만 원본 고정 경로 읽기 요청; 실패/미수집 상태는 실제 code로 분리, 자동 claim reset 금지. 초기 수집 5/6(83%), 전체 30% 확인 하한. 추가 설치/공급자 호출/운영 DB 변경 없음.

## D090 — 실제 Core 수집 실행 차단, SEC 공용 보호 설정 (2026-12-05 KST)

[#5971 PASS](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5971#issuecomment-7429286314), private result research/5971/69cd2dede196a832de86d488c69c4ecf6b3158480291dbe642066f846cd66c59.json blob af963e3d5c58e09799bd9a91447862439db52a9b exact readback, source c90fa8cd3dc840a4c451867aac950669e7b04ac8. value OBSERVED, reportAt 2026-12-05T01:15:55.877Z, intakeStatus SEC_SHARED_GUARD_REQUIRED, providerRequests=0, sha256/bytes/recentCount null; #5971 closed completed (조회 성공, 수집 실패와 구분). 실제 Core에 전달된 secSharedGuard=false, sec-guard-runtime-config.mjs는 미정의/false를 false 반환; 정확 env 상태/승인 root 미확인. #5794 이전 operating runner guardEnabled=false/sharedRootConfigured=false 증거는 이미 있었으며 이번 수집 설치 전에 실제 Core 활성 조건을 충분히 확인하지 못한 계획상 누락. #1610 source-only merge ca459ec3e0cf96e08ddced2c02e32e17099e965f, 실제 설치/활성 증거 아님. 기존 #5779 전수 원본 요청 철회 유지. [#5974](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5974) 정확한 공용 보호 설정 provenance/최소 복구 계획 기록, 새로운 실행 요청이나 자동화 담당 인수 완료 아님. 수집 코드가 보호 조건에서 claim 생성 전 반환하므로 현재 증거상 재설치/claim reset 불필요. 승인된 기존 공용 guard 활성 경로 및 동일 quota scope 확인 전 임의 env/root/ledger 설정 금지. 다음 실제 승인 설정 확인→필요 최소 복구→기존 Core 결과 및 원본 해시 검증. 설치 100%, 수집 전체 5/6(83%) 유지, 전체 페이지 30% 확인 하한. 신규 SEC 호출/유료 도구/DB 변경 없음.

## D091 — SEC 기존 보호 설치·환경 전달 경계 확인 (2026-12-05 KST)

D091 — #1576 actual historical four-file installed receipt https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/1576#issuecomment-6910445820, JSON blob 06e7a95ca808a192082533fcb7511c575ccbb837, source 76de317fdb625596236d476eafa69598c52ccf40. Existing manifest approvals/writer-updates/sec-core-compatible-fourfile-20261116.json approved source overlay only, allowProviderCalls/allowTaskDefinitionChanges=false, no env/shared root activation. #1610 later source-only distinct. Current main local-cycle.mjs spawnSync collect-local without env override; quota-runner passes inherited env with QUOTA_MODE only; install-local.mjs generated VBS has no SEC env; local-env.mjs providers.env parsed into worker env, not process.env. These are source observations, actual current launcher not attested. #5971 actual disabled branch, #5794 prior runner env context preserved, no repeat. Existing writer-config-b/contract.mjs restricted EMPLOYMENT_R6_TWO_OPTIN_BOOLEAN_ONLY; provider flags B documented fixed inflation two keys; source Writer B .mjs overlay does not authorize launcher/environment mutation; config/operations.json inspected no dedicated SEC settings operation. Existing approved shared root/ledger and live launcher activation provenance not located in inspected sources. No claim repository-wide absence. Need bounded existing authenticated read-only observation of actual launcher inheritance and already approved shared root/ledger, then scope-specific restoration contract if absent; do not invent root, use unrelated B, or globally alter guard. Current policy ordinary B needs no new Owner approval; technical contract missing, core-protection effects distinct. No operational changes or new requests. No reinstallation/claim reset. IONQ raw acquisition blocked only; intake83%, whole30%.

## D092 — 실제 저장 실행기 설정 참조 검증 요청 (2026-12-05 KST)

D092 — 기존 #1551 원본 결과 results/43815040281-1-seat-6.json에서 실제 당시 Task launcher 8개 경로/해시 확보. 새 보호 환경 설정/원장 위치를 추정하지 않고, 해당 8개 파일의 현재 바이트 및 SEC 활성 키·root 키·ledger filename 문자열 존재 여부만 조회하는 단회 연구 함수 observeSecLauncherReferences를 readback branch codex/stock-ionq-submissions-readback-20261205 commit 5d5976e93ed4109bbc40d5903ddcebb5a0b4f966에 작성. 기존 연구 계약은 readPaths 최대12, 민감 경로 금지, 실제 process.env 전달 안 함, no network/write; 정확한 8개 이전 관측 파일만 요청, 전체 폴더/환경/설정/인증정보 읽지 않음. #5979 https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5979 request pc-1883-ionq-sec-launcher-references-20261205-01, check eight-known-files=8, 최초 댓글 없음. 결과는 현재 파일의 static evidence 및 역사 hash 비교일 뿐 현재 실행 중 Task chain 또는 실제 환경 활성/승인 root 증명이 아니다. #5971/#5794/#1576 재실행 없음. 현재 기존 runtime guard 허가된 root/ledger 미확인, core-runtime-source-readonly는 실제 process lineage/sha 검증이지 환경 조회 아님, unrelated provider/config B 재사용 불가. 기존 SEC guard source/IONQ 모듈 운영 변경 없음, 신규 수집 호출 0. 다음 #5979 actual result에서 hash/mention 확인 후 필요한 범위만 설정 provenance 및 기존 운영 실행 계약 검토, 불필요한 추가 조사/재설치 금지. Intake83%, whole30%.

## D093 — 실행기 실자료 검증 및 중복 조사 종료 (2026-12-05 KST)

D093 — #5979 actual PASS https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5979#issuecomment-7429502810, private result research/5979/f93c95c3cf4a3e61669caaa179a107112dbae6af6de5dc4b13a9fc196bf4baea.json blob ec816e8ade6eb015dc22d972cab9f725390582e7 exact. Source 5d5976e93ed4109bbc40d5903ddcebb5a0b4f966. 8/8 read, prior #1551 SHA match 7/8; archive-sidecar-r7/archive-run.mjs current SHA256 894411dea16462c4ee305f7ec80102d81662063f5f76c8a8384f04977e860ac3 vs historical ce07af0b5e8d17625644e204f2815c1f754aff2468bc5434ac13c0dadcecd907. All 8 guard key/root key/ledger filename mentions false (0/8 each). No claim of unauthorized modification or current Task chain/process env proof. #5979 closed completed. Combined actual Core report #5971 SEC_SHARED_GUARD_REQUIRED and historical #5794 runner disabled/root missing, source guard is opt-in and explicit absolute shared scope. Existing #1576 installation only, #1610 source-only. Known static references exhausted: no verified approved root/ledger or activation route. Do not repeat #5794/#5971/#5979 or invent paths, alter common core protection, activate unrelated configuration B, download direct in lieu of protected collection, or reinstall. #5974 tracks exact remaining missing live config provenance/activation contract. No new request submitted this turn. SEC submissions acquisition blocked independently of other page sections. Existing #5840/#5911 retained data and 12 refs/66 ratios remain valid. Next actionable prerequisite: existing authenticated operating setting provenance and exact shared scope, then minimal scoped SEC activation under applicable protection policy and one existing Core intake/readback. Do not wait on SEC to verify existing public UI or develop separately grounded page fields. Intake83% (5/6), whole30% verified floor.

## D094 — 재무상태 및 결산일 주식수 전년 비교 (2026-12-05 KST)

D094 — SEC 활성 장애 #5974와 독립된 기존 공개 재무상태/발행주식 수 비교 개발. #5911 retained exact blob 8407b87c41067a468785d315757dbaa085f0d466 재사용, 5개 balance series(assets,liabilities,parentEquity,cash,balanceShares) 각각 12 관측 중 8 exact prior-year quarter-end pairs, 총40/40 후보. 2026-09-30 vs 2025-09-30: 자산 +3533604000 USD/+81.8087359481107%, 부채 +796964000/+39.22937620505338%, 지배기업 주주자본 +2717012000/+119.5152023809681%, 현금 -136578000/-39.46976002219448%, 결산일 발행주식 +83638318/+25.71042548071709%. 발행주식 변화는 실제 주주별 희석률 또는 발행 원인으로 해석하지 않는다. 공시 표지 주식수는 기준일 변동으로 제외. 기존 helper lib/ionq-history-comparison.mjs exact date/null start/quarter-end/REPORTED only, 기존 양수 분모 비교 및 부호 규칙 재사용, 기존 UI 비교 영역 그대로, 차트/메뉴/점수 변경 없음. Draft PR #2005 https://github.com/ansqhd5774-Choi/zgmini/pull/2005 branch codex/stock-ionq-balance-comparison-20261205 head 8bffdbae4ab5ba8b20c86f720576bc112a368862, 2 files(기존 helper+test), Secret47464392310 PASS, Node47464392314 CodeQL47464392306 in_progress. #5982 https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5982 request pc-1883-ionq-balance-comparison-20261205-01, retained #5911 input, check rows17 (기존 12+신규5), 실제 함수 결과 대기. 기대 기존 54+40=94 pairs, valid93, missing1; 실제 검증 전 PASS로 취급 금지. 다음 #5982 exact result 40/40 신규 및 기존 회귀 대조, exact CI, Main 병합, 기존 화면 검증. 신규 공급자 호출/운영 DB/Writer/예약/유료 원가격 없음. 전체30% 검증 하한, 재무상태 비교 2/4(50%) 후보계산·구현 완료, 검증·운영 미완료.

## D095 — 재무상태 비교 실자료 검증 및 Main 병합 (2026-12-05 KST)

D095 — #5982 실제 PASS https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5982#issuecomment-7429763580, private research/5982/579607850dcfa884b59d17a2c8ddd8a461b458b2d8369e42c2869503d29f902a.json blob a7e9bf6834699ee5ee490549fef01e0dbb8d3253, source 8bffdbae4ab5ba8b20c86f720576bc112a368862, 17 rows exact, 5 balance rows each 8/8 valid and percent, new40/40, totals94/93 valid/49 percent/1 missing, prior54/53 preserved. 기존 결측 EPS 비교 1건 유지. 실제 함수 반환은 집계이며 개별 40개 값 배열 독립 재검증으로 확대하지 않는다; D094 독립 계산 근거 보존. #5982 closed completed. PR #2005 exact head CI3/3 PASS Node47464392314 CodeQL47464392306 Secret47464392310, behind0, squash Main 294df0aa38a315682378e3693a1004c3e9095b0b, 2/2 blobs exact (lib 123669cea1dcffb465f01ba5457517dea5856e1f, test 825067909f9d5f3eed18d5d81cca64d4b0b82ff9). Main push Secret47464854221 and IndexNow47464854289 PASS, Node47464854188 CodeQL47464854178 SEO47464854159 in_progress at last check. GitHub combined status empty, actual Cloudflare Version/화면 미확인. Existing official deployment GET route remains available after new deployment evidence; do not repeat previous summary-only #5954 or claim UI verified. No new provider call/Writer/DB/schedule, no change to design or SEC guard blocker #5974. Balance comparisons 3/4(75%), overall30% verified floor. Next verify exact Main push and actual deployment/browser evidence, then next independent existing data feature.

## D096 — Main 통합 및 공식 배포 검사 완료 (2026-12-05 KST)

D096 — PR #2005 Main 294df0aa38a315682378e3693a1004c3e9095b0b push 5/5 PASS (Node47464854188, CodeQL47464854178, Secret47464854221, IndexNow47464854289, SEO47464854159). Actual SEO job145499011365 logs 2026-12-05T02:02:42.223Z SEO_HEALTH_CLOUDFLARE_PASS=145499854265, SEO_HEALTH_PASS=36, SEO_EDGE_HEALTH_PASS=3. Existing waitForCloudflare checks exact commit check success. This confirms official build check, not independently verified active Version ID or IONQ interaction; SEO target URLs exclude /companies/ionq/ (noindex), no SEO policy changes. Existing fixed W06 viewport workflow scope does not include IONQ; do not repurpose. #5987 https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5987 new approved A w05-cloudflare-deployment-readonly exact new Main, request pc-1883-ionq-balance-deployment-readonly-20261205-01 (new deployment, not replay #5954), initial comments 1. Next terminal receipt, preserve SUMMARY_ONLY limitations if applicable; actual IONQ selection/compare UI remains unverified; no new workflow/paid browser/reinstall/DB/provider calls. Balance comparison 75% (source+CI+actual aggregate verified, UI pending), overall30% verified floor. SEC guard #5974 separate.

## D097 — 공식 운영 조회 결과 회수 (2026-12-05 KST)

D097 — #5987 actual Cloudflare GET PASS https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5987#issuecomment-7429897204, Run47465344734 seat3, exact result blob dfac9f20862608201ff7f78c759cbc009e4c35d2, request pc-1883-ionq-balance-deployment-readonly-20261205-01, execution f26d3c07ee4db79270659e4b048592904bbf6537, SUMMARY_ONLY. #5987 closed completed. D096 exact Main build official check and real SEO health retained. Active Version IDs and individual IONQ rendered/interactive state not disclosed, no further identical GET replay. Existing W06 fixed scope cannot verify IONQ. No new workflow or paid browser; separate next independently grounded feature can proceed. Balance75%, whole30% verified floor.

## D098 — 기존 SEC 자료 기반 주당순자산 후보 (2026-12-05 KST)

D098 — 기존 공개 SEC 재무자료 기반 주당순자산(BPS) 표시 후보. #5911 retained exact blob 8407b87c41067a468785d315757dbaa085f0d466: 지배기업 주주자본 / 결산일 보통주 발행주식 수, 동일 기준일·동일 공시 accession/filed·REPORTED only, 분모 양의 안전 정수, 음수 자본 보존. 12 기준일 중 9 valid 후보, 3 mismatch (2023-12-31/2024-03-31/2024-06-30) null; 최신 2026-09-30 4990373000/408947279=12.20297396819212 USD/share, 전년 6.988313488234958. 공시 표지 주식 수 제외. 시장 P/B, 주가, 자체 점수, 가격 역산 가능 출력 없음. PR #2010 https://github.com/ansqhd5774-Choi/zgmini/pull/2010 draft branch codex/stock-ionq-book-value-20261205 head f9a416bfaad9b17e9a24832f206ae346228cc7c8, 4파일(기존 ratio helper 및 test, 기존 차트 및 SSR test), 기존 5개 ratio와 레이아웃 유지, BPS USD/share 단위 및 계산값 표시. 새로운 세부 표시 항목은 기존 허용 메뉴의 개발 후보이며 사용자 별도 디자인 확정 아님. #5991 https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5991 request pc-1883-ionq-book-value-20261205-01, retained #5911, check 12 points. actual result pending; Secret47466101632 PASS, Node47466101606 CodeQL47466101752 in_progress. Next actual result 9/12 and reasons/values vs independent calculation, exact CI, then merge. No external calls, new DB writes, Writer/Controller/schedule changes. BPS 2/4(50%), overall30% verified floor; #5974 separate.

## D099 — BPS 정확 HEAD CI 완료 및 범위 검토 (2026-12-05 KST)

D099 — PR #2010 exact head f9a416bfaad9b17e9a24832f206ae346228cc7c8 CI3/3 PASS Node47466101606 CodeQL47466101752 Secret47466101632. Main e21e62c77c6cde633c218c270a53bacdee11c22c behind1, other main delta 8 files (collection-resource-assessment, SEC earnings provider, collect-local, collection-events, release-calendar, 3 tests) no overlap with 4 BPS files. PR mergeable true, draft retained pending actual #5991 result; do not rerun CI or rebase just for unrelated main commit. #5991 original request body verified, no receipt at last read. Existing #5911 independent 9/12 expected, actual module result not yet verified. Source review: existing ratio chart styles/units preserved, BPS only, no P/B or price. No new request or operational changes. BPS 2/4 (50%, partial validation CI complete but retained real execution outstanding), overall30% verified floor. Next actual #5991 receipt and exact 9 values/3 reasons, then current mergeable/head/no overlap and squash.

## D100 — BPS 정확 코드 대체 검증 및 Main 병합 (2026-12-05 KST)

D100 — #5991 no receipt after actual request readback, no duplicate request. Instead exact PR module lib/ionq-financial-ratios.mjs retrieved at f9a416bfaad9b17e9a24832f206ae346228cc7c8, local git hash-object matched 8889fb087d38048a8fe6c764b9463ed0c9791382; actual Node v22.16.0 execution on reconstructed two-series projection of the 24 public SEC reported points from retained #5911 blob 8407b87c41067a468785d315757dbaa085f0d466. Each end/value/method/accession/filed/form from retained input, start null, original published source values used; not full original wrapper or Windows PC result. Exact function returned total12/valid9/missing3; all 12 date/value/reason assertions PASS, first 3 FILING_MISMATCH, 9 values exactly D098, latest12.20297396819212. No new provider calls, no operating writes. This bounded substitute plus exact CI3/3 is sufficient for source merge of pure display calculation, not for claiming #5991 PASS. PR #2010 ready and squash merged Main 0a7b7569798bd45235661a9ff12df63eede6191d, main delta 8 unrelated files, 4/4 blobs exact (chart371dfc5415fa4a8a68bf1338c9bcbb72bb3fdb23, ratio8889fb087d38048a8fe6c764b9463ed0c9791382, chart test7dcb9f6b0a582fe4b1c3f56372e25c861c9dd529, ratio test18660418f7215c5c9a7d99c1f40318cf164b7c6f). Main push Node47467161793 CodeQL47467161749 Secret47467161769 IndexNow47467161762 SEO47467161889 in_progress. #5991 remains open until actual receipt, not a global merge gate. Next main push/deployment evidence and #5991 receipt if delivered, no replay. BPS75%, whole30% verified floor. No new operation/DB/Writer/schedule, no P/B/score. Actual UI and SEC #5974 unresolved.

## D101 — BPS 운영 실자료 검증 및 공식 배포 검사 (2026-12-05 KST)

D101 — #5991 actual PC PASS https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5991#issuecomment-7430266889, source f9a416bfaad9b17e9a24832f206ae346228cc7c8, request pc-1883-ionq-book-value-20261205-01, private research/5991/1248a4052e1ceedfa4c40d0ec905c1b981ae68bd0c31a7133123eb0011c21355.json blob fbfde58270e139fa126cbaa2fc5a4786b7601a2f. Existing #5911 exact blob 8407b87c41067a468785d315757dbaa085f0d466 independently compute and compare all 12 end/value/reason objects: exact true, valid9/missing3 FILING_MISMATCH, latest12.20297396819212, providerCalls0 operationalWrites0. #5991 closed completed. Main 0a7b7569798bd45235661a9ff12df63eede6191d push CI 5/5 PASS (Node47467161793 CodeQL47467161749 Secret47467161769 IndexNow47467161762 SEO47467161889). Actual SEO job145506682303 logs 2026-12-05T02:23:51.169Z SEO_HEALTH_CLOUDFLARE_PASS=145507064276, SEO_HEALTH_PASS=36, SEO_EDGE_HEALTH_PASS=3. Official exact commit build success; active Version ID and IONQ live selection not verified. No repeated SUMMARY_ONLY Cloudflare GET solely to duplicate D097's verification limitation, no new browser workflow. BPS75%, whole30% confirmed floor; no new SEC calls/operational writes. Next independent menu technical data: existing paid stock_daily per-day receipt/projection contract and IONQ-only stored availability, avoid full universe joins/ZIP scans, only non-reconstructible derived candidate, no raw paid price/volume or inverse-derivable publication. Specific metric/period/publication decision remains candidate, no new score. #5974 remains separate; prior verified data and UI evidence retained.

## D102 — IONQ 유료 저장 일봉 기술적 분석 준비도 검증 (2026-12-05 KST)

D102 — D101 다음 기술적 분석 영역의 IONQ 단일 티커 저장자료 준비도. 기존 #5840 latest one-date verified, 역사 inventory receipt dates255(2025-11-19~2026-12-02) not all valid. Exact store receipt schema ZGMINI_MP_PAID_FILE_V1 full stock_daily, priceMode SPLIT_ADJUSTED_DAILY_CLOSE, rawPublished=false, projectionSha256, raw SHA reference and row count verified per date; no rehash raw parquet, no whole-universe matching or other-symbol coverage. Existing paid projection has date/symbol/close/volume only, not OHLC, thus ATR/candles cannot be inferred. Branch codex/stock-ionq-technical-readiness-20261205 source 497ab3df2d499152d910ffb11b068ffe411f0335 blob b01c8c83165f52c4db93659218c90ea12723c6ca, scripts/research/ionq-technical-readiness.mjs. Read paired receipt/projection once per observed date within fixed prior inventory range (378 calendar days, limit270), only IONQ validation; return date/status/counts and minimum windows (RSI14 15 observations, SMA20/50/200, volume20, return20/60/120/250 requiring N+1) without price/volume or actual scores. Consecutive valid stored dates is NOT independent trading calendar continuity; missing entire date pairs may be invisible. Window availability is count readiness only; formulas, continuity, license/publication not yet confirmed. #6002 https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6002 request pc-1883-ionq-technical-readiness-20261205-01, existing independent research, readPaths pc-writer/marketparquet-paid/stock_daily, timeout120, checks windows9; initial comments 0. Next actual result, compare historic receipt count and missing/invalid dates, validate applicable market calendar before calculating indicators; choose non-reconstructible publication candidate only within rights. No API/download, raw price publication, new scheduler, Writer/DB modification. Technical readiness 1/4(25%), whole30% verified floor; prior BPS/SEC blockers unchanged.

## D103 — SHA 검사 오판 수정 및 재검증 (2026-12-05 KST)

D103 — #6002 actual execution PASS but diagnostic INVALID: https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6002#issuecomment-7430391746, result d77607fa30fbc67f1e26153322227ac17f63d1398339137a1b272d6a31d4bb5e private blob b9d0fd54988f9c9b45c42322d59858f362b13f88. 255 observed dates, 0 valid, 255 RECEIPT_PROJECTION_MISMATCH. Root defect in authored regex `/^\x5ba-f0-9\x5d{64}$/` treats escaped brackets literally; valid 64-char hex test false, corrected `/^[a-f0-9]{64}$/` true and invalid g false. This establishes systematic false rejection, not actual data corruption, and no proof remaining predicates pass. Fixed branch codex/stock-ionq-technical-readiness-20261205 commits 9c7abe34810949292b3e9f2b33ba840cbd127f88 (regex), 313771dda296a97a4d652018001b18914061b374 (12 first-failure predicates), 6d5f7b47f63bba2807812d408fc92a9af4d1db0f (test). Exact source blob e1794a1b3362f201c00d0c47dbe22255fbd59fea and test blob a4e85d90c48f84c2d2224da2cab96a503dac32a9 reproduced and verified via local git hash-object, Node v22.16.0 node --test 1/1 PASS, six assertions (valid/invalid SHA/projection SHA/duplicate/invalid price/missing pair). #6002 original receipt preserved, supersession comment 7430464932, closed completed execution only. Corrected single #6007 https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6007 request pc-1883-ionq-technical-readiness-20261205-02 exact head6d5f7b47f63bba2807812d408fc92a9af4d1db0f, same stored date scope, no data modification. Prior observed dates jump 2025-11-19 to 2025-11-28; possible five missing weekdays Nov20,21,24,25,26 pending official exchange calendar verification. Do not call these valid trading days yet. No repeat of old defective source. Next corrected actual result, explicit failing field if any, then independent trading calendar continuity and metric readiness. Technical readiness25%, overall30% verified floor. No API/download/DB/Writer/new workflow or published price.

## D104 — 기술적 분석 실자료 회수 및 거래일 대조 (2026-12-06 KST)

[#6007 실제 PASS](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6007#issuecomment-7430481769), request pc-1883-ionq-technical-readiness-20261205-02, source 6d5f7b47f63bba2807812d408fc92a9af4d1db0f, result SHA256 a26b14b955c9190792149edda33fb542851c711d12a18974905aefabfddd46e0, private blob 449be1ba58f657fd7b0eea7bb0770dbb5f2b7f59 일치. 실제 저장 projection 검증 255/255 VALID, 오류 0, original parquet 재해시 미수행. #6002의 오판 255건은 수정 후 정상으로 확인, 기존 실패 영수증 보존. 공급자 호출/운영 쓰기 0, publicationAllowed=false.

[NYSE 공식 2025~2027 휴장일](https://ir.theice.com/press/news-details/2024/NYSE-Group-Announces-2025-2026-and-2027-Holiday-and-Early-Closings-Calendar/default.aspx) 및 [현행 2026 일정](https://www.nyse.com/trade/hours-calendars)에서 범위 내 휴장일 11개를 제외하고 UTC 날짜 문자열의 평일 집합과 보호 결과 VALID 날짜 집합을 실제 대조. 2025-11-19~2026-12-02 기대 260, 실제 255(98.0769%), 초과 0, 누락 5(2025-11-20,21,24,25,26). 조기폐장일 포함. 2025-11-28~2026-12-02 마지막 연속 정상 254거래일. 최신 기준 9/9 최소 연속 관측 충족: RSI14 15(2026-11-11부터), SMA20/50/200 각각 20/50/200(2026-11-04/09-23/02-18부터), VOLUME20 20, RETURN20/60/120/250 각각 21/61/121/251(2026-11-03/09-08/06-11/2025-12-03부터). RSI warm-up/정확한 산식 및 실제 수치 검증은 별도. 마지막 254일에서만 계산하고 결측 전후를 연속으로 연결하지 않는다. 최신 최소 창 산출을 위한 5일 재다운로드 불필요. 전체 과거 기간 완전성 또는 다른 종목 확보율로 확대하지 않는다.

현행 main 권리 정본 docs/API_SOURCE_RIGHTS_REGISTRY.md blob c9054fcbcd20ea446027da29476f2fb89cd5a783 및 docs/MARKETPARQUET_REMOVAL.md blob 92b1f9406372dbcf05695502c4ca940498a2945f 재사용. 기존 구매·섹터/테마 공개 승인과 신규 개별 종목 출력 권리를 구분. 원가격·거래량·정확한 이동평균 가격 및 역복원 가능한 수익률 시계열 공개 금지; 종가 기반 비복원성 정성 구간 후보는 비공개 연구 대상으로만 검토. OHLC/ATR/candle 산출 불가. 신규 점수/공개 산식 확정 없음. 다음: 기존 read-only 연구 경로로 IONQ 연속 구간 후보 산식/결측·경계 시험과 실제값 비공개 검증, 권리·출력 계약 검토; 기존 BPS 화면 및 #5974는 독립 검증. 전체 종목 확장 금지(D044). 기술적 준비 2/4(50%, 자료·달력 검증 완료, 산식/출력 검증 미완료), 전체30% 확인 하한 유지. 신규 공급자 요청/예약/Controller/운영 DB/Writer/공개 UI 변경 0.

## D105 — 기술적 후보 산식 구현 및 실자료 실행 접수 (2026-12-06 KST)

D104 NYSE 휴장일 원문 재확인, 고정 254 연속 거래일 후보 범위 2025-11-28~2026-12-02. 연구 브랜치 codex/stock-ionq-technical-readiness-20261205 source 608146607f6ae92861fbacb7e91e967159d4d65d, blob 130d6fe41e55adad96d41725ab39a54488432776 exact. 기존 receipt/projection scan을 내부 공통 함수로 재사용, 기존 readiness export의 반환 계약 유지. 신규 calculateIonqTechnicalCandidates는 같은 검증된 IONQ row만 읽고 전체 고정 달력과 정확히 대응할 때 최신 기준 후보 9개만 비공개 반환. RSI14 Wilder 최초 14개 평균 gain/loss 이후 smoothing, flat=50/all up=100/all down=0; SMA20/50/200 단순 평균, VOLUME20 20일 평균(후보 정의), RETURN20/60/120/250 단순 종가 수익률 %. 결측/중복/비유한/비양수 가격/음수 거래량은 INVALID/null. 새 공개 score 및 산식 승인 아님. 정확한 원가격·거래량·SMA 및 수익률 공개 금지; 실제 수치 검산 및 이용권/비복원성 검토 별도.

순수 함수 동일 JS 구현 V8 fixture 15/15 PASS(달력254, RSI 상승/하락/보합, 3 SMA, 평균 거래량, 4 수익률, 누락/중복/가격0/음수 거래량/비유한/null). Node 회귀 test source 추가 commit 1193eb0b87470befa9d5d73370c3e4570737de8a blob 87063c87a33f9336733988e3c56c797fccc766ee; 실제 Node test suite 미실행(별도). 실제 [#6075](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6075) request pc-1883-ionq-technical-candidates-20261206-01 exact calculation SHA 608146607f6ae92861fbacb7e91e967159d4d65d, readPaths 기존 stock_daily만, 120초, metrics 9 유한값 check. 접수 댓글 RESEARCH_RESOURCE_WAIT (7452653905); 중복 제출 금지. 실제 계산 결과 미확인. 다음 #6075 기존 영수증/보호 파일 회수, 정확한 값 독립 검산, 공개 후보별 권리/복원 위험 검토. 연구 준비 2/4=50% 유지(실자료 및 출력 검증 미완료), 전체30% 확인 하한. 운영 변경/신규 다운로드/예약/게시 0. Main 미병합, D044 단일 IONQ 범위 유지.

## D106 — 실제 기술적 지표 회수 및 독립 검산 접수 (2026-12-06 KST)

[#6075 실제 PASS](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6075#issuecomment-7452667447), request pc-1883-ionq-technical-candidates-20261206-01, exact source 608146607f6ae92861fbacb7e91e967159d4d65d, result SHA256 9f4ea3c5d526d076f7bf2b256c6ab14313b0ae4e7491b2132f5157b7fe1893c3, private blob 1e81c3418660ea4df755976e8d534cbd9a7bea6d 일치. CANDIDATE, 254/254 정상 연속 관측, 지표 9/9 유한값, through 2026-12-02. 값은 보호 원본에만 유지, providerCalls=0, operationalWrites=0, publicationAllowed=false. 실행 성공과 독립 수치 검산/공개권 구분.

독립 산술 검산 함수 auditIonqTechnicalCandidates, 연구 브랜치 codex/stock-ionq-technical-readiness-20261205, exact source abd2c290b2cba7c3d8aa5e70b2ba3e84615f966f, blob 85a67d85790460f9116382c1790fe05d4f954c8c 일치. 같은 검증된 원천을 단회 읽고 Wilder RSI는 재귀식 대신 가중치 합, 이동평균은 직접 합/기간, 수익률은 종가 차이/시작 종가로 독립 검산. 순수 산식 fixture 11/11 PASS, 상대/절대 혼합 허용 오차 1e-10, 기존 #6075 결과 참조, 날짜 및 source contract 검증, 불일치 시 null로 검사 실패. 검산 수치/원가격 공개 없음. [#6076](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6076) request pc-1883-ionq-technical-audit-20261206-01, existing independent research, readPaths stock_daily only, prior $researchResult exact #6075, checks 9 matched finite markers; 실제 실행/회수 미확인. 신규 공급자 호출·다운로드·운영 쓰기 없음. 동일 #6075 재제출 금지.

출력 위험 검토: 정확한 가격 SMA·거래량·수익률은 공개 후보에서 제외 유지. 최신 단일 RSI 정성 구간은 연구 후보만 가능(시계열과 원가격 결합에 따른 복원 위험 및 개별 종목 계약 적용 범위 별도 검증); 확정 산식/점수/게시 없음. 다음 #6076 실제 결과 회수 및 9/9 비교, 기존 권리 근거에 맞춘 최소 출력 계약 검토, BPS 운영 화면 별도. 기술적 분석 자료 및 계산 3/4(75%, 독립 검산 및 출력 계약 미완료), 전체30% 확인 하한. Node test suite 별도 미실행. Main 미병합, D044 IONQ-only.

## D107 — 독립 산술 검산 실자료 완료 (2026-12-06 KST)

[#6076 실제 PASS](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6076#issuecomment-7452702044), request pc-1883-ionq-technical-audit-20261206-01, exact source abd2c290b2cba7c3d8aa5e70b2ba3e84615f966f, result SHA256 b17fd39f4274e4b1410ecbd4d6ac1dbaff7dbebbfc312238333f7721ab46c027, private blob 44592a47edf0023bd6b169cac05d50f84d3d4671 일치. countsOk=true, provenanceOk=true, 254/254, through 2026-12-02, RSI14/SMA20/50/200/VOLUME20/RETURN20/60/120/250 9/9 matched, finite verification markers 9/9. 독립 산술식 허용오차 1e-10 내 일치. 실제 수치 검산 완료, 원본 보호 결과 유지. 공급자 호출/운영 쓰기/게시 0. #6075/#6076 실행 및 결과 범위 종결 가능, 중복 실행 금지.

개별 종목 상업 공개 계약은 별개 미완료. 정확한 SMA/거래량/수익률 공개 배제, RSI 단일 정성 구간도 공급자 계약 및 역복원 위험 검토 전 공개하지 않는다. 기존 승인된 메뉴/재무 표시 경로 유지. 신규 산식 승인·공개 점수·Main 병합·배포 없음. 기술적 연구 75% 유지(출력 계약 및 연결 미완료), 전체30% 확인 하한. 다음: 권리 정본 및 기존 허용 범위에서 실제 공개 가능한 항목/표현 확정, BPS 운영 화면 독립 검증. Node test suite 미실행, 실PC export 산술 검증과 구분.

## D108 — 상업적 이용권·정성 출력 후보 검증 (2026-12-06 KST)

MarketParquet [공식 라이선스](https://marketparquet.com/license) 원문 확인: 유료 archive 계정/조직 및 실제 구매·전달 날짜 범위에서 underlying bars 복원 불가 파생 통계/차트 공개 가능, 원자료 재배포 및 trivial transform dataset/API 금지. 기존 권리 정본 blob c9054fcbcd20ea446027da29476f2fb89cd5a783, 유료 유지 결정 blob 92b1f9406372dbcf05695502c4ca940498a2945f, 기존 11/05 담당자 회신 재확인(광고 사이트의 비복원성 독자 점수/차트 허용, 구매 날짜 범위, 추가 attribution 조건 없음; 11/08 무료 예외 거절 유지). 회신의 기존 문의 범위와 신규 IONQ 개별 종목 표현의 구체 권리 검토는 구분. 신규 문의/구매/공급자 데이터 호출 없음.

연구 브랜치 codex/stock-ionq-technical-readiness-20261205, scripts/research/ionq-technical-disclosure.mjs commit 19b8d3b1d198d134ad22a4e9faaa7cd1502c1dc1, blob ca164565456cc3427faec8334a48c7467fdef37f. 보호된 #6075/#6076 원본 값 및 blob 검증 재사용, 원자료/계산 재실행 없음. 순수 후보 함수는 9개 유효 산출값 및 9개 검산 일치, provenance/count/date/source contract를 검사하고, 최신 한 날짜 ticker/asOf + RSI 3구간(30/70 후보), SMA20/50/200 배열 3구간, 4개 기간 등락 방향만 허용 목록으로 반환. 숫자·원가격·평균 거래량·정확한 수익률·시계열·raw rows·source wrapper 출력 없음, publicationAllowed=false 고정. 호출자는 보호 원본 #6075/#6076을 인증된 경로로 결속해야 하며 함수 단독은 원본 무결성 증명 아님. 동일 JS V8 실제 보호 결과 및 fixture 18/18 PASS(출력 필드/문자열, 양수 배율 변환에서 동일 결과, RSI30/70 경계, 상승/보합, invalid/missing/duplicate/date/audit/publication). 동일 결과를 갖는 서로 다른 입력 존재는 확인했지만 장기간 누적 및 외부 데이터 결합의 모든 역추정 위험을 증명한 것은 아님. 공개 API/차트/점수/새 문구 확정 없음. Node suite 별도 미실행.

BPS Main lib/ionq-financial-ratios.mjs blob 8889fb087d38048a8fe6c764b9463ed0c9791382 일치, 현행 financial-history.tsx blob 371dfc5415fa4a8a68bf1338c9bcbb72bb3fdb23 소스 확인. 공개 URL https://zgmini.kr/companies/ionq/ 직접 Web 접근 실패, 연결 Browser는 originating browser context 없음. D097/D101 성공한 build 및 실제 PC 결과 증거 보존; 실제 화면/활성 Version 검증 미완료. 동일 SUMMARY_ONLY 재실행 없음. 기술적 연구75%, 전체30% 확인 하한 유지. 다음: 공개 후보 항목 및 표현 계약 최종 확정/기존 Writer·D1 연결 설계, 실제 무료 운영 화면 경로 확보 시 BPS 검증; 병렬로 권리와 실제 자료가 확정된 다른 메뉴 진행 가능. D044 단일 IONQ 유지. 운영 변경·배포·Main 병합 0.

## D109 — 기술적 분석 Writer/D1 연결 계약 모의 검증 (2026-12-06 KST)

현행 Main 38621e12ca62afe7e35c2e62469bc6c549b9959a의 기존 filing public blob ae303a2890ef821648cb760e844dd8d665a21837, Writer publication blob 230f7949421a6d39b3e357a4f3fe822153e2e6e0, run-local blob dc3bf58e55048f8ea19d0c91ac43542713e54df8, history public blob f527b8e31b637d02867d13017c7c586aec47f6e6, page blob f16a27f5acc92f9e1436b49fde556c2ac05b2892 확인. 기존 market_public_snapshots_v1 및 filing/history의 isolated try/catch, 정확 preimage CAS/readback 재사용 방향. 신규 기술적 분석 후보 키 public:company:ionq:technical:v1은 확인된 filing/history 두 키와 다름; 운영 D1 전체 키 점유는 미조회. 신규 DB/테이블/Controller/예약 없음.

연구 브랜치 codex/stock-ionq-technical-readiness-20261205, scripts/research/ionq-technical-publication-plan.mjs commit 8a18552f8cdd36e0b8565ec5bc0004f179dbaf83, blob 2d6c7505cb118cb4168d3a10238f03766b7e2bbe 정확 조회. 최신 한 날짜의 D108 categorical candidate만 검증하는 명시적 8-field allowlist(추가 필드 거부), 날짜/enum/identity 검증, same-date 동일 본문 무효과/충돌 보존, 미래/이전 데이터 차단, exact body+storedAt CAS 업데이트와 insert-if-absent 모의 계획. publicationAllowed=false, d1Writes=0 고정; 네트워크/파일/DB import 0. simulateTechnicalCas는 in-memory fixture 전용이고 실제 실행기나 권한 경로가 아니다. V8 동일 함수 및 보존된 runFixtures 25/25 PASS: 타 키 보존, 중복 삽입, stale CAS, 기존 오류 보존, 날짜/enum/원가격/권리 플래그 오류, 무효과/원본 불변, no numeric output. 최초 fixture 실행의 structuredClone 미지원은 테스트 환경 호환성으로 수정 후 25/25 통과; 운영 장애 아님.

실제 연결안: Core 기존 유료 저장/검증 이후 별도 계산 결과 생성 시 1회 bounded preview 저장(원본 결과와 실제 provenance 결속, 동시 파일 변경 검증); Writer 기존 cycle 안에서 별도 예외 처리, 전용 ledger에서 unchanged/unknown 회수 먼저, 신규 날짜만 기존 D1 client로 exact CAS+readback, page Reader는 확정된 계약만 SELECT, 실패/부재시 기존 화면 그대로. GET 시 provider/계산/쓰기 금지. 새 per-request 파일 스캔·별도 예약·글로벌 대기 조건 추가 금지. 현행 모듈은 모의 계약이며 실제 자연 실행, 비용/시간/경합, 운영 파일 provenance/ledger/Reader/Writer 효과는 미검증. 개별 종목 표현 및 누적 역복원 위험 미확정으로 공개 게시/코드 hookup/배포 없음. 기술적 분석75%, 전체30% 확인 하한 유지. 다음: 실제 공개 항목과 계약 범위 확정 후 최신 자료 연결·무효과/실패 격리/운영 readback 검증; 해당 권리와 무관한 다른 확정 메뉴 및 BPS 화면 검증 독립 진행. D044 IONQ-only, 기존 운영 데이터/코드 변경 0.

## D110 — 실제 보존 결과 기반 연결 검증 요청 (2026-12-06 KST)

D108/D109 연구 모듈을 재사용한 단일 후속 export verifyIonqTechnicalIntegration. 연구 브랜치 codex/stock-ionq-technical-readiness-20261205, commit b036b28d5e3bbbf5536c0fff5306723dc7d3e410, blob 8e73175fbe9164378b4874afbcf7916519fc7ac8. 기존 #6075/#6076의 정확한 $researchResult 두 개만 입력으로 결속, readPaths=[], 신규 저장자료 스캔/공급자 호출/산출 재실행 없음. [#6081](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6081) request pc-1883-ionq-technical-integration-20261206-01, timeout30, D109 fixture 25개 및 실제 보존 결과 연계 8개 finite verification checks. 초기 요청 접수 확인. Node 실제 결과 회수 전 PASS로 간주하지 않는다. In-memory CAS only, publicationAllowed=false/operationalWrites=0. 기존 D1 키 점유/운영 실제 부하 검증 아님.

공개 후보는 최신 한 날짜의 RSI 구간·SMA 배열·4개 기간 등락 방향(기존 D108 후보)만 유지하고 수치/원본/시계열을 제외한다. 후보 표현은 승인된 최종 화면/산식이 아니며 장기 누적 위험과 개별 계약 적용, 동적 최신일 운영 provenance, 실제 ledger/CAS/readback은 아직 확정되지 않았다. D109와 동일한 연구/운영 구분 유지. SEC 자료 기반 독립 메뉴는 기존 완료 BPS/재무비율/성장성/참조 공시 재개발 금지, 현재 전체 공시 수집은 #5974 별도 장애; 다른 메뉴의 추가 실제 데이터는 아직 검증되지 않았다. 기술적 분석75%, 전체30% 확인 하한. 다음 #6081 실제 원본 회수 및 정확한 33검사 대조, 통과 후 신규 데이터/운영 연결 없이 검증 실행 범위 종결. 실제 공개 계약/동적 최신 자료 연결은 별도 작업, 기존 UI 문구/코드/DB/예약 변경 0.

## D111 — 보존 실자료 연결 Node 검증 완료 (2026-12-06 KST)

[#6081 실제 PASS](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6081#issuecomment-7453136478), request pc-1883-ionq-technical-integration-20261206-01, exact source b036b28d5e3bbbf5536c0fff5306723dc7d3e410, result SHA256 4f46e55dc4f05b783327abe9d4dd74a22262fa52eb3054994f9e4db026f755aa, private blob 2583fe7976966d74a3713bc06162e52ebf7ca4ee exact. CANDIDATE, CAS fixtures25/25, retained-result integration8/8, total33/33 verified markers=1, asOf 2026-12-02, bounded body 239 ASCII bytes. Existing #6075/#6076 exact retained input reused, readPaths=[], providerCalls=0, operationalWrites=0, publicationAllowed=false. Actual PC Node pure export tests passed; this does not mean existing separate Node test suite or live D1/Writer/UI tests ran. No production connection, deployment or new provider/scheduler. #6081 execution scope complete, no replay. Technical75%, overall30% verified floor; public field contract and dynamic latest source connection remain open. Next separate remaining actual-data menu work without repeating completed technical research; production key occupancy and real runtime checks only when connecting an authorized output. D044 IONQ-only. Existing SEC guard #5974 remains independent, do not relax.

## D112 — SEC 기반 TTM 재무지표 후보 (2026-12-06 KST)

D111 기술적 연구를 반복하지 않고 기존 SEC #5911 보호 결과 blob 8407b87c41067a468785d315757dbaa085f0d466 재사용. Main 38621e12ca62afe7e35c2e62469bc6c549b9959a에서 독립 연구 브랜치 codex/stock-ionq-ttm-20261206 생성, scripts/research/ionq-ttm-candidates.mjs commit 688abb50e959002ff926a0ed5f18ac04b42ac411 blob 99ee31e326a498f567b0e805fb94518eab40deda. 기존 parseIonqHistory로 검증된 공개 SEC history 입력 계약 재사용. 4개 연속 단일 회계분기 합계로 revenue/operatingIncome/parentIncome/consolidatedIncome/operatingCashFlow 5종, 각 8개 TTM 기간(2024-12-31~2026-09-30) 후보 산출. Q4 종료 TTM은 동일 연간 공시와 합계 정확 대조; 누락/불연속/불일치/unsafe 합계 null. EPS 단순 합산 제외. 최신 vintage 기준이며 과거 해당 시점에서 알려진 값 또는 정정공시 이전 snapshot 아님. 신규 점수, 산식 최종 확정, UI 문구, 시가 평가 없음.

보호 결과를 직접 읽어 동일 순수 함수 V8 실행 40/40 valid, 최신 2025-10-01~2026-09-30 매출 380439000, 영업손익 -1270456000, 귀속순이익 255242000, 연결순이익 252397000, 영업현금흐름 -644828000 USD. 9/9 fixture/assertion PASS(실자료 수/기간, 누락, gap, annual mismatch, EPS 제외, no writes). 연간 종료 2024/2025 각 5종 총 10/10 합계 일치. 기존 원자료/공시 재수집 및 운영 쓰기 0. [#6082](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6082) request pc-1883-ionq-ttm-20261206-01, exact source 688abb50e959002ff926a0ed5f18ac04b42ac411, retained #5911 $researchResult, readPaths=[], 5 series×8 values check. 실제 PC export receipt 미확인 시 PASS 주장 금지. SEC guard #5974 OPEN 별도 유지. TTM 후보 2/4(50%, 기존 자료/구현·순수 검증, actual PC/화면 미완료), 전체30% 확인 하한. 다음 #6082 결과 회수 후 기존 재무 차트와 최소 연결 설계·해당 테스트, 사용자 미확정 표시 및 운영 변경 금지. 기존 기술적 연구75%, BPS75% 유지.

## D113 — TTM 요청 검증 오류 교정 (2026-12-06 KST)

#6082 RESEARCH_REQUEST_INVALID: 제어 Main 1517dff0a0745ce57a84c674ec9db7153d72090b, tools/independent-cas-operation-handlers.mjs blob d37d7c794d489ffe3080fb9e5c0734aa2280e7b7의 validateIndependentResearchRequest에서 checks[].id는 /^[a-z0-9-]{1,60}$/ 만 허용. 실제 원본 5개 중 revenue만 적합, operatingIncome/parentIncome/consolidatedIncome/operatingCashFlow 4개 대문자 불합격. pointer 5/5 및 prior result SHA 형식 적합. 공개 BLOCKED 코드가 세부 검사 이름을 노출하지 않으므로 이 정적 요청 오류를 교정하고 실제 후속 실행으로 확인. 공용 Controller나 검증 기준 수정 금지.

[#6083](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6083) request pc-1883-ionq-ttm-20261206-02, 동일 exact source 688abb50e959002ff926a0ed5f18ac04b42ac411, 동일 retained #5911 및 5개 pointer/length/finiteFields, requestId와 검사 ID 4개만 소문자 kebab-case 교정. 원본과 역변환 JSON 정확 동일 확인; 신규 id 5/5 형식 통과. 기존 #6082는 실행 전 요청 검증 차단 증거 보존 후 종결, 중복 제출 금지. 실제 실행 영수증 확인 전 PC 산출 PASS 주장 금지. 신규 API/DB/Controller/예약/원자료 재수집/코드 산식 변경 0. TTM50%, 전체30% 확인 하한. 다음 #6083 terminal receipt 및 보호 원본 40개 대조 후 기존 UI 최소 연결 검토.

## D114 — TTM 실제 PC 산출 및 전수 대조 완료 (2026-12-06 KST)

[#6083 실제 PASS](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6083#issuecomment-7453409366), request pc-1883-ionq-ttm-20261206-02, source 688abb50e959002ff926a0ed5f18ac04b42ac411, result SHA256 07a10305c1e7a08c4967c686d96fc5b79934364dcb891ae2e4dd388ab156ebbd, private blob 23ffd3f0e6ba1ccc65ceefb76d69030e527d2034 exact. 5/5 checks 각 8 finite, 40/40 정상, 누락0. 보호 #5911 exact blob 8407b87c41067a468785d315757dbaa085f0d466에서 실제 4개 분기 원소를 직접 찾아 end/start/value/reason 전체 40/40 일치 독립 대조. D112 수치 및 D113 요청 오류 교정 확인. #6082 closed not_planned 원본 보존, #6083 실행 범위 종결, 재실행 금지. providerCalls=0, operationalWrites=0, publicationAllowed=false. TTM75%(자료/산식/실제 검증 완료, UI 연결/운영 미완료), 전체30% 확인 하한. 다음 기존 재무 차트의 기간 구분과 출처 계약을 재사용한 TTM 표시 후보 연결, 기존 분기/연간/비율 UI 비퇴행 테스트, 정확 CI/운영 증거. 별도 새 수집/Writer/D1 쓰기/예약 불필요. EPS 합산 제외, 신규 점수 없음. 기술적 연구75%, BPS75% 및 SEC guard #5974 별도 유지.

## D115 — 기존 재무 차트 TTM 연결 PR (2026-12-06 KST)

D114 40/40 실제 산출 및 검산 완료 기반. 개발 브랜치 codex/stock-ionq-ttm-20261206 exact HEAD fa0ad285b309be55680be6617b1348d6d7708c9c, Main 38621e12ca62afe7e35c2e62469bc6c549b9959a 대비 ahead5 behind0, 변경 4파일만: lib/ionq-ttm.mjs shared 산식, 기존 app/companies/ionq/financial-history.tsx, scripts/research/ionq-ttm-candidates.mjs wrapper(기존 결과 shape 유지), tests/ionq-financial-history-chart.test.mjs. 기존 서버 검증 history만 소비, 5개 USD additive series의 유효 TTM에만 기존 기간 버튼 '최근 12개월' 추가, 최근4분기 합계 사선·공시 링크 dedup. 기존 기본 분기/연간/연초누적/기준일/비율/BPS 및 CSS 유지, EPS 합산과 TTM 전년 비교는 제외(미확정), 원자료/공급자/Writer/D1/예약/다른 화면 변경 없음. 추가 표시 이름과 비교 제외는 최소 구현 결정, 최종 운영 화면 확인 별도. 기존 자료는 이미 #6083에서 40/40 검증됐지만 refactor 및 UI는 새 exact HEAD CI 검증 전 완료로 취급하지 않는다. 새 SSR test covers additive only, 380439000, 4 SEC references, source preservation, missing quarter, default/TTM selection.

Draft [PR #2031](https://github.com/ansqhd5774-Choi/zgmini/pull/2031) 생성. exact head CI Node47621715248 CodeQL47621715258 Secret47621715294 모두 in_progress. Main 미병합, 실제 화면 미검증. TTM75%, 기술적 분석75%, 전체30% 확인 하한. 다음 exact CI 결과 및 변경 범위/behind 확인, 통과 시 기존 병합/공식 배포 검증 경로, 실제 화면 검증. #6083 재실행 금지, #5974 독립 유지.

## D116 — TTM Main 병합 및 정확 CI 검증 (2026-12-06 KST)

PR #2031 exact head fa0ad285b309be55680be6617b1348d6d7708c9c CI 3/3 PASS (Node47621715248 CodeQL47621715258 Secret47621715294), base38621e12ca62afe7e35c2e62469bc6c549b9959a, behind0, 4파일 scope. ready/mergeable 확인 후 expected HEAD squash Main 51f27d954c1a8dd8aba0794c6be4271ebc653ec1 성공. Main 및 PR 4/4 blob exact: chart 6e9e89f851b203c09d20e3aaff3578fe346bd570, helper c5a34cbad11d3769282b36aa9e27db47b049b65b, research wrapper 9d18aa7b66d9bc9ac7336902ee966ed126d50e61, test 4b73fd71a4b002e64e270cce7299278b02b1ce3d. 실제 PR Node job145994054414 로그 2026-12-06T07:16:08.6769314Z TTM SSR PASS, 기존 derived/missing/ratio/BPS SSR도 PASS. Main push 최신 관측 CodeQL JavaScript TypeScript 47622236958 in_progress; IndexNow notify 47622236950 success; Source Secret Scan 47622236923 success; Node.js CI 47622237007 in_progress; Production SEO Health 47622236955 in_progress. 실제 production active Version 및 IONQ 화면 미확인; Main 반영과 운영 배포 검증 구분. TTM75%, 전체30% 확인 하한 유지. 신규 공급자 호출·DB·Writer·예약 변경 없음. 다음 정확 Main push CI 및 SEO Cloudflare 실제 증거 확인, 기존 공개 화면 검증 경로에서 IONQ 가능할 때만 확인. 동일 SUMMARY_ONLY 재실행 금지, #6083 재계산 금지. 기존 기술 연구75% 및 SEC guard #5974 별도 유지.

## D117 — TTM 공식 배포 검사 확인 (2026-12-06 KST)

Main 51f27d954c1a8dd8aba0794c6be4271ebc653ec1 유지. Production SEO Health run47622236955 job145995689962 success, exact Main checkout 로그 2026-12-06T07:18:56.6475286Z, SEO_HEALTH_CLOUDFLARE_PASS=145996118799 (07:20:34.0775689Z), SEO_HEALTH_PASS=36, SEO_EDGE_HEALTH_PASS=3. 공식 Cloudflare build/deployment check 성공; IONQ noindex 상세 URL 실제 렌더링·선택 조작 및 active Version ID 검증 아님. Main push 최신 관측 3/5 PASS(SEO,IndexNow47622236950,Secret47622236923), Node47622237007 및 CodeQL47622236958 in_progress, 실패0. 기존 PR exact CI3/3 및 TTM SSR PASS 유지. 신규 SUMMARY_ONLY 조회/수집/운영 변경 없음. TTM75%, 전체30% 확인 하한. 다음 남은 Main CI 종결 확인, 실제 IONQ 화면의 기존 검증 경로가 확보된 경우에만 확인. 다른 상세 기능 개발은 이 조건과 독립 진행. #5974, 기술적 분석 공개 범위 별도. #6083 재실행 금지.

## D118 — TTM Main CI 최종 종결 확인 (2026-12-06 KST)

D117 기록 직후 동일 exact Main 51f27d954c1a8dd8aba0794c6be4271ebc653ec1 push workflow 재관측: Node47622237007, CodeQL47622236958, Secret47622236923, IndexNow47622236950, Production SEO Health47622236955 모두 completed/success 5/5. D117 실제 Cloudflare/SEO 검사 증거 유지. 실패0, 실행중0. PR/CI/공식 배포검사 완료; 실제 IONQ 화면 검증과 active Version ID 미확인으로 TTM75%, 전체30% 확인 하한 유지. 이미 확인한 CI·동일 SUMMARY_ONLY·실자료 재계산 반복 금지. 다음 독립 미개발 메뉴 진행 및 기존 유효 화면 검증 경로 이용. 공급자 호출/운영 쓰기/새 배포 없음.

## D119 — SEC 추가 재무·경쟁력 자료 확보 연구 (2026-12-06 KST)

D118 완료 TTM/기술적 연구 재실행 금지. 추가 후보 5종: 연구개발비 ResearchAndDevelopmentExpense(분기/연간), 유형자산 취득 지출 PaymentsToAcquirePropertyPlantAndEquipment(연초누적/연간), 유동자산 AssetsCurrent 및 유동부채 LiabilitiesCurrent(결산일), 주식기준보상 ShareBasedCompensation(연초누적/연간). 기존 현금흐름/매출과 연결 가능한 FCF·유동비율·R&D 집약도 등의 자료 후보이며 산식/평가 점수/UI 최종 확정 아님. Main 51f27d954c1a8dd8aba0794c6be4271ebc653ec1 기반 별도 branch codex/stock-ionq-fundamentals-20261206, scripts/research/ionq-fundamental-fields.mjs commit 813476796252d1caa3f5be8f2d1746f21194c9d5 blob 82d092bb493c63a0af448b6795b20989c100905f. 기존 archive index/CRC/CIK reader 및 최신 filing anchor 재사용, IONQ 하나만 decode, 기존 다른 종목 수집 없음. 정확 태그/USD/공시 accession/date/form/기간/양수 또는 0 안전 정수, 충돌·미보고 null. 역사 distinct start/end 기간 개수는 availability 진단이며 유효 연속 차트 건수 아님. V8 fixture11/11 PASS(기간·출처·충돌·음수·미래공시·no writes).

[#6086](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6086) request pc-1883-ionq-fundamentals-20261206-01, same source SHA, only readPaths pc-writer/manual-input/e1-r5/incoming/companyfacts.zip (기존 #5840 verified), timeout120, fields length5 finite markers available/historicalPeriods. 실행 검사가 PASS여도 available=0 가능, 상세 원본 회수 전 실제 자료 확보 주장 금지. 기존 #5974 SEC 신규 호출 차단과 독립 저장자료 읽기만, 공급자 호출/운영 쓰기/Writer/예약/배포 0. 추가 자료 연구 25%(정의 및 코드/fixture, 실자료 미확인), 전체30% 확인 하한. 다음 #6086 실제 receipt/보호 원본 5종 확보 상태 대조, 유효 항목에 한해서 기존 SEC 출처 및 기간 정합성 확인 후 상세 계약 설계. 미확정 표시/점수 임의 확정 금지.

## D120 — 추가 SEC 실자료 5종 확보 완료 (2026-12-06 KST)

[#6086 실제 PASS](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6086#issuecomment-7453764287), request pc-1883-ionq-fundamentals-20261206-01, exact source 813476796252d1caa3f5be8f2d1746f21194c9d5, result SHA256 78de834495cf86e282e2d752017959d887b9dd8b7ebdd5fec0c7bb23072eb12d, private blob 91375c7a667a35636251fbcd29ed6f45c91be868 exact. CANDIDATE, all5 available=1, latest anchor 2026-09-30 / 2026-11-05 / 0001193125-26-449829 / 10-Q. R&D Q3 141670000 USD, PPE acquisition YTD 34924000, current assets 1538137000, current liabilities 362989000, SBC YTD 417268000; exact same filing, period and unit, no conflict. Historical distinct periods 23/15/15/15/15=83 (availability only; not yet validated continuous chart observations). providerCalls0, operationalWrites0, publicationAllowed=false. #6086 execution scope completed, no replay. Additional data research50%, overall30% verified floor. Next validate actual historical facts and period/source alignment; FCF uses same-period CFO minus PPE cash acquisitions, liquidity ratio current assets/current liabilities, R&D intensity same-period R&D/revenue, each as candidate with missing/zero guards, no new score or arbitrary publication. No deployment/Writer/D1 change. Existing TTM and technical research remain75%, SEC guard #5974 independent.

## D121 — 추가 SEC 과거기간 및 파생지표 검증 요청 (2026-12-06 KST)

D120 최신 5/5 확보에 이어 과거 실제 기간 자료 추출. 연구 branch codex/stock-ionq-fundamentals-20261206, scripts/research/ionq-fundamental-history.mjs commit 1ba06279de9cb8d519c01096bb1a1598d73d63eb blob de34af79937dc63d2216ab654c52ec385aed7c71. 기존 archive reader와 canonical SEC history parser 재사용. 5개 정확 tag/USD/CIK, 2023-01-01 이후 기간별 최신 filing 선택, 같은 filing-date 상충값과 비표준 기간은 null, 기간/출처/값 보존. #6086 최신 anchor 및 5개 값과 일치하지 않으면 중단. 과거 83개는 관측 기간 baseline이고 신규 관측 수 차이는 별도 진단. #5911 보존 history와 같은 anchor를 대조하고 동일 start/end/accession/filed/form의 직접 공시값만 결합. 후보 4종: R&D/매출×100(분기/연간), FCF=동일 기간 CFO−PPE cash acquisitions(누적/연간), 유동비율=유동자산/유동부채(배), 순운전자본=유동자산−유동부채. 분모0/음수, missing, filing mismatch, unsafe result null; SBC는 원본 시계열만. 교차 공시 재작성/재구성이나 EPS 단순합산 없음. V8 fixture 12/12 PASS. 

[#6088](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6088) request pc-1883-ionq-fundamental-history-20261206-01, exact source above, retained #6086/#5911 hash-bound inputs, 기존 companyfacts.zip만 readPaths, asOf 2026-12-06, timeout120. 5개 series 및 4개 derived 구조 확인; PASS만으로 전체 valid count를 확정하지 않는다. 보호 결과 회수 후 실제 시계열 및 결측 사유/산출 수/최신 계산 대조. 신규 공급자 호출, 운영 쓰기, Writer/D1/예약/UI 변경 없음. 추가 지표50% 확인 하한, 전체30% 유지. 최종 화면/산식 범위 미확정, #5974 독립 유지. 동일 연구 무단 반복 금지.

## D122 — 추가 SEC 과거자료 및 파생지표 실자료 검증 완료 (2026-12-06 KST)

[#6088 실제 PASS](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6088#issuecomment-7453958711), request pc-1883-ionq-fundamental-history-20261206-01, source 1ba06279de9cb8d519c01096bb1a1598d73d63eb, result SHA256 db63750af95cd26f3e8bfc9f4ab3d4ee4e74bac396d8923cc3a0af03e03382aa, private blob 63e939821f025cbf609d5663a46ff8b241f356cc exact. Observed83/prior83/valid83/missing0, R&D23/23, other four each15/15. Derived60 slots, valid54/missing6: R&D intensity12/15, FCF12/15, current ratio15/15, net working capital15/15. Missing all MISSING_INPUT, exact periods researchIntensity:2023-01-01~2023-03-31, researchIntensity:2023-04-01~2023-06-30, researchIntensity:2023-07-01~2023-09-30, freeCashFlow:2023-01-01~2023-03-31, freeCashFlow:2023-01-01~2023-06-30, freeCashFlow:2023-01-01~2023-09-30. Independent arithmetic and matching start/end/accession/filed/form check against returned source values 54/54 PASS; not independent archive re-extraction. Latest R&D intensity81.49869701031461%, FCF YTD -605242000 USD, current ratio4.237420417698608x, NWC1175148000 USD. Historical periods observed and validated, not claim of arbitrary daily continuity. #6088 execution complete, no replay. providerCalls0 operationalWrites0 publicationAllowed=false. Additional financial development75% (data/implementation/actual checks; production contract/UI unimplemented), overall30% verified floor. Next missing input diagnosis from exact retained history (no repeated raw read unless needed for genuinely new facts), bounded supplemental SEC publication contract/Writer linkage design independent of existing 12-field history key, preserve all existing modes. No production modification or new source/schedule. TTM75%, technical75%, #5974 separate.

## D123 — 결측 6개 복원 및 별도 SEC 저장 계약 설계 (2026-12-06 KST)

#5911 retained blob 8407b87c41067a468785d315757dbaa085f0d466 직접 확인: 기존 revenue quarterly/CFO cumulative 최초 2024Q1, FY2023 annual 존재; 2023 Q1~Q3 여섯 MISSING_INPUT은 기존 history 기간 정책의 한계이지 실제 SEC 자료 부재가 아님. 기존 12-series 계약/공개 키 유지. 신규 사실만 조회하는 scripts/research/ionq-fundamental-missing.mjs source c5fa9d984b949ad98022d1fa570700f21cd72cce blob 806cb87eb8507df85f81b510aeeba579f04e233c, V8 fixture9/9. [#6089 실제 PASS](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6089#issuecomment-7454016937), request pc-1883-ionq-fundamental-missing-20261206-01, result SHA256 c1b58a7100efc0c0cd26c51b2d75815e2b4156e79771a3d64f3326d08dd35632, private blob da76002ce9fd88d6d1d9bd70218524fa74174181 exact. All6 available=1, each same filing exactRows1/observedRows2, latest values consistent. R&D intensity 2023Q1/Q2/Q3 378.83313885647607/360.271985494107/400.8963494132986%; FCF YTD -15000000/-32312000/-58725000 USD. Combined D122/D123 candidate coverage60/60; not yet unified runtime data. Original direct83/83 retained; new six source inputs supplement only, no historical price data. #6089 execution complete, no replay. providerCalls0 operationalWrites0 publicationAllowed=false.

Additional research contract scripts/research/ionq-supplemental-contract.mjs commit e055e56fe7413a7956b6e56e5c8cc1751b3115ad blob 4600d5dd54fe6290743b2b1774aae90164aae63f, separate proposed key public:company:ionq:supplemental:v1, schema ZGMINI_IONQ_SUPPLEMENTAL_V1, 5 source series/83 points, actual retained projection serialized length18542 chars, no derived/research wrapper. V8 16/16 PASS covering source identity, source/value mismatch, duplicate, wrong unit, future filing, latest anchor, distinct key, unchanged, stale, same-anchor conflict, overlapping historical regression. Current draft plan accepts only caller-validated canonical inputs, not actual D1 CAS implementation; production parser, remote canonical preimage validation, separate six-input supplement and derived recomputation still required. No production key occupancy check, real runtime/Writer/D1 writes, UI, deployment. Additional development75%, overall30% verified floor. Next implement unified verified 60 derived outputs from 83 original + six additional direct facts (or equivalent bounded source contract), strict source/period/anchor verification, then isolated Writer plan and actual simulation before operation; preserve existing 12-series read path, no additional provider requests or shared scheduler. Do not claim operational integration or new final score. TTM75%, technical75%, #5974 independent.

## D124 — 복원 자료 통합 및 파생값 전체 재현 (2026-12-06 KST)

Main 최신 cf0684585bab3c1b4ef84605234c36accb2be631, 연구 branch codex/stock-ionq-fundamentals-20261206 이전 e055e56fe7413a7956b6e56e5c8cc1751b3115ad. 운영 Main 변경 없이 scripts/research/ionq-supplemental-integration.mjs commit e0502bf81c808d1273463973f3ba83c35e795291 blob 19d2ab4c13278ae31eb98c41d8657080ef472dfb 생성. #6088/#6089/#5911 exact retained blobs 63e939821f025cbf609d5663a46ff8b241f356cc / da76002ce9fd88d6d1d9bd70218524fa74174181 / 8407b87c41067a468785d315757dbaa085f0d466 재사용. D123 source projection 83 points + revenue/CFO direct inputs 30 points(기존24+복원6), 총113 points/7 series, serialized length25392 chars. 파생값 4종 각15, 총60/60 실제 보존값 및 출처 배열 정확 재현. Body에는 파생값/연구 wrapper 없음. V8 12/12 PASS (누락/중복/변조/다른 출처/날짜/상태/전체값). 최초 로컬 실행의 함수 바인딩 오류는 수정 후 통과, 운영 코드 오류 아님. 

[#6093](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6093) request pc-1883-ionq-supplemental-integration-20261206-01, exact source above, hash-bound retained three inputs, readPaths=[], timeout60, each metric length15 finite value check. 실제 PC receipt 미확인 전 PASS 주장 금지. 통합 후보만 구현, canonical remote parser, dynamic current archive extraction, exact CAS Writer/Reader, key occupancy and actual operation still pending. No provider/DB/Writer/schedule/UI writes. Additional75%, overall30% verified floor. Next #6093 result exact recovery, then actual production parser + isolated Writer implementation with shared current archive source and strict preimage CAS/readback; do not reuse fixed retained input as ongoing source. Existing main divergence verify before PR; no unrelated changes. 

## D125 — 통합 SEC 자료 실제 Node 검증 완료 (2026-12-06 KST)

[#6093 실제 PASS](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6093#issuecomment-7454099231), request pc-1883-ionq-supplemental-integration-20261206-01, source e0502bf81c808d1273463973f3ba83c35e795291, result SHA256 215a328fc912e24ef4c9d44440633efa1ea00c668d7a01e9472bda82b39fcb40, private blob 983ffcb2d06f0bf92aa176a83bcf82418fa0ca08 exact. Four checks15/15 each; 83 direct +30 supporting =113 input observations, 7 series, 25392 serialized chars, 60/60 derived exact value/reason/source tuple comparison against #6088/#6089 actual receipts. providerCalls0 operationalWrites0 publicationAllowed=false. #6093 execution scope complete, no replay. Additional75%, overall30% verified floor. Next production canonical parser and dynamic source preparation (not fixed-date retained receipts), integrate isolated Writer/Reader with actual CAS/readback and fixture tests; no publication before contract and integration checks. Existing 12-series key remains unchanged; Main moved independently, compare before branch promotion. Production key occupancy and UI/actual DB effects still unverified. Existing SEC guard #5974 separate.

## D126 — 동적 SEC 원본 추출 및 엄격한 Reader 계약 구현 (2026-12-06 KST)

Main cf0684585bab3c1b4ef84605234c36accb2be631, 연구 branch codex/stock-ionq-fundamentals-20261206. lib/ionq-supplemental-public.mjs commit ebcaf9b36b5cad167b08c401ab3ca46b54f155cb blob 0a2e009b6624e3c2b75c0929d25bda24c4a67362: 기존 D123/D124 projection/metric logic 재사용, exact canonical JSON parser, 최신 anchor에 4종 유효 파생값 확인, isolated read-only D1 SELECT key public:company:ionq:supplemental:v1, 오류 null. lib/ionq-supplemental-source.mjs commit 61730b9177d4b670a077893ac76633364557cfb8 blob aba4145f1fdecf63c70660565041901ab53fbc8e: existing CompanyFacts archive reader 및 filing anchor 재사용, 날짜 기반 7개 정확 USD tag에서 1개 CIK만 추출, 최신 공시/충돌/표준 기간/정정값 일치 기준, 같은 공시의 revenue/CFO 값만 결합. 고정 #6093 보존 결과는 운영 입력이 아닌 검증 기준. 별도 current-source hash/Writer CAS/ledger/UI 호출은 미연결.

scripts/research/ionq-supplemental-dynamic-check.mjs commit fda1cac7c5f357ba9f232f21255a7513acb001bd blob eb37c585bf57286db19101607241c69e982d4a28. [#6095](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6095) request pc-1883-ionq-supplemental-dynamic-20261206-01, exact source above, existing companyfacts.zip only read scope, authenticated #6093 retained result comparator, 12 checks for actual direct/supporting/derived exact matches, strict parse/negative fixtures and key isolation. 실제 원본 결과 확인 전 12/12 PASS 주장 금지. 신규 provider, 운영 DB/Writer/예약/UI 변경 없음. Additional75%, overall30% verified floor. Next #6095 exact result; fix only demonstrated mismatch if any, then isolated Writer CAS + ledger/readback and actual mock tests; actual main promotion scope/diff check before PR. No fixed-date production source and no changes to existing 12-series key.

## D127 — 동적 SEC 원본 및 Reader 계약 실제 검증 완료 (2026-12-06 KST)

[#6095 실제 PASS](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6095#issuecomment-7454169692), request pc-1883-ionq-supplemental-dynamic-20261206-01, source fda1cac7c5f357ba9f232f21255a7513acb001bd, result SHA256 c18ec251fa6ab9093468786af23a38f783e42a6f2c616cacd5aa9d83520fe402, private blob 5e86db98f2fbf2181cec8b6e4ff1a65e99b549b0 exact. CANDIDATE, 12/12 verified=1, dynamic source83 and supporting30 and derived60 all exact match retained #6093 point/value/reason/filing tuples. Canonical roundtrip, no wrapper, extra key, wrong ticker, duplicate, value mismatch, future filing, missing latest, isolated key checks PASS. Actual PC source extraction and pure parser checks complete; real D1 Reader SELECT and Writer CAS effects not tested. providerCalls0 operationalWrites0 publicationAllowed=false. #6095 execution scope completed, no replay. Additional75%, overall30% verified floor. Next isolated Writer with independent ledger, exact canonical remote preimage and CAS/readback, source fingerprint, no duplicate write, failure isolation, read-only fixtures then CI; actual key occupancy/operational integration/UI pending. Existing Writer and 12-series history unchanged. No new provider or scheduler. Main moved independently, compare before promotion.

## D128 — 추가 SEC Writer CAS 및 복구 모듈 구현 (2026-12-06 KST)

Research branch codex/stock-ionq-fundamentals-20261206. lib/ionq-supplemental-publication.mjs commit 2f66eb068c1add5b9be2f08e3ee497d92eaa0c7d blob aa25229257984cca40380c2b8fcf6a39ad7054fd: exact canonical next/remote preimage parse, isolated supplemental key, INSERT conflict-no-op/UPDATE exact previous body+stored_at CAS, prior source/metric overlap protection, stale/same anchor conflict preservation, no duplicate same-source requests, SUBMITTING intent and exact readback reconciliation with no write replay. scripts/pc-writer/ionq-supplemental-publication.mjs commit 8f0b4fea54a1fbdf6dc8e7cd873b1b0d4c659823 blob d2b9867a253678422a37eb1cad4cc9eb48874f87: existing d1 read/save, separate ledger, archive fingerprint, local same-process guard; cross-process ownership relies on existing serialized Writer lane, not yet verified for new module. No run-local change, no live DB effect.

scripts/research/ionq-supplemental-publication-check.mjs commit 3cd636fa2d2f3e293ddf70f9b49ee1b3c31bed1b blob d88402973c1ac14b46c275b563b5ea33916fc469 uses actual production effect function with injected mock D1 and in-memory ledger, exact retained #6093, 20 checks covering insert/update CAS, concurrent conflict, response/readback loss, no replay, source/ledger errors, untouched existing key, read-only Reader. [#6096](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6096), request pc-1883-ionq-supplemental-publication-20261206-01, exact head above, readPaths=[], actual Node fixture result pending until receipt. No provider calls or production writes. Current compare main cf0684585bab3c1b4ef84605234c36accb2be631 ahead11/behind1, 11 added files, no existing main file edits. Next receipt and exact protected result, verify existing lane ownership and adapter file-based regression in CI, bounded production integration/PR scope. No new schedule or lock shared with other jobs. Additional75%, overall30% floor; actual D1 key occupancy/operating installation/UI pending.

## D129 — 추가 SEC Writer 효과 함수 실제 PC 모의 검증 완료 (2026-12-06 KST)

[#6096 실제 PASS](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6096#issuecomment-7454297626), request pc-1883-ionq-supplemental-publication-20261206-01, source 3cd636fa2d2f3e293ddf70f9b49ee1b3c31bed1b, result SHA256 401da8326d550b040a54112c08a8eeb22f975544d42506aac8345dae15f749b6, private blob 2fcbb7a5a1e2a04e1f514529d5207d6b99d743ad exact. CANDIDATE, 20/20 verified=1. Actual Node execution of production effects with mock D1 and memory ledger: insert, unchanged source/body, invalid remote, response/readback loss, reconcile/no replay, concurrent insert/update conflict, changed/missing source, bad candidate/ledger, exact update, stale/same-anchor preservation, overlapping regression, Reader roundtrip/error. Existing unrelated history key untouched in fixture. providerCalls0 operationalWrites0 publicationAllowed=false. #6096 execution complete, no replay. Not real concurrent PC processes, real SQLite/D1 or filesystem ledger tests; existing Writer serialization evidence and adapter CI needed before run-local integration. Main cf0684585bab3c1b4ef84605234c36accb2be631 behind1, research branch ahead11, added files only. Additional75%, overall30% verified floor. Next verify existing lane ownership, add isolated filesystem adapter test and scoped integration, compare Main and exact CI, then authorized operational CAS install/key readback/UI. No new task, global lock or scheduler. Do not claim publication.

## D130 — 기존 Writer 경로 최소 연결 및 PR (2026-12-06 KST)

Main cf0684585bab3c1b4ef84605234c36accb2be631 local-cycle.mjs blob 83d895ee979e56f6c9e3d4615e2cd07d2fc071f9 실제 코드 확인: Core local-cycle.lock PID ownership, exclusive wx, synchronous run-local child, finally unlink. Native pin accept/metadata 및 기존 local cycle ownership 재사용. 정적 소스 확인이며 현재 다중 PC 프로세스의 신규 모듈 실행 검증 아님. 별도 lock/Task/lease 추가 금지. PC-control docs/operations/writer-b-execution-routes.md 및 #5900 Native 우선 경로 재사용, legacy source 설치 강제 금지. 실제 설치는 정확 승인 효과/현재 실행 pin 확인 별도.

tests/ionq-supplemental-publication.test.mjs commit c93c0662b7ff6323ca21258cdf2161a8bf1483b9: 실제 temp filesystem ledger, unchanged source, lost receipt recovery, same-process concurrency, corrupt ledger, source mutation, unrelated ledger unchanged. 4개 test 등록, 실행 결과는 CI 확인 전 미검증. run-local.mjs 동일 Main/branch preimage dc3bf58e55048f8ea19d0c91ac43542713e54df8 확인, 기존 IONQ history 이후 attemptOutput isolated 6 lines insertion, commit a2f9f46285a4a28b5a177d9fc099bc6342ec83b3 blob bb391110061d2d98dab60d385c61d078086af1d7. No other existing files changed. Draft [PR #2040](https://github.com/ansqhd5774-Choi/zgmini/pull/2040), exact head a2f9f46285a4a28b5a177d9fc099bc6342ec83b3, ahead13 behind1; Main unrelated xlsx-lite and test changes, no overlap. PR 13 files, additions587/deletions0. Exact CI Node.js CI 47627723018 in_progress; CodeQL JavaScript TypeScript 47627723003 in_progress; Source Secret Scan 47627723013 success. No merge or deployment yet. Additional75%, overall30% verified floor. Next actual CI result and filesystem test logs, scope-preserving merge only if checks pass; then existing Native scoped Writer B installation and new-key actual readback, UI. Existing #6096 no replay. No provider calls, production DB/Writer writes, or schedule changes.

## D131 — Writer 소스 병합 및 Native 설치 범위 PR (2026-12-06 KST)

PR #2040 exact head a2f9f46285a4a28b5a177d9fc099bc6342ec83b3 CI 3/3 PASS (Node47627723018, CodeQL47627723003, Secret47627723013); Node job146012915038 actual 4/4 supplemental filesystem tests PASS at 08:27:08Z (persist/unchanged, recovery/no replay, same-process concurrency, malformed ledger/source change). Base cf0684585bab3c1b4ef84605234c36accb2be631, unrelated xlsx files only, no overlap; mergeable true and expected HEAD squash success Main 41b39a44ad3ac2acf8179c928beb5c2d72c4f9c7; exact main diff13 files, 587 insertions, no deletions. Main push IndexNow notify 47628147979 success; Node.js CI 47628148008 in_progress; CodeQL JavaScript TypeScript 47628147975 in_progress; Source Secret Scan 47628147985 success; Production SEO Health 47628147961 success.

Native install reference immutable-core-release.md / #6031/#6038 and current writer-b/native-core-release.mjs validator: native ACTIVATE requires actual 64hex afterSha256 even with insertions, unlike legacy optional null; do not submit invalid null or replace all run-local blindly. New logical A scope required for new five-file set, existing approved preimage manifest pattern reused. PC-control branch codex/ionq-supplemental-writer-1883-20261206, manifest approvals/writer-preimage/ionq-supplemental-1883-20261206.json commit b29371ffe68bb017127109d79ad0706530f61c98, [PR #6098](https://github.com/ansqhd5774-Choi/zgmini-pc-control/pull/6098), only one scope file, M run-local and A four supplemental runtime files. No research/tests or unrelated files included in installation scope. Scope PR CI ZGMINI Agent Handoff PR Evidence CI 47628313353 in_progress; Development lifecycle advisory 47628313012 success; Intake focused regression 47628313085 success. No actual A submitted, no effect authorized/installed. Next scope PR CI/merge, exact manifest SHA256 from Git bytes, existing A request (no repeat), use exact approved Native preimage/after insertion path and actual source pin to derive AFTER; verify Native supports selected method before B. No provider calls or operational writes. Additional75%, overall30% verified floor; actual deployment/Writer runtime/D1/UI pending.

## D132 — Native 설치 A 확보 및 실제 AFTER 해시 경로 장애 특정 (2026-12-06 KST)

Main 41b39a44ad3ac2acf8179c928beb5c2d72c4f9c7 push 5/5 PASS (Node47628148008, Secret47628147985, IndexNow47628147979, SEO47628147961, CodeQL47628147975); exact PR CI3/3 and filesystem4/4 already D131. PC-control #6098 CI3/3 PASS (47628313012/47628313085/47628313353), exact one file scope merged 2d58de438f78abcaad32f264d47ab1f89274b6e6. A scope blob06fcf90dc71a8e3e2bddabb59879cb6c2a3665d9 exact across PR/Main, raw bytes SHA256 df588ba2b4d973789328e0ed22990e5bd2350deafa38a954c09f2e937ce9aeb5 verified Git blob identity. [#6100 A PASS](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6100#issuecomment-7454477863), request pc-1883-ionq-supplemental-preimage-20261206-01, exact requested source 41b39a44ad3ac2acf8179c928beb5c2d72c4f9c7, actualExecutionSha 801fdd5c223855b8866f18e113edb4c3d43c9b06, run47628572620 seat1 JSON readback exact request/status; second seat3 run47628573709 PASS. SUMMARY_ONLY, detailed preimage kept local, no remote per-file validation. Reuse A, no replay.

[#6101 actual Native read-only PASS](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6101#issuecomment-7454487836), request pc-1883-ionq-supplemental-native-source-20261206-01, Controller801fdd5c223855b8866f18e113edb4c3d43c9b06, results/906101-1-seat-1.json and .txt retrieved. At 08:35:14.603Z selected/active/completed source269445d29a4f12b58799d5423b88c8429eedc92c, manifest4d53a7384ec6d7a0ce5c866346b2b83a2de77a3359c63d5702f09e1969291379, activation 19800000-6090-4db6-9c31-202612060001. Prior #6067 source changed, Native local overlay GitHub fetch422 for both prior/current. Existing Core completed lineage VERIFIED, writer VERIFIED_WITH_GAPS/cycle PUBLICATION_NOT_VERIFIED, business data false unrelated. No provider/DB writes. 

Concrete gap: current writer-b/native-core-release.mjs validateNativeCoreEffect requires actual 64hex afterSha256 even for insertion, prepareNativeCoreRelease materializes current native root exact preimage, auth requires overlay afterSha256 same as effect. Legacy preview binds HEAD=config.source and Writer A logical Legacy scope, not Native. Cannot safely derive exact Native run-local AFTER from current remote evidence, no full-file substitution, no invalid null B request. [#6102](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6102) recorded scoped compatibility design (existing protected Native selection + approved A + bounded candidate insertion, exact hash/claim/CAS preserved, no new global gates). No actual B sent, no install failure claimed. No production D1/Writer writes. Additional75%, overall30% floor. Next independently implement additional chart UI with strict Reader/derived values, preserve existing chart UI; Native installation only after exact safe AFTER path available, reuse #6100 A and current authenticated native evidence if still valid, no repeated surveys. 

## D133 — 추가 재무자료 기존 차트 연결 및 PR (2026-12-06 KST)

Base Main 41b39a44ad3ac2acf8179c928beb5c2d72c4f9c7, independent branch codex/stock-ionq-supplemental-ui-20261206. Existing chart reuses same selector, chart, CSS, source detail. financial-history.tsx commit 74abee178c619860b5e02132ff0398912f442fee blob a2e6a58290ffd70598bb03a353d9824596eb7860: adapter supplementalChartSeries exact matching history accession/periodEnd/filed, 5 direct+4 calculated series, reported quarter/annual/YTD/balance groups only, no fabricated standalone quarters, current ratio in multiples, derived hatch and formulas, dedup SEC links. New supplemental YoY and TTM intentionally omitted (not separately verified). Missing or mismatched supplementary data leaves existing series unchanged, existing TTM/default unchanged. page.tsx final bf29423c7ed0cef1e90bb74e8a4e2a7cb1eedc9c blob 8abdc67c0e113630dd4fd66b9c62069a034eecd3 reads supplemental via existing bounded Reader in Promise.all, no new route or DB write. lib/ionq-filing-references.mjs commit c0dfa869b62d66aeb32a63b8454df53852344e9a blob e15d20cf3bf278db8fc957d82b5c8c00f86b817f merges aligned SEC references with dedup and existing conflict check. Tests chart bc548e584158ba964c23e9d6df822eb66a15683b blob55b3a0cd19883f2566d3accf6a4e6f4349b2f6fb and refs c0355049872595e643d55dfb53489b49601e054e blob1bc1599e15a2dc6d979dfa4b90a4d5db6a35041e add two regressions. Draft [PR #2041](https://github.com/ansqhd5774-Choi/zgmini/pull/2041) exact head c0355049872595e643d55dfb53489b49601e054e, 5 files, ahead6 behind0, 75 additions/19 deletions. CI Node.js CI 47629952975 in_progress; CodeQL JavaScript TypeScript 47629952991 in_progress; Source Secret Scan 47629952977 success. Actual tests/merge/production UI not yet confirmed. No new provider, Writer, DB write, CSS, task, or unrelated changes. Native activation #6102 open, no A replay. Additional75%, overall30% verified floor. Next exact CI and actual regression logs, fix specific errors if any, then scoped merge. Actual D1 snapshot and live UI verification remain required; use existing approved native path once #6102 resolved.

## D134 — 화면 PR 타입 검사 오류 원인 수정 (2026-12-06 KST)

#2041 original head c0355049872595e643d55dfb53489b49601e054e CI Secret47629952977 PASS, CodeQL47629952991 PASS, Node47629952975 FAIL. Actual Node job146019957708 failed Type check: app/companies/ionq/page.tsx(27,55) TS2345, optional supplemental parameter inferred null|undefined from default null; canonical Reader return object rejected. No chart/DB arithmetic failure demonstrated; subsequent tests not reached. Scope fix only lib/ionq-filing-references.mjs JSDoc declares optional ReturnType<typeof import('./ionq-supplemental-public.mjs').parseIonqSupplemental> including null, runtime logic unchanged. Commit 35dce0cdf20b1f3c149b2247967c96415c94d0a6 blob11dea24f9eeabc4da6c67414462cb6c018991219. Exact head CI Node47631563184, CodeQL47631563142, Secret47631563131 started. Main 41b39a44ad3ac2acf8179c928beb5c2d72c4f9c7, ahead7 behind0, same five UI/test files only. Do not merge failed head or claim tests passed before actual logs. #6102 open/no new resolution, no A replay or B write. Additional75%, overall30% floor. Next exact new CI and chart/reference regression logs, scoped merge only after PASS; actual deployment and D1/UI evidence pending. No provider/operational writes.

## D135 — 추가 재무자료 차트 PR 수정·병합 (2026-12-06 KST)

#2041 initial exact head c0355049872595e643d55dfb53489b49601e054e Node CI TypeScript TS2345 page.tsx:27,55 failure. Cause optional supplemental param in collectIonqFilingReferences default null inferred incorrectly; JSDoc exact parseIonqSupplemental ReturnType fixed, runtime unchanged. Corrected head 35dce0cdf20b1f3c149b2247967c96415c94d0a6, PR exact CI Node47631563184 PASS (job146025073176), CodeQL47631563142 PASS, Secret47631563131 PASS; log confirms supplemental refs and supplemental chart regression test pass. 5 files, ahead7 behind0, changed scope exact existing chart/page/reference plus 2 test files, mergeable. PR #2041 squash merged Main commit 4f59579d9ecce263d2b5b67ed9b560da56a3d4f6, all 5 changed files present. Main push latest: IndexNow47632841970 PASS, Secret47632842170 PASS, Node47632841925 in progress, CodeQL47632841998 in progress, Production SEO Health47632841959 in progress. Do not claim push CI final until exact runs conclude. Main deployment/edge and actual live supplemental D1 read remain pending. No new provider/operational writes. Native #6102 unresolved, no installation or B submission. Additional data development75%, overall30% verified floor. Next main push CI and SEO health exact completion; then Native approved path and supplemental key actual D1 Writer/Reader readback followed by UI verification. No duplicate PR/CI or D1 write before approved Native activation.

## D136 — 추가 재무지표 Main 검사 및 운영 배포 검사 완료 (2026-12-06 KST)

#2041 corrected exact head 35dce0cdf20b1f3c149b2247967c96415c94d0a6 PR CI Node47631563184 PASS, CodeQL47631563142 PASS, Secret47631563131 PASS, two supplemental SSR regression logs explicit PASS. Main squash 4f59579d9ecce263d2b5b67ed9b560da56a3d4f6, five target files exactly merged. Same Main push all 5/5 PASS: Node47632841925 (job146029103590 success; actual logs TTM/supplemental-reference/chart tests PASS), CodeQL47632841998, Secret47632842170, IndexNow47632841970, Production SEO Health47632841959 (job146029103654 success; Cloudflare 146029411449, SEO36, Edge3 PASS). No outstanding CI on this Main. Actual page uses existing DB Reader in SSR; no valid production supplemental row currently verified and no native Writer activation. Native selection/active latest remains D132 source269445d29a4f12b58799d5423b88c8429eedc92c, scope #6102 open; no installation or write. TTM and other display changes Main committed, no claim live supplemental output. Next solve Native afterSha256 calculation safely: use exact active core's existing materializeApprovedWriterFile and original pinned preimage, derive after hash read-only from insertions, then issue final concrete hash-bound ACTIVATE effect. Do not relax validateNativeCoreEffect 64hex rule or reuse Legacy preimage. Add scoped existing operation/test only; maintain original claims/CAS/lock. After installation verify exact D1 key/readback and current UI. Main5/5, additional75%, overall30% verified floor. No provider/DB writes this turn.

## D137 — Native A 입력 SHA 연결 및 B 승인 요청 (2026-12-06 KST)

#6186 installed Controller A updates already succeeded, exact target d11991167cdb6382a2de90e2de65ef8b41a5e3e1, protected state preserved. Readonly current Controller confirmed operations.mjs still omitted request.sourceSha when dispatching writer-install-preimage-readonly; #6172 therefore failed before A execution, no replay. One-file follow-up Controller target 49a554a3b56fa4dfed46c4f42cd640b7b805b4a8 is the direct child of d119, only controller/operations.mjs modified, exact after source SHA256 9031a8e12a9916b444c89c1f46269bf40fd73c7bcd21923210bf7d5571603aa6. Temporary CI comparison PR #6193 closed unmerged as superseded. Selective B manifest+pin exact two approval files, raw manifest SHA256 40b2556e1d9e913ea055cde66fb89b5ed21efefae5d354976b6ee87e86240962, internal checks fingerprint b669e8ec71942b205cf5fe7d8fb24b8340de918645f966e65022a5f3a195c5f8, both approvalRef bound PR #6194. [PR #6194](https://github.com/ansqhd5774-Choi/zgmini-pc-control/pull/6194) CI handoff source tests 676/676, other Controller test suite 63/63, Intake/Development checks pass; merged PC-control Main commit 4c863a3657220539e5382b2e382d20e8947493c8. Request [#6197](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/6197) pc-update-18830000-4f1e-4a2e-8c7d-202612060001 accepted and unique claim validated; Independent Watchdog B QUEUED. Not yet actual Controller install, do not submit a duplicate.

Next recover #6197 exact B result and postcheck; only if actualControllerSha=49a554... + protected-state/rollback/workflow PASS then submit fresh A using latest source Main 6758849034eddc52fe269f5d7ae2755c892812a2 (run-local blob remains identical, candidate SHA256 a00e7da21fc4bd03728826794e102c8a6769e25c7c6b5c84f2fe7b905cd132bf) and existing approved A preimage manifest approvals/writer-preimage/ionq-supplemental-1883-native-after-20261206.json SHA256 8fa8540807e99cf58808112ae63b3baf03d8792e0563ab5efd077579bbc8428d. #6172 failed pre-execution on old Controller; no replay. Native AFTER/B installation only from exact read-only A evidence; no D1, Writer, Task or provider writes yet. Existing Main UI remains code-only; operational supplemental D1 data not live. Additional data integration development75%, overall project30% verified floor.
## D166 — 진행 원장 동기화 및 잔여 작업 실행 기준 (2026-12-08 KST)

**원장 기준:** 관리 이슈 #1883의 D001~D165 및 최신 댓글 188건을 대조했다. 본 문서는 D165까지의 실제 증거를 전용 브랜치에 동기화하며, 기록 번호나 문서 반영 자체를 기능 완료로 계산하지 않는다. 최신 증거와 과거 계획이 충돌하면 사용자 최신 지시 D154~D155 및 실제 영수증을 우선한다.

### 완료 증거 재사용 — 재실행 금지
- MarketParquet stock_daily: #6391 PASS, 258개 날짜 receipt(2025-11-19~2026-12-07); #6392 PASS, 2025-11-28~2026-12-07 IONQ 유효 257/257, 신규 2026-12-03/04/07 3/3 VALID, 기술 입력 창 9/9. providerCalls=0, operationalWrites=0. rawParquetRehashed=false, independentTradingCalendarVerified=false; 과거 5일 공백(2025-11-20/21/24/25/26)은 미해결로 유지. 개인 유료 원가격은 비공개, 공개 D1/SSR 발행 권한으로 확대하지 않는다.
- SEC submissions: #5974 OPEN. #5966 설치 성공은 guard 활성화 증거가 아니며 #5971은 SEC_SHARED_GUARD_REQUIRED, providerRequests=0. #5979의 기존 8개 launcher 파일 조사 8/8 완료, guard/root/ledger 정적 언급 0/8. D165에서 quota-fetch / sec-legacy-quota-bridge / sec-request-controls 3개 모듈 보호 경로를 재대조했다. 이는 source-level 보호 설계 증거일 뿐 현재 Core Task의 실제 env, 승인 shared root/ledger, 호출자 전체 동일 scope를 증명하지 않는다.
- SEC guard 복구는 승인된 기존 Core Task/SEC shared-root/ledger 설정 provenance와 실제 비민감 런타임 readback을 확인하기 전까지 BLOCKED. 임의 root·ledger 생성, 글로벌 env 토글, unrelated B 재사용, 직접 SEC GET, 재설치, claim reset, 새 PC 요청 금지. 해당 확인 계약 자체가 명확하지 않으므로 D165 기준 추가 운영 요청은 생성하지 않는다.
- SEC 기본 filing은 #5883의 기존 시점 12/12 parity 및 실제 사용자 화면 증거 VERIFIED, history는 #5911/#5929의 167/167 D1 readback VERIFIED와 D077의 revenue chart 11 quarters 사용자 화면 확인이 있다. 이는 당시 시점의 완료 증거이며 현재 최신 live 상태를 재조회한 결과는 아니다. D158에서 D156의 history D1 미검증 판정을 정정했다. Filing의 정적 fallback 가능성과 history UI 전체 상호작용은 별도 제한으로 유지한다.
- SEC 재무비율 66/66, TTM 40/40, BPS/재무상태 비교, 공시 참조 12건, supplemental 5항목/파생 60개는 각 D078~D148의 기존 완료 증거를 재사용한다. D148 supplemental D1/SSR VERIFIED는 유지하며 재실행하지 않는다. 최신 live 상태가 미확인인 항목은 과거 PASS를 현재 상태로 확대하지 않는다.

### 잔여 작업 — 실행 순서 및 종료 기준
1. **SEC 설정 provenance Gate (BLOCKED):** 기존 승인 설치·설정 기록, Core Task launcher→process env 상속, 기존 공용 root 및 ledger의 승인 소유권/동일 scope를 입증하는 기존 운영 계약 또는 인증된 readback 증거를 찾는다. 민감 값은 출력하지 않고 설정 키 존재·승인 참조·scope 일치만 확인한다. 새 ledger/root나 새로운 실행 경로를 만들지 않는다. 증거가 없으면 정확한 미확인 지점을 기록하고 다른 독립 작업은 계속한다.
2. **SEC submissions 원자료 (Gate 통과 후):** 기존 승인된 shared quota 경로에서 IONQ CIK 0001824920 단일 수집만 수행한다. 기존 Core cycle의 실제 수집 영수증, source/bytes/hash/count 및 PC 저장 readback을 검증한다. 한 번의 claim/실행 결과가 UNKNOWN이면 원본 결과를 회수하며 재전송하지 않는다.
3. **기존 공개 데이터의 현재 연결 상태:** 기존 D1 readback·SSR 증거만 재사용하거나 부족한 항목에 한해 승인된 read-only 경로로 확인한다. public:company:ionq:filing:v1, public:company:ionq:history:v1의 storedAt/source/period/seriesCount 및 SSR의 stored-vs-static-fallback 여부를 분리한다. D148 public:company:ionq:supplemental:v1은 재검증하지 않는다. HTTP 200이나 정적 fallback만으로 D1 저장 성공을 판정하지 않는다.
4. **데이터 연결 누락 최소 보완:** 각 데이터군에 대해 PC 원자료→SQLite/projection→Writer→D1→SSR을 별도 판정한다. NOT_COLLECTED / SOURCE_UNAVAILABLE / STORED_NOT_CONNECTED / PUBLISHED_NOT_RENDERED / RIGHTS_RESTRICTED / NOT_APPLICABLE / UNVERIFIED로 분류하고, 권리 제한 원자료는 private 단계까지만 확인한다. 이미 확보된 데이터 재수집 금지, 결측값 0/가상값 대체 금지.
5. **기술적 데이터 경계:** D104/D107/D111의 계산·독립 검산 PASS와 공개 권리·Writer/D1/SSR 공개는 별도다. MarketParquet 원가격 및 역산 가능한 값 공개 금지. D108 이용권 증거와 실제 게시 권리를 재사용하고, 권리·사용자 확정 범위가 확인되지 않으면 private research로 유지한다. 점수 산식·가중치·뉴스·수급·추가 공급자·세부 UI를 임의 구현하지 않는다.
6. **최종 집계 및 종료:** 실제 후보 필드만 분모로 고정하고 확보/저장/Writer/D1/SSR 각 단계의 numerator/denominator, 기준시각, receipt·SHA·URL을 기록한다. Main/브랜치 코드, CI, 운영 저장, SSR, 실제 화면을 구분해 VERIFIED/PARTIAL/MISSING/RIGHTS_BLOCKED/UNVERIFIED 판정한다. 이슈와 본 명세를 같은 시점에 갱신한다.

### 즉시 작업 범위와 현재 판정
- 이번 동기화에서 새 PC 실행, SEC 공급자 호출, 유료 데이터 다운로드, Writer/DB/D1 쓰기, 운영 설치는 수행하지 않는다.
- D165 기준 SEC runtime provenance가 증거 부족이므로 SEC 활성화/수집을 안전하게 진행할 수 없다. 이 제한을 우회하지 않는다.
- MarketParquet의 최신 저장·IONQ 행 유효성 문제는 2026-12-07까지 해결됐으나 과거 5일 공백, raw parquet 전체 재해시, 독립 거래일 대조, 공개 권리는 잔여 상태다.
- 브랜치 codex/stock-page-20261204는 Main과 109 ahead / 237 behind로 diverged 확인됐다. 본 문서만 갱신하며 Main 병합·대규모 브랜치 동기화는 별도 diff/충돌 검증 전 수행하지 않는다.
- **진행 판정:** 원장 동기화 완료는 문서 관리 작업의 완료일 뿐, 상세 페이지 전체 데이터 확보·연결·운영 검증 완료가 아니다. 전체 완료율은 데이터군별 분모와 현재 운영 readback을 확정하기 전 산출하지 않는다.

## D168 — SEC runtime readback 후보의 실제 범위 판정 (2026-12-08 KST)

PC 제어 Main에서 기존 probe 후보를 코드 전수 검색·원문 확인했다.
- tools/pc-process-inventory-readonly.mjs blob 7ee55fc2341ca5a3f3ecd4458588652ecf857ed4의 inspectCompanyIdentityContextReadonly는 probe company-identity-context-readonly로 등록되어 있고, 인증된 process-inventory-readonly operating role에서 호출 가능하다.
- 해당 함수의 주석과 반환 계약은 scope=OPERATING_RUNNER_PROCESS_ONLY, watchdogEnvironmentVerified=false, writerEnvironmentVerified=false로 고정한다. 검사 대상 env 기본값은 현재 Runner process.env이며 Core Task/Watchdog/Writer 프로세스 환경을 관측하지 않는다.
- tools/independent-cas-operation-handlers.mjs blob fe648c68827d791c2a92b2ce491557c84d13a0bc의 identityCollectionContext는 기존 data/workspace 및 SEC guard/root/ledger의 구조적 유효성을 검사한다. 단, 이는 전달받은 env 값과 고정 디렉터리를 검증하는 순수 함수이며, 별도 프로세스의 env를 원격으로 읽거나 승인 provenance를 생성하지 않는다.
- 따라서 이 probe는 과거 #5794 Runner 환경 관측을 보완할 수는 있어도 #5974의 핵심 선행조건인 실제 ZGMINI-PC-Local-Core Task→process env 상속 및 승인 shared root/ledger 소유권·동일 scope를 증명하지 못한다. 이를 SEC 복구 Gate 통과로 사용하지 않는다.
- 이 범위로 새 process-inventory 요청을 만들거나 Core/Task 설정을 변경하지 않았다. 기존 증거 재사용 원칙에 따라 불필요한 Runner-only 재조회는 수행하지 않는다.

- 추가 교차 확인: PC 제어 Main controller/core-runtime-source-readonly.mjs blob 2f2b6c883561cb773441e56e56d455e9f03a1e19는 Task EnginePID/WMI process lineage와 runtime source만 확인하며 파일 주석상 raw process environment를 출력하지 않는다. 따라서 이 경로도 실제 Core process의 두 SEC env 값이나 승인 root를 확인하는 수단이 아니다. 검색·원문 확인 범위에서 현재 제공된 Core Task 환경 readback operation은 확인하지 못했다.
**판정:** SEC 설정 provenance Gate는 여전히 BLOCKED. 다음에 필요한 것은 기존 인증 운영 경로가 실제 Core Task 실행 환경을 안전하게 관측한다는 코드·권한·영수증 계약이다. 그 경로가 발견되기 전까지 guard 활성화, 새 root/ledger 생성, 직접 SEC 요청, 신규 설치를 하지 않는다.

## D170 — IONQ submissions 원자료 미보유 증거 확정 (2026-12-08 KST)

S2-B의 기존 저장 여부를 실제 보존 결과로 확인했다.
- PC 독립 연구 #5840 PASS: request pc-1883-ionq-stored-data-20261205-01, source a2d6f9059d3c45c088ba24ad71228f1e5bde70e5, export readStoredIonq. 허용 readPaths에 pc-writer/manual-input/e1-r5/incoming/submissions가 명시됨.
- private 결과 zgmini-private-results/research/5840/ff7fc58ab163838bbd3c74ac8c1e795ec40c36e0f866af70e37bec6e174e815b.json, blob 2e1ef1797864b8cd84b6f7527e888fa8345ac9f5, resultSha 일치. IONQ CIK 0001824920, asOf 2026-12-04, submission=null, checks[0].submissionAvailable=0, providerCalls=0, operationalWrites=0. 따라서 2026-12-04 지정 submissions 저장 경로에서 IONQ submissions 원자료 미보유가 실측됨. 이 판정을 모든 PC 경로나 현재 날짜의 전역 부재로 확대하지 않는다.
- 후속 #5971 실제 Core readback은 2026-12-05T01:15:55.877Z, intakeStatus=SEC_SHARED_GUARD_REQUIRED, providerRequests=0, recentCount/olderFileCount/bytes/sha256 모두 null. private result blob af963e3d5c58e09799bd9a91447862439db52a9b 및 resultSha 69cd2dede196a832de86d488c69c4ecf6b3158480291dbe642066f846cd66c59 일치.
- #5966 Writer B 설치 SUCCEEDED는 수집기 설치 증거일 뿐 원자료 수집 증거가 아니다. #5974는 승인된 SEC shared scope/guard 활성 provenance가 없어 OPEN/BLOCKED 유지.
- 12개 개별 filing reference #5951 및 filing D1 #5883 VERIFIED는 전체 submissions 목록/feed와 다른 데이터다. 기존 개별 공시 12건으로 submissions feed 확보를 주장하지 않는다.

**S2-B 판정:** NOT_STORED_OBSERVED (지정 PC 경로, 2026-12-04) + RAW_ACQUISITION_BLOCKED_BY_GUARD (실제 Core cycle, 2026-12-05). SEC 공급자 장애가 아니라 보호 설정 부재로 인한 요청 전 차단이다. 다음 조치는 #5974의 기존 승인 설정 provenance를 확보하는 것뿐이며, guard 우회·임의 root/ledger·직접 GET·중복 설치/수집 금지.

**독립 데이터 작업 유지:** 이 차단은 이미 VERIFIED된 filing/history/supplemental 및 MarketParquet 2026-12-07 저장 증거를 되돌리지 않는다. 다른 도메인의 증거 확인을 중단시키지 않는다.

## D176 — Main IONQ 기능의 전용 브랜치 선택 통합 (2026-12-08 KST)

### 실제 통합
- 전용 branch `codex/stock-page-20261204`에 Main의 기존 IONQ 구현을 선택 이식했다. 신규/갱신 46개 파일: IONQ detail/fallback/financial-history UI, filing/history/ratio/comparison/BPS/TTM/supplemental parser·source·publication, 기존 Writer hook, 연구 도구 및 해당 단위/렌더 테스트.
- `app/companies/company-directory.tsx`와 `tests/company-directory.test.mjs`는 기존 브랜치의 카드/스타일을 Main의 현재 승인된 IONQ 상세 링크 및 회귀 테스트와 맞췄다. 이전 #1887의 상세 링크 제거는 후속 #1965 issue scope에서 IONQ 전용 링크를 명시해 후속 구현됨.
- `scripts/pc-writer/run-local.mjs`에는 filing/history/supplemental 3개 isolated publication lane만 기존 Writer cycle에 추가했다. branch 고유 publicationCompatibility/source gate는 보존했다.
- `scripts/pc-writer/collect-local.mjs`와 submissions intake 코드는 변경하지 않았다. SEC submissions 수집은 #5974 runtime provenance Gate가 해결되기 전 계속 차단한다. 기존 D148 supplemental publication PASS는 재실행하지 않았다.
- Main에서 가져온 46개 파일을 개별 commit으로 반영했다. 대표 page/history/publication/test 20개 파일은 현재 Main과 blob SHA 및 본문이 동일함을 readback 확인했다. source reference는 Main HEAD `075968c380fc236c25b53d243b08301f37218033` 계보.
- Branch HEAD: `cae9b31cb013340ae5c1a4bfba0acefb11701a5e`. Main 비교: DIVERGED, ahead 165 / behind 242, merge base `3b47b296aaf5bf989d13a1078df2fe46b6113205`. branch 전체 PR/merge는 수행하지 않았다. 기존 #1887은 closed; 이후 IONQ detail/history 기능은 #1965 이하 후속 이슈에서 별도 구현된 사실을 확인했다.

### 검사 증거
- Main exact HEAD `075968c380fc236c25b53d243b08301f37218033`: Node.js CI PASS [Run 48045199670](https://github.com/ansqhd5774-Choi/zgmini/actions/runs/48045199670), CodeQL PASS [Run 48045199426](https://github.com/ansqhd5774-Choi/zgmini/actions/runs/48045199426), Source Secret Scan PASS [Run 48045199409](https://github.com/ansqhd5774-Choi/zgmini/actions/runs/48045199409). 이는 동일 Main 소스의 검사 증거다. branch exact-head workflow run은 확인되지 않아 branch 조합의 CI는 미검증으로 남긴다.
- PC #6416 `writer-install-preimage-readonly`: requestId `pc-1883-sec-guard-runtime-preimage-20261208-01`, source SHA `075968c...`, manifest `approvals/writer-preimage/sec-global-guard-20261116.json` / SHA256 `c2be2e23ce635fdb4b169686862a1b34566599cc450f31bd3ba7c002e4f1a841`. Run 48045495299(seat-03), 48045496553(seat-01) 모두 PASS, actualExecutionSha `4e5bdb5256a0fb8191f4e25a53599ec28aca803f`. 두 결과 모두 SUMMARY_ONLY라 파일별 inventory/hash의 원격 검증 증거는 아님. 동일 requestId를 재실행하지 않는다.
- 이번 통합은 source-only다. PC 설치 0, provider calls 0, SQLite/DB/D1 writes 0, Production deploy 0.

### 다음 실행
1. #6416의 A PASS는 보존하되 SUMMARY_ONLY 범위를 넘는 inventory 증거로 과장하지 않는다. #2158 runtime diagnostic의 정확한 2-file B manifest/CAS 및 기존 승인 효과를 확인한다. 승인·preimage가 정확히 맞을 때만 기존 Writer B 정규 경로로 진행한다.
2. Core Task runtime에서 SEC guard flag/root/ledger의 비밀 비노출 provenance를 확인한다. 실제 flag/root/ledger를 바꾸거나 SEC guard를 활성화하지 않는다.
3. provenance Gate 통과 전 SEC submissions intake는 계속 금지.
4. filing/history D1 현재 row 및 SSR stored-vs-static-fallback은 별도 고정 read-only 경로를 설계한다. 임의 SQL/key 주입이나 기존 CNN/R6 operation 재사용 금지.
5. Main/branch divergence는 전체 병합하지 않고 필요한 stock-only 차이만 검토한다.

## D171 — Filing/History D1·SSR 연결 검증 경로 및 브랜치 누락 확인 (2026-12-08 KST)

### Main 코드 원문 확인
- `app/companies/ionq/page.tsx` blob `8abdc67c0e113630dd4fd66b9c62069a034eecd3`: `readIonqPublic`, `readIonqHistory`, `readIonqSupplemental`을 병렬 실행. Filing key 미존재/검증 실패 시 `filing-snapshot` 정적 fallback 사용. History가 null이면 `IonqHistory` 컴포넌트 자체가 렌더링되지 않는다. References는 history/supplemental에서만 추출되며 전체 SEC submissions feed가 아니다.
- `lib/ionq-filing-public.mjs` blob `ae303a2890ef821648cb760e844dd8d665a21837`: 고정 key `public:company:ionq:filing:v1` SELECT + body/schema/source/date 검증, stored_at 범위 확인.
- `lib/ionq-financial-history-public.mjs` blob `f527b8e31b637d02867d13017c7c586aec47f6e6`: 고정 key `public:company:ionq:history:v1` SELECT + canonical schema/series/source/date 검증.
- `app/companies/ionq/financial-history.tsx` blob `a2e6a58290ffd70598bb03a353d9824596eb7860`: history가 전달된 경우에만 재무 추이, selector, 분기/연간/누적/TTM, 비율/BPS, supplemental chart를 표시. null이면 화면 섹션 없음.
- 기존 tests `tests/ionq-financial-history-public.test.mjs` blob `ade9caaae87d162d70efc0014e68f025e071798b`, `tests/ionq-filing-publication.test.mjs` blob `6d4ca7a3b8620d70bd606246a3bca5519c687564`는 고정 key, parser, publication CAS/readback의 테스트다. Mock DB 테스트는 현재 운영 D1의 최신 row 존재/SSR 표시를 증명하지 않는다.

### 승인된 현재 운영 readback 경로 탐색
- PC Main `controller/cnn-public-d1-api-readback-readonly.mjs` blob `29d3392214c3f673f97646d620d312779d02be18`의 D1 SELECT는 CNN/fear-greed 고정 feed 또는 market snapshot current/day 전용이며 IONQ company key를 허용하지 않는다. arbitrary SQL/key 입력을 허용하지 않는 안전 경계다.
- PC Main `controller/employment-r6-d1-readback-readonly.mjs` blob `3acd740f2ed74566563e37646794cb7c2535644e`도 employment R6 고정 key만 허용한다.
- 검색된 `writer-publication-evidence-readonly.mjs`는 특정 Writer ledger와 고정 데이터 계약용이며 IONQ filing/history D1의 최신 독립 SELECT 경로가 아니다.
- 따라서 현재 연결된 저장소 코드/기존 인증 read-only operation 중 IONQ filing/history key를 조회하는 승인 경로는 확인되지 않았다. 신규 임의 SQL, 임의 key 주입, 기존 CNN/R6 operation 재사용은 하지 않는다.
- 일반 웹 GET `https://zgmini.kr/companies/ionq/`도 현재 조사 도구에서 접근 불가. 따라서 최신 SSR fallback/history 렌더 여부는 UNVERIFIED로 유지한다. 기존 #5883/#5929/#6384의 당시 발행/표시 증거는 유지하며 무효화하지 않는다.

### 전용 브랜치 무결성/누락
- `codex/stock-page-20261204`와 Main 비교: status=diverged, Main ahead 237, branch ahead 114; merge base `3b47b296aaf5bf989d13a1078df2fe46b6113205`. 이전 D166 보고의 branch ahead 109는 최신 수치가 아니므로 114로 정정.
- 비교 파일 목록에서 branch는 기업 디렉터리 초기 파일과 STOCK_PAGE_SPEC만 보유. Main의 `app/companies/ionq/page.tsx`, `lib/ionq-filing-public.mjs`, `lib/ionq-financial-history-public.mjs`, supplemental modules, tests는 branch에서 NOT_FOUND. 이 브랜치는 실제 Main IONQ 구현을 포함하지 않는다.
- branch head를 Main에 병합하거나 Main의 237 commits를 통째로 당기지 않는다. PR 검색 결과 branch head와 연결된 PR 없음. IONQ 구현은 Main에서 후속 커밋으로 발전한 것이므로 필요한 관련 커밋과 의존 파일만 별도 cherry-pick/통합 계획을 수립하고 테스트/CI/충돌 검증 전에는 적용하지 않는다.

### 다음 실행 순서
1. **브랜치 통합 계획:** IONQ 기능 도입 커밋 및 dependency/test set을 추적하고, branch에 필요한 파일만 최소 범위로 이식하는 순서·충돌 표를 만든다. 우선 diff only; 대규모 merge 금지.
2. **D1 readback 승인 경로:** 기존 PC operation 중 IONQ 고정 key를 조회하는 경로가 없음을 기록. 공통 임의 SQL 기능을 추가하지 말고, 기존 인증/Writer 권한을 재사용하는 고정 key 2개 전용 read-only operation의 필요성을 별도 설계·승인한다. 승인 전 PC 요청/배포/설치 금지.
3. **SSR 검증:** 승인된 readback으로 D1 body hash/stored_at/anchor/series count를 확인한 뒤, 승인된 공개 GET/실제 사용자 화면 증거로 fallback 여부와 history 렌더 여부를 독립 확인한다.
4. **SEC submissions:** #5974 승인 provenance Gate가 해결되기 전까지 BLOCKED. 이 작업을 branch merge나 D1 readback과 혼합하지 않는다.
5. **완료 집계:** 역사적 PASS, 현재 D1 readback, 현재 SSR/UI를 별도 판정. 데이터 재수집/Writer 재실행 금지.

**이번 실행 영향:** 코드·설정·DB·D1·운영 배포 변경 0. 신규 PC 요청 0. 이슈 및 명세의 사실/작업 순서만 정정한다.

## D172 — Main IONQ 구현의 브랜치 이식 단위·의존성 맵 (2026-12-08 KST)

Main의 #1883 관련 커밋 14개를 개별 fetch해 메시지와 변경 파일 목록을 대조했다. branch에는 첫 기업 디렉터리 기반 `b2508b698cd8d9a28971fcf2d32a9ac5f26efd9d`가 포함된 것으로 compare 결과 확인. 이후 Main에 추가된 IONQ 구현 커밋은 branch에 없다.

### 최소 이식 후보 순서 (실제 cherry-pick/merge는 미실행)
1. **IONQ 상세 페이지 기반** — `6649b494756f2d5de38fb6327de0cb9ee5d8bfc7`: `app/companies/ionq/{page.tsx,filing-snapshot.ts,ionq.css}`, `company-directory.tsx`, stored-data research/test. 기존 directory 구조 위에서 동작하는 첫 의존 단위.
2. **기본 SEC filing reader/Writer** — `1a4d0a844d5c35e1829b22cde11054ba33905262`: company-facts archive, filing candidate/public parser, publication adapter, run-local 연결 및 테스트. 첫 단위 후 적용.
3. **History source/projection/Writer/UI** — `29b0f1973107c29b5d50b417e832ba2e7491fa12`(history candidate) → `7cf10288791dd9597f10b1373db4a28270a9f299`(history public reader/source/Writer/UI/tests).
4. **History 표시 파생기능** — `e6d60f39ad30910bd0dce69b290dc7c51f1e9eae`(동기간 비교) → `67c35beb04d1ab5a21238b7993f5371c32a989f7`(재무비율) → `294df0aa38a315682378e3693a1004c3e9095b0b`(전년 동기 잔액/주식수 비교) → `0a7b7569798bd45235661a9ff12df63eede6191d`(BPS) → `51f27d954c1a8dd8aba0794c6be4271ebc653ec1`(TTM). 각 단계는 history base/UI 위에 의존.
5. **공시 참조** — `28c1a4e2d235cd4a20ebdbe7d5160c9bf714f94e`: history/supplemental alignment에 연결되는 reference module/UI/tests.
6. **SEC submissions intake** — `a6eba680de66a50eb39a37db2e8eb1b73495c926`: collect-local, bounded intake, tests. 별도 PC 보호 gate #5974가 해결되기 전 운영 수집 금지.
7. **Supplemental publication + UI** — `41b39a44ad3ac2acf8179c928beb5c2d72c4f9c7`(schema/source/Writer/research/tests) → `4f59579d9ecce263d2b5b67ed9b560da56a3d4f6`(page/chart/reference integration/tests). D148 PASS를 보존하고 운영 재실행하지 않는다.

### 통합 시 보호할 경계
- #1883 전용 branch의 directory/nav 변경과 Main의 237개 후속 커밋 전체를 합치는 작업은 분리한다. Main 전체 merge/cherry-pick 금지.
- 후보 커밋은 같은 파일 충돌 여부를 먼저 계산하고, commit 단위가 아닌 실제 dependency file/test set을 기준으로 이식 범위를 좁힌다.
- 특히 `scripts/pc-writer/run-local.mjs`, `collect-local.mjs`, `app/companies/ionq/page.tsx`, `financial-history.tsx`, `company-directory.tsx`는 후속 커밋에서 반복 변경되므로 순서대로 통합 후 전체 diff 확인.
- 각 단계에서 테스트를 함께 이식하고 기존 테스트를 약화하지 않는다. 운영 Writer/DB/D1/PC 설치는 코드 통합과 별도 승인.
- #5974 SEC runtime guard provenance Gate는 branch 통합과 독립. Guard 미해결을 이유로 기존 filing/history/supplemental 구현을 제거하거나 미완료 처리하지 않는다.

**판정:** 필요한 Main feature lineage는 14개 커밋의 순서와 파일 단위로 특정됨. 실제 이식은 미실행이며, 현재 branch/Main divergence와 도구의 직접 cherry-pick 부재 때문에 파일을 임의 복사하지 않는다. 다음 통합 작업은 commit patch 충돌 사전검토 및 branch 대상 단위별 test plan부터 수행한다.

## D173 — SEC guard 설치 효과와 실제 Core 설정 provenance 대조 (2026-12-08 KST)

### 새로 확인된 원본 증거
- #5963 A preimage request는 `approvals/writer-preimage/ionq-submissions-intake-1883.json` (blob `cd2e9d82b5a2fed1ba4886f50f94582fa4551562`)의 정확한 2개 파일만 허용: `collect-local.mjs` 수정, `ionq-submissions-intake.mjs` 추가. `allowOtherPaths=false`.
- #5966 B install의 실제 JSON 결과 `results/maintenance-18830000-5963-4db6-9c31-202612050005.json` (blob `8690e62300a2004cf26b7f35a2cd7cbca59b0e69`)는 `WRITER_B_INSTALLED_VERIFIED`, source `bc267ea9c9b3bcc9dc021709a0085e48ac25662e`, candidate `a6eba680de66a50eb39a37db2e8eb1b73495c926`, `writerFileCount=2`. 이는 IONQ intake 2-file 효과의 설치 증거이지 SEC global guard 9-file 설치 증거가 아니다.
- 별도 `approvals/writer-preimage/sec-global-guard-20261116.json` (blob `4336046f386c61570a0653fd83dd7740af636c80`)는 `status=APPROVED_A_READONLY`, 9개 파일 preimage 범위일 뿐 B install/실제 운영 적용 영수증이 아니다. `sec-core-insert` 및 `sec-core-structural-insert`는 insert preview 명세이며 실제 적용 증거가 아니다.
- #5979 실제 private result `research/5979/f93c95c3cf4a3e61669caaa179a107112dbae6af6de5dc4b13a9fc196bf4baea.json` (blob `ec816e8ade6eb015dc22d972cab9f725390582e7`)는 기존 launcher 8개 파일의 정적 조사 결과: 각 파일의 `guardKeyMentioned=false`, `sharedRootKeyMentioned=false`, `ledgerFilenameMentioned=false`, `liveEnvironmentVerified=false`. 런처 정적 검사이지 실행 중 Core 환경 증거는 아니다.
- #5971 실제 Core 실행은 `SEC_SHARED_GUARD_REQUIRED`, providerRequests=0, raw bytes/hash=null. 기존 #5794 결과는 Operating Runner env만 관측했고 Core Task env를 검증하지 않았다.
- Main source `scripts/pc-writer/sec-guard-runtime-config.mjs`의 실제 계약은 env flag가 정확히 `true`일 때만 활성화하고, 그 경우 절대 경로 `ZGMINI_SEC_SHARED_STATE_ROOT`가 필수다. undefined/false면 guard disabled, true인데 root가 없거나 상대경로면 `SEC_GLOBAL_PERMIT_SCOPE_REQUIRED`로 fail-closed. limiter는 해당 root 아래 `sec-shared-reservations.json`과 lock을 사용한다.

### 원인 판정
- **확정:** #5971 당시 Core에서 shared guard가 비활성 분기로 평가되어 IONQ intake가 파일 claim 생성/SEC 요청 전에 종료됐다. SEC 공급자 장애가 아니다.
- **확정:** #5966의 설치 효과는 2개 IONQ intake 파일이며, 별도 9-file guard preimage approval은 A_READONLY다. 현재 확인된 자료에는 guard 9-file B install 효과/영수증이 없다. 따라서 기존 설치 승인 기록만으로 guard가 실제 운영 적용됐다고 볼 수 없다.
- **미확인:** #5971 Core 프로세스의 flag가 미정의였는지 `false`였는지, Core process가 상속한 실제 shared root, 해당 root의 기존 ledger 존재·소유권·scope. #5979는 liveEnvironmentVerified=false이며 #5794는 다른 Operating Runner 프로세스다. 기존 launcher 8개 정적 파일 결과로 이 값을 대체하지 않는다.
- **중요한 한계:** 현재 설치된 `company-identity-context-readonly`는 Operating Runner process only다. 현재 Main의 `core-runtime-source-readonly`는 Task Engine/WMI source ancestry와 source files만 확인하고 raw process env를 반환하지 않는다. 기존 operation으로 Core env를 입증할 수 있다는 근거는 아직 없다.

### 다음 실행
1. 임의 env/root/ledger 생성이나 global toggle 없이, 기존 고정 read-only operation 중 **Core Task PID에 대해 두 허용 변수의 설정 상태(SET/UNSET/INVALID)와 root/ledger 안전 상태만 반환하는 인증된 관측 경로**가 이미 있는지 코드/설치 범위에서 확인한다. 값·전체 환경·실제 경로는 반환하지 않는다.
2. 기존 경로가 없으면 현재 Core Task와 정확히 결속되는 비밀 비노출 observer를 기존 process-inventory/Core runtime operation 안에 추가할 수 있는 최소 설계 및 테스트를 준비한다. 별도 상주 서비스/새 예약/새 Controller는 추가하지 않는다.
3. Core env provenance와 기존 shared root/ledger 소유권·scope가 실제로 확인될 때까지 SEC guard activation과 IONQ 재수집은 계속 보류. 확인되면 정확한 기존 root를 재사용하고 기존 보호 범위에 한정해 복구한다.

**이번 확인 영향:** 신규 PC 요청 0, 공급자 호출 0, Writer/DB/D1/환경변수/ledger 변경 0. 기존 #5966/#5971/#5979 결과를 재실행하지 않았다.

## D174 — Core SEC guard runtime provenance 관측 코드 준비 (2026-12-08 KST)

- 공통 SEC runtime provenance 관측은 #5974 지원 브랜치 `fix/5974-sec-core-runtime-provenance-20261208`, draft PR [#2158](https://github.com/ansqhd5774-Choi/zgmini/pull/2158)로 분리했다.
- 기존 Core collector가 자기 process 환경에서 flag 상태(UNSET/TRUE/FALSE/INVALID), root 설정 형태, guard 활성 시 existing root/ledger read-only 상태만 enum으로 보고하는 최소 변경이다. raw environment, path, ledger bytes는 반환하지 않는다. guard activation, quota flow, provider calls, DB/D1, scheduler 동작 변경은 없다.
- bounded runtime diagnostic와 private report projection 테스트를 추가했다. exact HEAD Node CI 및 CodeQL 진행 중이며 PASS/merge 전 설치 금지.
- CI PASS 및 Main merge 후 기존 Writer B 승인 경로에서 정확한 변경 파일만 설치하고, 다음 일반 Core cycle report를 기존 private research read-only operation으로 회수한다. 실제 Core flag/root/ledger provenance가 확인되기 전 SEC submissions 수집은 계속 BLOCKED.
- 이번 단계 PC install/Core cycle/provider call/DB/D1/env/root/ledger write는 모두 0.

## D175 — 기존 SEC guard B 설치 증거 정정 (2026-12-08 KST)

- D173의 “guard 9-file B install 영수증 없음”은 불완전한 설명이었다. 기존 B install receipt `results/writer-b-source-install-fda03e5f-8772-46b8-a0fd-26c63eed23cf.json` (blob `06e7a95ca808a192082533fcb7511c575ccbb837`)는 `WRITER_B_INSTALLED_VERIFIED`, candidate `6c6d0a2bda90771646cb913a4fe226fcc6e47b5e`, local source `76de317fdb625596236d476eafa69598c52ccf40`, changedPaths 4개(collect-local, sec-request-controls, sec-guard-runtime-config, sec-legacy-quota-bridge)를 기록한다. SEC guard code는 기존 PC Writer local overlay에 설치된 증거가 있다.
- #5966의 후속 writerFileCount=2는 IONQ intake 2-file effect이며 기존 guard module 제거 증거가 아니다. #5971 `SEC_SHARED_GUARD_REQUIRED`는 guard 함수가 Core에서 로드되어 disabled branch로 반환된 결과와 일치한다.
- 정정된 원인: #5971 당시 Core flag가 UNSET 또는 FALSE. 정확한 값, inherited shared root, existing ledger scope는 미확인.
- Runtime diagnostic PR #2158은 Node CI/CodeQL/Source Secret Scan PASS 후 Main merge 완료: `075968c380fc236c25b53d243b08301f37218033`. 현재 PC sourceRoot preimage #6416 A-readonly 요청이 진행 중이다. 그 결과로 정확한 2-file B manifest/CAS를 준비하되 effect-specific approval 확인 전 설치하지 않는다.
- 이번 단계 운영 설치/Core 실행/provider call/env/root/ledger/DB/D1 변경은 0.

## D001 — 상단 메뉴 명칭과 위치 (2026-12-04 KST)

- 사용자 지정 화면의 상단 공통 내비게이션에 `기업` 메뉴를 추가한다.
- 위치: `시장 캘린더` 바로 오른쪽.
- 메뉴 순서: 대시보드 → 위험 지표 → 경제 지표 → 섹터 공포·탐욕 → 테마 공포·탐욕 → 시장 캘린더 → 기업.
- 기존 내비게이션의 디자인과 동작을 재사용한다. 기존 메뉴 순서와 별도의 노란색 일정 배너는 변경하지 않는다.
- URL, 세부 기능, 페이지 내부 구성은 후속 사용자 구상에 따라 결정한다.

이 문서는 사용자 개발 구상의 누적 기록이며 구현·병합·배포 완료를 뜻하지 않는다.

## D002 — 기업 목록 및 카드 (2026-12-04 KST)

- 상단 `기업` 메뉴를 누르면 기업 목록 페이지로 이동한다.
- 기업 목록은 압축된 격자 배열로 구성하여 가독성을 유지하면서 한 페이지에 최대한 많은 기업을 표시한다. 고정 열 수·페이지당 개수는 미확정이다.
- 각 카드에는 기업 로고, 한국어 기업명, 원래 티커, 기업 점수만 표시한다. 기업명과 티커는 가운데 정렬한다.
- 별도 바로가기 버튼·화살표·미니 차트·추가 설명은 표시하지 않는다. 카드 전체를 클릭하면 해당 기업의 정보 페이지로 이동한다.
- 기업 점수에 따라 카드 배경과 테두리에 녹색(높은 점수)부터 빨간색(낮은 점수)까지 그라데이션을 적용한다. 정확한 색상 매핑·점수 산식은 미확정이다.

## D003 — 한국어 표시 및 전체 점수 내림차순 (2026-12-04 KST)

- 기업 페이지의 모든 표시 정보와 기업명은 한국어로 제공한다. 공식 티커 및 원본 로고는 식별자로서 유지한다.
- 표시 대상 전체를 기업 점수 내림차순으로 먼저 정렬한 후 왼쪽에서 오른쪽, 위에서 아래로 순서대로 배치한다. 페이지 분할 전 정렬하며 페이지 간 순위도 유지한다.
- 좌측 상단에 최고점, 마지막 행의 마지막 기업에 최저점이 위치해야 한다. 인접 점수의 역전이 없어야 한다.
- 이미지 시안의 리비안 28.6점 뒤 버크셔 해서웨이 66.1점 배치는 정렬 오류이며 구현 기준으로 채택하지 않는다. 시안에 표시된 기업 점수와 개수는 가상 예시다.
- 동점 처리, 결측 점수 처리, 검색·필터, 점수 산식 등은 후속 구상에서 확정한다.

## 1차 구현 기록 (2026-12-04 KST)

- 공통 헤더에 기업 메뉴 추가, 목록 `/companies/` 및 상세 `/companies/[id]/` 경로 구현. URL은 1차 구현용 선택이며 별도 확정된 공개 URL은 아니다.
- `app/companies/company-directory.tsx`와 CSS: 네 가지 요소만 담는 카드 전체 링크, 반응형 고밀도 격자, 점수 기반 연속 색상. 0~100 표시 범위, 미제공은 중립 색상과 대시, 동점은 입력 순서 유지(1차 표시 기본값이며 산식·최종 동점 정책 아님).
- 전체 목록 수치 정렬을 먼저 적용하고, 누락·유효 범위 밖 점수는 숫자로 채우지 않는다.
- 기업 목록의 실제 데이터 계약·공급처·기업 범위·평가 산식·로고 이용권은 미확정. `company-data.ts`는 빈 입력 경계이며 가짜 운영 점수·예시 종목을 게시하지 않는다. 상세 정보 필드는 후속 구상에서 구현한다.
- 기존 헤더 순서 회귀시험 갱신 및 기업 정렬·카드·빈 목록 회귀시험 추가. GitHub CI·실제 브라우저 렌더링은 별도 검증 결과를 기록한다.
- 아직 Main 병합·운영 배포·PC/D1 변경은 수행하지 않는다.

## D004 — 이번 구현 범위 제한 (2026-12-04 KST, 최신 사용자 지시)

- 이번 반영은 공통 헤더의 기업 메뉴 및 기업 목록 UI에 한정한다.
- 기업은 아이온큐(IONQ) 단일 카드만 배치한다. 점수는 미확정이므로 대시로 표시하고 중립 색상을 사용한다. 기존 일정 배너의 favicon 표시 방식과 실패 대체 표기를 재사용한다.
- D002의 상세 페이지 이동은 추후 구현 대상으로 유지하되 이번에는 상세 페이지 및 카드 링크를 만들지 않는다. 앞서 추가된 상세 라우트와 이동 링크를 제거했다.
- 다른 기업 등록, 점수 산식, 데이터 공급자, DB/API/PC 변경, 검색·필터 등 추가 작업을 하지 않는다. 이후 기능은 사용자의 추가 지시에 따라 진행한다.

## D005 — 점수 배치 간소화 (2026-12-04 KST)

- 실제 운영 화면에서 아이온큐 단일 카드 표시를 사용자 제공 캡처로 확인했다.
- 카드 점수의 별도 테두리·배경·배지 패딩을 제거하고 오른쪽 세로 중앙 정렬의 숫자만 표시한다. 미확정 점수는 기존 대시를 유지한다.
- 다른 카드 요소, 데이터, 상세 페이지 및 CI 설정은 변경하지 않는다.

## D006 — 기업명 및 티커 정중앙 배치 (2026-12-04 KST)

- 기업명과 티커의 중심을 카드 전체의 수평 중심에 일치시킨다. 데스크톱·모바일 모두 좌우 열의 폭을 동일하게 설정하며 로고는 왼쪽, 점수는 오른쪽 세로 중앙에 유지한다.
- 70점 초록색 카드 시안은 표현 예시로만 사용하며 실제 기업 점수는 미확정 상태를 유지한다. 점수에 따른 기존 배경·테두리·숫자 색상 방식은 보존한다.
- 카드 크기, 기업 수, 기타 기능 및 CI 설정은 변경하지 않는다.

## D007 — 기업 상세 페이지 공급자 이용권 검증 원장 (2026-12-04 KST)

사용자 확정 조건: 신규 데이터 공급자는 ① 무료 수집·이용 가능 ② 상업적 이용(Google AdSense 광고 수익형 웹사이트) 가능 ③ 원자료 또는 비복원성 파생 데이터 공개 가능의 세 조건을 동시에 충족해야 한다. 실시간 시세·장중 스트리밍·주문 기능 제외. 기존 구매 승인된 MarketParquet 유료 계약만 예외 유지. 본 기록은 앞선 공식 문서 이용권 조사 결과를 보존하며, 신규 공급자 운영 연결·게시 승인 또는 실제 API 연결 성공 증거가 아니다.

### 공급자 목록 (12개)

| 공급자 | 무료 범위 | 상업적 공개 범위 및 제한 | 활용 영역 | 판정 | 공식 근거 / API 문서 |
|---|---|---|---|---|---|
| SEC EDGAR | 무료, API 키 불필요 | 공개 공시·재무 사실 재사용; 제3자 저작권 자료 별도, 전체 사용자 요청 초당 최대 10회 | 개요·재무·실적·공시·13F·Form 4 | 적합 | [재사용 정책](https://www.sec.gov/about/webmaster-frequently-asked-questions) / [EDGAR API](https://www.sec.gov/search-filings/edgar-application-programming-interfaces) |
| SEC FTD | 공개 파일 무료 | 공개 결제불이행 집계; 공매도 잔량과 동일시 금지 | 결제불이행 위험 | 적합 | [SEC FTD 데이터](https://www.sec.gov/data-research/sec-markets-data/fails-deliver-data) |
| GDELT | 공개 데이터 무료 | 상업 이용 허용, 출처·링크 표시; 원 언론 기사 전문·사진 권리 미포함 | 뉴스 관심도·감성·사건 통계 | 적합 | [이용 정책](https://www.gdeltproject.org/about.html) |
| BEA | 무료 공개 API | 별도 제한 없는 정부 작성 자료 | 산업 GDP·성장률 | 적합 | [재사용 정책](https://www.bea.gov/help/faq/147) / [API](https://apps.bea.gov/api/) |
| BLS | 무료 공개 API | 공개 도메인 정부 통계, 출처 표시; 제한 자료 제외 | 산업 고용·임금·생산성 | 적합 | [저작권 정책](https://www.bls.gov/opub/copyright-information.htm) / [API](https://www.bls.gov/developers/) |
| EIA | 무료 공개 API | 정부 작성 공개 자료; 별도 저작권 자료 제외 | 에너지 산업·수요·가격 통계 | 적합 | [재사용 정책](https://www.eia.gov/about/copyrights_reuse.php) / [API](https://www.eia.gov/opendata/) |
| Census | 무료 공개 API 범위 | 출처 명시, 비식별 공개 집계, 이용약관 준수 | 산업 규모·사업체·무역 | 적합 | [API 이용약관](https://www.census.gov/data/developers/about/terms-of-service.html) |
| OpenAlex | 무료 API 한도 및 공개 데이터 범위 | CC0 데이터; 무료 API 이용량 내 사용, 논문 원문 저작권 별도 | 연구성과·인용·공동 연구 | 조건부 적합 | [API 요금·무료 범위](https://help.openalex.org/access/pricing/) / [문서](https://docs.openalex.org/) |
| USPTO | 공개 특허 데이터 무료 범위 | 정부 작성/공개 도메인 자료 중심; 제3자 권리 및 계정·API별 조건 확인 | 특허·기술 분야·출원 추이 | 조건부 적합 | [이용약관](https://www.uspto.gov/terms-use-uspto-website) |
| USAspending | 무료 공개 API | 공개 정부 계약·지출 집계에 한정, 별도 제한 자료 제외 | 정부 계약·지원금 | 적합 | [공식 API](https://api.usaspending.gov/) |
| openFDA | 무료 공개 API | CC0 적용 자료에 한정, 별도 제한 자료 제외 | 바이오·의료기기·승인·리콜 | 적합 | [라이선스](https://open.fda.gov/license/) / [API](https://open.fda.gov/apis/) |
| MarketParquet | 기존 유료 Complete Archive + Keep Current | 승인된 비복원성 파생 결과; 원가격·원본 거래량 비공개, 무료 경로 복원 금지 | 기술적 분석·자체 점수 | 기존 계약 유지 | [라이선스](https://marketparquet.com/license) / [공급자 결정 정본](MARKETPARQUET_REMOVAL.md) / [권리 대장](API_SOURCE_RIGHTS_REGISTRY.md) |

집계: 무료 이용권 적합 후보 9개, 조건부 2개, 기존 유료 유지 1개. 적합은 위 공개 자료·이용 조건에 한정한 문서 조사 판정이다. 공개 웹사이트에서 모든 필드의 무조건적 재배포가 가능하다는 의미가 아니며 AdSense 심사 통과를 보장하지 않는다.

### 상세 페이지 분류 및 공급자 연결 후보

개요(SEC), 기술적 분석(MarketParquet), 재무(SEC), 실적(SEC), 가치평가(SEC+MarketParquet 내부 계산), 성장성(SEC·BEA·Census), 경쟁력(SEC·USPTO·OpenAlex·USAspending), 주주·수급(SEC·SEC FTD·MarketParquet), 뉴스·공시(SEC·GDELT), 경쟁사 비교(검증된 기존 자료의 자체 계산). BLS·EIA·openFDA는 해당 산업 분석에 선택 활용한다. 전체 10개 대분류는 사용자 수용 설계안이며 구체 산식·가중치·필드별 게시 계약은 미확정.

### 실제 확보 범위와 남은 작업

- 아이온큐 CIK 0001824920: 앞선 조사에서 SEC 공시 원문 및 재무제표 조회를 보고했다. 본 기록에는 원문 수치·완전성 증거를 별도로 수록하지 않으며, CompanyFacts/Submissions JSON의 실제 운영 PC 연결·수집·저장은 미검증이다. [CompanyFacts](https://data.sec.gov/api/xbrl/companyfacts/CIK0001824920.json) / [Submissions](https://data.sec.gov/submissions/CIK0001824920.json).
- 신규 공급자별 실제 계정·호출 한도·무료 범위·아이온큐 식별 및 데이터 항목/기간/결측을 확인한다. 조건부 후보는 해당 API 조건과 무료 이용 가능 범위 확인 후 결정한다. 기존 유효 권리 증거는 재사용한다.
- 기존 MarketParquet 공유 일봉 저장소 및 SEC 호출 제어 구조를 재사용한다. 공급처 수집 → PC 원자료 저장/재조회 → PC 계산 → 승인된 파생/공개 결과 게시 → GET은 게시 결과 조회. 기존 Core·예약을 재사용하는 방향이며 새 예약·수집 주기·계정·비용을 이 기록으로 승인하지 않는다.
- 실제 과거 주가/캔들 공개권, 무료 애널리스트 컨센서스, FINRA 상업적 이용 가능 경로는 미확보. FINRA 개인용 API 및 기존 거절/폐기된 무료 공급자(Twelve Data, Alpaca, MarketParquet 무료)는 선정하지 않는다. SEC FTD는 공매도 잔량의 대체값이 아니다.
- [Google 게시자 정책](https://support.google.com/publisherpolicies/answer/10502938) 준수: 자체 분석의 독자적 가치, 원문·사진 복제 제한, 출처 표시 등 해당 공급자 조건 유지. 실제 사이트 승인과 구분.
- 이번 변경은 조사 결과의 기록만 수행한다. 상세 페이지 구현, 신규 API 연결, 수집·DB·D1·CI·운영 배포 변경 없음.

## D008 — 미국 전체 주식 공통 데이터 확보 우선 (2026-12-04 KST)

사용자 결정: IONQ만 연결되는 공급자를 전체 기업 공통 메뉴의 필수 입력으로 채택하지 않는다. 미국 전체 상장주식의 실제 데이터 확보 범위부터 검증하며, 확보 불가능한 항목은 소제목을 조정한다. 공급자 이용권·기존 유료 MarketParquet 예외·비실시간·기존 PC 운영 원칙(D007)을 유지한다.

### 전체 종목 확보 우선순위 및 실제 확인

- SEC [거래소별 티커/CIK JSON](https://www.sec.gov/files/company_tickers_exchange.json): 공식 JSON 웹 조회 성공. 전체 행 수 및 현재 대상 종목과의 일치율은 아직 미산출. 발행사 CIK와 증권별 ticker는 서로 다른 식별 단위이며 종류주·합병·변경 티커·복수 상장·SPAC·신규 상장·ETF 여부를 구분한다. 사용자 확정 대상 범위를 분모로 사용하고 공급자 행 수를 전체 미국 주식 수로 대체하지 않는다.
- SEC [일괄 API 안내](https://www.sec.gov/search-filings/edgar-application-programming-interfaces): companyfacts.zip 및 submissions.zip 야간 갱신 확인. [재무 일괄 자료](https://www.sec.gov/data-research/sec-markets-data/financial-statement-data-sets), [13F 일괄 자료](https://www.sec.gov/data-research/sec-markets-data/form-13f-data-sets), [FTD](https://www.sec.gov/data-research/sec-markets-data/fails-deliver-data) 공식 배포 경로 확인. AAPL 2026 10-K, JPM 2025 10-K, ABR 2026 Q3 10-Q 등록, SANA 2026 Q2 10-Q 원문/등록을 실제 웹 조회하여 기업 유형별 자료 존재 확인. 전체 ZIP 다운로드·구조화 재무 전수 검증은 미완료.
- MarketParquet: [거래일별 전체 종목 파일](https://marketparquet.com/documentation), [수록 범위](https://marketparquet.com/faq) 확인. 기존 유료 일봉 검증 이력 재사용. 원본 가격 비공개; 신규 호출 전에 실제 저장 날짜·종목과 SEC 매핑을 확인한다.
- 기존 코드: scripts/pc-writer/earnings-r5-official-refresh-r1.mjs 의 SEC bulk ZIP 수집/해시/추출 계약은 실적용 기존 universe의 CIK만 선택한다. scripts/pc-writer/earnings-r5-production-cycle-r1.mjs 는 기존 companyfacts/submissions 로컬 자료를 읽는다. 기존 산식·공통 호출 제어·운영 저장소를 보존하고 전체 기업 범위를 별도 데이터 소비자로 설계한다. lib/market-score/earnings-e1-r5-input-contract.mjs 의 US GAAP 검증은 전체 상장주식 공통 계약으로 무조건 확장하지 않는다.
- 현재 실행 환경에서 SEC/NasdaqTrader 공식 원문 파일 직접 다운로드는 DNS 해석 실패. 웹 조회로 공식 경로와 일부 공시 확인 가능하지만 실제 파일 전체 수집/결측률은 미검증. 운영 PC에서 기존 등록 경로의 실제 수집 영수증을 확인하고 필요 시 승인된 공통 수집 경로를 재사용한다. 단순 연결 실패를 공급자 부적합으로 판정하지 않는다.

### 메뉴 판정 (전수 커버리지 확인 전 잠정)

| 기존 메뉴 | 전체 주식 공통 입력 후보 | 조정 방향 |
|---|---|---|
| 개요 | SEC 식별 및 공개 공시 | 유지 후보 |
| 기술적 분석 | MarketParquet 유료 일봉 | 유지 후보 |
| 재무 | SEC XBRL/공시 | 유지 후보; 업종·회계기준·결측 구분 |
| 실적 | SEC XBRL/공시 | 유지 후보; 무매출/신규 상장 구분 |
| 가치평가 | SEC 재무 및 비복원성 내부 계산 | 실제 주가 역산 가능한 출력 금지, 적자/금융 등 정의 차이 분리 |
| 성장성 | SEC 매출·이익 및 공시 | 유지 후보; 산업 통계는 보조 |
| 경쟁력 | SEC 공시 중심 | 특허·논문·정부계약은 보편 필수 평가가 아닌 해당 기업 참고 후보 |
| 주주·수급 | SEC 13F/소유 공시, MarketParquet 파생 | 유지 후보; FTD는 공매도 대체 금지; 공시 지연·실제 대상 구분 |
| 뉴스·공시 | SEC 공시 | 공시 공통 기반, GDELT 기업 식별 및 확보율 미검증 |
| 경쟁사 비교 | 동일 정의의 공통 데이터 | 산업 분류·비교군 확보 후 유지 후보 |

보조 후보: BEA/BLS/Census/EIA는 산업 집계이며 개별 기업 자료가 아니다. openFDA는 바이오·의료 관련 해당 기업/제품에 한정. OpenAlex/USPTO/USAspending은 모든 기업의 확정적 일치/관측값을 보장하지 않는다. 이런 자료를 전 기업 필수 산식·평가 점수의 결측 대체값으로 사용하지 않는다. 선택 정보는 향후 실제 적용 가능성이 입증되는 경우에만 추가한다.

### 다음 실제 확보 작업

1. 동일 기준일의 대상 거래소 증권 목록과 기존 유료 주식 원자료 종목을 대조하여 전체 분모를 확정한다.
2. 기존 저장 SEC 아카이브/공시 자료의 실제 파일 존재·날짜·해시·종목 매핑을 확인하고 부족한 범위만 공통 수집한다. 전수 파일을 다운로드했다고 보고하지 않는다.
3. 종목별 CIK 연결 및 필드별 유효 데이터 수, 최신 공시일, 유효 이력 길이, N/A(구조적 비해당)/미공시/수집 실패/식별 실패를 구분해 전체 및 업종별 커버리지 산출한다. 금융·REIT·무매출·SPAC·신규 상장 등 대표 사례도 별도 대조한다.
4. 실제 확보 결과에 따라 공통 소제목을 수정하고 보조 후보를 분리한다. 고정된 임의 커버리지 수치나 종목별 수집기를 새 완료 조건으로 추가하지 않는다.

이번 기록은 공식 소스/기존 코드 조회 및 데이터 확보 경로 조사다. 운영 PC 수집·DB·예약·CI·게시 변경 없음. 전체 종목 실제 데이터 확보율은 미산출.

## D009 — 실제 운영 PC 원자료 보유 검증 (2026-12-04 KST)

[PR #5670](https://github.com/ansqhd5774-Choi/zgmini-pc-control/pull/5670) 기존 운영 read-only Workflow 재사용. [#5672](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5672#issuecomment-7391104941) / Run 47194751139 / [실제 JSON](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/main/results/pc-process-inventory-47194751139-1-operating.json) 및 TXT PASS, 05:20:50 KST. operationalWrites=providerCalls=d1Writes=automaticRetries=0.

| 자료 | 실제 확인 |
|---|---|
| MarketParquet stock_daily | 영수증 날짜 255개(2025-11-19~2026-12-02), 최신 원본·투영 SHA 검증, 6481 고유 symbol/유효 행, 중복·무효 0 |
| SEC companyfacts.zip | 20634 고유 CIK 파일명, 중복 0, 기타 엔트리 0; 내부 재무 내용/최신성 미검증 |
| SEC 추출 companyfacts 및 submissions | 각 500개 파일 |

6481은 최신 공급자 증권 행 수, 20634는 현재 상장 여부 무관한 ZIP CIK 엔트리 수. 둘을 직접 나눠 확보율을 산출하지 않는다. 255개 날짜는 영수증 목록이고 전 기간 해시·연속성 증명은 아니다. 기존 500개 추출 범위로 전체 자료를 판단하지 않는다.

SEC 공식 ticker/CIK JSON 웹 응답 재확인. 전체 원본 바이트 container download 실패. 기존 실적 모듈은 S&P 500 CIK 선택 추출을 사용하며 전체 매핑의 로컬 저장 증거는 미확보. 다음은 기존 승인 quota-controlled PC 수집 경로에서 NasdaqTrader 및 SEC 공식 전체 식별 목록 확보 → 동일 기준 대상 종목/CIK 매핑 → 기존 ZIP의 해당 기업별 재무 필드 검증. 전체 ZIP 재다운로드, 원자료 공개, 새로운 Controller 설치, 읽기 전용 Workflow에 공급자 호출을 숨겨 추가하는 행위 금지. #5667 공용 복구 사건 별도 유지. 6단계 중 1단계 완료, 2·3단계 일부 진행; 전체 커버리지 미산출.

## D010 — SEC ZIP 실제 내용 전수 검사 (2026-12-04 KST)

[운영 #5675](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5675) / [JSON](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/main/results/pc-process-inventory-47199423625-1-operating.json), PR #5674, 05:46:50 KST. PARTIAL / SEC_ARCHIVE_CIK_SCAN_FINISHED. 20634/20634 처리, 유효 20564, 검증 불통과 70, 남은 0. 불통과 원인은 세분화되지 않았으며 원자료 손상으로 단정하지 않는다.

| 재무 후보 | 과거 유효 관측 CIK | 최근 365일 결산 관측 CIK |
|---|---:|---:|
| revenue | 13830 | 5201 |
| netIncome | 17042 | 6820 |
| operatingIncome | 13946 | 5370 |
| assets | 17005 | 6812 |
| liabilities | 15124 | 6121 |
| equity | 16233 | 6391 |
| cash | 15807 | 5560 |
| operatingCashFlow | 16655 | 6701 |
| eps | 12650 | 5817 |
| shares | 15791 | 6019 |

기준 2026-12-03 ET, cutoff 2025-12-03. 표는 archive CIK 단위이고 현재 미국 상장 증권 커버리지 아님. 유효 관측은 표준 태그·단위·공시일 검증에 따른 존재 여부이며 최신 분기·완전한 기간·재무 비교 가능성을 보장하지 않는다. 공급자 호출·운영 데이터 쓰기·D1 쓰기 0. 다음은 공식 거래소/SEC 식별 스냅샷 확보와 MarketParquet 증권/CIK 매칭, 대상 종목별 실제 필드 집계. 기존 70개는 전역 차단하지 않는다.

## D011 — 기존 SEC ZIP 직접 매칭 연구 경로 (2026-12-04 KST)

[PR #1913](https://github.com/ansqhd5774-Choi/zgmini/pull/1913) exact HEAD `f0f55a0b17cac5aaaf3b68d2f56032cfb32b45df`, Main `d827fc67f9b01fc866b867fe4f8e6c9e20a0bebd`, CI 3/3·check 4/4 PASS, Main 변경 3파일 blob 일치. [Node Run 47218276932](https://github.com/ansqhd5774-Choi/zgmini/actions/runs/47218276932) 실제 ZIP 회귀 2/2 PASS. `scripts/research/company-universe-coverage.mjs`의 factsZip 옵션은 기존 전체 ZIP에서 필요한 CIK만 CRC/CIK 검증해 읽고, 최근 365일/과거 관측 및 누락·무효를 분리한다. 기존 ZIP 재다운로드·전체 압축 해제 불필요. 입력은 검토된 동일 기준일 universe, SEC mapping, 기존 stock_daily projection/receipt, 기존 companyfacts.zip, submissions 디렉터리, asOf. 실PC 대상 종목 매칭 및 실제 전체 상장주식 분모 확보율은 미검증. 공식 식별 3종 영수증 0/3 확인, #5676 복구 OPEN 및 일반 pc-job disabled_manually. 기존 공용 지원 요청 [직접 댓글](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/68#issuecomment-7392469298)을 재사용하고 신규 수집 중복 요청 없이 정확한 인증 실행/영수증을 확인한다.

## D012 — 독립 공통 연구 실자료 실행 완료 (2026-12-04 KST)

[공통 실행 지침](https://github.com/ansqhd5774-Choi/zgmini-pc-control/blob/main/docs/operations/independent-research-execution.md) 및 [#5697 복구 영수증](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5697#issuecomment-7395181388)으로 D011의 과거 pc-job 비활성화 장애 해소 확인. `storedSubmissionCoverage` source `88c9c80a593bea3be0d7ee440255b9051d4397d0`의 [#5709 실제 단회 실행](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5709#issuecomment-7397225059) PASS / RESEARCH_COMPLETED, resultSha256 `9636fe72769417525270d9fde7780dbf736366456669f43f93349372b3e373da`, completed=true, failureCode/diagnosticCode=null, operationalWrites=0, publicationAllowed=false. 검증 3/3: submissions 문서 500개/유한값 1000개, 재무 항목 10개/유한값 20개, accounting 1개/유한값 6개. 실제 항목별 값과 대상 증권 수는 공개 댓글에 미제공; 유한값 개수는 확보 기업 수가 아니다. 보호 결과 `research-result-5709.json` 보존 계약 적용, 실제 보호 파일 내용은 연결 도구에서 미확인. 같은 요청 재실행 불필요. 전체 공식 분모/신규 수집 영수증 3종은 미확보. 기존 지원 요청 유지. 공통 연구는 읽기 전용이며 신규 외부 수집은 기존 효과별 인증 경로 필요. 다음: 허용된 결과 소비 경로에서 보호 집계 확인, 공식 식별 파일 단회 수집 및 기존 자료 전체 매칭. 신규 Controller/Workflow/예약 없음.

## D013 — 기존 보호 결과의 후속 분석 실증 (2026-12-04 KST)

공통 [PR #5713](https://github.com/ansqhd5774-Choi/zgmini-pc-control/pull/5713) Main `8bc5a17fb4ee5d5c116208b27257d7e2e05c7b5a`, [#5717 운영 갱신](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5717#issuecomment-7400766132) SUCCEEDED / HEALTHY_AFTER_RELEASE, [#5718 실증](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5718#issuecomment-7400804820) PASS. 기업 후속 export `summarizeStoredCoverage` exact source `8be08937fb0e1a46af1c99e236b7e06d21361ee0` [#5719 실제 단회 실행](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/5719#issuecomment-7400834316) PASS / RESEARCH_COMPLETED / CANDIDATE, resultSha256 `29aa007283f183c07169120b8207bf2eb043587fe56ab9b56df6375b87cb7ca2`, completed=true, failureCode/diagnosticCode=null. 세 검사 모두 PASS: 모집단 집계 1행/유한값 8개, 10개 재무 항목 확보율 10행/유한값 50개, 최근 확보율 순위 10행/유한값 10개. `$researchResult`는 #5709 원본 이슈·requestId·sourceSha·resultSha256에 결속하고 readPaths=[]; 원자료 재계산·신규 공급자 호출·운영 쓰기·게시 없음. 실제 숫자는 보호 결과에 있으며 공개 댓글의 68개 유한값은 기업 수나 확보율이 아니다. 분모는 기존 submissions 유래 제한된 증권 집단이지 전체 미국 상장주식 아님. 보호 결과 재계산 없이 기존 허용 소비 경로에서 활용. 별도 외부 수집은 기존 #68 지정 댓글 7392469298 요청 유지. 전체 공식 분모 3종 수집 및 전체 매칭, 최종 소제목은 미완료.

## D014 — 공식 원본 영수증과 기존 자료 직접 연결 (2026-12-04 KST)

[PR #1917](https://github.com/ansqhd5774-Choi/zgmini/pull/1917) exact HEAD `31c61ee20c964b16db9c2dbc870a38c19832a277`, Main `c143d0583abe6c822a52645490a6e4d1ee55a462`, CI 3/3·check 4/4 PASS, 5파일 Main blob 일치. [Node Run 47265908646](https://github.com/ansqhd5774-Choi/zgmini/actions/runs/47265908646) 실제 회귀 3/3 PASS. `matchOfficialIdentityCoverage`는 기존 수집 receipt와 원본 SHA/bytes/source/transport/시간 검증, 동일 directory date, NASDAQ/NYSE/NYSE AMERICAN 비ETF·비테스트 후보, 정규화 충돌 별도 계수, stock projection receipt·SEC ZIP 직접 연결을 수행. 최종 보통주 모집단은 별도 확정 필요. #5709·#5719 기존 실증 소스 보존. 실제 공식 식별 원본 receipt 및 전체 종목 매칭 미검증. 신규 Controller/Workflow/공급자 호출/운영 쓰기 없음. 기존 인증 수집 요청 [직접 댓글](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/68#issuecomment-7392469298) 재사용. 다음은 실제 원본 확보와 동일 기준 분모 확정 및 기존 자료 매칭; 연구 실행기의 네트워크 금지 유지.
