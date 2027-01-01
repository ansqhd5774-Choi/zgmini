# ZGMINI 외부 API 공급자 이용권·문의 이력 정본

> **최신 2026-11-20 결정:** 사용자가 Complete Archive + Keep Current 유료 구매와 섹터·테마 연결을 승인했고 공개 이용권 해결을 확인했다. 실PC 인증 `plan=full` 및 최신 일봉 다운로드가 검증됐다. 해당 유료 연결에는 [최신 결정](MARKETPARQUET_REMOVAL.md)을 적용한다. 무료 거절 기록과 다른 공급자 권리 상태는 보존하며 같은 권리 검토를 반복하지 않는다.

> **무료와 유료의 구분 — 2026-12-03 재확정:** 2026-11-16 제거 결정은 과거 무료 계약·무료 파생 공개 경로에만 적용한다. 승인된 Complete Archive + Keep Current 유료 연결은 [공급자 결정 정본](MARKETPARQUET_REMOVAL.md)에 따라 유지한다. 무료 거절 이력·출처별 라이선스와 원가격 비공개는 보존하며, 과거 무료 경로 제거 지시를 현재 유료 연결의 제거·복구 금지·재문의·추가 승인 근거로 사용하지 않는다.

- 최초 기록: 2026-11-07 KST. **최종 회신 대조: 2026-11-08 KST.**
- 범위: ZGMINI 관련 Gmail에서 확인된 **10개 공급자의 API·데이터 권한 문의**(2026-10~11월 발신 및 후속 회신). 공급자·상품/피드·무료/유료 요금제·내부 분석/공개 파생 지표/원자료 재배포를 각각 구분한다.
- 목적: 회신이 이미 확정된 사용 방식에 대해 다시 문의하거나, 승인되지 않은 외부 공개를 허용으로 오판하는 일을 방지한다.
- **이 문서는 공급자 답변의 증거 대장이다.** 실제 API 접근 성공·코드의 허용 표시·이 문서의 기록 자체는 새 라이선스, 운영 수집 승인 또는 Production 게시 승인으로 바뀌지 않는다.
- 메일 본문·사용자 이메일 주소·인증 링크·API 키는 공개 GitHub에 저장하지 않는다. 아래 Gmail 스레드 ID는 **접근권 없는 추적 식별자**로, 원문 증거는 계정 소유자의 Gmail에 보관한다.

## 1. 공급자별 최신 결론 — 상품·사용 목적에 한정

| 공급자 / 대상 | 문의 목적 | 확인한 실제 상태 | 외부 공개·다음 판단 |
|---|---|---|---|
| **MarketParquet 무료 ETF/stock daily 샘플** | 공개 0~100점·차트 및 시장 전체 breadth | **사람 담당자 직접 거절 확정**. 11/05 무료 파일 공개권 없음, **11/08 무료 특별 예외·광고 예외도 거절** | **무료 기반 파생 결과 공개 불허 확정. 같은 조건의 재문의 불필요**. 유료 아카이브의 다른 이용권은 §2 참조 |
| **Twelve Data Free Basic/individual** | 무료 1h ETF 시세로 공개 파생 점수·차트 | **사람 담당자 직접 거절 확정**. 10/21 무료 공개·무상 예외 불허 | **무료 공개 불허 확정**. Venture 이상 사업자 계약 별도 검토 |
| **Alpaca 무료 Basic IEX** | ETF 시세로 공개 파생 점수·차트 | **AI 자동 생성 지원 답변**(10/23 티켓 #380205): 무료 공개 불허, 별도 계약 필요 | **현 무료 플랜 공개권 확보 안 됨**. 답변의 증거 수준은 AI 안내이며 사람의 명시적 허가가 아님 |
| **AxionQuant Free / Earnings Trend API** | S&P 500 EPS 추세를 계산해 공개 파생 지표 | **사람 담당자 조건부 긍정 답변**(10/14): Free 데이터로 파생 결과를 공개하는 행위 자체는 허용, 원자료 재배포 금지. 그러나 **Earnings Trend는 유료 Starter에만 제공** | **파생 게시 원칙의 조건부 허용과 문의 대상 데이터의 무료 미제공을 구분**. Starter 구매·데이터 권리 확인 없이 Earnings Trend를 무료 기능으로 구현 불가 |
| **GetMarketHistory 무료 익명 1h 샘플** | ETF 1h bar를 내부 계산하여 공개 점수·차트 | 10/22 발신 메일의 10/25 최종 배달 실패는 그대로. **최신 근거:** [2026-11-17 시행 공식 약관 §5·§6](https://getmarkethistory.com/docs/terms)는 무료 샘플에도 동일 조건을 적용하며 원시 시간봉을 대량 복원할 수 없는 파생 지표·분석물의 제작·배포를 명시 허용 | **조건부 파생 배포 조항 존재**(GMH-only 계보, 비복원성, 정상 이용 조건 및 §5 계정 정상 상태 요건에 한함). **익명 API 이용자의 §5 적용·게시 권리는 별도 미확인**. 원시 OHLCV·가격/시간봉 표시·재배포는 [별도 Display/Redistribution 계약](https://getmarkethistory.com/docs/partners/) 확인. 개별 메일 회신 또는 실운영 게시 완료로 오인 금지 |
| **Nasdaq Trader 무료 Daily Market Files** | Advances/Declines/Unchanged 집계로 공개 breadth 점수·차트 | **2026-11-08 문의 발신 확인, 회신 없음** | **공개 파생권 미확인**. 기존 문의를 대기 추적하며 중복 발신 금지 |
| **Finskills 무료 market breadth API** | 무료 breadth/advance-decline 집계를 사용한 공개 파생 지수 | **2026-11-08 문의 발신 확인, 회신 없음** | **공개 파생권 미확인**. 원천 공급자·거래소 권리도 답변 대기, 중복 발신 금지 |
| **Alpha Vantage 무료 API/MCP** | 로컬 Ollama 기반 비상업적 내부 투자 연구·모의투자 | **2026-10-23 문의 발신 확인, 회신 없음** | **내부 자동화·MCP 사용 범위 미확인**. 공개 파생 점수 허가를 문의한 것으로 확대 해석 금지 |
| **MarketBeat 공개 웹페이지/자동 접근** | 사적 Ollama 연구 보조의 제한적 자동 읽기 | **2026-10-23 접수 자동 응답**: 메시지 인증을 하지 않으면 상담팀이 읽지 않음. **권한 실질 답변 없음** | **접수 인증 필요 / 자동 접근 권한 미확인**. 이메일의 개인 인증 URL을 공개하거나 임의 클릭하지 않음 |
| **Stock Analysis 웹페이지/AI crawler** | robots.txt 예외 범위 내 사적 로컬 연구·자동 접근 | **2026-10-22 문의 발신 확인, 회신 없음** | **자동 접근·저장 범위 미확인**. 이용약관의 일반적 crawler 예외를 개별 허가로 단정하지 않음 |

**판정 원칙:** `답변 대기`는 실제 **전달된** 문의 중 아직 회신이 없는 경우에만 사용한다. 배달 실패·인증 미완료·AI 자동 안내·유료 대상 데이터 미제공은 별도 상태다. `불허 확정`은 해당 **상품/요금제/공개 방식**에 한정하며 다른 상품이나 무료 연구용 이용까지 자동 금지하지 않는다.

## 2. 확정 답변의 세부 조건

### MarketParquet — 무료 사용 불허 / 구매한 날짜에 한한 유료 파생권

- **2026-11-05 사람 담당자 회신:** 무료 가이드에 ‘무료도 게시 가능’처럼 적힌 내용은 잘못되었고 수정했으며, 라이선스 페이지가 정확하다고 설명. 비회원 무료 다운로드와 무료 계정 파일 모두 **시험 샘플일 뿐 게시 라이선스 없음**. 공개 웹사이트의 비복원성 파생 지수·점수·차트도 무료로 게시할 수 없음.
- 같은 회신에서 안내된 **Complete Archive 미화 79달러 일회성** 구매: 구매일까지의 데이터(2026-10-19·20 포함)에 대한 라이선스가 부여되고, 그 파일로 미리 계산한 점수에도 적용. 원자료를 재구성할 수 없는 0~100점·차트의 광고 지원 공개 사이트 게시 가능. 별도의 출처 표시·링크·등록 의무 없다고 답변. **Keep Current 월 15달러**는 구매 이후 신규 날짜 데이터에 대한 별도 상품. 가격은 답변 당시 안내이며 최신 계약·대상 데이터에 따라 재확인 필요.
- 종가는 정규장 종료 시 상장 거래소의 closing auction 값이며 SPY 등 ETF는 **주식 분할만 조정**, 배당 조정은 아님.
- **2026-11-08 사람 담당자 최종 회신:** 무료 `stock_daily` 파일로 만드는 시장 전체 상승·하락 종목 수, 비율, 비복원성 breadth 지수에 대한 **특별 무상 예외도 허용 불가**. 디스플레이 광고 도입 여부가 결론을 바꾸지 않음. **선택적 예외 문의는 `CLOSED_DENIED`, 더 이상 `답변 대기`가 아님.**
- 공식 근거: [무료 샘플 가이드](https://marketparquet.com/guides/free-historical-stock-data), [구매 데이터 라이선스](https://marketparquet.com/license). **2026-11-08 회신 정리 당시에는 구매·월 구독이 승인되지 않았으나, 2026-11-20에는 사용자가 Complete Archive·Keep Current 유료 연결을 별도로 승인했다.** 해당 유료 승인과 무료 샘플 공개 불허는 별개의 권리·시점이며, 이 회신 대장 자체가 새로운 구매·운영 설치·게시 승인인 것은 아니다.

### Twelve Data — 사람 담당자 확정 거절

- **2026-10-21 사람 담당자 회신:** Free Basic·individual 플랜은 개인/내부 사용 전용. 가격을 직접 공개하지 않더라도 해당 데이터로 계산한 **비복원성 파생 점수·과거 차트를 공개 사이트에 표시하는 것은 external display**로 불허. 좁은 범위의 **무료 서면 예외도 없음**.
- 공급자 안내상 최소 공개 이용 상품은 **Venture 월 149달러부터**, 출처 표기 필요. 광고·후원·기부·구독이 추가되어도 공개 이용 권한이 무료로 전환되지 않음. 가격은 답변 당시 안내. 공식 [약관](https://twelvedata.com/terms), [사업자 플랜](https://twelvedata.com/pricing-business).
- 초기 AI 상담원 안내 뒤 **사람 담당자 Artemis가 직접 동일 결론을 확정**했으므로 단순 AI 답변 대기로 되돌리지 않는다.

### Alpaca Basic IEX — AI 답변임을 유지

- **2026-10-23 지원 티켓 #380205**는 AI 자동 생성으로 명시. Basic IEX의 사적 전략·백테스트·도구·일정 범위 개인용 저장은 가능하다고 안내했으나, 외부 방문자에게 공개하는 파생 점수·차트는 무료 이용권에 없고 별도 서면 승인·계약이 필요하다고 안내.
- 공식 [Market Data API/무료 피드 안내](https://docs.alpaca.markets/us/docs/about-market-data-api), [약관 PDF](https://files.alpaca.markets/disclosures/library/TermsAndConditions.pdf)와 대조. **IEX 결론을 지연 SIP 등 별도 피드에 자동 적용하지 않는다.**

### AxionQuant — 파생 결과 권리와 실제 데이터 상품 제공 범위 분리

- **2026-10-14 사람 담당자 회신:** Free 플랜에서 취득할 수 있는 데이터로 계산한 파생 지표를 공개/상업 사이트에 게시하는 원칙 자체는 허용, **원자료 API 데이터 재배포 금지**. 다만 문의한 `GET /earnings/:ticker/trend`의 **Earnings Trend는 유료 Starter** 제공 기능이므로 무료 호출 가능하다는 의미가 아니다.
- `epsTrend.30daysAgo`는 API에서 제공하는 30일 전 값이나 특정 회계 목표 기간에 대해 별도 복원한 PIT consensus snapshot 보증은 아님. S&P 500 전 종목 100% 커버리지 약속도 확인되지 않았고 다종목 단일 batch endpoint는 없다고 답변. 공식 [요금제](https://axionquant.com/pricing/).
- 구매하지 않은 Starter 데이터 접근·상업 공개 라이선스가 자동 확보됐다고 표현하지 않는다.

### GetMarketHistory — 2026-11-17 라이선스 및 당시 GMH-only 게시 후보 (2026-11-18 재확인)

아래 GMH-only R178 조건과 11/18 미확정 플래그는 당시 후보에 한정한다. 승인된 유료 MarketParquet 전환의 현행 운영 조건으로 적용하지 않는다. GMH 및 과거 무료 입력의 권리 증거 자체는 보존한다.

- [GetMarketHistory 공식 이용약관 §5 Data License](https://getmarkethistory.com/docs/terms) (현행 2026-11-17 시행): 명시된 *계정 정상 상태* 등 이용 조건 아래 **원시 시간봉(또는 L2/L3)을 대량 복원할 수 없는 파생 신호·지표·분석·차트의 제작·배포**를 허용한다. §6은 **무료 샘플도 동일 데이터이고 같은 약관**을 적용한다고 명시한다. 다만 §5의 라이선스 부여 문구는 *계정 정상 상태*에 조건부이므로 익명·무계정 GET에 그대로 적용된다고 단정할 수 없다. 사람 담당자의 개별 회신을 받았다는 뜻은 아니다. 과거 10/22 발신 메일은 10/25 최종 반송이므로 이력 그대로 유지한다.
- [Partners & redistribution](https://getmarkethistory.com/docs/partners/): 원시 바/가격을 방문자에게 **원자료 형태로 표시하거나 배포**하는 행위는 Display 또는 Redistribution 계약이 따로 필요하다. 일반 데이터 라이선스를 raw API/가격 차트 공개권으로 확장하지 않는다.
- **W03 조건부 공개 범위:** 자체 계산한 비복원성 0~100점과 충분히 집계된 기간별 추이는 실제 입력이 **GMH만**이고, 원시 1h 종가/거래량/원본 행을 역추정·대량 복원할 수 없도록 산식·기간·API 출력 내용을 확인한 경우에만 개별 출력 후보로 검토한다. 기존 252거래일 점수/확정 seed가 **MarketParquet 무료 원가격**에서 왔다면 GMH 약관으로 권리가 소급되지 않는다. MarketParquet 무료 기반 신규 게시·우회 권한 변경은 금지다.
- **원자료와 완성된 게시를 구분:** 2026-11-16 PC R181은 14/14 필수 ETF/SPY 원장 저장 메타(`LOCAL_PRIMARY_STORED`) 확인이지만, 원장 보고 시간봉 합계 1,509건만으로 **252거래일 점수 이력**이 재구성됐다는 증거는 아니다. R179/R178의 모델·날짜·이력 길이·seed 해시·원자료 SHA·D1 기존 키와 별도 CAS/readback, R32 최신 교집합의 **비퇴행**을 검증해야 한다.
- **실행 원칙:** 공식 약관의 조건부 허용을 `publicationAuthorized=true`·`derivedLicenseVerified=true` 등의 자동 승격 근거로 단독 사용하지 않는다. 해당 게시물의 공급자 계보·무료/유료 플랜 조건·원가격 미노출·비복원성·다른 공급자 권리를 실제 검증한 뒤 승인된 Writer에서만 필요한 최소 D1 쓰기를 한다. 무료 MarketParquet/Twelve Data/Alpaca의 거절·미확인 상태는 그대로 유지한다.

### 2026-11-18 당시 약관 검증과 W03 실PC 증거의 분리 (이력)

- **약관 버전:** 공개 [Terms §5·§6](https://getmarkethistory.com/docs/terms)는 2026-11-17 시행이다. 이전 대장의 2026-10-29 시행 표기는 과거 버전 근거로만 남기고 현행 권리 판단을 대체하지 않는다. 현행 §5는 정상 상태 계정에 데이터를 사용할 라이선스를 부여하면서 원자료를 대량 복원할 수 없는 파생물 배포를 허용한다. §6은 무료 샘플도 같은 데이터를 포함하고 같은 약관을 적용한다고 설명한다. [Partners](https://getmarkethistory.com/docs/partners/)는 파생물 공유와 원시 가격·시세 차트 표시/원자료 재배포를 구분한다. **익명·무계정 1h GET이 §5의 계정 정상 상태 요건을 충족하는지, 상위 거래소·공급자별 사용 제한을 포괄하는지는 이 조항만으로 확인되지 않는다.**
- **이번에 확보한 실제 계보:** 기존 [운영 PC #2166](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/2166)의 GMH-only 14종·30 raw 페이지·679 거래일·7×252(1,764) 비공개 점수 SHA 결과 및 [PC #2185](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/2185)의 실제 수집 요청시각 `2026-11-16T11:47:59.532Z`·14종/30페이지 원본 SHA 재검증·원격 JSON/TXT 2/2 PASS를 각각 재사용한다. 2026-11-13의 **관측일**, 2026-11-16의 **수집 요청시각** 및 미래 **게시 시각**을 구분한다. 이 증거는 **소스 계보·계산/원자료 무결성** 증거이며 운영자 라이선스 수락·계정 정상 상태·비복원성의 독립 증명·배포 승인·D1 CAS는 아니다.
- **당시 R178 공개 후보:** 신규 7테마×252 거래일의 비공개 projection은 개별 1h OHLCV/원가격·rawRows·volume을 표시하지 않고 0~100점/날짜·테마 ETF 명칭만 후보로 작성한다. 공개 Worker 역시 `theme`, `etfs`, `score`, `history.date/score`만 전송하도록 projection을 제한한다. **출력 필드 감사는 라이선스 전체·원가격의 대량 역추정 불가를 수학적으로 인증한 것이 아니다.** 기존 D1 R178 행에는 사용 중지된 MarketParquet 보조 계보가 남아 있으므로 해당 행의 권리가 GMH로 소급되지 않는다.
- **당시 후보 보호·게시 조건:** `publicationAuthorized=false`, `upstreamCommercialRightsVerified=false`, `derivedLicenseVerified=false`, `sourcePriceReconciled=false` 유지. 실제 게시 전 GMH 라이선스 적용 범위와 비복원성/상위 공급자 권리의 운영자 승인, 기존 R178 D1 정확한 CAS·readback 및 독립 R32 비퇴행 확인이 필요하다. 승인되지 않은 유료 구매·추가 GET·TTL 완화·MarketParquet 재도입은 하지 않는다.

## 3. 회신 미확보 문의의 기술적 상태 및 용도

| 공급자 | 발신/확인 시각(KST) | 미해결 항목 | 재문의 판단 |
|---|---|---|---|
| GetMarketHistory | 10/22 발신, 10/25 최종 배달 실패 | 개별 회신 미확보. 현행 11/17 공개 약관 §5·§6에 비복원성 파생 작품 배포 조항 및 무료 샘플 적용이 존재. 단 §5 계정 정상 상태 문구와 무계정·익명 GET의 법적 적용은 별도 미확인 | 기존 메일 배송 실패는 유지하되 **표준 라이선스 조항은 확인됨**. 실제 GMH-only 계보·252일 이력·비복원성·가격 비표시와 별개로 §5의 무계정 익명 API 이용 범위는 미확인이므로 권리 플래그 자동 승인 금지. raw display/재배포는 별도 계약 필요 |
| Alpha Vantage | 10/23 발신 | 무료 `OVERVIEW`, 재무제표, `NEWS_SENTIMENT`, MCP의 무료 범위; 로컬 Ollama 분석·로컬 노트·모의투자 허용 여부 | 동일 질문 발신 이력 존재. 현재 회신 없음 |
| MarketBeat | 10/23 인증 요청 자동 응답 | 사적 AI의 제한적 자동 페이지 접근, 기록 보존, 공식 API/무료 조건 | 실제 상담 접수 전 **검증 필요**, 인증 링크는 공개 저장하지 않음 |
| Stock Analysis | 10/22 발신 | AI crawler 예외 범위, robots 정책, 자동 접근/내부 노트 허용 | 회신 없음 |
| Nasdaq Trader | 11/08 발신 | 무료 Daily Market Files 자동 수집·보관·공개 파생 breadth 권리, 출처·제3자 거래소 조건 | 회신 없음. 발신 중복 방지 |
| Finskills | 11/08 발신 | 무료 market breadth/advance-decline의 시장 범위·원출처 및 공개 파생 결과 권리 | 회신 없음. 발신 중복 방지 |

## 4. 비공개 원문 추적 식별자 (Gmail)

**메일 원문은 Gmail에서 확인하고 GitHub에는 전문·개인 이메일 주소·개인화된 인증 링크를 복사하지 않는다.** 아래 ID는 메일함에서 스레드/답변을 식별하기 위한 것이며, 외부 공개 문서 자체가 이용권 계약을 대체하지 않는다.

| 공급자 | Gmail 스레드 또는 공급자 티켓 | 근거 유형 |
|---|---|---|
| MarketParquet | `1a15ba6fd91c92ed` | 11/05 및 11/08 사람 직접 회신, 기존 발신 스레드 |
| Twelve Data | `1a15b88dab4fd29b` | 10/21 AI→사람 담당자 확정, 무료 예외 거절 |
| Alpaca | `#380205` (Gmail 수신 스레드 `1a1689ee7734146f`) | 10/23 자동 생성 지원 답변 |
| AxionQuant | `1a13626d0bf4cf64` | 10/14 사람 담당자 답변 |
| GetMarketHistory | `1a161c6767423346` (배달 실패 `1a171889edca73f8`) | 발송 + DSN 최종 실패. 다른 초안은 미발송 |
| Alpha Vantage | `1a1644cca805a430` | 발신만 확인 |
| MarketBeat | `1a1644cb9627405e` (인증 자동응답 `1a1644d74cabee70`) | 발신 + 인증 필요 자동 통지 |
| Stock Analysis | `1a1640760c97dea5` | 발신만 확인 |
| Nasdaq Trader | `1a1b735a8cadb890` | 발신만 확인 |
| Finskills | `1a1b735ad3a7a091` | 발신만 확인 |

## 4-1. 2026-11-08 실제 운영 게시 권한 점검 — 공개 증거와 계약 증거 분리

**원담당 조사 이슈:** [#1018 MarketParquet 공개 데이터 권한 긴급 확인](https://github.com/ansqhd5774-Choi/zgmini/issues/1018). 아래는 2026-11-08 09:05~09:07 KST 읽기 전용 실서비스 스냅샷이며 실제 PC 구매 계정·결제 권한·운영 source 판정을 대신하지 않는다.

| 게시 경로 | 실제 공개 관측 | 데이터 계보/권리 판정 |
|---|---|---|
| [홈 미국 등락 지수](https://zgmini.kr/) 및 [등락 이력 API](https://zgmini.kr/api/market-breadth-r2-history?market=usa) | 2026-10-30 상승 **26.4%**·보합 **5.8%**·하락 **67.8%**. API `READY / PUBLIC_FINAL / MARKETPARQUET_STOCK_DAILY`, 2025-11-04~2026-10-30 일별 파생 비율 이력 공개 | **R2 별도 인증 manifest 공급원**: 기능 브랜치 `codex/us-breadth-public-r1-20261031` `us-breadth-confirmed-download-r30.mjs`가 API 키로 `/api/v1/manifest/stock_daily` 다운로드. **실제 계정 플랜·구매 권리 미확인**. 레거시 Free Sample 코드와 동일하다고 단정하지 않음 |
| [수급·폭 경제지표](https://zgmini.kr/economic-indicators/breadth/) | 수급·폭 **61.2점**과 5개 하위 지표·각 1년 차트에 `MarketParquet · 저장 산출` 공개 | `/api/market-score` → D1 `public:breadth-v11:v1`(또는 v9 fallback). `breadth-r10-v9-shadow/audit.mjs`의 유효 입력 검사에 `source=MarketParquet Free Sample`, `provenance_json.provider=MARKETPARQUET_FREE_SAMPLE`, `feed=stock_daily` 요구; v11 엔진이 해당 저장 행을 사용. **무료 샘플 기반 파생값의 공개 가능성이 코드상 매우 높음**. 실제 운영 D1 버전·PC 원자료를 재조회해 최종 확정 필요 |
| 최신 확정/잠정 등락 현재값 API | `confirmed-r2: FULL_MARKET_STALE_OBSERVATION`, `provisional: PROVISIONAL_NOT_CURRENT` | 현재값 미제공이 위 **이력·상세페이지 공개 사실을 지우지 않음**. 호출 실패를 권한 확보/공개 중단으로 오판하지 않음 |
| 테마 공포탐욕 공개 API | `UNAVAILABLE / STORED_DATA_STALE / themes=[]` | 이번 스냅샷에서 **GMH 기반 공개 점수 노출 미확인**. 별도 권한 미확인 상태는 유지 |

- **권한 측면:** MarketParquet 11/05·11/08 사람 담당자 불허 회신은 확정이고 **무료 파생 게시 예외는 거절**. 무료 계정 API 호출이나 `PUBLIC_FINAL`·SHA 검증은 상업/공개 라이선스의 증거가 아니다. 당사자 별도 유료 구매·데이터 날짜 범위가 실제로 있는지는 운영 증거로 대조해야 한다. **같은 공급자에게 재문의 메일을 보내서 해소할 단계가 아님.**
- **최소 후속:** 미국 등락 지수 원담당은 R2 인증 manifest, v11/v9 저장 원자료, D1 게시 키 각각의 계보와 **licenseRef/상품/적용 날짜 범위**를 안전하게 조회한다. 사용권 증빙이 없다면 공개 조정 또는 정식 라이선스 확보 중 **운영자 승인에 따른 좁은 범위의 조치**를 결정한다. 이 기록 자체로 데이터·웹 UI를 임의 숨김/삭제·재게시/구독하지 않는다.
- **재발방지:** 공급자별 유료/무료 source 의 실제 사용권 상태를 게시 입력과 연결하는 검증을 검토한다. 미확인 시 해당 공급자 관련 **신규** 외부 게시에 한정하고, 다른 공급자·전체 Controller·기존 독립 작업을 전역 차단하지 않는다. 예약/자연 갱신 검증은 필요한 실제 조치가 끝난 이후의 후속 작업이다.

## 5. 재조사 방지·운영 원칙

1. 신규 데이터 소스 조사·공급자 권한 이메일 발송 **전에 이 대장과 같은 공급자의 기존 발신/수신 스레드를 함께 확인**한다. 정확히 같은 상품·플랜·이용 방식에 `DENIED` 또는 이미 답변된 상태라면 재문의하지 않는다. 새로운 요금제·별도 계약·사용 방식이 실질적으로 바뀔 때만 새로운 질문을 구성한다.
2. `AWAITING_REPLY`는 **기존 스레드 하나**로 추적한다. `DELIVERY_FAILED` 또는 `VERIFICATION_REQUIRED`를 단순 `AWAITING_REPLY`로 바꾸거나 같은 메일을 무제한 재발송하지 않는다.
3. 권리 검토에서 **로컬 수집·계산**, **외부 공개 파생 결과**, **원자료 재배포**를 별개로 판정한다. 무료 접근 가능/HTTP 200, 코드의 `derivedStatisticsAllowed`, `licensingRiskAcceptedByPublisher` 등 내부 표시는 공급자의 서면 라이선스가 아니다.
4. 이 문서는 **새로운 운영 승인·유료 결제·구독 승인**이 아니며, 기존 게시를 임의 숨기거나 삭제하거나 다른 피드까지 일괄 금지하는 명령도 아니다. 실제 공개 소스가 불허 무료 데이터인 경우 **운영 담당자가 별도 실제 데이터 출처·게시 증거와 승인 범위를 확인**해 조치한다.
5. 변경된 회신이 오면 **수신 날짜·상품·이용 목적·허용/불허 범위·조건·답변 주체(사람/AI/자동 회신)·증거 ID**만 갱신한다. 문의 전 단계의 초안·발송 실패·접수 인증은 답변으로 승격하지 않는다. 확정 회신을 '미확인'으로 되돌리지 않는다.

## 6. 관련 정본

- [API 호출·저장 운영 대장](API_OPERATIONS_R1.md): 호출 한도·수집 경로·저장 상태 관리. **공개 라이선스와 별도**.
- [Alpaca 공통 호출량 보호](ALPACA_SHARED_QUOTA_R1.md): API quota 관리. **라이선스와 별도**.
- [데이터 공개 기술 안전 기준](DATA_PUBLICATION_SAFETY.md): 게시 기술 검증. **공급자 이용권과 별도**.
- BOK ECOS 관련 별도 초안은 실제 발송·회신 증거 없이 이 10개 회사의 확정 답변으로 취급하지 않는다.


## 7. 금융위원회 파생상품시세정보 — #2535 (2026-12-22)
- 공식 활용가이드 15쪽: 공공누리 제1유형, 출처표시 조건 상업적 이용 및 변형 허용. 신청 화면의 CC BY-SA 표시도 적용 범위에 따라 준수. 원자료 재배포는 이번 작업 범위 아님.
- 사용자 신청 정보: GetDerivativeProductInfoService_V3/getOptionsPriceInfo_V3 및 getStockFuturesPriceInfo_V3, 각각 일 10000회. 공식 가이드 3/10/13/14쪽: T+1 영업일 13시 이후, 최대 10000행/페이지, 30 TPS, prdCtg/itmsNm/isinCd/trqu. 출처: 금융위원회·공공데이터포털.
- 권리 판정: 상업적 파생 지표 이용 허용. 실제 인증·상품 범위·과거 이력은 미검증. KRX 직접 API 권리를 이 개방 데이터와 혼동하지 않음. 인증키 미기록.


## 2027-01-02 EarningsAPI 폐기 정책 (PR #2994)

- 기존 `scripts/pc-writer/earnings-api-local.mjs` 권리 기록(2026-10-28): automatedFetch=true, pcStorage=true, publicDisplay=false, redistribution=false, commercialUse=false. 당시 기록 근거: https://www.earningsapi.com/docs/examples/calendar-backfill-sync (현재 약관 재확인 또는 공급자 승인으로 간주하지 않음).
- 운영자 결정: EarningsAPI 신규 수집 및 캐시 재생, 공급자 기반 월별 자동 공개를 중단하고 기존 공개 실적 경로는 HTTP 204/no-store로 차단한다. 11·12월 HTML도 공급자 기반이다. 기존 저장 원본은 삭제하지 않는다.
- 독립 SEC 분류 API 및 경제지표, CNN, MarketParquet는 이 폐기 범위에서 제외한다. SEC 기반 미래 실적 예정일이나 컨센서스를 임의 생성하지 않는다.
- 상태: **운영 폐기 완료(100%)**. 기존 개발·설치 증거를 재사용하고, 아래 최종 실행·배포·공개 HTTP 증거로 종결했다.

### 최종 운영 검증 완료 — 2027-01-02 KST

- **진행률 100% / 폐기 완료.** [최종 검증 증거](evidence/earningsapi-retirement-final-20270102.json). 대상 기능 커밋: `49cad3284c2a29699109db204663a5cb3696cb33` ([PR #2994](https://github.com/ansqhd5774-Choi/zgmini/pull/2994)).
- **운영 PC:** 설치된 중단 엔트리포인트를 2027-01-01 19:59:57 UTC 단회 호출했다. 캐시 재생과 자동 공개 모두 `SKIPPED_PROVIDER_RETIRED`, 공급자 호출 시도 0, 저장소 접근 0. 기존 Core cycle `854e5519-4505-427e-94a4-b1f99928cb9e`의 Writer 기록(19:22:33 UTC)도 `er1Future.status=SKIPPED_PROVIDER_RETIRED`, `months=[]`, `providerRequests=0`다. Native 운영 source `8be85bd4…`와 설치 후보 `49cad328…`를 구분한다.
- **공식 배포:** 기존 `CF-W05-LOCAL-ATTESTATION-R1`을 19:57:58 UTC **1회만 실행, PASS**. 해당 기능 커밋의 공식 GitHub Cloudflare Build Check와 안정된 활성 Version 일치, 트래픽 **100%**, 도메인 확인. 활성 Version SHA256: `23abb75995ee18e187a001ffa4f469f7b870563ce381b8a20654a835da6fc9a6`. Builds API 인증 변경·재배포 없음. 증거는 명시된 관측 시점의 기능 소스에 귀속하며, 이후 문서 기록 커밋을 배포 검증한 것으로 표현하지 않는다.
- **실제 공개 GET:** `https://zgmini.kr/api/earnings-calendar-display` → **204**, `Cache-Control: no-store`, 본문 0 bytes (응답 Date: 2027-01-01 19:54:02 UTC).
- 기존 [#9002](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/9002)·[#9003](https://github.com/ansqhd5774-Choi/zgmini-pc-control/issues/9003)의 반환 청크·전체 SHA256을 대조했다. #9003의 소스 인벤토리 PASS를 실제 캐시 중단 실행 증거로 오인하지 않고 위 설치 함수 실행 및 Core 기록으로 보완했다. 공식 경제지표 수집의 `releaseCalendar.status=CACHED`는 별도 공식 일정 캐시이며 EarningsAPI 캐시 재생 성공을 뜻하지 않는다.
- 완료된 개발·CI·설치·최초 실행을 반복하지 않았다. 재설치, Core 재실행, 중복 검증 요청, 공급자 호출, 운영/D1 쓰기, 기존 데이터 삭제 **0건**. 독립 SEC·경제지표·CNN·MarketParquet 범위 유지. **미해결 항목 없음.**
