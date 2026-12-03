# Sector R3 provisional observations (역사 기록)

> **현행 실행 지침 아님 (2026-12-03 정리):** Alpaca IEX 장중 잠정치 설계는 12/02 공급자 사용 금지로 폐기됐다. 아래 Alpaca 연결·5분 조회를 재개하지 않는다. 기존 산식·비중·이력은 보존하고 승인된 [유료 공급자 결정](MARKETPARQUET_REMOVAL.md) 및 실제 섹터 입력/출력 계약만 적용한다. 현재 유료 공급자가 이 과거 장중 기능을 동일하게 제공한다고 가정하지 않는다. [개정 전 원문](https://github.com/ansqhd5774-Choi/zgmini/blob/b328daa36e2e8027a756f9a5f1ad51288add8014/docs/SECTOR_PROVISIONAL.md).

The approved five-axis weights and percentile formulas remain unchanged. An intraday daily-bar snapshot is an explicitly provisional input, not a finalized observation.

- Existing Alpaca IEX, split-adjusted source only; Snapshot retrieval time is displayed; no fixed real-time or 15-minute freshness guarantee is claimed. No new provider/subscription.
- New York weekdays 09:45–16:15, at most one batch request per five minutes; no pagination or automatic retries. Missing any requested current symbol/ETF withholds the provisional result. Holidays produce no complete current-date bars and preserve the confirmed result.
- Exact prior stock-price overlap; existing ETF overlap tolerance 1%. New members lacking an existing prior row are not assigned synthetic history. Their long-window contributions follow the existing formula's observed-history handling.
- Raw snapshot uses a separate local file; calculated display output uses `sector-fear-greed-r3-provisional` in the existing output store. Final stock/ETF history and the 252-point confirmed feed are not overwritten.
- Public API appends only a valid newer same-New-York-date provisional point. Expired, future, incomplete or superseded output is ignored. Finalized daily output supersedes provisional. The UI identifies provisional date, retrieval time and confirmed date.
- Existing core cycle lock and publication/readback are reused. Failures in the additional lane must not block the normal publisher. No new scheduler, DNS, schema, weights or final-score-history mutation.
