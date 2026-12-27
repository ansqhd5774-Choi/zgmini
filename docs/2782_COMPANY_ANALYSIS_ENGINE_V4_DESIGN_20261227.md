# 기업 종합 분석 엔진 최종 설계서 v4.0 (ZGMINI-Native)

> **추적 이슈**: [#2782](https://github.com/ansqhd5774-Choi/zgmini/issues/2782)  
> **대표 브랜치**: [`feat/2782-company-analysis-engine-v4-20261227`](https://github.com/ansqhd5774-Choi/zgmini/tree/feat/2782-company-analysis-engine-v4-20261227)  
> **독립 레지스트리 YAML**: [`docs/2782_COMPANY_ANALYSIS_METRIC_REGISTRY_V4.yaml`](./2782_COMPANY_ANALYSIS_METRIC_REGISTRY_V4.yaml)  
> **확정 UI 기준 시안 (v4.3)**: [`docs/2782_COMPANY_ANALYSIS_UI_MOCKUP_V4_3.html`](./2782_COMPANY_ANALYSIS_UI_MOCKUP_V4_3.html) (4개 서브 탭 · TradingView `single-quote`/`advanced-chart` · `ZGMINI 목표가` · 초고밀도 · 100% 객관적 사실 · 비역산 · IP 보호)  
> **일반 챗 전용 작업 지시문**: [`docs/2782_COMPANY_ANALYSIS_CHATGPT_WORK_ORDER_20261227.md`](./2782_COMPANY_ANALYSIS_CHATGPT_WORK_ORDER_20261227.md)  
> **기준일**: 2026-12-27  
> **공식 진행률**: **10%** (설계 확정 완료 · Phase 0 착수 대기)  
> **입력 문서**: v2 개정 보고서 (`붙여넣은 텍스트(1)(20261227-030140).txt`), v3.0 최종 보고서 (`기업 종합 분석 엔진 최종 보고서 v3.0 (export).md`)  
> **목적**: 이론적 과설계를 제거하고, 현재 운영 중인 `zgmini` 인프라 위에서 **100% 결정론적 · 무장애 · 유지보수 최소화** 방식으로 즉시 구현 가능한 최종 설계 확정

---

## 1. 타당성 판정 요약 및 과설계 7건 제거

### 최종 판정: **조건부 즉시 구현 가능 (v4.0 재설계 적용 시)**

기존 v2 / v3.0 보고서는 방향성(다축 정량 평가 + 생존 필터 + Point-in-Time)은 훌륭하나, **데이터 라이선스 · 초기 구현 범위 · 수식 안정성 · 운영 비용** 측면에서 7건의 치명적 과설계가 존재했습니다. v4.0은 이를 다음과 같이 단순화·정상화합니다.

| # | 항목 | 기존 v2 / v3.0 (과설계) | v4.0 (ZGMINI-Native 최종안) | 제거 사유 |
|---|---|---|---|---|
| **1** | 백테스트 게이트 | 10년 상장폐지 포함 백테스트(`t ≥ 2`) 통과 전 배포 금지 | **Phase 1**: 대표 30~50개 골든 표본 검증 + 일별 전진(Prospective) 아카이빙<br>**별도 트랙**: 유료 DB 기반 10년 상폐 포함 연구 백테스트 | 상폐 포함 10년 PIT 주가·재무 DB 구축 비용이 MVP 구현보다 수배 큼. 출시가 무기한 차단됨 |
| **2** | 원천 데이터 전제 | "D1에서 SEC 직접 사용 금지" 가정 | **SEC EDGAR CompanyFacts XBRL + Submissions(`acceptanceDateTime` PIT)** 공식 채택 | 무료 연방 공공 데이터이며 이미 `zgmini`에서 요청 신원·수집·게시 파이프라인 운영 중 |
| **3** | 업종 × 수명주기 매트릭스 | 7개 업종 × 6개 수명주기 (42조합) + 5개 수동 주석 업종 | **Phase 1**: **일반 기업 단일 모델**만 출시(금융·REIT·매출 0 기업 제외)<br>**Phase 2**: 최대 3개 프로파일(흑자 일반 / 고성장 적자 / 금융·REIT) | 42개 가중치 매트릭스는 표본 희소·과적합·검증 불가능 유발. `CM-V2`의 단순·안정 원칙 계승 |
| **4** | 결측 · 품질 처리 | 6단계 품질계수 + `missing=50` 대입 + `[low, high]` 3중 점수 | **유효 가중치 재정규화(Valid-Weight Normalization)** + 단일 `coverageWeight` (0~100%), `coverageWeight < 70%`면 `PARTIAL` 표시 | 1개 결측으로 점수 왜곡/폭발 금지. 이미 라이브 검증된 `CM-V2` 및 원자재 `v1.1` 표준 계약과 통일 |
| **5** | AI 정성 평가 통합 | 3,000개 전 종목 AI 정성 점수를 정량 종합 점수에 혼합 | **정량 엔진과 완전 분리**. Phase 1은 100% 결정론적 정량 + 생존 필터만 수행. Form 4/13F 사실 데이터는 별도 탭, AI 정성 요약은 **온디맨드 선택 기능** | LLM 출력 비결정성·비용·환각이 종합 점수 재현성과 감사 가능성을 훼손함 |
| **6** | 비표준 태그 · 주석 파싱 | 미비준 Form 10-S, 리스 분해, 10b5-1 주석 파싱, 3년 중앙값 실효세율 | **표준 10-K / 10-Q XBRL 태그만 사용**. 실효세율 `clamp(Tax / PreTax, 0, 0.35)` (영업적자 시 `0`) | 주석 NLP 파싱 오류율과 유지보수 비용이 수익 대비 극히 비효율적 |
| **7** | `Q02` 발산 & `S04` 이중 감점 | `Q02`(`OCF / NetIncome`) 포함 + `S04`(Cash Runway) 점수·생존 필터 이중 차감 | **`Q02` 제거**, **`S04`는 생존 필터 전용으로 이관** → **7축 · 17개 핵심 지표(합 100%) + 적자 대체 1개(`V04` EV/Sales)** | 순이익 0 부근에서 `Q02`가 ±무한대 발산. `S04` 이중 감점은 고성장/저현금 기업 왜곡 |

---

## 2. 기존 ZGMINI 인프라 재사용 맵

신규 인프라를 별도 구축하지 않고, 이미 운영 검증된 `zgmini` 자산을 그대로 연결합니다.

| 계층 | 재사용 기존 자산 | 역할 | 비고 |
|---|---|---|---|
| **SEC 요청 신원** | `lib/market-score/sec-request-identity.mjs` | User-Agent 및 SEC rate-limit 준수 | 기존 계약 유지 |
| **기업 디렉터리** | `scripts/pc-writer/company-directory-publication.mjs`<br>`E:\ZGmini\data\pc-writer\company-directory-publication-ledger.json` (`VERIFIED`) | CIK · 티커 · SIC · 거래소 유니버스 | 기존 게시 원장 재사용 |
| **SEC 공시 메타** | `scripts/pc-writer/company-submissions-publication.mjs` | `10-K`, `10-Q`, `acceptanceDateTime` PIT 기준선 | 1차 공시 시각 확보 |
| **SEC 재무 보존** | `scripts/pc-writer/company-sec-retained-native-publication.mjs` | 원천 XBRL CompanyFacts 보존 및 게시 계약 | 기존 파이프라인 확장 |
| **주가/시총 계산** | `scripts/pc-writer/marketparquet-paid-store.mjs` | EV, 시가총액, 수익률, 변동성 **비공개 내부 계산 전용** | **원본 주가 외부 공개 영구 금지** |
| **저장소** | PC `core.sqlite` (원천·이력·산출) + Cloudflare D1 (파생 점수·스냅샷 서빙) | 쓰기/계산은 PC, 공개 읽기는 D1 | 기존 분리 아키텍처 유지 |
| **UI 라우트** | `app/companies/company-directory.tsx`<br>`app/companies/company-detail.tsx`<br>`app/companies/company-overview.tsx` | 목록·상세·요약 화면 확장 | 기존 `/companies` 경로 재사용 |

> [!CAUTION]
> **영구 금지 및 비역산 공개 원칙 (절대 위반 불가)**
> 1. **MarketParquet 원본 주가 및 역산 가능 파생값 외부 공개 영구 금지**: 유료 주가는 PC 내부의 `V`·`R` 파생 점수 산출에만 사용하며, 원본 시세·차트·거래량뿐만 아니라 **SEC 공시와 결합해 주가를 역산할 수 있는 모든 원시 시장 파생값(`P/E`, `EV/EBITDA`, `EV/Sales`, `FCF Yield`, 시가총액, EV, 변동성 `%`, MDD `%`, 수익률 `%`)의 D1·공개 API·UI 노출을 영구 금지**합니다. 공개 계층에는 역산이 불가능한 추상 점수/등급(`V`·`R` 축 점수)만 노출합니다.
> 2. **영업비밀(IP) 보호 원칙**: 공개 API·UI에는 정확한 축/지표 가중치(`20%`, `8%`…), 내부 지표 코드(`G01~R03`, `V04`, `S04`), 재정규화 반영 비중, 생존 필터 상한 캡 수치(`65/45/25`), 원점수(`base_score`) 차감 공식을 **절대 노출하지 않습니다.** 사용자에게는 최종 종합 점수·백분위, 7개 축 점수/등급, 생존 등급과 요약 사유, **순수 SEC EDGAR 공공 공시 팩트(10-K/10-Q)** 만 공개합니다.
> 3. **Alpaca 재사용 영구 금지 (`#5197`)**: 주가·유니버스·거래 데이터 등 어떤 경로에서도 Alpaca 호출을 금지합니다.
> 4. **운영 보호 파일 직접 수정 금지**: `E:\ZGmini` 보호 파일 직접 편집 금지, 정규 설치 파이프라인(`#8656` Universal Orchestrator V2) 경유 원칙 유지.

---

## 3. 최종 점수 산식 v4.0 (7축 · 17개 핵심 지표 + 대체 1개)

### 3.1 축 및 지표 가중치 (합계 = 100%)

| 축 코드 | 축 이름 | 축 비중 | 지표 ID | 지표명 | 핵심 비중 | 방향 | 산식 요약 / 비고 |
|---|---|---|---|---|---|---|---|
| **G** | 성장성 (Growth) | **20%** | `G01` | 매출 성장률 (YoY) | **8%** | 높을수록 우수 | `(Rev_TTM / Rev_TTM_prev) - 1` |
| | | | `G02` | 영업이익 성장률 (YoY) | **6%** | 높을수록 우수 | 기저 `<= 0` 시 부호 전환 보정 또는 결측 처리(무한대 방지) |
| | | | `G03` | FCF 성장률 (YoY) | **6%** | 높을수록 우수 | `FCF = OCF - CapEx`, 기저 `<= 0` 시 결측 처리 |
| **P** | 수익성 (Profitability) | **15%** | `P01` | 매출총이익률 (Gross Margin) | **7%** | 높을수록 우수 | `GrossProfit_TTM / Rev_TTM` |
| | | | `P02` | 영업이익률 (Operating Margin) | **8%** | 높을수록 우수 | `OperatingIncome_TTM / Rev_TTM` |
| **C** | 자본효율 (Capital Efficiency) | **15%** | `C01` | ROIC | **15%** | 높을수록 우수 | `NOPAT / Avg(InvestedCapital)`, 세율 `clamp(Tax/PreTax, 0, 0.35)` (영업적자 시 `0`) |
| **Q** | 이익의 질 (Quality) | **15%** | `Q01` | FCF 전환율 (FCF Margin) | **9%** | 높을수록 우수 | `FCF_TTM / Rev_TTM` (`Q02` OCF/NI 발산 지표 제거) |
| | | | `Q03` | 발생액 비율 (Accruals Ratio) | **6%** | 낮을수록 우수 | `(NetIncome_TTM - OCF_TTM) / Avg(TotalAssets)` (역방향 백분위) |
| **S** | 재무안정성 (Stability) | **15%** | `S01` | 이자보상배율 (Interest Coverage) | **6%** | 높을수록 우수 | `EBIT_TTM / InterestExpense_TTM` (이자비용 0 & EBIT>0 시 상위 캡) |
| | | | `S02` | 순차입금 / EBITDA | **5%** | 낮을수록 우수 | `(TotalDebt - Cash) / EBITDA_TTM` (`EBITDA <= 0` 시 최하위 캡 또는 결측) |
| | | | `S03` | 유동비율 (Current Ratio) | **4%** | 높을수록 우수 | `CurrentAssets / CurrentLiabilities` |
| **V** | 밸류에이션 (Valuation) | **12%** | `V01` | EV / EBITDA | **5%** | 낮을수록 우수 | **`EBITDA <= 0` 시 `V04` (EV/Sales)로 1:1 자동 대체** |
| | | | `V02` | FCF Yield | **4%** | 높을수록 우수 | `FCF_TTM / EV` |
| | | | `V03` | P / E (TTM) | **3%** | 낮을수록 우수 | `MarketCap / NetIncome_TTM` (`NetIncome <= 0` 시 결측 후 재정규화) |
| | | | `V04` | *(대체)* EV / Sales | *(5% 대체)* | 낮을수록 우수 | `V01` 미적용(`EBITDA <= 0`) 기업에만 활성화 |
| **R** | 리스크·모멘텀 (Market Risk) | **8%** | `R01` | 1년 변동성 (Volatility) | **3%** | 낮을수록 우수 | 일간 수익률 252일 연율화 표준편차 (비공개 내부 계산) |
| | | | `R02` | 1년 최대낙폭 (MDD) | **3%** | 낮을수록 우수 | 최근 252거래일 양수 낙폭률 `max((Peak - Price) / Peak)` (비공개 내부 계산) |
| | | | `R03` | 상대강도 (6M−1M Momentum) | **2%** | 높을수록 우수 | 단기 반전 노이즈 제외 6개월 누적 수익률 − 최근 1개월 수익률 |

> **검증**: `G(8+6+6=20) + P(7+8=15) + C(15) + Q(9+6=15) + S(6+5+4=15) + V(5+4+3=12) + R(3+3+2=8) = 100%` (17개 핵심 지표, `V04`는 `V01` 대체 슬롯).

### 3.2 정규화 및 집계 규칙

1. **비교 그룹 (Peer Group)**:
   - 기본: 동일 섹터(SIC 2-digit 매핑 섹터) 내 **일반 기업**.
   - 폴백: 섹터 유효 표본이 **30개 미만**이면 `General Corporate` 전체 유니버스 대비 백분위로 폴백하고 `peerFallback: true` 기록.
2. **백분위 점수화 (Mid-Rank Percentile)**:
   - 각 지표는 원시값(이상치 Winsorize: P1~P99)을 계산한 뒤 비교 그룹 내 중간순위 백분위(`0 ~ 100`)로 변환합니다.
   - 역방향 지표(`Q03`, `S02`, `V01`, `V03`, `V04`, `R01`, `R02`)는 `100 - percentile` 처리.
   - **원시 수치(`raw_score`, 0~100)** 와 **단면 순위 백분위(`rank_pct`, 0~100)** 를 모두 저장해 시계열 비교와 단면 비교를 모두 지원합니다.
3. **결측 처리 (Valid-Weight Normalization)**:
   - `missing = 50` 고정 대입 금지.
   - 유효한 지표의 가중치 합 $W_{\text{valid}}$ 로 재정규화합니다:
     $$\text{Score}_{\text{axis}} = \frac{\sum_{i \in \text{valid}} w_i \cdot s_i}{\sum_{i \in \text{valid}} w_i}, \qquad \text{coverageWeight} = \frac{W_{\text{valid}}}{100} \times 100$$
   - `coverageWeight >= 70` → `READY`
   - `0 < coverageWeight < 70` → `PARTIAL` (점수 계산 및 표시 유지하되 신뢰 배지 구분)
   - `coverageWeight == 0` 또는 필수 매출/자산 미확보 → `MISSING` (`null`)
4. **축 집계 → 종합 점수 (Pre-Survival)**:
   - 동일하게 유효 축 가중치 재정규화로 `baseScore` (0~100) 산출.

---

## 4. 생존 필터 및 Red Flags (최종 단계 단일 페널티)

정량 점수와 생존 위험을 이중 감점하지 않기 위해, **생존 필터는 종합 점수 산출 직후 단 1회 상한(Cap)만 적용**합니다. `S04`(Cash Runway)는 점수 지표에서 제외하고 이 단계 전용으로 사용합니다.

### 4.1 `S04` (Cash Runway) 정의
$$\text{CashRunwayMonths} = \begin{cases} \infty & \text{if } \text{FCF}_{\text{TTM}} \ge 0 \\ \dfrac{\text{CashAndShortTermInvestments}}{|\text{FCF}_{\text{TTM}}| / 12} & \text{if } \text{FCF}_{\text{TTM}} < 0 \end{cases}$$

### 4.2 생존 등급 및 최종 점수 상한(Cap)

| 생존 등급 (`survival_grade`) | 점수 상한 (`cap`) | 대표 트리거 조건 (1개 이상 충족 시 해당 최고 위험 등급 적용) |
|---|---|---|
| **Normal** | **100** (제한 없음) | 아래 경고 조건 미해당 |
| **Caution** | **65** | 현금 런웨이 `< 18개월` / 최근 4분기 영업적자 지속 / 이자보상배율 `< 1.5` / 최근 1년 주식수 희석 `> 10%` |
| **Danger** | **45** | 현금 런웨이 `< 12개월` / 이자보상배율 `< 1.0` / 자본잠식 접근(`Equity / Assets < 5%`) / 감사의견 강조·계속기업 불확실성 플래그 |
| **Severe** | **25** | 현금 런웨이 `< 6개월` / 완전자본잠식(`StockholdersEquity <= 0`) / 최근 공시 1년 이상 지연(`stale > 400일`) |
| **Excluded** | **`null`** (산출 제외) | Phase 1 비대상(금융·REIT·SPAC·ADR·매출 0), `10-K/10-Q` 최근 2년 부재, 상장폐지 확정 |

$$\text{finalScore} = \min(\text{baseScore},\ \text{survivalCap})$$

> **원칙**: 어떤 Red Flag가 발동했는지 `red_flags_json`에 사유 코드와 수치를 그대로 기록하여 UI 및 검증 시 투명하게 설명합니다.

---

## 5. 데이터 · PIT 계약 및 분리 영역

### 5.1 SEC EDGAR US-GAAP 태그 우선순위 테이블 (10-K / 10-Q 표준만 사용)

동일 개념에 대해 기업마다 사용하는 태그가 다르므로, 아래 우선순위로 첫 유효 값을 채택하고 **사용된 태그명과 `acceptanceDateTime`** 을 함께 저장합니다.

| 정규 필드 | US-GAAP XBRL 우선순위 태그 (1 → 2 → 3) |
|---|---|
| `revenue` | `RevenueFromContractWithCustomerExcludingAssessedTax` → `Revenues` → `SalesRevenueNet` |
| `gross_profit` | `GrossProfit` → *(계산: `revenue - CostOfGoodsAndServicesSold` / `CostOfRevenue`)* |
| `operating_income` | `OperatingIncomeLoss` |
| `net_income` | `NetIncomeLoss` → `ProfitLoss` |
| `pretax_income` | `IncomeLossFromContinuingOperationsBeforeIncomeTaxesExtraordinaryItemsNoncontrollingInterest` → `IncomeLossFromContinuingOperationsBeforeIncomeTaxesMinorityInterestAndIncomeLossFromEquityMethodInvestments` |
| `income_tax` | `IncomeTaxExpenseBenefit` |
| `ocf` | `NetCashProvidedByUsedInOperatingActivities` |
| `capex` | `PaymentsToAcquirePropertyPlantAndEquipment` → `PaymentsToAcquireProductiveAssets` |
| `da` | `DepreciationDepletionAndAmortization` → `DepreciationAndAmortization` |
| `interest_expense` | `InterestExpense` → `InterestExpenseDebt` |
| `cash` | `CashAndCashEquivalentsAtCarryingValue` → `CashCashEquivalentsAndShortTermInvestments` |
| `short_term_investments` | `ShortTermInvestments` → `MarketableSecuritiesCurrent` |
| `total_debt` | `LongTermDebtAndCapitalLeaseObligations` + `ShortTermBorrowings` → `LongTermDebtNoncurrent` + `LongTermDebtCurrent` → `DebtLongtermAndShorttermCombinedAmount` |
| `current_assets` | `AssetsCurrent` |
| `current_liabilities` | `LiabilitiesCurrent` |
| `total_assets` | `Assets` |
| `stockholders_equity` | `StockholdersEquity` → `StockholdersEquityIncludingPortionAttributableToNoncontrollingInterest` |
| `shares_diluted` | `WeightedAverageNumberOfDilutedSharesOutstanding` → `CommonStockSharesOutstanding` |

### 5.2 Point-in-Time(PIT) 규칙
- 모든 재무 수치는 **회계기간 종료일(`period_end`)** 이 아니라 **공시 접수 시각(`acceptance_date_time`)** 기준으로 `as_of_date` 이전 공시만 가시화합니다.
- TTM(최근 4분기 합산): `10-K` 단독 존재 시 연간값 사용, `10-Q` 누적 존재 시 `최신 YTD + 직전 10-K - 전년 동기 YTD` 공식으로 계산하며, 차감 실패 시 최근 4개 단독 분기(`fp` / `start~end` 80~105일) 합산으로 폴백합니다.
- 실효세율: `taxRate = operating_income <= 0 ? 0 : clamp(income_tax / pretax_income, 0, 0.35)`.
- 정정 공시(`10-K/A`, `10-Q/A`): `acceptance_date_time` 이후부터 새 버전으로 반영하며 기존 스냅샷은 불변 보존합니다.

### 5.3 정량 엔진과 완전 분리된 영역
- **Form 4 (내부자 거래) / Form 13F (기관 보유)**: Phase 1 정량 점수에서 제외. 추후 별도 팩트 패널로 독립 노출.
- **AI 정성 요약**: 종합 점수 산식에 절대 개입하지 않음. 사용자가 종목 상세 화면에서 요청할 때만 공시 원문 기반 온디맨드 요약으로 제공(별도 트랙).

---

## 6. 경량 SQLite / D1 스키마 및 파이프라인

### 6.1 처리 흐름

```mermaid
flowchart LR
    A["SEC EDGAR (CompanyFacts + Submissions)"] --> B["PC Core 정규화 & PIT 필터"]
    C["MarketParquet Paid Store (비공개)"] --> B
    B --> D["core.sqlite (원천·팩트·산출 이력)"]
    D --> E["v4.0 엔진 (7축 17지표 + 생존필터)"]
    E --> F["D1 비역산 공개 스냅샷 (원본 주가·V/R 원시값·가중치 0건)"]
    F --> G["/companies UI (목록·상세·오버뷰)"]
```

### 6.2 핵심 테이블 (4개 경량 스키마)

```sql
-- 1. 기업 유니버스 및 분류 메타 (PC SQLite & D1 동기화)
CREATE TABLE company_universe_v4 (
  cik TEXT PRIMARY KEY,
  ticker TEXT NOT NULL,
  company_name TEXT NOT NULL,
  sic TEXT,
  sector_code TEXT,
  exchange TEXT,
  profile_type TEXT NOT NULL,          -- 'GENERAL' | 'EXCLUDED'
  exclude_reason TEXT,
  updated_at TEXT NOT NULL
);

-- 2. PIT 정규화 재무 팩트 (PC SQLite 전용 — 원천 보존)
CREATE TABLE company_pit_facts_v4 (
  cik TEXT NOT NULL,
  accession_number TEXT NOT NULL,
  form_type TEXT NOT NULL,             -- '10-K' | '10-Q' | '10-K/A' | '10-Q/A'
  period_end TEXT NOT NULL,
  acceptance_at TEXT NOT NULL,         -- ISO-8601 UTC (PIT 키)
  metric_key TEXT NOT NULL,            -- 'revenue', 'operating_income', ...
  us_gaap_tag TEXT NOT NULL,           -- 실제 선택된 태그명
  frame_duration_days INTEGER,         -- NULL(시점) | ~90(분기) | ~365(연간)
  value_num REAL NOT NULL,
  PRIMARY KEY (cik, accession_number, metric_key, period_end)
);

-- 3. 일별/주기별 기업 종합 점수 공개 스냅샷 (PC SQLite -> D1 동기화)
--    ※ 비역산(Non-Reverse-Engineerable) & IP 보호 계약:
--       원본 주가·거래량, V/R 원시 배수·수익률(P/E·EV/EBITDA·EV/Sales·FCF Yield·MDD·변동성),
--       정확한 가중치·지표 코드·base_score·survival_cap 수치는 D1 공개 스키마에서 영구 제외
CREATE TABLE company_scores_v4 (
  as_of_date TEXT NOT NULL,
  cik TEXT NOT NULL,
  engine_version TEXT NOT NULL,        -- 'v4.0.0'
  status TEXT NOT NULL,                -- 'READY' | 'PARTIAL' | 'MISSING' | 'EXCLUDED'
  coverage_level TEXT NOT NULL,        -- 'HIGH' | 'MEDIUM' | 'LOW' (UI: 충분/일부 결측)
  peer_group_label TEXT NOT NULL,      -- 섹터명 또는 '전체 일반기업 비교'
  peer_fallback INTEGER NOT NULL,      -- 0 | 1
  final_score REAL,                    -- 생존 필터 적용 후 최종 점수 (0~100)
  raw_rank_pct REAL,                   -- 전체 일반 기업 내 단면 백분위 (0~100)
  survival_grade TEXT NOT NULL,        -- 'Normal' | 'Caution' | 'Danger' | 'Severe' | 'Excluded'
  axis_g REAL, axis_p REAL, axis_c REAL, axis_q REAL,
  axis_s REAL, axis_v REAL, axis_r REAL,
  red_flag_summaries_json TEXT,        -- 사용자용 요약 사유 배열 (임계값/캡 숫자/내부 코드 미포함)
  sec_public_facts_json TEXT,          -- 순수 SEC EDGAR 10-K/10-Q 공개 재무 팩트만 포함 (주가 역산 불가)
  PRIMARY KEY (as_of_date, cik, engine_version)
);

-- 4. 내부 감사·디버그용 산출 원장 (PC core.sqlite 전용 — D1 동기화 및 외부 공개 영구 금지)
--    ※ base_score, survival_cap, 가중치, 세부 지표 원시값, V/R 파생 원시값은 PC 내부에만 격리 보존
CREATE TABLE company_metric_breakdown_v4_internal (
  as_of_date TEXT NOT NULL,
  cik TEXT NOT NULL,
  metric_id TEXT NOT NULL,             -- 'G01' ~ 'R03', 'V04', 'S04'
  base_score_internal REAL,
  survival_cap_internal REAL,
  raw_value REAL,
  metric_score REAL,                   -- 0~100 (역방향 보정 완료)
  effective_weight REAL NOT NULL,      -- 재정규화 후 실제 기여 가중치
  source_kind TEXT NOT NULL,           -- 'SEC_XBRL' | 'PRIVATE_MARKET_DERIVED'
  accession_ref TEXT,
  is_substitute INTEGER NOT NULL DEFAULT 0, -- V04 활성화 시 1
  PRIMARY KEY (as_of_date, cik, metric_id)
);
```

---

## 7. 실용적 3단계 로드맵

| 단계 | 목표 | 핵심 산출물 / 통과 게이트 | 일정 성격 |
|---|---|---|---|
| **Phase 0**<br>*(타당성 실증)* | **대표 30개 기업** XBRL 태그 · 주가 매칭 검증 | - IT/제조/소비재/헬스케어/적자·흑자 혼합 30개 골든 표본<br>- US-GAAP 태그 커버리지 `>= 90%`, `acceptanceDateTime` PIT 결측 `0%`<br>- `MarketParquet` 비공개 결합 및 **원본 주가 미노출 가드** 확인 | 이슈·브랜치 생성 후 1차 검증 |
| **Phase 1**<br>*(MVP 라이브)* | **일반 기업 단일 모델** 운영 출시 + 실제 페이지 연결 + 전진 아카이빙 | - `v4.0` 엔진 구현 + **15개 결정론적 단위 테스트** 통과<br>- 기존 `/companies` 페이지에 `v4.3` 확정 UI(4개 서브 탭 · TradingView `single-quote`/`advanced-chart` · `ZGMINI 목표가` · 100% 객관적 사실) 구현 및 D1 실데이터 연결<br>- 매일 1회 스냅샷 자동 아카이빙 시작 (미래 실제 성과 검증용) | 핵심 출시 단계 |
| **Phase 2**<br>*(확장·연구 트랙)* | 프로파일 확장 + **별도 유료 연구 백테스트** | - 최대 3개 프로파일 확장 (흑자 일반 / 고성장 적자 / 금융·REIT)<br>- 필요 시 상장폐지 포함 10년 PIT 유료 DB를 별도 연구 트랙으로 도입·백테스트<br>- Form 4 / 13F 팩트 패널 및 온디맨드 AI 정성 요약(선택) | 선택 확장 |

### Phase 1 필수 결정론적 단위 테스트 15건
1. 핵심 지표 가중치 총합이 정확히 `100%`인가 (`G+P+C+Q+S+V+R`)
2. `V01`(EV/EBITDA) 비적용(`EBITDA <= 0`) 시 `V04`(EV/Sales)로 1:1 대체되고 총합이 `100%`로 유지되는가
3. `Q02`(OCF/NI)가 레지스트리 및 계산 코드에 존재하지 않는가
4. `S04`(Cash Runway)가 점수 가중치에 포함되지 않고 생존 필터에서만 단일 적용되는가
5. 단일 지표 결측 시 `50`을 대입하지 않고 유효 가중치 재정규화로 계산하는가
6. `coverageWeight < 70%`일 때 `PARTIAL`, `>= 70%`일 때 `READY`를 반환하는가
7. 실효세율이 영업적자 시 `0`, 정상 시 `clamp(Tax/PreTax, 0, 0.35)`를 만족하는가
8. 동점 처리 포함 Mid-Rank Percentile이 `[0, 100]` 범위를 벗어나지 않는가
9. 동일 섹터 표본 `< 30`일 때 `General Corporate` 폴백 및 `peer_fallback=1` 기록되는가
10. `final_score <= min(base_score, survival_cap)`가 모든 등급(`Normal`/`Caution`/`Danger`/`Severe`)에서 성립하는가
11. `acceptance_at > as_of_date`인 공시가 계산에 절대 누출되지 않는가 (PIT 누수 0건)
12. D1 공개 스냅샷 및 API 응답에 `MarketParquet` 원본 주가·거래량 및 **역산 가능한 `V`/`R` 원시 파생값(`P/E`, `EV/EBITDA`, `EV/Sales`, `FCF Yield`, `MarketCap`, `EV`, 변동성 `%`, MDD `%`, 수익률 `%`)이 `0건`** 인가
13. 모든 코드 경로에 Alpaca API 호출이 `0건`인가 (`#5197` 가드 연동)
14. D1 공개 스냅샷 및 API 응답에 **내부 가중치, 지표 코드(`G01~R03`, `V04`, `S04`), 재정규화 반영 비중, `base_score`, `survival_cap` 정확한 상한 수치(`65/45/25`)가 `0건`** 인가 (IP 보호 가드)
15. 공개 UI·API 문자열에 **주관적 형용사(`강점/우수/양호/보통/약점/최상/부진/취약/매력 구간`) 및 개발자 내부 문구(`독립 위젯/단순 조회용/추상 점수/세부 산식/자체 산출`)가 `0건`** 인가 (객관성 가드)

---

## 8. 최종 `metric_registry_v4.yaml`

```yaml
engine_version: v4.0.0
scope: general_corporate_only
excluded_profiles:
  - financial_bank_insurance
  - reit
  - spac
  - adr_non_us_gaap
  - pre_revenue

normalization:
  method: mid_rank_percentile
  winsorize_pct: [1, 99]
  peer_group_primary: sic_2digit_sector
  peer_group_min_size: 30
  peer_group_fallback: general_corporate
  missing_policy: valid_weight_renormalization
  partial_threshold_coverage_weight: 70
  persist_both: [raw_score_0_100, rank_pct_0_100]

effective_tax_rate:
  min: 0.0
  max: 0.35
  on_operating_loss: 0.0

axes:
  G: { name: 성장성, weight: 20 }
  P: { name: 수익성, weight: 15 }
  C: { name: 자본효율, weight: 15 }
  Q: { name: 이익의질, weight: 15 }
  S: { name: 재무안정성, weight: 15 }
  V: { name: 밸류에이션, weight: 12 }
  R: { name: 리스크모멘텀, weight: 8 }

metrics:
  - id: G01
    axis: G
    name: 매출 성장률 (YoY)
    weight: 8
    direction: higher_is_better
    source: sec_xbrl
  - id: G02
    axis: G
    name: 영업이익 성장률 (YoY)
    weight: 6
    direction: higher_is_better
    source: sec_xbrl
    guard: skip_if_prior_non_positive
  - id: G03
    axis: G
    name: FCF 성장률 (YoY)
    weight: 6
    direction: higher_is_better
    source: sec_xbrl
    guard: skip_if_prior_non_positive

  - id: P01
    axis: P
    name: 매출총이익률
    weight: 7
    direction: higher_is_better
    source: sec_xbrl
  - id: P02
    axis: P
    name: 영업이익률
    weight: 8
    direction: higher_is_better
    source: sec_xbrl

  - id: C01
    axis: C
    name: ROIC
    weight: 15
    direction: higher_is_better
    source: sec_xbrl

  - id: Q01
    axis: Q
    name: FCF 전환율 (FCF / 매출)
    weight: 9
    direction: higher_is_better
    source: sec_xbrl
  - id: Q03
    axis: Q
    name: 발생액 비율 ((NI - OCF) / 평균총자산)
    weight: 6
    direction: lower_is_better
    source: sec_xbrl

  - id: S01
    axis: S
    name: 이자보상배율 (EBIT / 이자비용)
    weight: 6
    direction: higher_is_better
    source: sec_xbrl
  - id: S02
    axis: S
    name: 순차입금 / EBITDA
    weight: 5
    direction: lower_is_better
    source: sec_xbrl
  - id: S03
    axis: S
    name: 유동비율
    weight: 4
    direction: higher_is_better
    source: sec_xbrl

  - id: V01
    axis: V
    name: EV / EBITDA
    weight: 5
    direction: lower_is_better
    source: sec_xbrl_and_private_market
    substitute_when_non_positive: V04
  - id: V04
    axis: V
    name: EV / Sales (대체)
    weight: 0
    substitute_for: V01
    direction: lower_is_better
    source: sec_xbrl_and_private_market
  - id: V02
    axis: V
    name: FCF Yield (FCF / EV)
    weight: 4
    direction: higher_is_better
    source: sec_xbrl_and_private_market
  - id: V03
    axis: V
    name: P / E (TTM)
    weight: 3
    direction: lower_is_better
    source: sec_xbrl_and_private_market
    guard: skip_if_denominator_non_positive

  - id: R01
    axis: R
    name: 1년 변동성
    weight: 3
    direction: lower_is_better
    source: private_market_derived
  - id: R02
    axis: R
    name: 1년 최대낙폭 (MDD)
    weight: 3
    direction: lower_is_better
    source: private_market_derived
  - id: R03
    axis: R
    name: 상대강도 (6M-1M)
    weight: 2
    direction: higher_is_better
    source: private_market_derived

survival_filter:
  dedicated_metrics:
    - id: S04
      name: Cash Runway (Months)
      source: sec_xbrl
  caps:
    Normal: 100
    Caution: 65
    Danger: 45
    Severe: 25
    Excluded: null

guards:
  forbid_alpaca_issue: 5197
  forbid_raw_marketparquet_public_exposure: true
  forbid_raw_market_derived_public_exposure: true
  forbid_weights_and_caps_public_exposure: true
  require_pit_acceptance_timestamp: true
  decouple_ai_qualitative_from_score: true
```

---

## 9. Phase 0 실행 체크리스트 및 공식 진행 원장

### Phase 0 체크리스트 (비중 25% · 착수 대기)
- [ ] 대표 30개 기업 골든 표본 확정 (IT / 제조 / 소비재 / 헬스케어 / 흑자·적자 혼합)
- [ ] `SEC EDGAR` CompanyFacts US-GAAP 우선순위 태그 커버리지 `>= 90%` 검증
- [ ] `Submissions` `acceptanceDateTime` PIT 기준선 결측 `0%` 검증
- [ ] `MarketParquet` 비공개 내부 계산 결합(`V`, `R`) 검증
- [ ] 공개 D1·API·UI 응답에 원본 주가·거래량 및 **역산 가능한 `V`/`R` 원시 파생값 `0건`** 가드 검증
- [ ] 공개 D1·API·UI 응답에 **내부 가중치·지표 코드·`base_score`·`survival_cap` 수치 `0건`** IP 보호 가드 검증
- [ ] Alpaca API 호출 `0건` (`#5197`) 가드 검증

### 공식 진행 원장
| 일자 (KST) | 진행률 | 단계 | 내용 | 비고 |
|---|---:|---|---|---|
| 2026-12-27 | **10%** | 설계 확정 | 과설계 7건 제거, v4.0 최종 설계서 및 `metric_registry_v4.yaml` 이슈 `#2782` / 대표 브랜치 반영 | Phase 0 착수 대기 |
| 2026-12-27 | **10%** | 설계 보강 | **비역산(Non-Reverse-Engineerable) 공개 원칙 및 IP 보호 계약** 확정 (D1에서 `V`/`R` 원시값·가중치·지표코드·`base_score`·`survival_cap` 영구 제외, 단위 테스트 #12 확장 및 #14 추가) | 상용 안전성 강화 |
| 2026-12-27 | **10%** | UI 시안 확정 | Phase 1 공식 UI 기준 시안 [`docs/2782_COMPANY_ANALYSIS_UI_MOCKUP_V4_1.html`](./2782_COMPANY_ANALYSIS_UI_MOCKUP_V4_1.html) 확정 | v4.3으로 교체됨 |
| 2026-12-27 | **10%** | 계획 보강 · v4.3 확정 | `v4.1` 삭제 후 [`v4.3`](./2782_COMPANY_ANALYSIS_UI_MOCKUP_V4_3.html) 확정(주관 표현·개발자 문구·IP/라이선스 누출 0건, 4개 서브 탭, 초고밀도), 테스트 #15 추가, **일반 챗(ChatGPT) 전용 검증 경로(Track A/B)** 및 지시문 반영 | Track A 즉시 착수 가능 |

---

## 10. 일반 챗(ChatGPT) 전용 검증된 작업 경로 및 무중단 실행 계획

> **핵심 원칙**: 일반 챗(ChatGPT) 환경은 **로컬 `git`, `node`, `curl https://zgmini.kr/...`, PC 파일시스템(`E:\ZGmini`, `core.sqlite`) 접근이 불가능**합니다.
> 따라서 작업을 **Track A (ChatGPT 100% 자율 실행 가능)** 와 **Track B (PC 실데이터·운영 설치 전용)** 로 명확히 분리해 막힘·반복 실패를 원천 차단합니다.

### Track A — ChatGPT 자율 실행 가능 (GitHub API · PR · Actions CI · Workers Builds만 사용)

| 단계 | 작업 내용 (최종 목표: 실제 페이지 구현 & 데이터 연결) | 검증된 기존 자산 / CI 경로 | 완료 증거 |
|---|---|---|---|
| **A-1**<br>*(15%)* | `lib/company-analysis-v4/` 순수 결정론적 엔진 구현 + 30개 골든 픽스처 + **15개 단위 테스트** (`tests/company-analysis-v4.test.mjs`) | `.github/workflows/node.js.yml` (GitHub Actions 자동 실행) | Draft PR + `Node.js CI` **ALL PASS** |
| **A-2**<br>*(20%)* | D1 공개 스키마 마이그레이션 SQL + 공개 API 계약 (4개 탭 데이터, `sec_public_facts_json`, 비역산 `V`/`R` 점수, 목표가 범위) + 기존 회귀 보호 | `tests/company-*.test.mjs` · `tests/no-alpaca-reuse-guard.test.mjs` · `.github/workflows/node.js.yml` | `Node.js CI` **ALL PASS** (기존 24개 company 테스트 + Alpaca 금지 PASS) |
| **A-3**<br>*(30%)* | `app/companies/` 실제 Next.js UI 구현 (`v4.3` 확정 시안 기준: 4개 서브 탭 · TradingView `single-quote`/`advanced-chart` · `ZGMINI 목표가` · 초고밀도 데스크톱/모바일 CSS · 섹터 드롭다운 동적 생성) + D1 바인딩 | `.github/workflows/node.js.yml` + `Workers Builds: zgmini-migration-candidate-r5` | `Node.js CI` + Cloudflare 빌드 **ALL PASS** |

### Track B — PC 실데이터 · 운영 설치 전용 (ChatGPT 실행 금지 · 별도 PC/오케스트레이터 수행)

| 단계 | 작업 내용 | 실행 경로 | 완료 증거 |
|---|---|---|---|
| **B-1**<br>*(15%)* | PC `core.sqlite` + `MarketParquet` 비공개 실데이터 30개 대표 기업 실증 및 D1 비역산 스냅샷 적재 검증 | PC 런타임 / `scripts/pc-writer/company-*` (원본 주가 외부 노출 0건) | 비역산 실증 영수증 및 D1 row 검증 |
| **B-2**<br>*(10%)* | 오너 승인 후 Main 병합 → 정규 Native Core B 설치 → Cloudflare 배포 → 라이브 확인 → 이슈 Close | `zgmini-pc-control` `#8656` Universal Orchestrator V2 | 라이브 `/companies` 정상 확인 · 진행률 **100%** |

*(비중 합계: 설계 확정 10% + Track A 65%[A-1 15 + A-2 20 + A-3 30] + Track B 25%[B-1 15 + B-2 10] = **100%**)*

### 일반 챗(ChatGPT) 절대 준수 규칙 (실패 방지)
1. **GitHub API / 파일 편집 / Draft PR / GitHub Actions CI 결과 조회**만 사용 (로컬 `git`, `node`, `npm`, `curl https://zgmini.kr/...` 실행 금지).
2. **금지 항목**: `E:\ZGmini` 수정, Alpaca 호출(`#5197`), `MarketParquet` 원본 주가·역산 가능 `V`/`R` 원시값 노출, 주관적 형용사/개발자 내부 문구 노출, 오너 승인 전 Main 병합·배포.
3. **진행 원장 의무**: 각 단계(A-1, A-2, A-3) CI 통과 시 `#2782` 공식 진행 원장 댓글을 갱신하고 PR 링크 + Actions Run URL을 근거로 첨부.
4. **Track B 영역 도달 시**: 로컬 실행을 시도하지 말고, **"Track A 완료 — Track B(PC 실데이터 검증 / `#8656` V2 설치) 실행 필요"** 로 명확히 인계 보고.
