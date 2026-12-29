# 추가 테마 확장 — 2026-12-29

사용자 요청: 기존 제공 테마 외에도 실제 데이터를 확보할 수 있는 테마를 찾아 추가한다.

## 선정과 실제 계산

기존 23개 테마의 ID·ETF·산식·공개 점수를 유지한다. 공식 상품의 투자 범위와 SEC N-PORT의 `seriesName`, `repPdDate`, `netAssets`를 직접 대조했다. 날짜가 있는 공식 AUM은 기존 R32 정책으로만 사용하며 기준일을 변경하지 않는다. 원본 URL·실제 금액·기준일은 [등록 근거](../config/theme-expansion-more-20261229.json)에 보관한다.

| 추가 대상 | ETF | 12/28 기준 실제 점수 수 | 범위 |
|---|---|---:|---|
| 수자원 | PHO·CGW | 252 | 정수·절수·수처리 기업 |
| 구리 채굴 | COPX | 252 | 구리 채굴 기업 주식, 구리 현물·선물 대체 아님 |
| 농업·푸드체인 | MOO | 252 | 농기계·비료·종자·농산업 기업 |
| 리튬·배터리 | LIT·BATT | 252 | 배터리·소재·저장장치·전기차 가치사슬, 전고체 전용 아님 |
| 풍력 | FAN | 196 | 풍력발전 설비·부품·전력 기업 |
| 미국 인프라 | PAVE | 252 | 미국 인프라 개발의 건설·소재·장비 기업 |

전자상거래(EBIZ)는 검토·비공개 등록만 했다. 실제 선택 시간봉 718개가 있으나 최신 R25/R32 점수 검증을 통과하지 못했다(`PAID_THEME_CONFIRMED_SCORE_NOT_READY`). 일봉 마지막 날짜가 최신이라는 이유만으로 게시하지 않는다. 공개 승인 파일은 생성하지 않으며 공개 expected/pending 목록에도 넣지 않는다. 다른 정상 6개 추가를 막지 않는다.

신규 8개 ETF와 EBIZ, 기존 ETF/benchmark를 합친 89-symbol 공통 universe의 실제 시간봉을 9개 청크로 저장했다. 영수증 해시와 저장 응답을 재사용하며, 기존 R25/R32 순수 계산기로 검산했다. 풍력의 유효하지 않은 날짜는 null로 남기며 252점으로 채우지 않는다.

## 기존 운영 경로

1. `theme-paid-registry.mjs`가 manifest로 검증한 기존 설치 `theme-config-tool`의 V2 등록기를 재사용한다.
2. `<DATA_ROOT>/theme-config/definitions/<id>.json`은 ETF·방법론·선정 및 AUM 증거 SHA를 연결한다. 증거는 `theme-evidence/expansion-more-20261229/`에 저장한다.
3. 실제 계산이 통과한 6개만 기존 `ZGMINI_CONFIGURED_PUBLIC_APPROVAL_V1` 계약을 등록한다. 사용자 추가 요청과 기존 유료 파생 점수 이용권을 근거로 하며 새 인간 승인 절차를 만들지 않는다.
4. 기존 Native Local-Core → `local-cycle.mjs` → `runPaidThemeCycle()`이 등록 목록을 자동 발견한다. 공통 저장 시간봉 → 기존 R25/R32 → 기존 D1 CAS/readback → `/api/theme-fear-greed` 경로로 게시한다.
5. 게시 전후 기존 23개 이력의 모든 겹치는 날짜·점수를 대조한다. API의 신규 6개 기준일·점수·실제 관측 수를 확인하고 대시보드 `+` 및 상세 화면을 PC/모바일에서 확인한다.

새 Task·Controller 설치·수집기·공급자·산식은 추가하지 않는다. 등록의 `getmarkethistory` 문자열은 기존 스키마 식별자이며 실제 입력은 유료 MarketParquet 분할조정 시간봉이다. GMH·Alpaca를 호출하지 않는다. 가격 원본·인증정보는 Git에 저장하지 않는다.

운영 증거 위치: `E:/ZGmini/data/theme-evidence/expansion-more-20261229/`의 원본 SHA 영수증, `private-preview.json`, 등록/공개 승인 영수증, 공개 검증 결과. 코드·CI·게시·실화면 검증의 최종 증거는 해당 PR 완료 기록에 각각 남긴다. 비공개 계산 통과만으로 게시 완료라고 판정하지 않는다.

## 회귀검사

```powershell
& E:/ZGmini/runtime/node.exe --test tests/theme-detail-redesign.test.mjs tests/market-explorer-pages.test.mjs tests/theme-expansion-more.test.mjs tests/theme-expansion-short-history.test.mjs tests/theme-dashboard-r154.test.mjs tests/theme-series-colors.test.mjs tests/theme-legend-selection.test.mjs
& E:/ZGmini/runtime/node.exe node_modules/typescript/bin/tsc --noEmit
```

52개 시험 PASS 및 TypeScript PASS. 30개 선택지 규모의 서로 다른 색상, 신규 항목 단독 선택, 전체 해제, 실제 짧은 이력 보존을 검증한다. 이는 실서비스 게시·브라우저 검증을 대체하지 않는다.
